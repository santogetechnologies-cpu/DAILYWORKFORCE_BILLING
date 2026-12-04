-- ==============================================================================
-- UNIVERSAL ERP - PDF SECTION 9.2 USER ROLES, RBAC & CORE SCHEMA SETUP
-- Execute this script in the Supabase SQL Editor (project: ubbzsyvsmlkzmuvwlyvr)
-- ==============================================================================

-- 1. Enable Required PostgreSQL Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 2. ENUMS FOR PDF SECTION 9.2 USER ROLES
-- Strictly: Owner / Superadmin, Manager, Site Supervisor, Accountant,
--          Storekeeper, Employee / Worker, Customer (Optional)
-- ------------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM (
        'owner_superadmin',
        'superadmin',
        'owner',
        'manager',
        'site_supervisor',
        'accountant',
        'storekeeper',
        'worker',
        'customer'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Ensure 'owner_superadmin' is added if user_role enum already existed
DO $$ BEGIN
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'owner_superadmin';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 3. CORE BRANCHES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(20),
    phone VARCHAR(50),
    email VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 4. APP PROFILES TABLE (Linked to auth.users and branches)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE, -- Foreign key link to auth.users.id
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    role user_role NOT NULL DEFAULT 'site_supervisor',
    is_active BOOLEAN DEFAULT true,
    permissions JSONB DEFAULT '[]'::jsonb,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 5. PDF SECTION 9.2 CONFIGURABLE ROLE PERMISSIONS MATRIX
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role VARCHAR(50) NOT NULL UNIQUE,
    permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by VARCHAR(255) DEFAULT 'Owner / Superadmin'
);

-- ------------------------------------------------------------------------------
-- 6. AUDIT LOGS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    entity_name VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100),
    action VARCHAR(50) NOT NULL,
    old_data JSONB,
    new_data JSONB,
    performer_id UUID,
    performer_name VARCHAR(255) DEFAULT 'Owner / Superadmin',
    ip_address VARCHAR(50) DEFAULT '127.0.0.1',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 7. SECURITY FUNCTIONS (SECURITY DEFINER)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (SELECT (role = 'owner_superadmin' OR role = 'superadmin' OR role = 'owner')
         FROM public.profiles 
         WHERE user_id = auth.uid() AND is_active = true 
         LIMIT 1),
        false
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.current_user_branch_id()
RETURNS UUID AS $$
    SELECT branch_id 
    FROM public.profiles 
    WHERE user_id = auth.uid() 
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ------------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Branches RLS
DROP POLICY IF EXISTS "Public access to branches" ON public.branches;
DROP POLICY IF EXISTS "Authenticated users can read branches" ON public.branches;
DROP POLICY IF EXISTS "Superadmin full management of branches" ON public.branches;

CREATE POLICY "Authenticated users can read branches" 
    ON public.branches FOR SELECT 
    TO authenticated 
    USING (true);

CREATE POLICY "Superadmin full management of branches" 
    ON public.branches FOR ALL 
    TO authenticated 
    USING (public.is_superadmin()) 
    WITH CHECK (public.is_superadmin());

-- Profiles RLS
DROP POLICY IF EXISTS "Public access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can read relevant profiles" ON public.profiles;
DROP POLICY IF EXISTS "Superadmin full management of profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own contact details" ON public.profiles;

CREATE POLICY "Users can read relevant profiles" 
    ON public.profiles FOR SELECT 
    TO authenticated 
    USING (
        public.is_superadmin() OR 
        user_id = auth.uid() OR 
        branch_id = public.current_user_branch_id()
    );

CREATE POLICY "Superadmin full management of profiles" 
    ON public.profiles FOR ALL 
    TO authenticated 
    USING (public.is_superadmin()) 
    WITH CHECK (public.is_superadmin());

CREATE POLICY "Users can update own contact details" 
    ON public.profiles FOR UPDATE 
    TO authenticated 
    USING (user_id = auth.uid()) 
    WITH CHECK (
        user_id = auth.uid() AND 
        role = (SELECT p.role FROM public.profiles p WHERE p.user_id = auth.uid())
    );

-- Role Permissions RLS
DROP POLICY IF EXISTS "Authenticated can read role_permissions" ON public.role_permissions;
DROP POLICY IF EXISTS "Superadmin full management of role_permissions" ON public.role_permissions;

CREATE POLICY "Authenticated can read role_permissions"
    ON public.role_permissions FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Superadmin full management of role_permissions"
    ON public.role_permissions FOR ALL
    TO authenticated
    USING (public.is_superadmin())
    WITH CHECK (public.is_superadmin());

