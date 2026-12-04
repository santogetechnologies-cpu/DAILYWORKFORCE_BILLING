-- ==============================================================================
-- MIGRATION: 20261117000013_pdf_roles_and_permissions.sql
-- PDF Section 9.2: Roles & Permissions Matrix and RLS Hardening
-- ==============================================================================

DO $$ BEGIN
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'owner_superadmin';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS public.role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role VARCHAR(50) NOT NULL UNIQUE,
    permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by VARCHAR(255) DEFAULT 'Owner / Superadmin'
);

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read role_permissions" ON public.role_permissions;
CREATE POLICY "Authenticated can read role_permissions"
    ON public.role_permissions FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Superadmin full management of role_permissions" ON public.role_permissions;
CREATE POLICY "Superadmin full management of role_permissions"
    ON public.role_permissions FOR ALL
    TO authenticated
    USING (public.is_superadmin())
    WITH CHECK (public.is_superadmin());

-- Seed Section 9.2 default permissions
INSERT INTO public.role_permissions (role, permissions, updated_by)
VALUES
    ('owner_superadmin', '["costs.view_material","costs.view_labour","costs.view_project","costs.view_financial","quotations.view","quotations.create","quotations.edit","quotations.approve","discounts.apply_within_limit","discounts.approve","discounts.restrict_unauthorized","variations.view","variations.create","variations.approve_reject","payroll.view","payroll.process","payroll.approve","payroll.view_salary","materials.view_stock","materials.receive","materials.issue","materials.transfer","materials.approve_adjustments","payments.view","payments.record_receipt","payments.process_vendor","payments.approve","period_control.view","period_control.lock","period_control.request_reopen","period_control.approve_reopen","closure.view","closure.complete_checks","closure.approve"]'::jsonb, 'System Bootstrap'),
    ('manager', '["costs.view_material","costs.view_labour","costs.view_project","quotations.view","quotations.create","quotations.edit","quotations.approve","discounts.apply_within_limit","discounts.restrict_unauthorized","variations.view","variations.create","variations.approve_reject","payroll.view","materials.view_stock","materials.receive","materials.issue","materials.transfer","payments.view","payments.record_receipt","period_control.view","period_control.request_reopen","closure.view","closure.complete_checks","closure.approve"]'::jsonb, 'System Bootstrap'),
    ('site_supervisor', '["costs.view_material","costs.view_labour","quotations.view","variations.view","variations.create","materials.view_stock","materials.receive","materials.issue","materials.transfer","closure.view","closure.complete_checks"]'::jsonb, 'System Bootstrap'),
    ('accountant', '["costs.view_material","costs.view_labour","costs.view_project","costs.view_financial","quotations.view","quotations.create","quotations.edit","discounts.apply_within_limit","payroll.view","payroll.process","payroll.approve","payroll.view_salary","payments.view","payments.record_receipt","payments.process_vendor","payments.approve","period_control.view","period_control.lock","period_control.request_reopen","closure.view"]'::jsonb, 'System Bootstrap'),
    ('storekeeper', '["costs.view_material","materials.view_stock","materials.receive","materials.issue","materials.transfer","materials.approve_adjustments"]'::jsonb, 'System Bootstrap'),
    ('worker', '[]'::jsonb, 'System Bootstrap'),
    ('customer', '["quotations.view","variations.view","closure.view"]'::jsonb, 'System Bootstrap')
ON CONFLICT (role) DO UPDATE SET
    permissions = EXCLUDED.permissions,
    updated_at = NOW();
