-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261207000019_enterprise_stock_management.sql
-- Purpose: Enterprise Stock Management System (Extends Phase 4 Inventory)
--   - Extends inventory_items, stock_balances, material_requisitions, stock_transfers
--   - Creates immutable stock_movements ledger
--   - Creates stock_adjustments & stock_adjustment_items
--   - Creates purchase_requisitions, purchase_requisition_items
--   - Creates purchase_orders, purchase_order_items
--   - Creates goods_receipts, goods_receipt_items
--   - Creates atomic SECURITY DEFINER stock posting RPCs + RLS + Audit triggers
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. EXTEND EXISTING INVENTORY TABLES (NO DUPLICATE TABLES)
-- ------------------------------------------------------------------------------

ALTER TABLE public.inventory_items
    ADD COLUMN IF NOT EXISTS subcategory VARCHAR(100),
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS min_stock_level NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS reorder_quantity NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS preferred_vendor_id UUID REFERENCES public.vendors(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS expiry_tracking BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_inventory_items_category ON public.inventory_items(category);
CREATE INDEX IF NOT EXISTS idx_inventory_items_active ON public.inventory_items(is_active);
CREATE INDEX IF NOT EXISTS idx_inventory_items_vendor ON public.inventory_items(preferred_vendor_id);

-- Extend stock_balances with reserved_quantity & remove hardcoded min=10 default
ALTER TABLE public.stock_balances
    ADD COLUMN IF NOT EXISTS reserved_quantity NUMERIC(12,2) NOT NULL DEFAULT 0.00;

ALTER TABLE public.stock_balances
    ALTER COLUMN min_reorder_level DROP DEFAULT;

DO $$ BEGIN
    ALTER TABLE public.stock_balances
        ADD CONSTRAINT chk_stock_balances_non_negative
        CHECK (quantity_on_hand >= 0 AND reserved_quantity >= 0);
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Link material_requisitions to destination location if needed
ALTER TABLE public.material_requisitions
    ADD COLUMN IF NOT EXISTS target_location_id UUID REFERENCES public.stock_locations(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS approved_by_name VARCHAR(150);

-- Link stock_transfers to requisitions & receipt sign-off
ALTER TABLE public.stock_transfers
    ADD COLUMN IF NOT EXISTS requisition_id UUID REFERENCES public.material_requisitions(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS dispatched_by_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS received_by_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE public.transfer_items
    ADD COLUMN IF NOT EXISTS batch_number VARCHAR(80);

-- ------------------------------------------------------------------------------
-- 2. IMMUTABLE STOCK MOVEMENTS LEDGER (`stock_movements`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    transaction_number VARCHAR(60) NOT NULL UNIQUE,
    movement_date DATE NOT NULL DEFAULT CURRENT_DATE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
    transaction_type VARCHAR(50) NOT NULL CHECK (
        transaction_type IN (
            'opening_stock',
            'purchase_receipt',
            'transfer_out',
            'transfer_in',
            'issue_to_site',
            'issue_to_workshop',
            'issue_to_employee',
            'consumption',
            'return_to_store',
            'scrap_wastage',
            'adjustment_in',
            'adjustment_out'
        )
    ),
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('in', 'out')),
    quantity NUMERIC(12,2) NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (unit_cost >= 0),
    total_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE RESTRICT,
    source_location_id UUID REFERENCES public.stock_locations(id) ON DELETE SET NULL,
    destination_location_id UUID REFERENCES public.stock_locations(id) ON DELETE SET NULL,
    running_balance NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (running_balance >= 0),
    reference_type VARCHAR(50),
    reference_id UUID,
    reference_number VARCHAR(100),
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    employee_id UUID,
    batch_number VARCHAR(80),
    expiry_date DATE,
    remarks TEXT,
    approved_by VARCHAR(150),
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_by_name VARCHAR(150) NOT NULL DEFAULT 'System User',
    idempotency_key VARCHAR(150) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_item_date ON public.stock_movements(item_id, movement_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_location ON public.stock_movements(location_id, movement_date DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_type ON public.stock_movements(transaction_type);
CREATE INDEX IF NOT EXISTS idx_stock_movements_work ON public.stock_movements(work_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_branch ON public.stock_movements(branch_id);

-- Enforce immutability of posted stock movements
CREATE OR REPLACE FUNCTION public.prevent_stock_movement_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Stock ledger entries are immutable and cannot be modified or deleted. Create a reversing adjustment instead.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_stock_movements ON public.stock_movements;
CREATE TRIGGER trg_immutable_stock_movements
    BEFORE UPDATE OR DELETE ON public.stock_movements
    FOR EACH ROW EXECUTE FUNCTION public.prevent_stock_movement_mutation();

-- ------------------------------------------------------------------------------
-- 3. STOCK ADJUSTMENTS (`stock_adjustments` & `stock_adjustment_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.stock_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    adjustment_number VARCHAR(60) NOT NULL UNIQUE,
    adjustment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE RESTRICT,
    adjustment_type VARCHAR(40) NOT NULL CHECK (
        adjustment_type IN ('physical_count', 'excess', 'shortage', 'damaged', 'expired', 'missing', 'correction')
    ),
    reason TEXT NOT NULL,
    supporting_evidence TEXT,
    requires_approval BOOLEAN NOT NULL DEFAULT true,
    status VARCHAR(30) NOT NULL DEFAULT 'pending_approval' CHECK (
        status IN ('draft', 'pending_approval', 'approved', 'rejected')
    ),
    total_variance_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    requested_by VARCHAR(150) NOT NULL,
    requested_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_by VARCHAR(150),
    approved_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_adjustments_status ON public.stock_adjustments(status);
CREATE INDEX IF NOT EXISTS idx_stock_adjustments_location ON public.stock_adjustments(location_id);

CREATE TABLE IF NOT EXISTS public.stock_adjustment_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    adjustment_id UUID NOT NULL REFERENCES public.stock_adjustments(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
    system_quantity NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    actual_quantity NUMERIC(12,2) NOT NULL CHECK (actual_quantity >= 0),
    difference_quantity NUMERIC(12,2) NOT NULL,
    unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (unit_cost >= 0),
    variance_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    remarks TEXT
);

CREATE INDEX IF NOT EXISTS idx_stock_adj_items_adj ON public.stock_adjustment_items(adjustment_id);

-- ------------------------------------------------------------------------------
-- 4. PURCHASE REQUISITIONS (`purchase_requisitions` & `purchase_requisition_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.purchase_requisitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    pr_number VARCHAR(60) NOT NULL UNIQUE,
    requisition_date DATE NOT NULL DEFAULT CURRENT_DATE,
    required_by_date DATE,
    location_id UUID REFERENCES public.stock_locations(id) ON DELETE SET NULL,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'urgent', 'critical')),
    source VARCHAR(30) NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'low_stock_alert', 'site_requisition')),
    status VARCHAR(30) NOT NULL DEFAULT 'pending_approval' CHECK (
        status IN ('draft', 'pending_approval', 'approved', 'converted_to_po', 'rejected', 'cancelled')
    ),
    estimated_total NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    requested_by VARCHAR(150) NOT NULL,
    approved_by VARCHAR(150),
    approved_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pr_status ON public.purchase_requisitions(status);

CREATE TABLE IF NOT EXISTS public.purchase_requisition_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pr_id UUID NOT NULL REFERENCES public.purchase_requisitions(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
    preferred_vendor_id UUID REFERENCES public.vendors(id) ON DELETE SET NULL,
    requested_qty NUMERIC(12,2) NOT NULL CHECK (requested_qty > 0),
    approved_qty NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (approved_qty >= 0),
    ordered_qty NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (ordered_qty >= 0),
    estimated_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (estimated_rate >= 0),
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_pr_items_pr ON public.purchase_requisition_items(pr_id);
CREATE INDEX IF NOT EXISTS idx_pr_items_item ON public.purchase_requisition_items(item_id);

-- ------------------------------------------------------------------------------
-- 5. PURCHASE ORDERS (`purchase_orders` & `purchase_order_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    po_number VARCHAR(60) NOT NULL UNIQUE,
    pr_id UUID REFERENCES public.purchase_requisitions(id) ON DELETE SET NULL,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    destination_location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE RESTRICT,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    order_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_delivery_date DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'pending_approval' CHECK (
        status IN ('draft', 'pending_approval', 'approved', 'partially_received', 'received', 'cancelled')
    ),
    subtotal_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    gst_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    delivery_charges NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    payment_terms TEXT,
    notes TEXT,
    created_by VARCHAR(150) NOT NULL DEFAULT 'System User',
    approved_by VARCHAR(150),
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_po_status ON public.purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_po_vendor ON public.purchase_orders(vendor_id);

CREATE TABLE IF NOT EXISTS public.purchase_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
    ordered_qty NUMERIC(12,2) NOT NULL CHECK (ordered_qty > 0),
    received_qty NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (received_qty >= 0),
    unit_rate NUMERIC(12,2) NOT NULL CHECK (unit_rate >= 0),
    gst_pct NUMERIC(5,2) NOT NULL DEFAULT 18.00,
    gst_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    line_total NUMERIC(14,2) NOT NULL DEFAULT 0.00
);

CREATE INDEX IF NOT EXISTS idx_po_items_po ON public.purchase_order_items(po_id);
CREATE INDEX IF NOT EXISTS idx_po_items_item ON public.purchase_order_items(item_id);

-- ------------------------------------------------------------------------------
-- 6. GOODS RECEIPTS / STOCK INWARD (`goods_receipts` & `goods_receipt_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.goods_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    grn_number VARCHAR(60) NOT NULL UNIQUE,
    receipt_type VARCHAR(30) NOT NULL DEFAULT 'purchase_receipt' CHECK (
        receipt_type IN ('opening_stock', 'purchase_receipt', 'direct_inward')
    ),
    received_date DATE NOT NULL DEFAULT CURRENT_DATE,
    po_id UUID REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
    vendor_id UUID REFERENCES public.vendors(id) ON DELETE SET NULL,
    destination_location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE RESTRICT,
    supplier_invoice_number VARCHAR(80),
    supplier_invoice_date DATE,
    supporting_document_ref TEXT,
    subtotal_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    gst_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'pending_approval' CHECK (
        status IN ('draft', 'pending_approval', 'posted', 'rejected')
    ),
    received_by VARCHAR(150) NOT NULL,
    approved_by VARCHAR(150),
    posted_at TIMESTAMPTZ,
    remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grn_status ON public.goods_receipts(status);
CREATE INDEX IF NOT EXISTS idx_grn_po ON public.goods_receipts(po_id);

CREATE TABLE IF NOT EXISTS public.goods_receipt_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    grn_id UUID NOT NULL REFERENCES public.goods_receipts(id) ON DELETE CASCADE,
    po_item_id UUID REFERENCES public.purchase_order_items(id) ON DELETE SET NULL,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
    received_qty NUMERIC(12,2) NOT NULL CHECK (received_qty > 0),
    accepted_qty NUMERIC(12,2) NOT NULL CHECK (accepted_qty >= 0),
    rejected_qty NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (rejected_qty >= 0),
    unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
    gst_pct NUMERIC(5,2) NOT NULL DEFAULT 18.00,
    batch_number VARCHAR(80),
    expiry_date DATE,
    line_total NUMERIC(14,2) NOT NULL DEFAULT 0.00
);

CREATE INDEX IF NOT EXISTS idx_grn_items_grn ON public.goods_receipt_items(grn_id);
CREATE INDEX IF NOT EXISTS idx_grn_items_item ON public.goods_receipt_items(item_id);

-- ------------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (BRANCH-SCOPED & ROLE-AWARE)
-- ------------------------------------------------------------------------------

ALTER TABLE public.stock_balances ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public access to stock_balances" ON public.stock_balances;
DROP POLICY IF EXISTS "Authenticated access to stock_balances" ON public.stock_balances;
CREATE POLICY "Authenticated access to stock_balances"
    ON public.stock_balances FOR ALL TO authenticated
    USING (true) WITH CHECK (true);

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Branch read access to stock_movements" ON public.stock_movements;
CREATE POLICY "Branch read access to stock_movements"
    ON public.stock_movements FOR SELECT TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Branch insert access to stock_movements" ON public.stock_movements;
CREATE POLICY "Branch insert access to stock_movements"
    ON public.stock_movements FOR INSERT TO authenticated
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

ALTER TABLE public.stock_adjustments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Branch access to stock_adjustments" ON public.stock_adjustments;
CREATE POLICY "Branch access to stock_adjustments"
    ON public.stock_adjustments FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

ALTER TABLE public.stock_adjustment_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated access to stock_adjustment_items" ON public.stock_adjustment_items;
CREATE POLICY "Authenticated access to stock_adjustment_items"
    ON public.stock_adjustment_items FOR ALL TO authenticated
    USING (true) WITH CHECK (true);

ALTER TABLE public.purchase_requisitions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Branch access to purchase_requisitions" ON public.purchase_requisitions;
CREATE POLICY "Branch access to purchase_requisitions"
    ON public.purchase_requisitions FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

ALTER TABLE public.purchase_requisition_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated access to purchase_requisition_items" ON public.purchase_requisition_items;
CREATE POLICY "Authenticated access to purchase_requisition_items"
    ON public.purchase_requisition_items FOR ALL TO authenticated
    USING (true) WITH CHECK (true);

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Branch access to purchase_orders" ON public.purchase_orders;
CREATE POLICY "Branch access to purchase_orders"
    ON public.purchase_orders FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated access to purchase_order_items" ON public.purchase_order_items;
CREATE POLICY "Authenticated access to purchase_order_items"
    ON public.purchase_order_items FOR ALL TO authenticated
    USING (true) WITH CHECK (true);

ALTER TABLE public.goods_receipts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Branch access to goods_receipts" ON public.goods_receipts;
CREATE POLICY "Branch access to goods_receipts"
    ON public.goods_receipts FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

ALTER TABLE public.goods_receipt_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated access to goods_receipt_items" ON public.goods_receipt_items;
CREATE POLICY "Authenticated access to goods_receipt_items"
    ON public.goods_receipt_items FOR ALL TO authenticated
    USING (true) WITH CHECK (true);

-- ------------------------------------------------------------------------------
-- 8. ATOMIC STOCK POSTING ENGINE (RPC FUNCTIONS)
-- Valuation Method: Weighted Average Cost (at Purchase Rate, never mixing Selling Rate)
-- ------------------------------------------------------------------------------

-- Internal atomic stock balance update + ledger insertion helper
CREATE OR REPLACE FUNCTION public._apply_stock_movement(
    p_branch_id UUID,
    p_movement_date DATE,
    p_item_id UUID,
    p_location_id UUID,
    p_transaction_type TEXT,
    p_direction TEXT,
    p_quantity NUMERIC,
    p_unit_cost NUMERIC,
    p_source_location_id UUID DEFAULT NULL,
    p_destination_location_id UUID DEFAULT NULL,
    p_reference_type TEXT DEFAULT NULL,
    p_reference_id UUID DEFAULT NULL,
    p_reference_number TEXT DEFAULT NULL,
    p_work_id UUID DEFAULT NULL,
    p_employee_id UUID DEFAULT NULL,
    p_batch_number TEXT DEFAULT NULL,
    p_expiry_date DATE DEFAULT NULL,
    p_remarks TEXT DEFAULT NULL,
    p_approved_by TEXT DEFAULT NULL,
    p_created_by_name TEXT DEFAULT 'System User',
    p_idempotency_key TEXT DEFAULT NULL
)
RETURNS public.stock_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_existing_mov public.stock_movements;
    v_balance public.stock_balances;
    v_item public.inventory_items;
    v_new_qty NUMERIC(12,2);
    v_available NUMERIC(12,2);
    v_tx_no VARCHAR(60);
    v_inserted public.stock_movements;
    v_effective_unit_cost NUMERIC(12,2);
BEGIN
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RAISE EXCEPTION 'Stock movement quantity must be greater than zero.';
    END IF;

    IF p_idempotency_key IS NOT NULL THEN
        SELECT * INTO v_existing_mov
        FROM public.stock_movements
        WHERE idempotency_key = p_idempotency_key;
        IF FOUND THEN
            RAISE EXCEPTION 'Duplicate stock posting blocked (idempotency key: %).', p_idempotency_key;
        END IF;
    END IF;

    SELECT * INTO v_item FROM public.inventory_items WHERE id = p_item_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inventory item % not found.', p_item_id;
    END IF;

    v_effective_unit_cost := COALESCE(NULLIF(p_unit_cost, 0), v_item.purchase_rate, 0);

    -- Lock or initialize stock_balances row atomically
    SELECT * INTO v_balance
    FROM public.stock_balances
    WHERE item_id = p_item_id AND location_id = p_location_id
    FOR UPDATE;

    IF NOT FOUND THEN
        IF p_direction = 'out' THEN
            RAISE EXCEPTION 'Insufficient stock: item "%" (%) has 0 units at selected location.', v_item.name, v_item.item_code;
        END IF;

        INSERT INTO public.stock_balances (
            item_id, location_id, quantity_on_hand, reserved_quantity, min_reorder_level, updated_at
        ) VALUES (
            p_item_id, p_location_id, 0, 0, NULL, NOW()
        )
        RETURNING * INTO v_balance;
    END IF;

    IF p_direction = 'in' THEN
        v_new_qty := v_balance.quantity_on_hand + p_quantity;
    ELSE
        -- Prevent negative stock & prevent issuing reserved stock except on physical adjustment
        IF p_transaction_type = 'adjustment_out' THEN
            v_available := v_balance.quantity_on_hand;
        ELSE
            v_available := v_balance.quantity_on_hand - COALESCE(v_balance.reserved_quantity, 0);
        END IF;

        IF v_available < p_quantity THEN
            RAISE EXCEPTION 'Insufficient available stock for "%" (%): available %, requested %.',
                v_item.name, v_item.item_code, v_available, p_quantity;
        END IF;
        v_new_qty := v_balance.quantity_on_hand - p_quantity;
    END IF;

    UPDATE public.stock_balances
    SET quantity_on_hand = v_new_qty,
        updated_at = NOW()
    WHERE id = v_balance.id;

    v_tx_no := 'MOV-' || TO_CHAR(NOW(), 'YYYYMMDDHH24MISS') || '-' || SUBSTRING(gen_random_uuid()::TEXT, 1, 5);

    INSERT INTO public.stock_movements (
        branch_id,
        transaction_number,
        movement_date,
        item_id,
        transaction_type,
        direction,
        quantity,
        unit_cost,
        total_value,
        location_id,
        source_location_id,
        destination_location_id,
        running_balance,
        reference_type,
        reference_id,
        reference_number,
        work_id,
        employee_id,
        batch_number,
        expiry_date,
        remarks,
        approved_by,
        created_by_name,
        idempotency_key
    ) VALUES (
        COALESCE(p_branch_id, v_item.branch_id),
        v_tx_no,
        COALESCE(p_movement_date, CURRENT_DATE),
        p_item_id,
        p_transaction_type,
        p_direction,
        p_quantity,
        v_effective_unit_cost,
        ROUND(p_quantity * v_effective_unit_cost, 2),
        p_location_id,
        p_source_location_id,
        p_destination_location_id,
        v_new_qty,
        p_reference_type,
        p_reference_id,
        p_reference_number,
        p_work_id,
        p_employee_id,
        p_batch_number,
        p_expiry_date,
        p_remarks,
        p_approved_by,
        COALESCE(NULLIF(p_created_by_name, ''), 'System User'),
        p_idempotency_key
    )
    RETURNING * INTO v_inserted;

    RETURN v_inserted;
END;
$$;

-- RPC 1: Post / Approve Goods Receipt (GRN, Opening Stock, Direct Purchase Receipt)
CREATE OR REPLACE FUNCTION public.post_goods_receipt(
    p_grn_id UUID,
    p_approved_by TEXT DEFAULT 'Storekeeper / Manager'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_grn public.goods_receipts;
    v_line public.goods_receipt_items;
    v_item public.inventory_items;
    v_mov_type VARCHAR(50);
    v_existing_qty NUMERIC(12,2);
    v_new_wac NUMERIC(12,2);
    v_all_received BOOLEAN;
BEGIN
    SELECT * INTO v_grn
    FROM public.goods_receipts
    WHERE id = p_grn_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Goods Receipt % not found.', p_grn_id;
    END IF;

    IF v_grn.status = 'posted' THEN
        RAISE EXCEPTION 'Goods Receipt % has already been posted. Duplicate posting blocked.', v_grn.grn_number;
    END IF;

    IF v_grn.status = 'rejected' THEN
        RAISE EXCEPTION 'Rejected Goods Receipt % cannot be posted.', v_grn.grn_number;
    END IF;

    v_mov_type := CASE
        WHEN v_grn.receipt_type = 'opening_stock' THEN 'opening_stock'
        ELSE 'purchase_receipt'
    END;

    FOR v_line IN
        SELECT * FROM public.goods_receipt_items WHERE grn_id = p_grn_id
    LOOP
        IF v_line.accepted_qty > 0 THEN
            -- Compute Weighted Average Cost before incrementing balance
            SELECT * INTO v_item FROM public.inventory_items WHERE id = v_line.item_id FOR UPDATE;
            SELECT COALESCE(SUM(quantity_on_hand), 0) INTO v_existing_qty
            FROM public.stock_balances WHERE item_id = v_line.item_id;

            IF v_line.unit_cost > 0 THEN
                IF (v_existing_qty + v_line.accepted_qty) > 0 THEN
                    v_new_wac := ROUND(
                        ((v_existing_qty * COALESCE(v_item.purchase_rate, v_line.unit_cost)) + (v_line.accepted_qty * v_line.unit_cost))
                        / (v_existing_qty + v_line.accepted_qty),
                        2
                    );
                ELSE
                    v_new_wac := v_line.unit_cost;
                END IF;
                UPDATE public.inventory_items
                SET purchase_rate = v_new_wac,
                    updated_at = NOW()
                WHERE id = v_line.item_id;
            END IF;

            PERFORM public._apply_stock_movement(
                v_grn.branch_id,
                v_grn.received_date,
                v_line.item_id,
                v_grn.destination_location_id,
                v_mov_type,
                'in',
                v_line.accepted_qty,
                v_line.unit_cost,
                NULL,
                v_grn.destination_location_id,
                'goods_receipt',
                v_grn.id,
                v_grn.grn_number,
                NULL,
                NULL,
                v_line.batch_number,
                v_line.expiry_date,
                COALESCE(v_grn.remarks, 'GRN Stock Receipt'),
                p_approved_by,
                v_grn.received_by,
                'GRN:' || v_grn.id::TEXT || ':' || v_line.id::TEXT
            );

            IF v_line.po_item_id IS NOT NULL THEN
                UPDATE public.purchase_order_items
                SET received_qty = received_qty + v_line.accepted_qty
                WHERE id = v_line.po_item_id;
            END IF;
        END IF;
    END LOOP;

    UPDATE public.goods_receipts
    SET status = 'posted',
        approved_by = COALESCE(p_approved_by, approved_by, 'Manager'),
        posted_at = NOW(),
        updated_at = NOW()
    WHERE id = p_grn_id;

    IF v_grn.po_id IS NOT NULL THEN
        SELECT NOT EXISTS (
            SELECT 1 FROM public.purchase_order_items
            WHERE po_id = v_grn.po_id AND received_qty < ordered_qty
        ) INTO v_all_received;

        UPDATE public.purchase_orders
        SET status = CASE WHEN v_all_received THEN 'received' ELSE 'partially_received' END,
            updated_at = NOW()
        WHERE id = v_grn.po_id AND status NOT IN ('cancelled');
    END IF;

    INSERT INTO public.audit_logs (
        branch_id, entity_name, entity_id, action, new_data, performer_name
    ) VALUES (
        v_grn.branch_id, 'goods_receipts', v_grn.id, 'APPROVAL',
        jsonb_build_object('grn_number', v_grn.grn_number, 'total_amount', v_grn.total_amount),
        COALESCE(p_approved_by, 'Manager')
    );

    RETURN TRUE;
END;
$$;

-- RPC 2: Atomic Stock Outward (Issue to Site/Workshop/Employee, Consumption, Return, Scrap)
CREATE OR REPLACE FUNCTION public.post_stock_outward(
    p_branch_id UUID,
    p_movement_date DATE,
    p_transaction_type TEXT,
    p_item_id UUID,
    p_source_location_id UUID,
    p_quantity NUMERIC,
    p_work_id UUID DEFAULT NULL,
    p_destination_location_id UUID DEFAULT NULL,
    p_employee_id UUID DEFAULT NULL,
    p_reference_number TEXT DEFAULT NULL,
    p_remarks TEXT DEFAULT NULL,
    p_approved_by TEXT DEFAULT NULL,
    p_created_by_name TEXT DEFAULT 'Storekeeper',
    p_idempotency_key TEXT DEFAULT NULL
)
RETURNS public.stock_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_item public.inventory_items;
    v_mov public.stock_movements;
BEGIN
    IF p_transaction_type NOT IN (
        'issue_to_site', 'issue_to_workshop', 'issue_to_employee',
        'consumption', 'return_to_store', 'scrap_wastage'
    ) THEN
        RAISE EXCEPTION 'Invalid outward transaction type: %', p_transaction_type;
    END IF;

    SELECT * INTO v_item FROM public.inventory_items WHERE id = p_item_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inventory item % not found.', p_item_id;
    END IF;

    IF p_transaction_type = 'return_to_store' THEN
        -- If source_location_id is provided AND differs from destination_location_id, deduct from site source first
        IF p_source_location_id IS NOT NULL AND p_destination_location_id IS NOT NULL AND p_source_location_id <> p_destination_location_id THEN
            PERFORM public._apply_stock_movement(
                p_branch_id,
                p_movement_date,
                p_item_id,
                p_source_location_id,
                'transfer_out',
                'out',
                p_quantity,
                v_item.purchase_rate,
                p_source_location_id,
                p_destination_location_id,
                'material_return',
                NULL,
                p_reference_number,
                p_work_id,
                p_employee_id,
                NULL,
                NULL,
                COALESCE(p_remarks, 'Material returned from site'),
                p_approved_by,
                p_created_by_name,
                CASE WHEN p_idempotency_key IS NOT NULL THEN p_idempotency_key || ':OUT' ELSE NULL END
            );
        END IF;

        v_mov := public._apply_stock_movement(
            p_branch_id,
            p_movement_date,
            p_item_id,
            COALESCE(p_destination_location_id, p_source_location_id),
            'return_to_store',
            'in',
            p_quantity,
            v_item.purchase_rate,
            p_source_location_id,
            COALESCE(p_destination_location_id, p_source_location_id),
            'material_return',
            NULL,
            p_reference_number,
            p_work_id,
            p_employee_id,
            NULL,
            NULL,
            COALESCE(p_remarks, 'Returned unused material to store'),
            p_approved_by,
            p_created_by_name,
            CASE WHEN p_idempotency_key IS NOT NULL THEN p_idempotency_key || ':IN' ELSE NULL END
        );
        RETURN v_mov;
    END IF;

    -- Outbound deduction from source_location_id
    v_mov := public._apply_stock_movement(
        p_branch_id,
        p_movement_date,
        p_item_id,
        p_source_location_id,
        p_transaction_type,
        'out',
        p_quantity,
        v_item.purchase_rate,
        p_source_location_id,
        p_destination_location_id,
        CASE WHEN p_work_id IS NOT NULL THEN 'work' ELSE 'outward' END,
        p_work_id,
        p_reference_number,
        p_work_id,
        p_employee_id,
        NULL,
        NULL,
        p_remarks,
        p_approved_by,
        p_created_by_name,
        p_idempotency_key
    );

    -- If issuing between tracked stock locations (e.g., godown -> site store / workshop), credit destination stock
    IF p_transaction_type IN ('issue_to_site', 'issue_to_workshop')
       AND p_destination_location_id IS NOT NULL
       AND p_destination_location_id <> p_source_location_id THEN
        PERFORM public._apply_stock_movement(
            p_branch_id,
            p_movement_date,
            p_item_id,
            p_destination_location_id,
            'transfer_in',
            'in',
            p_quantity,
            v_item.purchase_rate,
            p_source_location_id,
            p_destination_location_id,
            'issue_receipt',
            v_mov.id,
            p_reference_number,
            p_work_id,
            p_employee_id,
            NULL,
            NULL,
            COALESCE(p_remarks, 'Received via material issue'),
            p_approved_by,
            p_created_by_name,
            CASE WHEN p_idempotency_key IS NOT NULL THEN p_idempotency_key || ':DEST_IN' ELSE NULL END
        );
    END IF;

    RETURN v_mov;
END;
$$;

-- RPC 3: Upgraded Atomic Stock Transfer Execution (Writes Immutable Ledger Entries)
DROP FUNCTION IF EXISTS public.execute_stock_transfer(UUID);
CREATE OR REPLACE FUNCTION public.execute_stock_transfer(
    p_transfer_id UUID,
    p_received_by TEXT DEFAULT 'Site Receiver'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_transfer public.stock_transfers;
    v_titem RECORD;
    v_item public.inventory_items;
    v_sender TEXT;
BEGIN
    SELECT * INTO v_transfer
    FROM public.stock_transfers
    WHERE id = p_transfer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock transfer % not found.', p_transfer_id;
    END IF;

    IF v_transfer.status = 'received_at_site' THEN
        RAISE EXCEPTION 'Stock transfer % has already been received. Duplicate transfer blocked.', v_transfer.transfer_number;
    END IF;

    IF v_transfer.status = 'cancelled' THEN
        RAISE EXCEPTION 'Cancelled stock transfer % cannot be executed.', v_transfer.transfer_number;
    END IF;

    v_sender := COALESCE(v_transfer.dispatched_by_name, 'Storekeeper');

    FOR v_titem IN
        SELECT * FROM public.transfer_items WHERE transfer_id = p_transfer_id
    LOOP
        SELECT * INTO v_item FROM public.inventory_items WHERE id = v_titem.item_id;

        PERFORM public._apply_stock_movement(
            v_transfer.branch_id,
            v_transfer.transfer_date,
            v_titem.item_id,
            v_transfer.source_location_id,
            'transfer_out',
            'out',
            v_titem.quantity,
            COALESCE(v_titem.unit_cost, v_item.purchase_rate, 0),
            v_transfer.source_location_id,
            v_transfer.destination_location_id,
            'stock_transfer',
            v_transfer.id,
            v_transfer.transfer_number,
            v_transfer.work_id,
            NULL,
            v_titem.batch_number,
            NULL,
            COALESCE(v_transfer.notes, 'Inter-location stock transfer dispatch'),
            p_received_by,
            v_sender,
            'TRF_OUT:' || v_transfer.id::TEXT || ':' || v_titem.id::TEXT
        );

        PERFORM public._apply_stock_movement(
            v_transfer.branch_id,
            CURRENT_DATE,
            v_titem.item_id,
            v_transfer.destination_location_id,
            'transfer_in',
            'in',
            v_titem.quantity,
            COALESCE(v_titem.unit_cost, v_item.purchase_rate, 0),
            v_transfer.source_location_id,
            v_transfer.destination_location_id,
            'stock_transfer',
            v_transfer.id,
            v_transfer.transfer_number,
            v_transfer.work_id,
            NULL,
            v_titem.batch_number,
            NULL,
            COALESCE(v_transfer.notes, 'Inter-location stock transfer receipt'),
            p_received_by,
            COALESCE(p_received_by, 'Site Receiver'),
            'TRF_IN:' || v_transfer.id::TEXT || ':' || v_titem.id::TEXT
        );
    END LOOP;

    UPDATE public.stock_transfers
    SET status = 'received_at_site',
        received_by_name = COALESCE(p_received_by, 'Site Receiver'),
        received_at = NOW(),
        updated_at = NOW()
    WHERE id = p_transfer_id;

    RETURN TRUE;
END;
$$;

-- RPC 4: Approve or Reject Stock Adjustment (Manager / Owner Approval Enforced)
CREATE OR REPLACE FUNCTION public.approve_stock_adjustment(
    p_adjustment_id UUID,
    p_approve BOOLEAN,
    p_approver_name TEXT DEFAULT 'Manager / Owner',
    p_rejection_reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_adj public.stock_adjustments;
    v_line public.stock_adjustment_items;
    v_bal_qty NUMERIC(12,2);
    v_diff NUMERIC(12,2);
    v_caller_role TEXT;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        SELECT role::TEXT INTO v_caller_role
        FROM public.profiles
        WHERE user_id = auth.uid() AND is_active = true
        LIMIT 1;

        IF v_caller_role IS NULL OR v_caller_role NOT IN ('owner_superadmin', 'superadmin', 'owner', 'manager') THEN
            RAISE EXCEPTION 'Unauthorized: Stock adjustments require Manager or Owner approval (current role: %).', COALESCE(v_caller_role, 'unknown');
        END IF;
    END IF;

    SELECT * INTO v_adj
    FROM public.stock_adjustments
    WHERE id = p_adjustment_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock adjustment % not found.', p_adjustment_id;
    END IF;

    IF v_adj.status IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'Stock adjustment % has already been finalized (%).', v_adj.adjustment_number, v_adj.status;
    END IF;

    IF NOT p_approve THEN
        UPDATE public.stock_adjustments
        SET status = 'rejected',
            approved_by = p_approver_name,
            approved_by_id = (SELECT id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1),
            approved_at = NOW(),
            rejection_reason = p_rejection_reason,
            updated_at = NOW()
        WHERE id = p_adjustment_id;

        INSERT INTO public.audit_logs (
            branch_id, entity_name, entity_id, action, new_data, performer_name
        ) VALUES (
            v_adj.branch_id, 'stock_adjustments', v_adj.id, 'UPDATE',
            jsonb_build_object('status', 'rejected', 'reason', p_rejection_reason),
            COALESCE(p_approver_name, 'Manager')
        );
        RETURN TRUE;
    END IF;

    FOR v_line IN
        SELECT * FROM public.stock_adjustment_items WHERE adjustment_id = p_adjustment_id
    LOOP
        SELECT COALESCE(quantity_on_hand, 0) INTO v_bal_qty
        FROM public.stock_balances
        WHERE item_id = v_line.item_id AND location_id = v_adj.location_id;

        v_bal_qty := COALESCE(v_bal_qty, 0);
        v_diff := v_line.actual_quantity - v_bal_qty;

        IF v_diff > 0 THEN
            PERFORM public._apply_stock_movement(
                v_adj.branch_id,
                v_adj.adjustment_date,
                v_line.item_id,
                v_adj.location_id,
                'adjustment_in',
                'in',
                v_diff,
                v_line.unit_cost,
                NULL,
                v_adj.location_id,
                'stock_adjustment',
                v_adj.id,
                v_adj.adjustment_number,
                NULL,
                NULL,
                NULL,
                NULL,
                v_adj.reason || COALESCE(' - ' || v_line.remarks, ''),
                p_approver_name,
                v_adj.requested_by,
                'ADJ:' || v_adj.id::TEXT || ':' || v_line.id::TEXT
            );
        ELSIF v_diff < 0 THEN
            PERFORM public._apply_stock_movement(
                v_adj.branch_id,
                v_adj.adjustment_date,
                v_line.item_id,
                v_adj.location_id,
                'adjustment_out',
                'out',
                ABS(v_diff),
                v_line.unit_cost,
                v_adj.location_id,
                NULL,
                'stock_adjustment',
                v_adj.id,
                v_adj.adjustment_number,
                NULL,
                NULL,
                NULL,
                NULL,
                v_adj.reason || COALESCE(' - ' || v_line.remarks, ''),
                p_approver_name,
                v_adj.requested_by,
                'ADJ:' || v_adj.id::TEXT || ':' || v_line.id::TEXT
            );
        END IF;
    END LOOP;

    UPDATE public.stock_adjustments
    SET status = 'approved',
        approved_by = p_approver_name,
        approved_by_id = (SELECT id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1),
        approved_at = NOW(),
        updated_at = NOW()
    WHERE id = p_adjustment_id;

    INSERT INTO public.audit_logs (
        branch_id, entity_name, entity_id, action, new_data, performer_name
    ) VALUES (
        v_adj.branch_id, 'stock_adjustments', v_adj.id, 'APPROVAL',
        jsonb_build_object('adjustment_number', v_adj.adjustment_number, 'variance_value', v_adj.total_variance_value),
        COALESCE(p_approver_name, 'Manager')
    );

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public._apply_stock_movement(UUID, DATE, UUID, UUID, TEXT, TEXT, NUMERIC, NUMERIC, UUID, UUID, TEXT, UUID, TEXT, UUID, UUID, TEXT, DATE, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.post_goods_receipt(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.post_stock_outward(UUID, DATE, TEXT, UUID, UUID, NUMERIC, UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_stock_transfer(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_stock_adjustment(UUID, BOOLEAN, TEXT, TEXT) TO authenticated;

COMMIT;
