-- =====================================================================================
-- MIGRATION: 20261118000014_harden_all_modules_rls_and_period_locks.sql
-- PURPOSE: 
--   1. Provision Module 02 Tables: customer_enquiries & site_surveys
--   2. PostgreSQL Trigger Function: check_financial_period_lock()
--      Enforces PDF Section 9.2 H & Section 10.1 Financial Period Immutability.
--      Aborts backdated modifications to locked periods on invoices, customer_payments,
--      site_expenses, and payroll_runs unless user has financial reopening authority.
--   3. Granular RLS Policies (SELECT, INSERT, UPDATE, DELETE) across core business tables
--   4. Strict branch isolation with Superadmin oversight
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1. MODULE 02 TABLES: customer_enquiries & site_surveys (PDF Section 2.2 & 2.3)
-- -------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.customer_enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    enquiry_number VARCHAR(50) NOT NULL UNIQUE,
    customer_name VARCHAR(255) NOT NULL,
    company_name VARCHAR(255),
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    source VARCHAR(50) NOT NULL DEFAULT 'call',
    estimated_budget NUMERIC(15,2) DEFAULT 0.00,
    project_location TEXT NOT NULL,
    requirements_summary TEXT NOT NULL,
    assigned_to_name VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'new',
    follow_up_date DATE,
    lost_reason TEXT,
    converted_work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_surveys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    survey_number VARCHAR(50) NOT NULL UNIQUE,
    enquiry_id UUID REFERENCES public.customer_enquiries(id) ON DELETE SET NULL,
    customer_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    site_address TEXT NOT NULL,
    scheduled_date DATE NOT NULL,
    assigned_staff VARCHAR(255) NOT NULL,
    visit_charges NUMERIC(15,2) DEFAULT 0.00,
    is_waived BOOLEAN DEFAULT FALSE,
    waiver_reason TEXT,
    measurements_summary TEXT,
    photos_count INT DEFAULT 0,
    notes TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'scheduled',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_customer_enquiries_branch ON public.customer_enquiries(branch_id);
CREATE INDEX IF NOT EXISTS idx_customer_enquiries_status ON public.customer_enquiries(status);
CREATE INDEX IF NOT EXISTS idx_site_surveys_branch ON public.site_surveys(branch_id);
CREATE INDEX IF NOT EXISTS idx_site_surveys_status ON public.site_surveys(status);

-- -------------------------------------------------------------------------------------
-- 2. FINANCIAL PERIOD LOCK TRIGGER FUNCTION (PDF Section 9.2 H & Section 10.1)
-- -------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.check_financial_period_lock()
RETURNS TRIGGER AS $$
DECLARE
    v_record_date DATE;
    v_is_locked BOOLEAN;
    v_is_superadmin BOOLEAN;
BEGIN
    -- Extract transaction date based on table schema
    IF TG_TABLE_NAME = 'invoices' THEN
        v_record_date := COALESCE(NEW.bill_date, CURRENT_DATE);
    ELSIF TG_TABLE_NAME = 'customer_payments' THEN
        v_record_date := COALESCE(NEW.payment_date, CURRENT_DATE);
    ELSIF TG_TABLE_NAME = 'site_expenses' THEN
        v_record_date := COALESCE(NEW.expense_date, CURRENT_DATE);
    ELSIF TG_TABLE_NAME = 'payroll_runs' THEN
        v_record_date := COALESCE(NEW.pay_period_end, CURRENT_DATE);
    ELSE
        v_record_date := CURRENT_DATE;
    END IF;

    -- Check if user is Superadmin / Owner
    SELECT (role = 'owner_superadmin')
    INTO v_is_superadmin
    FROM public.profiles
    WHERE id = auth.uid();

    -- Check if the date falls inside a locked period
    SELECT EXISTS (
        SELECT 1 FROM public.accounting_periods
        WHERE v_record_date >= start_date 
          AND v_record_date <= end_date 
          AND status = 'locked'
    ) INTO v_is_locked;

    -- Block modification if locked and user is not superadmin
    IF v_is_locked AND NOT COALESCE(v_is_superadmin, false) THEN
        RAISE EXCEPTION 'Financial Period Lock Violation (PDF Section 10.1): Transaction date % falls within a locked accounting period. Only Owner/Superadmin may reopen a locked financial period.', v_record_date;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bind Trigger to Financial Transaction Tables
