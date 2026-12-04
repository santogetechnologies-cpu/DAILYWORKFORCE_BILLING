-- ============================================================================
-- MIGRATION: 20261130000015_fix_financial_period_lock_trigger_and_rls.sql
-- PURPOSE:
--   1. Resolve mismatch between accounting_periods and financial_period_locks.
--   2. Fix check_financial_period_lock() trigger function (support TG_OP = 'DELETE' with OLD record).
--   3. Extend admin security functions (is_admin, is_superadmin) to include 'owner_superadmin'.
--   4. Audit & harden RLS policies across financial_period_locks, numbering_series,
--      audit_logs, payroll_runs, worker_loans, customer_enquiries, and site_surveys.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. SECURITY DEFINER HELPER FUNCTIONS FOR ENTERPRISE RBAC & RLS
-- ----------------------------------------------------------------------------

-- Check if active user is an enterprise administrator (Owner / Superadmin)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (SELECT role::text IN ('superadmin', 'owner', 'owner_superadmin')
         FROM public.profiles
         WHERE (user_id = auth.uid() OR id = auth.uid()) AND is_active = true
         LIMIT 1),
        false
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Check if active user is owner_superadmin
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (SELECT role::text IN ('superadmin', 'owner_superadmin')
         FROM public.profiles
         WHERE (user_id = auth.uid() OR id = auth.uid()) AND is_active = true
         LIMIT 1),
        false
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Check if active user has financial management rights (Manager / Accountant / Admin)
CREATE OR REPLACE FUNCTION public.can_manage_finance()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (SELECT role::text IN ('superadmin', 'owner', 'owner_superadmin', 'manager', 'accountant')
         FROM public.profiles
         WHERE (user_id = auth.uid() OR id = auth.uid()) AND is_active = true
         LIMIT 1),
        false
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Check if active user has payroll management rights (Manager / Accountant / Admin)
CREATE OR REPLACE FUNCTION public.can_manage_payroll()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (SELECT role::text IN ('superadmin', 'owner', 'owner_superadmin', 'manager', 'accountant')
         FROM public.profiles
         WHERE (user_id = auth.uid() OR id = auth.uid()) AND is_active = true
         LIMIT 1),
        false
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Get current authenticated user's branch ID
CREATE OR REPLACE FUNCTION public.current_user_branch_id()
RETURNS UUID AS $$
    SELECT branch_id FROM public.profiles
    WHERE (user_id = auth.uid() OR id = auth.uid()) AND is_active = true
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 2. FINANCIAL PERIOD LOCK TRIGGER FUNCTION (PDF Section 9.2 H & Section 10.1)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.check_financial_period_lock()
RETURNS TRIGGER AS $$
DECLARE
    v_record_date DATE;
    v_branch_id UUID;
    v_is_locked BOOLEAN := false;
    v_period_name TEXT;
    v_is_superadmin BOOLEAN := false;