-- Audit Logs RLS
DROP POLICY IF EXISTS "Superadmin can read all audit logs" ON public.audit_logs;
CREATE POLICY "Superadmin can read all audit logs" 
    ON public.audit_logs FOR SELECT 
    TO authenticated 
    USING (public.is_superadmin());

-- ------------------------------------------------------------------------------
-- 9. AUTOMATIC USER PROVISIONING TRIGGER
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    default_branch UUID;
    assigned_role user_role := 'manager';
    custom_perms JSONB := '[]'::jsonb;
BEGIN
    SELECT id INTO default_branch FROM public.branches ORDER BY created_at ASC LIMIT 1;
    
    -- Check if role passed in raw_user_meta_data
    IF NEW.raw_user_meta_data->>'role' IS NOT NULL THEN
        BEGIN
            assigned_role := (NEW.raw_user_meta_data->>'role')::user_role;
        EXCEPTION WHEN OTHERS THEN
            assigned_role := 'manager';
        END;
    END IF;

    -- Security Guard: Only admin@billing.com can receive superadmin on initial creation
    IF (assigned_role = 'owner_superadmin' OR assigned_role = 'superadmin') AND NEW.email != 'admin@billing.com' THEN
        IF NOT public.is_superadmin() THEN
            assigned_role := 'manager';
        END IF;
    END IF;

    IF NEW.email = 'admin@billing.com' THEN
        assigned_role := 'owner_superadmin';
    END IF;

    INSERT INTO public.profiles (
        user_id,
        branch_id,
        full_name,
        email,
        role,
        is_active,
        permissions
    ) VALUES (
        NEW.id,
        default_branch,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        NEW.email,
        assigned_role,
        true,
        custom_perms
    ) ON CONFLICT (user_id) DO UPDATE SET
        role = EXCLUDED.role,
        is_active = true,
        updated_at = NOW();

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 10. SEED DATA: HEADQUARTERS BRANCH
-- ------------------------------------------------------------------------------
INSERT INTO public.branches (id, name, code, city, state, is_active)
VALUES (
    'e1dc073a-318a-4280-a318-2657c827fa68',
    'Main Headquarters',
    'HQ-01',
    'Chennai',
    'Tamil Nadu',
    true
)
ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name,
    city = EXCLUDED.city,
    state = EXCLUDED.state,
    is_active = true;

-- ------------------------------------------------------------------------------
-- 11. SEED DATA: PDF SECTION 9.2 DEFAULT PERMISSION MATRIX
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 12. LINK SUPERADMIN (admin@billing.com / 83ff4390-4a8f-4cdf-9cbb-38fcd1fccd9c)
-- ------------------------------------------------------------------------------
INSERT INTO public.profiles (
    user_id,
    branch_id,
    full_name,
    email,
    role,
    is_active,
    permissions
) VALUES (
    '83ff4390-4a8f-4cdf-9cbb-38fcd1fccd9c',
    (SELECT id FROM public.branches WHERE code = 'HQ-01' LIMIT 1),
    'Super Administrator',
    'admin@billing.com',
    'owner_superadmin',
    true,
    '["costs.view_material","costs.view_labour","costs.view_project","costs.view_financial","quotations.view","quotations.create","quotations.edit","quotations.approve","discounts.apply_within_limit","discounts.approve","discounts.restrict_unauthorized","variations.view","variations.create","variations.approve_reject","payroll.view","payroll.process","payroll.approve","payroll.view_salary","materials.view_stock","materials.receive","materials.issue","materials.transfer","materials.approve_adjustments","payments.view","payments.record_receipt","payments.process_vendor","payments.approve","period_control.view","period_control.lock","period_control.request_reopen","period_control.approve_reopen","closure.view","closure.complete_checks","closure.approve"]'::jsonb
)
ON CONFLICT (user_id) DO UPDATE SET
    role = 'owner_superadmin',
    is_active = true,
    branch_id = EXCLUDED.branch_id,
    permissions = EXCLUDED.permissions,
    updated_at = NOW();

-- Also ensure email is confirmed in auth.users so login works instantly
UPDATE auth.users
SET email_confirmed_at = COALESCE(email_confirmed_at, NOW())
WHERE email = 'admin@billing.com' OR id = '83ff4390-4a8f-4cdf-9cbb-38fcd1fccd9c';

-- Output success verification message
SELECT 
    p.full_name,
    p.email,
    p.role,
    p.is_active,
    b.name AS branch_name,
    jsonb_array_length(p.permissions) AS active_controls_count
FROM public.profiles p
LEFT JOIN public.branches b ON p.branch_id = b.id
WHERE p.email = 'admin@billing.com';
