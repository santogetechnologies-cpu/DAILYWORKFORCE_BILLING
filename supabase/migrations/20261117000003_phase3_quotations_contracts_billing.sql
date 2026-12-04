-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000003_phase3_quotations_contracts_billing.sql
-- Phase 3: Quotations, Multi-Type Pricing, Role-Based Discounts, Contracts,
--          Advances, Running Account (RA) Bills & Retention Accounting
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR QUOTATIONS, CONTRACTS & BILLING
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE quotation_status AS ENUM (
        'draft',
        'pending_approval',
        'sent_to_customer',
        'approved',
        'rejected',
        'converted_to_contract',
        'expired'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE contract_status AS ENUM (
        'draft',
        'active',
        'in_progress',
        'completed',
        'terminated',
        'amended'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE invoice_type AS ENUM (
        'advance_invoice',
        'running_account_bill',
        'final_tax_invoice',
        'proforma_invoice',
        'retention_release',
        'credit_note',
        'debit_note'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE invoice_status AS ENUM (
        'draft',
        'approved',
        'sent',
        'partially_paid',
        'paid',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. QUOTATIONS MASTER & LINE ITEMS (`quotations`, `quotation_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.quotations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    quotation_number VARCHAR(100) NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    version_number INT NOT NULL DEFAULT 1,
    title VARCHAR(255) NOT NULL,
    scope_summary TEXT,
    pricing_type VARCHAR(50) DEFAULT 'trade_wise', -- 'room_wise', 'area_wise', 'trade_wise', 'material_labour'
    
    -- Financial calculations:
    direct_cost_subtotal NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    wastage_allowance_pct NUMERIC(5,2) DEFAULT 5.00,
    wastage_amount NUMERIC(14,2) DEFAULT 0.00,
    contingency_pct NUMERIC(5,2) DEFAULT 3.00,
    contingency_amount NUMERIC(14,2) DEFAULT 0.00,
    target_profit_margin_pct NUMERIC(5,2) DEFAULT 25.00,
    base_selling_price NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    
    -- Discount & approvals:
    discount_pct NUMERIC(5,2) DEFAULT 0.00,
    discount_amount NUMERIC(14,2) DEFAULT 0.00,
    discount_approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    discount_approval_status VARCHAR(50) DEFAULT 'not_required', -- 'not_required', 'pending_approval', 'approved', 'rejected'
    
    -- Tax & Totals:
    taxable_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    gst_rate_pct NUMERIC(5,2) DEFAULT 18.00,
    cgst_amount NUMERIC(14,2) DEFAULT 0.00,
    sgst_amount NUMERIC(14,2) DEFAULT 0.00,
    igst_amount NUMERIC(14,2) DEFAULT 0.00,
    grand_total NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    
    valid_until DATE NOT NULL,
    terms_conditions TEXT,
    status quotation_status NOT NULL DEFAULT 'draft',
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quotations_cust ON public.quotations(customer_id);
CREATE INDEX IF NOT EXISTS idx_quotations_work ON public.quotations(work_id);
CREATE INDEX IF NOT EXISTS idx_quotations_status ON public.quotations(status);

CREATE TABLE IF NOT EXISTS public.quotation_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id UUID NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
    item_type VARCHAR(50) NOT NULL DEFAULT 'material', -- 'material', 'labour', 'subcontract', 'service'
    item_code VARCHAR(50),
    description TEXT NOT NULL,
    area_or_room VARCHAR(100), -- 'Basement Riser', 'Master Bedroom', 'Tower A'
    trade VARCHAR(100), -- 'plumbing', 'electrical', 'carpentry'
    quantity NUMERIC(12,2) NOT NULL DEFAULT 1.00,
    uom VARCHAR(20) NOT NULL DEFAULT 'Nos', -- 'Nos', 'Rft', 'SqFt', 'CuM', 'Days', 'Hours'
    unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    wastage_pct NUMERIC(5,2) DEFAULT 0.00,
    unit_price NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_price NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    gst_rate_pct NUMERIC(5,2) DEFAULT 18.00,
    gst_amount NUMERIC(12,2) DEFAULT 0.00,
    is_optional BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quote_items_quote ON public.quotation_items(quotation_id);

-- ------------------------------------------------------------------------------
-- 3. CONTRACTS & PAYMENT SCHEDULES (`contracts`, `contract_payment_schedules`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.contracts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    contract_number VARCHAR(100) NOT NULL UNIQUE,
    quotation_id UUID REFERENCES public.quotations(id) ON DELETE SET NULL,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    scope_of_work TEXT,
    
    contract_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    approved_variations_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    total_contract_value NUMERIC(14,2) GENERATED ALWAYS AS (contract_value + approved_variations_value) STORED,
    
    -- Advance & Retention Terms:
    advance_required_pct NUMERIC(5,2) DEFAULT 20.00,
    advance_amount_required NUMERIC(14,2) DEFAULT 0.00,
    advance_collected NUMERIC(14,2) DEFAULT 0.00,
    
    retention_pct NUMERIC(5,2) DEFAULT 5.00,
    retention_total_withheld NUMERIC(14,2) DEFAULT 0.00,
    retention_released NUMERIC(14,2) DEFAULT 0.00,
    retention_release_date DATE,
    
    warranty_period_months INT DEFAULT 12,
    penalty_terms TEXT,
    terms_conditions TEXT,
    start_date DATE NOT NULL,
    target_completion_date DATE NOT NULL,
    actual_completion_date DATE,
    status contract_status NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contracts_work ON public.contracts(work_id);
CREATE INDEX IF NOT EXISTS idx_contracts_cust ON public.contracts(customer_id);

CREATE TABLE IF NOT EXISTS public.contract_payment_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
    stage_id UUID REFERENCES public.work_stages(id) ON DELETE SET NULL,
    milestone_name VARCHAR(255) NOT NULL,
    milestone_pct NUMERIC(5,2) NOT NULL,
    milestone_value NUMERIC(14,2) NOT NULL,
    due_date DATE,
    is_billed BOOLEAN DEFAULT false,
    billed_invoice_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contract_sched_contract ON public.contract_payment_schedules(contract_id);

-- ------------------------------------------------------------------------------
-- 4. INVOICES & RUNNING ACCOUNT (RA) BILLS (`invoices`, `invoice_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    invoice_number VARCHAR(100) NOT NULL UNIQUE,
    invoice_type invoice_type NOT NULL DEFAULT 'running_account_bill',
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    bill_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    
    -- RA Cumulative Tracking:
    previous_cumulative_billed NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    current_work_done_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    cumulative_work_done_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    
    -- Deductions & Adjustments:
    advance_adjusted NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    retention_deducted NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    other_deductions NUMERIC(14,2) DEFAULT 0.00,
    
    -- Taxable & GST:
    taxable_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    cgst_rate_pct NUMERIC(5,2) DEFAULT 9.00,
    cgst_amount NUMERIC(14,2) DEFAULT 0.00,
    sgst_rate_pct NUMERIC(5,2) DEFAULT 9.00,
    sgst_amount NUMERIC(14,2) DEFAULT 0.00,
    igst_rate_pct NUMERIC(5,2) DEFAULT 0.00,
    igst_amount NUMERIC(14,2) DEFAULT 0.00,
    
    net_payable NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    amount_paid NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    balance_due NUMERIC(14,2) GENERATED ALWAYS AS (net_payable - amount_paid) STORED,
    
    status invoice_status NOT NULL DEFAULT 'draft',
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_work ON public.invoices(work_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON public.invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_type ON public.invoices(invoice_type);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);

CREATE TABLE IF NOT EXISTS public.invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    stage_id UUID REFERENCES public.work_stages(id) ON DELETE SET NULL,
    description TEXT NOT NULL,
    area_or_item VARCHAR(100),
    quantity NUMERIC(12,2) NOT NULL DEFAULT 1.00,
    uom VARCHAR(20) NOT NULL DEFAULT 'Item',
    agreed_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON public.invoice_items(invoice_id);

-- ------------------------------------------------------------------------------
-- 5. RETENTION ACCOUNTING & TRACKING (`retention_records`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.retention_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    withheld_date DATE NOT NULL DEFAULT CURRENT_DATE,
    retention_amount NUMERIC(14,2) NOT NULL CHECK (retention_amount > 0),
    due_release_date DATE NOT NULL,
    released_date DATE,
    release_invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'withheld', -- 'withheld', 'due_for_release', 'released', 'forfeited'
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_retention_work ON public.retention_records(work_id);
CREATE INDEX IF NOT EXISTS idx_retention_status ON public.retention_records(status);

-- ------------------------------------------------------------------------------
-- 6. CRITICAL STORED PROCEDURE: PREVENT BILLING BEYOND CONTRACT VALUE
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.check_invoice_billing_limit()
RETURNS TRIGGER AS $$
DECLARE
    v_contract RECORD;
    v_max_billable NUMERIC := 0;
    v_total_cumulative NUMERIC := 0;
BEGIN
    -- Only check for RA Bills and Final Invoices
    IF NEW.invoice_type IN ('running_account_bill', 'final_tax_invoice') AND NEW.contract_id IS NOT NULL THEN
        SELECT * INTO v_contract FROM public.contracts WHERE id = NEW.contract_id;
        IF FOUND THEN
            v_max_billable := v_contract.total_contract_value;
            
            -- Cumulative work done cannot exceed maximum approved contract value
            IF NEW.cumulative_work_done_value > v_max_billable THEN
                RAISE EXCEPTION 'Billing Safety Violation: Cumulative billed work done (₹%) exceeds approved contract limit of ₹%. Approved variations must be added to contract before billing.',
                    NEW.cumulative_work_done_value, v_max_billable;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_invoice_limit_check ON public.invoices;
CREATE TRIGGER trg_invoice_limit_check
BEFORE INSERT OR UPDATE ON public.invoices
FOR EACH ROW
EXECUTE FUNCTION public.check_invoice_billing_limit();

-- ------------------------------------------------------------------------------
-- 7. STORED PROCEDURE: ONE-CLICK CONVERT QUOTATION TO LEGAL CONTRACT
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.convert_quotation_to_contract(p_quotation_id UUID)
RETURNS UUID AS $$
DECLARE
    v_quote RECORD;
    v_new_contract_id UUID;
    v_contract_num VARCHAR;
BEGIN
    SELECT * INTO v_quote FROM public.quotations WHERE id = p_quotation_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quotation not found';
    END IF;

    IF v_quote.status = 'converted_to_contract' THEN
        RAISE EXCEPTION 'Quotation has already been converted to a contract to prevent duplicate records.';
    END IF;

    v_contract_num := 'CNT-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(FLOOR(RANDOM() * 9000 + 1000)::TEXT, 4, '0');
    v_new_contract_id := gen_random_uuid();

    -- Insert into contracts
    INSERT INTO public.contracts (
        id,
        branch_id,
        contract_number,
        quotation_id,
        work_id,
        customer_id,
        title,
        scope_of_work,
        contract_value,
        approved_variations_value,
        advance_required_pct,
        advance_amount_required,
        advance_collected,
        retention_pct,
        warranty_period_months,
        terms_conditions,
        start_date,
        target_completion_date,
        status
    ) VALUES (
        v_new_contract_id,
        v_quote.branch_id,
        v_contract_num,
        v_quote.id,
        v_quote.work_id,
        v_quote.customer_id,
        v_quote.title,
        v_quote.scope_summary,
        v_quote.grand_total,
        0.00,
        20.00,
        ROUND(v_quote.grand_total * 0.20, 2),
        0.00,
        5.00,
        12,
        v_quote.terms_conditions,
        CURRENT_DATE,
        CURRENT_DATE + INTERVAL '60 days',
        'active'
    );

    -- Mark quotation as converted
    UPDATE public.quotations
    SET status = 'converted_to_contract',
        updated_at = NOW()
    WHERE id = p_quotation_id;

    RETURN v_new_contract_id;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_payment_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retention_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to quotations" ON public.quotations;
CREATE POLICY "Public access to quotations" ON public.quotations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to quotation_items" ON public.quotation_items;
CREATE POLICY "Public access to quotation_items" ON public.quotation_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to contracts" ON public.contracts;
CREATE POLICY "Public access to contracts" ON public.contracts FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to contract_payment_schedules" ON public.contract_payment_schedules;
CREATE POLICY "Public access to contract_payment_schedules" ON public.contract_payment_schedules FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to invoices" ON public.invoices;
CREATE POLICY "Public access to invoices" ON public.invoices FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to invoice_items" ON public.invoice_items;
CREATE POLICY "Public access to invoice_items" ON public.invoice_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to retention_records" ON public.retention_records;
CREATE POLICY "Public access to retention_records" ON public.retention_records FOR ALL USING (true) WITH CHECK (true);
