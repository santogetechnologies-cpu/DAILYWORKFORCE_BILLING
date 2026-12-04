-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000002_phase2_works_expenses_profitability.sql
-- Phase 2: Central Work Records, Customers, Site Expenses, Imprest Petty Cash,
--          Receipts, Double-Entry GL & Real-Time Project Profitability (P&L)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR WORKS, MODES, STAGES & EXPENSES
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE work_mode AS ENUM (
        'shop_job_order',
        'site_project',
        'service_consultation'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE work_status AS ENUM (
        'enquiry',
        'survey',
        'quoted',
        'approved',
        'in_progress',
        'inspection',
        'completed',
        'closed',
        'on_hold',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE expense_category_type AS ENUM (
        'material_purchase',
        'labour_wages',
        'transport_freight',
        'equipment_rental',
        'subcontractor_charges',
        'food_accommodation',
        'permits_inspection',
        'safety_materials',
        'fuel_vehicle',
        'office_overhead',
        'miscellaneous'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE payment_source AS ENUM (
        'petty_cash',
        'bank_transfer',
        'upi',
        'credit_vendor'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. CUSTOMER MASTER & SITE ADDRESSES (`customers`, `customer_sites`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    customer_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    company_name VARCHAR(255),
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    gstin VARCHAR(50),
    pan VARCHAR(50),
    billing_address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(20),
    credit_limit NUMERIC(12,2) DEFAULT 0.00,
    outstanding_balance NUMERIC(12,2) DEFAULT 0.00,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_branch ON public.customers(branch_id);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_gstin ON public.customers(gstin);

CREATE TABLE IF NOT EXISTS public.customer_sites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    site_name VARCHAR(255) NOT NULL,
    site_address TEXT NOT NULL,
    contact_person VARCHAR(150),
    contact_phone VARCHAR(50),
    city VARCHAR(100),
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_sites_cust ON public.customer_sites(customer_id);

-- ------------------------------------------------------------------------------
-- 3. EXPAND WORKS TABLE (`works`, `work_stages`)
-- ------------------------------------------------------------------------------

-- Ensure all central columns are present on works table
ALTER TABLE public.works 
    ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS site_id UUID REFERENCES public.customer_sites(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS work_mode work_mode DEFAULT 'site_project',
    ADD COLUMN IF NOT EXISTS industry_type VARCHAR(100) DEFAULT 'Construction',
    ADD COLUMN IF NOT EXISTS scope_description TEXT,
    ADD COLUMN IF NOT EXISTS estimated_value NUMERIC(12,2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS contract_value NUMERIC(12,2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS approved_variations_value NUMERIC(12,2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS start_date DATE,
    ADD COLUMN IF NOT EXISTS target_completion_date DATE,
    ADD COLUMN IF NOT EXISTS actual_completion_date DATE,
    ADD COLUMN IF NOT EXISTS assigned_manager_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS assigned_supervisor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS progress_percentage NUMERIC(5,2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS priority VARCHAR(50) DEFAULT 'medium',
    ADD COLUMN IF NOT EXISTS billing_method VARCHAR(50) DEFAULT 'milestone';

CREATE INDEX IF NOT EXISTS idx_works_customer ON public.works(customer_id);
CREATE INDEX IF NOT EXISTS idx_works_mode ON public.works(work_mode);
CREATE INDEX IF NOT EXISTS idx_works_supervisor ON public.works(assigned_supervisor_id);

-- Work Stages / Milestones
CREATE TABLE IF NOT EXISTS public.work_stages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    stage_number INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    weightage_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    planned_start_date DATE,
    planned_end_date DATE,
    actual_end_date DATE,
    progress_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    is_completed BOOLEAN DEFAULT false,
    stage_value NUMERIC(12,2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_work_stages_work ON public.work_stages(work_id);

-- Snag List / Defect Management
CREATE TABLE IF NOT EXISTS public.snag_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    stage_id UUID REFERENCES public.work_stages(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    location_details VARCHAR(255),
    photo_url TEXT,
    assigned_to_worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
    priority VARCHAR(50) DEFAULT 'medium',
    status VARCHAR(50) DEFAULT 'open', -- 'open', 'in_progress', 'resolved', 'closed'
    rework_cost NUMERIC(12,2) DEFAULT 0.00,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_snags_work ON public.snag_items(work_id);

-- ------------------------------------------------------------------------------
-- 4. SUPERVISOR IMPREST / PETTY CASH FLOAT
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.imprest_floats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    supervisor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    account_name VARCHAR(150) NOT NULL,
    float_limit NUMERIC(12,2) NOT NULL DEFAULT 25000.00,
    current_balance NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(supervisor_id)
);

CREATE TABLE IF NOT EXISTS public.imprest_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    float_id UUID NOT NULL REFERENCES public.imprest_floats(id) ON DELETE CASCADE,
    transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
    transaction_type VARCHAR(50) NOT NULL, -- 'top_up', 'site_expense', 'refund_to_bank'
    amount NUMERIC(12,2) NOT NULL,
    linked_expense_id UUID, -- links to site_expenses if type is site_expense
    reference_number VARCHAR(100),
    notes TEXT,
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    balance_after NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_imprest_tx_float ON public.imprest_transactions(float_id);

-- ------------------------------------------------------------------------------
-- 5. DIRECT SITE EXPENSES (`site_expenses`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.site_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    category expense_category_type NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_source payment_source NOT NULL DEFAULT 'petty_cash',
    imprest_float_id UUID REFERENCES public.imprest_floats(id) ON DELETE SET NULL,
    vendor_name VARCHAR(255),
    bill_number VARCHAR(100),
    bill_attachment_url TEXT,
    description TEXT NOT NULL,
    approval_status VARCHAR(50) NOT NULL DEFAULT 'approved', -- 'pending', 'approved', 'rejected'
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    is_billable_to_customer BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_expenses_work ON public.site_expenses(work_id);
CREATE INDEX IF NOT EXISTS idx_site_expenses_category ON public.site_expenses(category);
CREATE INDEX IF NOT EXISTS idx_site_expenses_date ON public.site_expenses(expense_date);

-- ------------------------------------------------------------------------------
-- 6. CUSTOMER RECEIPTS / INBOUND PAYMENTS (`customer_payments`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.customer_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    receipt_number VARCHAR(100) NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_mode VARCHAR(50) NOT NULL DEFAULT 'bank_transfer', -- 'cash', 'upi', 'bank_transfer', 'cheque'
    payment_type VARCHAR(50) NOT NULL DEFAULT 'advance', -- 'advance', 'progress_bill', 'final_settlement', 'retention'
    bank_name VARCHAR(150),
    reference_number VARCHAR(100),
    tds_deducted NUMERIC(12,2) DEFAULT 0.00,
    notes TEXT,
    unadjusted_balance NUMERIC(12,2) DEFAULT 0.00,
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cust_pay_customer ON public.customer_payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_cust_pay_work ON public.customer_payments(work_id);

-- ------------------------------------------------------------------------------
-- 7. DOUBLE-ENTRY GENERAL LEDGER ENGINE (`gl_accounts`, `gl_entries`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.gl_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_code VARCHAR(50) NOT NULL UNIQUE,
    account_name VARCHAR(150) NOT NULL,
    account_type VARCHAR(50) NOT NULL, -- 'asset', 'liability', 'equity', 'revenue', 'expense'
    parent_id UUID REFERENCES public.gl_accounts(id),
    current_balance NUMERIC(14,2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gl_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entry_number VARCHAR(100) NOT NULL,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    account_id UUID NOT NULL REFERENCES public.gl_accounts(id),
    debit_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    credit_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    reference_module VARCHAR(50), -- 'site_expense', 'labour_wage', 'customer_receipt', 'invoice'
    reference_id UUID,
    narration TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CHECK (debit_amount >= 0 AND credit_amount >= 0),
    CHECK ((debit_amount > 0 AND credit_amount = 0) OR (credit_amount > 0 AND debit_amount = 0))
);

CREATE INDEX IF NOT EXISTS idx_gl_entries_account ON public.gl_entries(account_id);
CREATE INDEX IF NOT EXISTS idx_gl_entries_work ON public.gl_entries(work_id);
CREATE INDEX IF NOT EXISTS idx_gl_entries_date ON public.gl_entries(entry_date);

-- ------------------------------------------------------------------------------
-- 8. STORED PROCEDURE: REAL-TIME SITE PROFITABILITY (P&L) CALCULATION
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_project_profitability(p_work_id UUID)
RETURNS TABLE (
    work_id UUID,
    work_number VARCHAR,
    title VARCHAR,
    contract_value NUMERIC,
    approved_variations NUMERIC,
    total_effective_contract NUMERIC,
    progress_pct NUMERIC,
    earned_revenue NUMERIC,
    invoiced_revenue NUMERIC,
    collected_revenue NUMERIC,
    unbilled_work_value NUMERIC,
    direct_labour_cost NUMERIC,
    direct_expenses_cost NUMERIC,
    total_direct_cost NUMERIC,
    gross_profit NUMERIC,
    gross_profit_margin_pct NUMERIC
) AS $$
DECLARE
    v_work RECORD;
    v_labour_cost NUMERIC := 0;
    v_expenses_cost NUMERIC := 0;
    v_invoiced NUMERIC := 0;
    v_collected NUMERIC := 0;
    v_effective_contract NUMERIC := 0;
    v_earned NUMERIC := 0;
    v_unbilled NUMERIC := 0;
    v_total_cost NUMERIC := 0;
    v_gross_profit NUMERIC := 0;
    v_margin NUMERIC := 0;
BEGIN
    SELECT * INTO v_work FROM public.works WHERE id = p_work_id;
    IF NOT FOUND THEN RETURN; END IF;

    v_effective_contract := COALESCE(v_work.contract_value, 0) + COALESCE(v_work.approved_variations_value, 0);
    v_earned := ROUND((COALESCE(v_work.progress_percentage, 0) / 100.0) * v_effective_contract, 2);

    -- Sum labour from site_attendance
    SELECT COALESCE(SUM(allocated_total_cost), 0) INTO v_labour_cost
    FROM public.site_attendance
    WHERE work_id = p_work_id;

    -- Sum direct site expenses
    SELECT COALESCE(SUM(amount), 0) INTO v_expenses_cost
    FROM public.site_expenses
    WHERE work_id = p_work_id AND approval_status = 'approved';

    -- Sum collections
    SELECT COALESCE(SUM(amount), 0) INTO v_collected
    FROM public.customer_payments
    WHERE work_id = p_work_id;

    -- Invoiced (for now from customer payments or billed milestone stages)
    SELECT COALESCE(SUM(stage_value), 0) INTO v_invoiced
    FROM public.work_stages
    WHERE work_id = p_work_id AND is_completed = true;

    v_unbilled := GREATEST(0, v_earned - v_invoiced);
    v_total_cost := v_labour_cost + v_expenses_cost;
    v_gross_profit := v_earned - v_total_cost;

    IF v_earned > 0 THEN
        v_margin := ROUND((v_gross_profit / v_earned) * 100.0, 2);
    ELSE
        v_margin := 0;
    END IF;

    RETURN QUERY SELECT 
        v_work.id,
        v_work.work_number,
        v_work.title,
        COALESCE(v_work.contract_value, 0.00),
        COALESCE(v_work.approved_variations_value, 0.00),
        v_effective_contract,
        COALESCE(v_work.progress_percentage, 0.00),
        v_earned,
        v_invoiced,
        v_collected,
        v_unbilled,
        v_labour_cost,
        v_expenses_cost,
        v_total_cost,
        v_gross_profit,
        v_margin;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.snag_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imprest_floats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imprest_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gl_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gl_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to customers" ON public.customers;
CREATE POLICY "Public access to customers" ON public.customers FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to customer_sites" ON public.customer_sites;
CREATE POLICY "Public access to customer_sites" ON public.customer_sites FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to work_stages" ON public.work_stages;
CREATE POLICY "Public access to work_stages" ON public.work_stages FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to snag_items" ON public.snag_items;
CREATE POLICY "Public access to snag_items" ON public.snag_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to imprest_floats" ON public.imprest_floats;
CREATE POLICY "Public access to imprest_floats" ON public.imprest_floats FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to imprest_transactions" ON public.imprest_transactions;
CREATE POLICY "Public access to imprest_transactions" ON public.imprest_transactions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to site_expenses" ON public.site_expenses;
CREATE POLICY "Public access to site_expenses" ON public.site_expenses FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to customer_payments" ON public.customer_payments;
CREATE POLICY "Public access to customer_payments" ON public.customer_payments FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to gl_accounts" ON public.gl_accounts;
CREATE POLICY "Public access to gl_accounts" ON public.gl_accounts FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to gl_entries" ON public.gl_entries;
CREATE POLICY "Public access to gl_entries" ON public.gl_entries FOR ALL USING (true) WITH CHECK (true);
