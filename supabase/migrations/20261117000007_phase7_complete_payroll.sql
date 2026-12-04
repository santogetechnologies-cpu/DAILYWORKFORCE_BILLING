-- ==============================================================================
-- UNIVERSAL ERP DATABASE MIGRATION - PHASE 7: PAYROLL, LOANS & STATUTORY RULES
-- ==============================================================================
-- Description: Complete Payroll Processing (Daily/Weekly/Monthly), Worker Loans & EMI,
--              Statutory Compliance (PF/ESI/PT), Attendance Collation, Payslips & Exit Settlements.
-- ==============================================================================

BEGIN;

-- 1. Worker Loans Table
CREATE TABLE IF NOT EXISTS worker_loans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
    loan_number TEXT NOT NULL UNIQUE,
    disbursement_date DATE NOT NULL DEFAULT CURRENT_DATE,
    principal_amount NUMERIC(12,2) NOT NULL CHECK (principal_amount > 0),
    interest_rate_annual NUMERIC(5,2) DEFAULT 0.00 CHECK (interest_rate_annual >= 0),
    tenure_months INTEGER NOT NULL CHECK (tenure_months > 0),
    emi_amount NUMERIC(12,2) NOT NULL CHECK (emi_amount > 0),
    total_recovered NUMERIC(12,2) DEFAULT 0.00 CHECK (total_recovered >= 0),
    outstanding_balance NUMERIC(12,2) NOT NULL CHECK (outstanding_balance >= 0),
    purpose TEXT,
    payment_mode TEXT DEFAULT 'bank_transfer' CHECK (payment_mode IN ('bank_transfer', 'cheque', 'cash', 'upi')),
    reference_number TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'repaid', 'written_off')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_worker_loans_worker ON worker_loans(worker_id);
CREATE INDEX IF NOT EXISTS idx_worker_loans_status ON worker_loans(status);

-- 2. Payroll Runs Table
CREATE TABLE IF NOT EXISTS payroll_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    run_number TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    period_type TEXT NOT NULL DEFAULT 'monthly' CHECK (period_type IN ('monthly', 'weekly', 'biweekly', 'daily')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_workers INTEGER DEFAULT 0,
    total_gross_pay NUMERIC(14,2) DEFAULT 0.00,
    total_deductions NUMERIC(14,2) DEFAULT 0.00,
    total_net_pay NUMERIC(14,2) DEFAULT 0.00,
    total_statutory_pf_ee NUMERIC(14,2) DEFAULT 0.00,
    total_statutory_pf_er NUMERIC(14,2) DEFAULT 0.00,
    total_statutory_esi_ee NUMERIC(14,2) DEFAULT 0.00,
    total_statutory_esi_er NUMERIC(14,2) DEFAULT 0.00,
    total_advances_recovered NUMERIC(14,2) DEFAULT 0.00,
    total_loans_recovered NUMERIC(14,2) DEFAULT 0.00,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'calculated', 'approved', 'disbursed', 'cancelled')),
    approved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    disbursed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payroll_runs_period ON payroll_runs(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_payroll_runs_status ON payroll_runs(status);

-- 3. Payroll Run Items Table (Individual Worker Payslip Line)
CREATE TABLE IF NOT EXISTS payroll_run_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payroll_run_id UUID NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
    days_in_period INTEGER DEFAULT 30,
    days_worked NUMERIC(5,2) DEFAULT 0,
    overtime_hours NUMERIC(6,2) DEFAULT 0,
    paid_leaves NUMERIC(4,2) DEFAULT 0,
    unpaid_leaves NUMERIC(4,2) DEFAULT 0,
    basic_earned NUMERIC(12,2) DEFAULT 0.00,
    overtime_earned NUMERIC(12,2) DEFAULT 0.00,
    site_allowance NUMERIC(12,2) DEFAULT 0.00,
    travel_food_allowance NUMERIC(12,2) DEFAULT 0.00,
    bonus_incentive NUMERIC(12,2) DEFAULT 0.00,
    gross_earnings NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    advance_deduction NUMERIC(12,2) DEFAULT 0.00,
    loan_emi_deduction NUMERIC(12,2) DEFAULT 0.00,
    pf_employee NUMERIC(12,2) DEFAULT 0.00,
    pf_employer NUMERIC(12,2) DEFAULT 0.00,
    esi_employee NUMERIC(12,2) DEFAULT 0.00,
    esi_employer NUMERIC(12,2) DEFAULT 0.00,
    professional_tax NUMERIC(12,2) DEFAULT 0.00,
    damage_penalty NUMERIC(12,2) DEFAULT 0.00,
    total_deductions NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    net_take_home NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'processed', 'paid', 'hold')),
    disbursement_reference TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payroll_items_run ON payroll_run_items(payroll_run_id);