BEGIN
    -- Extract transaction date and branch based on operation type
    IF TG_OP = 'DELETE' THEN
        IF TG_TABLE_NAME = 'invoices' THEN
            v_record_date := COALESCE(OLD.bill_date, CURRENT_DATE);
            v_branch_id := OLD.branch_id;
        ELSIF TG_TABLE_NAME = 'customer_payments' THEN
            v_record_date := COALESCE(OLD.payment_date, CURRENT_DATE);
            v_branch_id := OLD.branch_id;
        ELSIF TG_TABLE_NAME = 'site_expenses' THEN
            v_record_date := COALESCE(OLD.expense_date, CURRENT_DATE);
            v_branch_id := OLD.branch_id;
        ELSIF TG_TABLE_NAME = 'payroll_runs' THEN
            v_record_date := COALESCE(OLD.pay_period_end, CURRENT_DATE);
            v_branch_id := OLD.branch_id;
        ELSE
            v_record_date := CURRENT_DATE;
            v_branch_id := NULL;
        END IF;
    ELSE
        IF TG_TABLE_NAME = 'invoices' THEN
            v_record_date := COALESCE(NEW.bill_date, CURRENT_DATE);
            v_branch_id := NEW.branch_id;
        ELSIF TG_TABLE_NAME = 'customer_payments' THEN
            v_record_date := COALESCE(NEW.payment_date, CURRENT_DATE);
            v_branch_id := NEW.branch_id;
        ELSIF TG_TABLE_NAME = 'site_expenses' THEN
            v_record_date := COALESCE(NEW.expense_date, CURRENT_DATE);
            v_branch_id := NEW.branch_id;
        ELSIF TG_TABLE_NAME = 'payroll_runs' THEN
            v_record_date := COALESCE(NEW.pay_period_end, CURRENT_DATE);
            v_branch_id := NEW.branch_id;
        ELSE
            v_record_date := CURRENT_DATE;
            v_branch_id := NULL;
        END IF;
    END IF;

    -- Check if user is Superadmin / Owner
    SELECT (role::text IN ('owner_superadmin', 'superadmin', 'owner'))
    INTO v_is_superadmin
    FROM public.profiles
    WHERE (user_id = auth.uid() OR id = auth.uid()) AND is_active = true
    LIMIT 1;

    -- Query the actual financial_period_locks table for locked periods
    SELECT EXISTS (
        SELECT 1 FROM public.financial_period_locks
        WHERE v_record_date >= start_date
          AND v_record_date <= end_date
          AND is_locked = true
          AND (branch_id IS NULL OR v_branch_id IS NULL OR branch_id = v_branch_id)
    ),
    (
        SELECT period_name FROM public.financial_period_locks
        WHERE v_record_date >= start_date
          AND v_record_date <= end_date
          AND is_locked = true
          AND (branch_id IS NULL OR v_branch_id IS NULL OR branch_id = v_branch_id)
        LIMIT 1
    )
    INTO v_is_locked, v_period_name;

    -- Block transaction if period is locked and caller is not Superadmin/Owner
    IF v_is_locked AND NOT COALESCE(v_is_superadmin, false) THEN
        RAISE EXCEPTION 'Financial Period Lock Violation (PDF Section 10.1): Transaction date % falls within locked accounting period "%". Only Owner/Superadmin may perform transactions or reopen a locked financial period.',
            v_record_date, COALESCE(v_period_name, 'Closed Period');
    END IF;

    -- For DELETE operations, must return OLD to prevent PostgreSQL from cancelling the delete
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bind / Re-bind triggers across financial transaction tables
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

-- ----------------------------------------------------------------------------
-- 3. HARDEN RLS POLICIES ACROSS SENSITIVE & FINANCIAL MODULES
-- ----------------------------------------------------------------------------

-- A. Financial Period Locks (Only Admin can manage, authenticated can read)
ALTER TABLE public.financial_period_locks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all for authenticated users on financial_period_locks" ON public.financial_period_locks;
DROP POLICY IF EXISTS "Period locks read policy" ON public.financial_period_locks;
DROP POLICY IF EXISTS "Period locks admin manage policy" ON public.financial_period_locks;

CREATE POLICY "Period locks read policy"
    ON public.financial_period_locks FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Period locks admin manage policy"
    ON public.financial_period_locks FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- B. Numbering Series (Only Admin can manage, authenticated can read)
ALTER TABLE public.numbering_series ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all for authenticated users on numbering_series" ON public.numbering_series;
DROP POLICY IF EXISTS "Numbering series read policy" ON public.numbering_series;
DROP POLICY IF EXISTS "Numbering series admin manage policy" ON public.numbering_series;

CREATE POLICY "Numbering series read policy"
    ON public.numbering_series FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Numbering series admin manage policy"
    ON public.numbering_series FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- C. Immutable Audit Trail (Admin can read, system can insert, NO UPDATE OR DELETE)
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all for authenticated users on audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Strict audit_logs security" ON public.audit_logs;
DROP POLICY IF EXISTS "System can insert audit_logs" ON public.audit_logs;

