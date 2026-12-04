-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000006_phase6_vendors_subcontractors.sql
-- Phase 6: Vendors, Suppliers, Rate Cards, Subcontract Orders, Verification,
--          TDS Withholding & Vendor Payment Disbursements
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR VENDORS & SUBCONTRACTORS
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE vendor_type AS ENUM (
        'material_supplier',
        'subcontractor',
        'equipment_rental',
        'transport_logistics',
        'consultant'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE subcontract_status AS ENUM (
        'draft',
        'active',
        'completed',
        'terminated'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE vendor_bill_status AS ENUM (
        'submitted',
        'supervisor_verified',
        'approved',
        'paid',
        'partially_paid',
        'rejected'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. VENDORS & SUPPLIERS MASTER (`vendors`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.vendors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    vendor_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    company_name VARCHAR(255),
    vendor_type vendor_type NOT NULL DEFAULT 'material_supplier',
    trade VARCHAR(100),
    contact_person VARCHAR(150),
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(100),
    gstin VARCHAR(50),
    pan VARCHAR(50),
    tds_section VARCHAR(20) DEFAULT '194C', -- '194C' (1% ind / 2% corp), '194J' (10% tech)
    tds_rate_pct NUMERIC(5,2) DEFAULT 2.00,
    credit_period_days INTEGER DEFAULT 30,
    bank_name VARCHAR(150),
    bank_account_no VARCHAR(100),
    bank_ifsc VARCHAR(50),
    address TEXT,
    outstanding_payable NUMERIC(14,2) DEFAULT 0.00,
    rating NUMERIC(3,1) DEFAULT 4.5,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vendors_code ON public.vendors(vendor_code);
CREATE INDEX IF NOT EXISTS idx_vendors_type ON public.vendors(vendor_type);

-- ------------------------------------------------------------------------------
-- 3. VENDOR RATE CARDS (`vendor_rate_cards`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.vendor_rate_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
    item_or_service_name VARCHAR(255) NOT NULL,
    uom VARCHAR(20) NOT NULL DEFAULT 'Nos',
    agreed_rate NUMERIC(12,2) NOT NULL CHECK (agreed_rate >= 0),
    valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_until DATE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rate_cards_vendor ON public.vendor_rate_cards(vendor_id);

-- ------------------------------------------------------------------------------
-- 4. SUBCONTRACT WORK ORDERS (`subcontract_orders`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.subcontract_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    order_number VARCHAR(100) NOT NULL UNIQUE,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    scope_of_work TEXT NOT NULL,
    order_value NUMERIC(14,2) NOT NULL CHECK (order_value > 0),
    advance_amount NUMERIC(14,2) DEFAULT 0.00,
    advance_paid NUMERIC(14,2) DEFAULT 0.00,
    retention_pct NUMERIC(5,2) DEFAULT 5.00,
    retention_withheld NUMERIC(14,2) DEFAULT 0.00,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    target_completion_date DATE NOT NULL,
    status subcontract_status NOT NULL DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sub_orders_work ON public.subcontract_orders(work_id);
CREATE INDEX IF NOT EXISTS idx_sub_orders_vendor ON public.subcontract_orders(vendor_id);

-- ------------------------------------------------------------------------------
-- 5. SUBCONTRACT BILLS & TDS WITHHOLDING (`subcontract_bills`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.subcontract_bills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    bill_number VARCHAR(100) NOT NULL,
    order_id UUID NOT NULL REFERENCES public.subcontract_orders(id) ON DELETE RESTRICT,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    bill_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    gross_amount NUMERIC(14,2) NOT NULL CHECK (gross_amount > 0),
    advance_deduction NUMERIC(14,2) DEFAULT 0.00,
    retention_deduction NUMERIC(14,2) DEFAULT 0.00,
    tds_deduction NUMERIC(14,2) DEFAULT 0.00,
    penalty_deduction NUMERIC(14,2) DEFAULT 0.00,
    taxable_amount NUMERIC(14,2) GENERATED ALWAYS AS (ROUND(gross_amount - advance_deduction - retention_deduction - penalty_deduction, 2)) STORED,
    gst_rate_pct NUMERIC(5,2) DEFAULT 18.00,
    gst_amount NUMERIC(14,2) DEFAULT 0.00,
    net_payable NUMERIC(14,2) NOT NULL,
    amount_paid NUMERIC(14,2) DEFAULT 0.00,
    balance_due NUMERIC(14,2) NOT NULL,
    supervisor_verified BOOLEAN DEFAULT false,
    supervisor_verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    supervisor_verified_at TIMESTAMPTZ,
    manager_approved BOOLEAN DEFAULT false,
    manager_approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    manager_approved_at TIMESTAMPTZ,
    status vendor_bill_status NOT NULL DEFAULT 'submitted',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sub_bills_order ON public.subcontract_bills(order_id);
CREATE INDEX IF NOT EXISTS idx_sub_bills_vendor ON public.subcontract_bills(vendor_id);

-- ------------------------------------------------------------------------------
-- 6. VENDOR PAYMENTS & DISBURSEMENTS (`vendor_payments`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.vendor_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    payment_number VARCHAR(100) NOT NULL UNIQUE,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    bill_id UUID REFERENCES public.subcontract_bills(id) ON DELETE SET NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    payment_mode VARCHAR(50) NOT NULL DEFAULT 'bank_transfer',
    reference_or_utr VARCHAR(100),
    bank_account_debited VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vend_payments_vend ON public.vendor_payments(vendor_id);
CREATE INDEX IF NOT EXISTS idx_vend_payments_bill ON public.vendor_payments(bill_id);

-- ------------------------------------------------------------------------------
-- 7. STORED PROCEDURE: RECORD VENDOR PAYMENT
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.execute_vendor_bill_payment(
    p_bill_id UUID,
    p_amount NUMERIC(14,2),
    p_payment_mode VARCHAR,
    p_utr VARCHAR,
    p_bank_debited VARCHAR
)
RETURNS VOID AS $$
DECLARE
    v_bill RECORD;
    v_new_paid NUMERIC(14,2);
    v_new_bal NUMERIC(14,2);
    v_status vendor_bill_status;
BEGIN
    SELECT * INTO v_bill FROM public.subcontract_bills WHERE id = p_bill_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Vendor bill not found'; END IF;

    IF p_amount > v_bill.balance_due THEN
        RAISE EXCEPTION 'Overpayment error: Amount ₹% exceeds bill outstanding balance ₹%', p_amount, v_bill.balance_due;
    END IF;

    v_new_paid := v_bill.amount_paid + p_amount;
    v_new_bal := v_bill.net_payable - v_new_paid;
    IF v_new_bal <= 0 THEN
        v_status := 'paid';
    ELSE
        v_status := 'partially_paid';
    END IF;

    UPDATE public.subcontract_bills
    SET amount_paid = v_new_paid,
        balance_due = v_new_bal,
        status = v_status,
        updated_at = NOW()
    WHERE id = p_bill_id;

    -- Update vendor outstanding payable
    UPDATE public.vendors
    SET outstanding_payable = GREATEST(0.00, outstanding_payable - p_amount),
        updated_at = NOW()
    WHERE id = v_bill.vendor_id;

    -- Log payment disbursement record
    INSERT INTO public.vendor_payments (
        payment_number,
        vendor_id,
        bill_id,
        amount,
        payment_mode,
        reference_or_utr,
        bank_account_debited
    )
    VALUES (
        'PAY-' || TO_CHAR(NOW(), 'YYYYMMDD-HH24MISS'),
        v_bill.vendor_id,
        p_bill_id,
        p_amount,
        p_payment_mode,
        p_utr,
        p_bank_debited
    );
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_rate_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcontract_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcontract_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to vendors" ON public.vendors;
CREATE POLICY "Public access to vendors" ON public.vendors FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to vendor_rate_cards" ON public.vendor_rate_cards;
CREATE POLICY "Public access to vendor_rate_cards" ON public.vendor_rate_cards FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to subcontract_orders" ON public.subcontract_orders;
CREATE POLICY "Public access to subcontract_orders" ON public.subcontract_orders FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to subcontract_bills" ON public.subcontract_bills;
CREATE POLICY "Public access to subcontract_bills" ON public.subcontract_bills FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to vendor_payments" ON public.vendor_payments;
CREATE POLICY "Public access to vendor_payments" ON public.vendor_payments FOR ALL USING (true) WITH CHECK (true);