CREATE INDEX IF NOT EXISTS idx_payroll_items_worker ON payroll_run_items(worker_id);

-- 4. Loan Repayments Table
CREATE TABLE IF NOT EXISTS loan_repayments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID NOT NULL REFERENCES worker_loans(id) ON DELETE CASCADE,
    payroll_item_id UUID REFERENCES payroll_run_items(id) ON DELETE SET NULL,
    repayment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    principal_paid NUMERIC(12,2) NOT NULL,
    interest_paid NUMERIC(12,2) DEFAULT 0.00,
    total_repaid NUMERIC(12,2) NOT NULL,
    balance_after NUMERIC(12,2) NOT NULL,
    source TEXT DEFAULT 'payroll_deduction' CHECK (source IN ('payroll_deduction', 'direct_cash', 'exit_settlement')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loan_repayments_loan ON loan_repayments(loan_id);

-- 5. Worker Exit Settlements Table
CREATE TABLE IF NOT EXISTS worker_exit_settlements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
    settlement_number TEXT NOT NULL UNIQUE,
    exit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    resignation_or_termination TEXT DEFAULT 'resignation' CHECK (resignation_or_termination IN ('resignation', 'termination', 'contract_end', 'retirement')),
    last_working_day DATE NOT NULL DEFAULT CURRENT_DATE,
    unpaid_salary_days NUMERIC(5,2) DEFAULT 0,
    unpaid_salary_amount NUMERIC(12,2) DEFAULT 0.00,
    leave_encashment_days NUMERIC(5,2) DEFAULT 0,
    leave_encashment_amount NUMERIC(12,2) DEFAULT 0.00,
    gratuity_amount NUMERIC(12,2) DEFAULT 0.00,
    bonus_pending NUMERIC(12,2) DEFAULT 0.00,
    gross_settlement NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    outstanding_loan_deducted NUMERIC(12,2) DEFAULT 0.00,
    outstanding_advance_deducted NUMERIC(12,2) DEFAULT 0.00,
    tools_damage_deducted NUMERIC(12,2) DEFAULT 0.00,
    tools_all_returned BOOLEAN DEFAULT true,
    total_exit_deductions NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    net_settlement_payable NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    settlement_status TEXT DEFAULT 'draft' CHECK (settlement_status IN ('draft', 'approved', 'paid')),
    payment_date DATE,
    payment_reference TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_worker_exit_worker ON worker_exit_settlements(worker_id);

-- 6. Stored Procedure: Execute Payroll Disbursement
CREATE OR REPLACE FUNCTION execute_payroll_disbursement(p_payroll_run_id UUID)
RETURNS VOID AS $$
DECLARE
    v_item RECORD;
    v_loan RECORD;
    v_adv RECORD;
    v_new_loan_bal NUMERIC(12,2);
    v_new_adv_bal NUMERIC(12,2);
BEGIN
    -- Ensure payroll run is approved or calculated
    IF NOT EXISTS (
        SELECT 1 FROM payroll_runs 
        WHERE id = p_payroll_run_id AND status IN ('calculated', 'approved')
    ) THEN
        RAISE EXCEPTION 'Payroll run must be calculated or approved before disbursement.';
    END IF;

    -- Process each payroll item
    FOR v_item IN SELECT * FROM payroll_run_items WHERE payroll_run_id = p_payroll_run_id LOOP
        -- 1. Deduct Loan EMI if applicable
        IF v_item.loan_emi_deduction > 0 THEN
            SELECT * INTO v_loan FROM worker_loans 
            WHERE worker_id = v_item.worker_id AND status = 'active'
            ORDER BY disbursement_date ASC LIMIT 1;

            IF FOUND THEN
                v_new_loan_bal := GREATEST(0.00, v_loan.outstanding_balance - v_item.loan_emi_deduction);
                
                UPDATE worker_loans 
                SET outstanding_balance = v_new_loan_bal,
                    total_recovered = total_recovered + v_item.loan_emi_deduction,
                    status = CASE WHEN v_new_loan_bal = 0 THEN 'repaid' ELSE 'active' END,
                    updated_at = NOW()
                WHERE id = v_loan.id;

                INSERT INTO loan_repayments (
                    loan_id, payroll_item_id, repayment_date, 
                    principal_paid, total_repaid, balance_after, source
                ) VALUES (
                    v_loan.id, v_item.id, CURRENT_DATE,
                    v_item.loan_emi_deduction, v_item.loan_emi_deduction, v_new_loan_bal, 'payroll_deduction'
                );
            END IF;
        END IF;

        -- 2. Deduct Worker Advance if applicable
        IF v_item.advance_deduction > 0 THEN
            SELECT * INTO v_adv FROM worker_advances 
            WHERE worker_id = v_item.worker_id AND status = 'active'
            ORDER BY advance_date ASC LIMIT 1;

            IF FOUND THEN
                v_new_adv_bal := GREATEST(0.00, v_adv.balance_amount - v_item.advance_deduction);
                
                UPDATE worker_advances 
                SET balance_amount = v_new_adv_bal,
                    recovered_amount = recovered_amount + v_item.advance_deduction,
                    status = CASE WHEN v_new_adv_bal = 0 THEN 'repaid' ELSE 'active' END
                WHERE id = v_adv.id;
            END IF;
        END IF;

        -- Mark item paid
        UPDATE payroll_run_items 
        SET payment_status = 'paid',
            disbursement_reference = 'BATCH-SAL-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || SUBSTRING(v_item.id::TEXT, 1, 6),
            updated_at = NOW()
        WHERE id = v_item.id;
    END LOOP;

    -- Update Payroll Run Status
    UPDATE payroll_runs
    SET status = 'disbursed',
        disbursed_at = NOW(),
        updated_at = NOW()
    WHERE id = p_payroll_run_id;

END;
$$ LANGUAGE plpgsql;

-- 7. Stored Procedure: Execute Worker Exit Settlement
CREATE OR REPLACE FUNCTION execute_worker_exit_settlement(p_settlement_id UUID)
RETURNS VOID AS $$
DECLARE
    v_settle RECORD;
BEGIN
    SELECT * INTO v_settle FROM worker_exit_settlements WHERE id = p_settlement_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Settlement record not found.';
    END IF;

    -- Update outstanding loans to settled/repaid if deducted
    IF v_settle.outstanding_loan_deducted > 0 THEN
        UPDATE worker_loans
        SET outstanding_balance = 0.00,
            status = 'repaid',
            updated_at = NOW()
        WHERE worker_id = v_settle.worker_id AND status = 'active';
    END IF;

    -- Update outstanding advances to repaid if deducted
    IF v_settle.outstanding_advance_deducted > 0 THEN
        UPDATE worker_advances
        SET balance_amount = 0.00,
            status = 'repaid'
        WHERE worker_id = v_settle.worker_id AND status = 'active';
    END IF;

    -- Mark worker status as exited
    UPDATE workers
    SET status = 'exited',
        exit_date = v_settle.exit_date,
        exit_reason = v_settle.resignation_or_termination || ' - Settled via ' || v_settle.settlement_number,
        updated_at = NOW()
    WHERE id = v_settle.worker_id;

    -- Mark settlement as paid
    UPDATE worker_exit_settlements
    SET settlement_status = 'paid',
        payment_date = CURRENT_DATE,
        updated_at = NOW()
    WHERE id = p_settlement_id;
END;
$$ LANGUAGE plpgsql;

-- 8. Row Level Security Policies
ALTER TABLE worker_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_run_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE loan_repayments ENABLE ROW LEVEL SECURITY;
ALTER TABLE worker_exit_settlements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable all for authenticated users on worker_loans"
    ON worker_loans FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on payroll_runs"
    ON payroll_runs FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on payroll_run_items"
    ON payroll_run_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on loan_repayments"
    ON loan_repayments FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on worker_exit_settlements"
    ON worker_exit_settlements FOR ALL TO authenticated USING (true) WITH CHECK (true);