DROP TRIGGER IF EXISTS trg_invoices_period_lock ON public.invoices;
CREATE TRIGGER trg_invoices_period_lock
    BEFORE INSERT OR UPDATE OR DELETE ON public.invoices
    FOR EACH ROW EXECUTE FUNCTION public.check_financial_period_lock();

DROP TRIGGER IF EXISTS trg_payments_period_lock ON public.customer_payments;
CREATE TRIGGER trg_payments_period_lock
    BEFORE INSERT OR UPDATE OR DELETE ON public.customer_payments
    FOR EACH ROW EXECUTE FUNCTION public.check_financial_period_lock();

DROP TRIGGER IF EXISTS trg_expenses_period_lock ON public.site_expenses;
CREATE TRIGGER trg_expenses_period_lock
    BEFORE INSERT OR UPDATE OR DELETE ON public.site_expenses
    FOR EACH ROW EXECUTE FUNCTION public.check_financial_period_lock();

DROP TRIGGER IF EXISTS trg_payroll_period_lock ON public.payroll_runs;
CREATE TRIGGER trg_payroll_period_lock
    BEFORE INSERT OR UPDATE OR DELETE ON public.payroll_runs
    FOR EACH ROW EXECUTE FUNCTION public.check_financial_period_lock();

-- -------------------------------------------------------------------------------------
-- 3. RLS ENABLEMENT AND GRANULAR POLICIES
-- -------------------------------------------------------------------------------------

ALTER TABLE public.customer_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_surveys ENABLE ROW LEVEL SECURITY;

-- Customer Enquiries Policies
DROP POLICY IF EXISTS "Enquiries branch select" ON public.customer_enquiries;
CREATE POLICY "Enquiries branch select" ON public.customer_enquiries
    FOR SELECT TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Enquiries insert" ON public.customer_enquiries;
CREATE POLICY "Enquiries insert" ON public.customer_enquiries
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Enquiries update" ON public.customer_enquiries;
CREATE POLICY "Enquiries update" ON public.customer_enquiries
    FOR UPDATE TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Enquiries admin delete" ON public.customer_enquiries;
CREATE POLICY "Enquiries admin delete" ON public.customer_enquiries
    FOR DELETE TO authenticated
    USING (public.is_admin());

-- Site Surveys Policies
DROP POLICY IF EXISTS "Surveys branch select" ON public.site_surveys;
CREATE POLICY "Surveys branch select" ON public.site_surveys
    FOR SELECT TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Surveys insert" ON public.site_surveys;
CREATE POLICY "Surveys insert" ON public.site_surveys
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Surveys update" ON public.site_surveys;
CREATE POLICY "Surveys update" ON public.site_surveys
    FOR UPDATE TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Surveys admin delete" ON public.site_surveys;
CREATE POLICY "Surveys admin delete" ON public.site_surveys
    FOR DELETE TO authenticated
    USING (public.is_admin());

-- Ensure Invoices and Quotations have admin-only DELETE
DROP POLICY IF EXISTS "Invoices admin delete" ON public.invoices;
CREATE POLICY "Invoices admin delete" ON public.invoices
    FOR DELETE TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "Contracts admin delete" ON public.contracts;
CREATE POLICY "Contracts admin delete" ON public.contracts
    FOR DELETE TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "Quotations admin delete" ON public.quotations;
CREATE POLICY "Quotations admin delete" ON public.quotations
    FOR DELETE TO authenticated
    USING (public.is_admin());
