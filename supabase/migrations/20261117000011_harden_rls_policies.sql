-- ============================================================================
-- MIGRATION: 20261117000011_harden_rls_policies.sql
-- PURPOSE: Hardened Row Level Security (RLS), RBAC Security Functions & User Profile Sync
-- ============================================================================

-- 1. Extend user_role ENUM to include all 7 enterprise roles
DO $$ BEGIN
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'storekeeper';
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'worker';
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'customer';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Security Definier Helper Functions for fast, cached RLS evaluation
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role AS $$
    SELECT role FROM public.profiles 
    WHERE user_id = auth.uid() AND is_active = true 
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.current_user_branch_id()
RETURNS UUID AS $$
    SELECT branch_id FROM public.profiles 
    WHERE user_id = auth.uid() AND is_active = true 
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (SELECT role IN ('superadmin', 'owner') 
         FROM public.profiles 
         WHERE user_id = auth.uid() AND is_active = true 
         LIMIT 1),
        false
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 3. Automatic Profile Provisioning Trigger on auth.users insert
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    default_branch UUID;
    assigned_role user_role := 'manager';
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

    -- If email contains admin, assign superadmin
    IF NEW.email = 'admin@billing.com' OR NEW.email ILIKE '%admin%' THEN
        assigned_role := 'superadmin';
    END IF;

    INSERT INTO public.profiles (
        user_id,
        branch_id,
        full_name,
        email,
        role,
        is_active
    ) VALUES (
        NEW.id,
        default_branch,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        NEW.email,
        assigned_role,
        true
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

-- ============================================================================
-- 4. HARDEN RLS POLICIES ACROSS ALL BUSINESS TABLES
-- ============================================================================

-- Table: branches
DROP POLICY IF EXISTS "Public access to branches" ON public.branches;
DROP POLICY IF EXISTS "Authenticated users view branches" ON public.branches;
DROP POLICY IF EXISTS "Admins manage branches" ON public.branches;

CREATE POLICY "Authenticated users view branches" 
    ON public.branches FOR SELECT 
    TO authenticated 
    USING (true);

CREATE POLICY "Admins manage branches" 
    ON public.branches FOR ALL 
    TO authenticated 
    USING (public.is_admin()) 
    WITH CHECK (public.is_admin());

-- Table: profiles
DROP POLICY IF EXISTS "Public access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can read relevant profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can manage all profiles" ON public.profiles;

CREATE POLICY "Users can read relevant profiles" 
    ON public.profiles FOR SELECT 
    TO authenticated 
    USING (
        public.is_admin() OR 
        user_id = auth.uid() OR 
        branch_id = public.current_user_branch_id()
    );

CREATE POLICY "Users can update own profile" 
    ON public.profiles FOR UPDATE 
    TO authenticated 
    USING (user_id = auth.uid()) 
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can manage all profiles" 
    ON public.profiles FOR ALL 
    TO authenticated 
    USING (public.is_admin()) 
    WITH CHECK (public.is_admin());

-- Table: works
DROP POLICY IF EXISTS "Public access to works" ON public.works;
DROP POLICY IF EXISTS "Role based works access" ON public.works;

CREATE POLICY "Role based works access" 
    ON public.works FOR ALL 
    TO authenticated 
    USING (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    )
    WITH CHECK (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    );

-- Table: customers
DROP POLICY IF EXISTS "Public access to customers" ON public.customers;
DROP POLICY IF EXISTS "Role based customers access" ON public.customers;

CREATE POLICY "Role based customers access" 
    ON public.customers FOR ALL 
    TO authenticated 
    USING (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    )
    WITH CHECK (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    );

-- Table: quotations & contracts
DROP POLICY IF EXISTS "Public access to quotations" ON public.quotations;
DROP POLICY IF EXISTS "Role based quotations access" ON public.quotations;

CREATE POLICY "Role based quotations access" 
    ON public.quotations FOR ALL 
    TO authenticated 
    USING (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    )
    WITH CHECK (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    );

DROP POLICY IF EXISTS "Public access to contracts" ON public.contracts;
DROP POLICY IF EXISTS "Role based contracts access" ON public.contracts;

CREATE POLICY "Role based contracts access" 
    ON public.contracts FOR ALL 
    TO authenticated 
    USING (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    )
    WITH CHECK (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    );

-- Table: invoices & billing
DROP POLICY IF EXISTS "Public access to invoices" ON public.invoices;
DROP POLICY IF EXISTS "Role based invoices access" ON public.invoices;

CREATE POLICY "Role based invoices access" 
    ON public.invoices FOR ALL 
    TO authenticated 
    USING (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    )
    WITH CHECK (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    );

-- Table: workers & attendance
DROP POLICY IF EXISTS "Public access to workers" ON public.workers;
DROP POLICY IF EXISTS "Role based workers access" ON public.workers;

CREATE POLICY "Role based workers access" 
    ON public.workers FOR ALL 
    TO authenticated 
    USING (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    )
    WITH CHECK (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    );

DROP POLICY IF EXISTS "Public access to site_attendance" ON public.site_attendance;
DROP POLICY IF EXISTS "Role based site_attendance access" ON public.site_attendance;

CREATE POLICY "Role based site_attendance access" 
    ON public.site_attendance FOR ALL 
    TO authenticated 
    USING (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    )
    WITH CHECK (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    );

-- Table: inventory & stock
DROP POLICY IF EXISTS "Public access to stock_balances" ON public.stock_balances;
DROP POLICY IF EXISTS "Role based stock_balances access" ON public.stock_balances;

CREATE POLICY "Role based stock_balances access" 
    ON public.stock_balances FOR ALL 
    TO authenticated 
    USING (
        public.is_admin() OR 
        EXISTS (
            SELECT 1 FROM public.stock_locations loc 
            WHERE loc.id = stock_balances.location_id 
            AND (public.is_admin() OR loc.branch_id = public.current_user_branch_id())
        )
    )
    WITH CHECK (
        public.is_admin() OR 
        EXISTS (
            SELECT 1 FROM public.stock_locations loc 
            WHERE loc.id = stock_balances.location_id 
            AND (public.is_admin() OR loc.branch_id = public.current_user_branch_id())
        )
    );

-- Table: site_expenses & finance
DROP POLICY IF EXISTS "Public access to site_expenses" ON public.site_expenses;
DROP POLICY IF EXISTS "Role based site_expenses access" ON public.site_expenses;

CREATE POLICY "Role based site_expenses access" 
    ON public.site_expenses FOR ALL 
    TO authenticated 
    USING (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    )
    WITH CHECK (
        public.is_admin() OR 
        branch_id = public.current_user_branch_id()
    );

-- Table: financial_period_locks & audit_logs (Admin only modifications)
DROP POLICY IF EXISTS "Public access to audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Enable all for authenticated users on audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Strict audit_logs security" ON public.audit_logs;

CREATE POLICY "Strict audit_logs security" 
    ON public.audit_logs FOR SELECT 
    TO authenticated 
    USING (public.is_admin());

CREATE POLICY "System can insert audit_logs" 
    ON public.audit_logs FOR INSERT 
    TO authenticated 
    WITH CHECK (true);
