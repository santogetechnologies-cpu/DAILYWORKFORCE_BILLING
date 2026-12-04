-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000004_phase4_inventory_tools.sql
-- Phase 4: Multi-Location Stock, Requisitions, Store-to-Site Transfers,
--          Returns, Site Reconciliation & Tool / Equipment Register
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR INVENTORY, LOCATIONS & TOOLS
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE location_type AS ENUM (
        'main_godown',
        'site_store',
        'workshop',
        'van_stock',
        'customer_supplied'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE item_category AS ENUM (
        'pipes_fittings',
        'electrical_wiring',
        'lumber_wood',
        'paints_chemicals',
        'sanitary_fixtures',
        'tiles_flooring',
        'hardware_fasteners',
        'precious_metals',
        'fabrics_trims',
        'safety_ppe',
        'consumables'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE transfer_status AS ENUM (
        'draft',
        'dispatched',
        'received_at_site',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE tool_condition AS ENUM (
        'brand_new',
        'good',
        'fair',
        'needs_repair',
        'damaged',
        'lost'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. STOCK LOCATIONS (`stock_locations`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.stock_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    location_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    location_type location_type NOT NULL DEFAULT 'main_godown',
    work_id UUID REFERENCES public.works(id) ON DELETE CASCADE, -- Linked if type is site_store
    address TEXT,
    contact_person VARCHAR(150),
    contact_phone VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_loc_type ON public.stock_locations(location_type);
CREATE INDEX IF NOT EXISTS idx_stock_loc_work ON public.stock_locations(work_id);

-- ------------------------------------------------------------------------------
-- 3. INVENTORY ITEMS & STOCK BALANCES (`inventory_items`, `stock_balances`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    item_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category item_category NOT NULL,
    uom VARCHAR(20) NOT NULL DEFAULT 'Nos', -- 'Nos', 'Rft', 'SqFt', 'Ltr', 'Kg', 'Bags'
    purchase_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    selling_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    gst_rate_pct NUMERIC(5,2) DEFAULT 18.00,
    hsn_code VARCHAR(50),
    standard_wastage_pct NUMERIC(5,2) DEFAULT 5.00,
    is_billable BOOLEAN DEFAULT true,
    has_batch_tracking BOOLEAN DEFAULT false,
    primary_vendor_name VARCHAR(255),
    notes TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_items_cat ON public.inventory_items(category);
CREATE INDEX IF NOT EXISTS idx_inv_items_code ON public.inventory_items(item_code);

CREATE TABLE IF NOT EXISTS public.stock_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE CASCADE,
    quantity_on_hand NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (quantity_on_hand >= 0),
    min_reorder_level NUMERIC(12,2) DEFAULT 10.00,
    last_counted_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(item_id, location_id)
);

CREATE INDEX IF NOT EXISTS idx_stock_bal_item ON public.stock_balances(item_id);
CREATE INDEX IF NOT EXISTS idx_stock_bal_loc ON public.stock_balances(location_id);

-- ------------------------------------------------------------------------------
-- 4. MATERIAL REQUISITIONS (`material_requisitions`, `requisition_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.material_requisitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    requisition_number VARCHAR(100) NOT NULL UNIQUE,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    stage_id UUID REFERENCES public.work_stages(id) ON DELETE SET NULL,
    request_date DATE NOT NULL DEFAULT CURRENT_DATE,
    required_by_date DATE NOT NULL,
    urgency VARCHAR(50) DEFAULT 'normal', -- 'low', 'normal', 'urgent'
    supervisor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'dispatched', 'fulfilled', 'rejected'
    notes TEXT,
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mat_req_work ON public.material_requisitions(work_id);

CREATE TABLE IF NOT EXISTS public.requisition_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requisition_id UUID NOT NULL REFERENCES public.material_requisitions(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
    quantity_requested NUMERIC(12,2) NOT NULL CHECK (quantity_requested > 0),
    quantity_approved NUMERIC(12,2) DEFAULT 0.00,
    quantity_dispatched NUMERIC(12,2) DEFAULT 0.00,
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_req_items_req ON public.requisition_items(requisition_id);

-- ------------------------------------------------------------------------------
-- 5. STOCK TRANSFERS & RETURNS (`stock_transfers`, `transfer_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.stock_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    transfer_number VARCHAR(100) NOT NULL UNIQUE,
    source_location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE RESTRICT,
    destination_location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE RESTRICT,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL, -- Target project
    transfer_date DATE NOT NULL DEFAULT CURRENT_DATE,
    transfer_type VARCHAR(50) NOT NULL DEFAULT 'store_to_site', -- 'store_to_site', 'site_to_site', 'site_to_store_return'
    vehicle_or_van VARCHAR(100),
    driver_name VARCHAR(150),
    status transfer_status NOT NULL DEFAULT 'dispatched',
    dispatched_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    received_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    received_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transfers_src ON public.stock_transfers(source_location_id);
CREATE INDEX IF NOT EXISTS idx_transfers_dest ON public.stock_transfers(destination_location_id);
CREATE INDEX IF NOT EXISTS idx_transfers_work ON public.stock_transfers(work_id);

CREATE TABLE IF NOT EXISTS public.transfer_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_id UUID NOT NULL REFERENCES public.stock_transfers(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
    quantity NUMERIC(12,2) NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_cost NUMERIC(14,2) GENERATED ALWAYS AS (quantity * unit_cost) STORED
);

CREATE INDEX IF NOT EXISTS idx_transfer_items_tx ON public.transfer_items(transfer_id);

-- ------------------------------------------------------------------------------
-- 6. SITE MATERIAL RECONCILIATIONS (`site_material_reconciliations`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.site_material_reconciliations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
    reconciliation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity_received NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    quantity_consumed NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    quantity_returned NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    quantity_wastage NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    quantity_on_site NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    is_balanced BOOLEAN GENERATED ALWAYS AS (
        ROUND(quantity_received, 2) = ROUND(quantity_consumed + quantity_returned + quantity_wastage + quantity_on_site, 2)
    ) STORED,
    excess_usage_detected BOOLEAN DEFAULT false,
    supervisor_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(work_id, item_id, reconciliation_date)
);

CREATE INDEX IF NOT EXISTS idx_mat_recon_work ON public.site_material_reconciliations(work_id);

-- ------------------------------------------------------------------------------
-- 7. TOOLS & EQUIPMENT REGISTER (`tools`, `tool_assignments`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    tool_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL, -- 'Power Tools', 'Piping Dies', 'Laser Levels', 'Generators', 'Safety Harnesses'
    serial_number VARCHAR(100),
    purchase_date DATE,
    purchase_value NUMERIC(12,2) DEFAULT 0.00,
    daily_rental_rate NUMERIC(12,2) DEFAULT 0.00,
    current_condition tool_condition NOT NULL DEFAULT 'good',
    current_location_id UUID REFERENCES public.stock_locations(id) ON DELETE SET NULL,
    assigned_to_worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
    assigned_to_work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    is_available BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tools_code ON public.tools(tool_code);
CREATE INDEX IF NOT EXISTS idx_tools_available ON public.tools(is_available);

CREATE TABLE IF NOT EXISTS public.tool_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tool_id UUID NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
    worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    issued_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_return_date DATE NOT NULL,
    actual_return_date DATE,
    condition_at_issue tool_condition NOT NULL DEFAULT 'good',
    condition_at_return tool_condition,
    damage_fee_charged NUMERIC(12,2) DEFAULT 0.00,
    rental_cost_charged NUMERIC(12,2) DEFAULT 0.00,
    issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    inspected_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- 'active', 'returned', 'overdue', 'lost'
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tool_assign_tool ON public.tool_assignments(tool_id);
CREATE INDEX IF NOT EXISTS idx_tool_assign_worker ON public.tool_assignments(worker_id);
CREATE INDEX IF NOT EXISTS idx_tool_assign_work ON public.tool_assignments(work_id);

-- ------------------------------------------------------------------------------
-- 8. STORED PROCEDURE: EXECUTE TRANSFER & ADJUST BALANCES
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.execute_stock_transfer(
    p_transfer_id UUID
)
RETURNS VOID AS $$
DECLARE
    v_tx RECORD;
    v_item RECORD;
    v_src_balance NUMERIC;
BEGIN
    SELECT * INTO v_tx FROM public.stock_transfers WHERE id = p_transfer_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Transfer record not found'; END IF;

    FOR v_item IN SELECT * FROM public.transfer_items WHERE transfer_id = p_transfer_id LOOP
        -- Check source location balance
        SELECT quantity_on_hand INTO v_src_balance
        FROM public.stock_balances
        WHERE item_id = v_item.item_id AND location_id = v_tx.source_location_id;

        IF COALESCE(v_src_balance, 0) < v_item.quantity THEN
            RAISE EXCEPTION 'Negative Stock Protection: Insufficient inventory at source location for item %. Available: %, Requested: %',
                v_item.item_id, COALESCE(v_src_balance, 0), v_item.quantity;
        END IF;

        -- Deduct from source
        UPDATE public.stock_balances
        SET quantity_on_hand = quantity_on_hand - v_item.quantity,
            updated_at = NOW()
        WHERE item_id = v_item.item_id AND location_id = v_tx.source_location_id;

        -- Credit destination
        INSERT INTO public.stock_balances (item_id, location_id, quantity_on_hand, updated_at)
        VALUES (v_item.item_id, v_tx.destination_location_id, v_item.quantity, NOW())
        ON CONFLICT (item_id, location_id) DO UPDATE
        SET quantity_on_hand = public.stock_balances.quantity_on_hand + EXCLUDED.quantity_on_hand,
            updated_at = NOW();
    END LOOP;

    UPDATE public.stock_transfers
    SET status = 'received_at_site',
        received_at = NOW()
    WHERE id = p_transfer_id;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.stock_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_requisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requisition_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfer_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_material_reconciliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tool_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to stock_locations" ON public.stock_locations;
CREATE POLICY "Public access to stock_locations" ON public.stock_locations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to inventory_items" ON public.inventory_items;
CREATE POLICY "Public access to inventory_items" ON public.inventory_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to stock_balances" ON public.stock_balances;
CREATE POLICY "Public access to stock_balances" ON public.stock_balances FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to material_requisitions" ON public.material_requisitions;
CREATE POLICY "Public access to material_requisitions" ON public.material_requisitions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to requisition_items" ON public.requisition_items;
CREATE POLICY "Public access to requisition_items" ON public.requisition_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to stock_transfers" ON public.stock_transfers;
CREATE POLICY "Public access to stock_transfers" ON public.stock_transfers FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to transfer_items" ON public.transfer_items;
CREATE POLICY "Public access to transfer_items" ON public.transfer_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to site_material_reconciliations" ON public.site_material_reconciliations;
CREATE POLICY "Public access to site_material_reconciliations" ON public.site_material_reconciliations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to tools" ON public.tools;
CREATE POLICY "Public access to tools" ON public.tools FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to tool_assignments" ON public.tool_assignments;
CREATE POLICY "Public access to tool_assignments" ON public.tool_assignments FOR ALL USING (true) WITH CHECK (true);
