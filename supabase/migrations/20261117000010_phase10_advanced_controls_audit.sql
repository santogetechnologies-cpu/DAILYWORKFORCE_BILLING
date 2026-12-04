-- ==============================================================================
-- UNIVERSAL ERP DATABASE MIGRATION - PHASE 10: ADVANCED CONTROLS & AUDIT
-- ==============================================================================
-- Description: Immutable Audit Logging, Financial Period Locking,
--              Configurable Numbering Series, and Anti-Leakage Margin Defense.
-- ==============================================================================

BEGIN;

-- 1. Immutable Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
    entity_name TEXT NOT NULL, -- 'works', 'invoices', 'site_attendance', 'payroll_run_items', 'expenses'
    entity_id UUID NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'LOCK', 'UNLOCK', 'DISBURSE', 'APPROVAL')),
    old_data JSONB,
    new_data JSONB,
    performed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    performer_name TEXT NOT NULL DEFAULT 'System Administrator',
    ip_address TEXT DEFAULT '127.0.0.1',
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_name, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_date ON audit_logs(created_at);

-- 2. Financial Period Locks Table
CREATE TABLE IF NOT EXISTS financial_period_locks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    fiscal_year TEXT NOT NULL, -- 'FY2026-27'
    period_name TEXT NOT NULL, -- 'October 2026', 'Q1 FY26'
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_locked BOOLEAN DEFAULT true,
    locked_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    locked_at TIMESTAMPTZ DEFAULT NOW(),
    unlocked_at TIMESTAMPTZ,
    unlock_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_period_locks_dates ON financial_period_locks(start_date, end_date);

-- 3. Document Numbering Series Table
CREATE TABLE IF NOT EXISTS numbering_series (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    document_type TEXT NOT NULL UNIQUE, -- 'work_order', 'quotation', 'contract', 'ra_bill', 'tax_invoice', 'service_ticket', 'payroll_run'
    prefix TEXT NOT NULL, -- 'WO-', 'QT-', 'CNT-', 'RA-', 'INV-', 'TKT-', 'PR-'
    suffix TEXT DEFAULT '',
    current_number INTEGER NOT NULL DEFAULT 1,
    min_digits INTEGER NOT NULL DEFAULT 3, -- e.g. 001, 002
    year_format TEXT DEFAULT 'YYYY', -- 'YYYY', 'YY', 'NONE'
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. System Notifications & Anti-Leakage Defense Table
CREATE TABLE IF NOT EXISTS system_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    alert_type TEXT NOT NULL CHECK (alert_type IN ('cost_overrun', 'negative_margin', 'unbilled_wip', 'unreturned_tool', 'overdue_invoice', 'sla_breach')),
    severity TEXT NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    reference_entity TEXT, -- 'works', 'invoices', 'tool_assignments'
    reference_id UUID,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_severity ON system_notifications(severity);
CREATE INDEX IF NOT EXISTS idx_notif_unread ON system_notifications(is_read);

-- 5. Stored Procedure: Check If Transaction Date Falls in Locked Financial Period
CREATE OR REPLACE FUNCTION check_financial_period_locked(p_date DATE)
RETURNS BOOLEAN AS $$
DECLARE
    v_locked BOOLEAN;
BEGIN
    SELECT is_locked INTO v_locked
    FROM financial_period_locks
    WHERE p_date BETWEEN start_date AND end_date
    LIMIT 1;

    IF v_locked IS TRUE THEN
        RAISE EXCEPTION 'Financial transaction blocked: Period containing % is locked.', p_date;
    END IF;

    RETURN FALSE;
END;
$$ LANGUAGE plpgsql;

-- 6. Row Level Security Policies
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_period_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE numbering_series ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable all for authenticated users on audit_logs"
    ON audit_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on financial_period_locks"
    ON financial_period_locks FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on numbering_series"
    ON numbering_series FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on system_notifications"
    ON system_notifications FOR ALL TO authenticated USING (true) WITH CHECK (true);