CREATE POLICY "Audit logs select policy"
    ON public.audit_logs FOR SELECT
    TO authenticated
    USING (public.is_admin());

CREATE POLICY "Audit logs insert policy"
    ON public.audit_logs FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- (No UPDATE or DELETE policies created -> audit logs are strictly immutable)

-- D. Customer Enquiries & Site Surveys
ALTER TABLE public.customer_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_surveys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enquiries branch select" ON public.customer_enquiries;
DROP POLICY IF EXISTS "Enquiries insert" ON public.customer_enquiries;
DROP POLICY IF EXISTS "Enquiries update" ON public.customer_enquiries;
DROP POLICY IF EXISTS "Enquiries admin delete" ON public.customer_enquiries;

CREATE POLICY "Enquiries branch select" ON public.customer_enquiries
    FOR SELECT TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

CREATE POLICY "Enquiries insert" ON public.customer_enquiries
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

CREATE POLICY "Enquiries update" ON public.customer_enquiries
    FOR UPDATE TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

CREATE POLICY "Enquiries admin delete" ON public.customer_enquiries
    FOR DELETE TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "Surveys branch select" ON public.site_surveys;
DROP POLICY IF EXISTS "Surveys insert" ON public.site_surveys;
DROP POLICY IF EXISTS "Surveys update" ON public.site_surveys;
DROP POLICY IF EXISTS "Surveys admin delete" ON public.site_surveys;

CREATE POLICY "Surveys branch select" ON public.site_surveys
    FOR SELECT TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

CREATE POLICY "Surveys insert" ON public.site_surveys
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

CREATE POLICY "Surveys update" ON public.site_surveys
    FOR UPDATE TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

CREATE POLICY "Surveys admin delete" ON public.site_surveys
    FOR DELETE TO authenticated
    USING (public.is_admin());

-- E. Payroll & Worker Loan Security
ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_run_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_repayments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_exit_settlements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable all for authenticated users on payroll_runs" ON public.payroll_runs;
DROP POLICY IF EXISTS "Payroll runs view policy" ON public.payroll_runs;
DROP POLICY IF EXISTS "Payroll runs manage policy" ON public.payroll_runs;

CREATE POLICY "Payroll runs view policy" ON public.payroll_runs
    FOR SELECT TO authenticated
    USING (public.is_admin() OR public.can_manage_payroll() OR branch_id = public.current_user_branch_id());

CREATE POLICY "Payroll runs manage policy" ON public.payroll_runs
    FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_payroll())
    WITH CHECK (public.is_admin() OR public.can_manage_payroll());

DROP POLICY IF EXISTS "Enable all for authenticated users on payroll_run_items" ON public.payroll_run_items;
CREATE POLICY "Payroll run items policy" ON public.payroll_run_items
    FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_payroll())
    WITH CHECK (public.is_admin() OR public.can_manage_payroll());

DROP POLICY IF EXISTS "Enable all for authenticated users on worker_loans" ON public.worker_loans;
CREATE POLICY "Worker loans view policy" ON public.worker_loans
    FOR SELECT TO authenticated
    USING (public.is_admin() OR public.can_manage_payroll() OR branch_id = public.current_user_branch_id());

CREATE POLICY "Worker loans manage policy" ON public.worker_loans
    FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_payroll())
    WITH CHECK (public.is_admin() OR public.can_manage_payroll());

DROP POLICY IF EXISTS "Enable all for authenticated users on loan_repayments" ON public.loan_repayments;
CREATE POLICY "Loan repayments policy" ON public.loan_repayments
    FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_payroll())
    WITH CHECK (public.is_admin() OR public.can_manage_payroll());

DROP POLICY IF EXISTS "Enable all for authenticated users on worker_exit_settlements" ON public.worker_exit_settlements;
CREATE POLICY "Worker exit settlements policy" ON public.worker_exit_settlements
    FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_payroll())
    WITH CHECK (public.is_admin() OR public.can_manage_payroll());
