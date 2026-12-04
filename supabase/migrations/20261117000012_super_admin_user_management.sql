-- ============================================================================
-- MIGRATION: 20261117000012_super_admin_user_management.sql
-- PURPOSE: Super Admin-Controlled User Management System & RBAC Hardening
-- ============================================================================

-- 1. Ensure permissions JSONB column exists on public.profiles
ALTER TABLE public.profiles 
    ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '[]'::jsonb;

-- 2. Security Definier Helper: is_superadmin()
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (SELECT role = 'superadmin' 
         FROM public.profiles 
         WHERE user_id = auth.uid() AND is_active = true 
         LIMIT 1),
        false
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 3. Hardened RLS on public.profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can read relevant profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can manage all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Superadmin full management of profiles" ON public.profiles;

-- Read policy: Super Admin can read all; Users can read self & branch members
CREATE POLICY "Users can read relevant profiles" 
    ON public.profiles FOR SELECT 
    TO authenticated 
    USING (
        public.is_admin() OR 
        user_id = auth.uid() OR 
        branch_id = public.current_user_branch_id()
    );

-- Superadmin full management: Only Super Admin can insert, update role, or delete user profiles
CREATE POLICY "Superadmin full management of profiles" 
    ON public.profiles FOR ALL 
    TO authenticated 
    USING (public.is_superadmin()) 
    WITH CHECK (public.is_superadmin());

-- Ordinary users can only update their own non-role personal fields (e.g. phone)
CREATE POLICY "Users can update own contact details" 
    ON public.profiles FOR UPDATE 
    TO authenticated 
    USING (user_id = auth.uid()) 
    WITH CHECK (
        user_id = auth.uid() AND 
        role = (SELECT p.role FROM public.profiles p WHERE p.user_id = auth.uid())
    );

-- 4. Secure Automatic Profile Provisioning Trigger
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
    IF assigned_role = 'superadmin' AND NEW.email != 'admin@billing.com' THEN
        -- Verify if the creator is an active superadmin
        IF NOT public.is_superadmin() THEN
            assigned_role := 'manager';
        END IF;
    END IF;

    IF NEW.email = 'admin@billing.com' THEN
        assigned_role := 'superadmin';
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
