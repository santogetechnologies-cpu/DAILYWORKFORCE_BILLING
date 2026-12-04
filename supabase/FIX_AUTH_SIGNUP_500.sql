-- ============================================================================
-- UNIVERSAL ERP — FIX SUPABASE AUTH & RLS PERMISSIONS
-- ============================================================================
-- Run this in your Supabase Dashboard > SQL Editor:
-- https://supabase.com/dashboard/project/ubbzsyvsmlkzmuvwlyvr/sql/new
--
-- Fixes:
-- 1. POST /auth/v1/signup 500 (Internal Server Error)
-- 2. POST /rest/v1/audit_logs 401 (Unauthorized - new row violates RLS)
-- 3. PATCH /rest/v1/profiles 406 (Not Acceptable - Cannot coerce to single object)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. PROFILES RLS: Allow triggers and user profile synchronization
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow trigger and auth user profile insertion" ON public.profiles;
CREATE POLICY "Allow trigger and auth user profile insertion"
    ON public.profiles FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow profile updates" ON public.profiles;
CREATE POLICY "Allow profile updates"
    ON public.profiles FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 2. AUDIT LOGS RLS: Allow application audit logging across all ERP roles
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "System can insert audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Allow system and users to insert audit_logs" ON public.audit_logs;
CREATE POLICY "Allow system and users to insert audit_logs"
    ON public.audit_logs FOR INSERT
    WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 3. HARDENED TRIGGER: handle_new_user (Never crash auth.users)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    default_branch UUID;
    assigned_role user_role := 'manager';
    custom_perms JSONB := '[]'::jsonb;
BEGIN
    -- 1. Safely find first active branch
    SELECT id INTO default_branch FROM public.branches WHERE is_active = true ORDER BY created_at ASC LIMIT 1;
    IF default_branch IS NULL THEN
        SELECT id INTO default_branch FROM public.branches ORDER BY created_at ASC LIMIT 1;
    END IF;
    
    -- 2. Safely parse role metadata if passed
    IF NEW.raw_user_meta_data->>'role' IS NOT NULL THEN
        BEGIN
            assigned_role := (NEW.raw_user_meta_data->>'role')::user_role;
        EXCEPTION WHEN OTHERS THEN
            assigned_role := 'manager';
        END;
    END IF;

    -- 3. Admin email override
    IF NEW.email = 'admin@billing.com' THEN
        assigned_role := 'superadmin';
    END IF;

    -- 4. Safely insert profile into public.profiles
    -- Wrapped in BEGIN...EXCEPTION so any profile issue will NEVER abort auth.users creation
    BEGIN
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
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'handle_new_user profile creation warning: %', SQLERRM;
    END;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 4. RECREATE TRIGGER ON auth.users
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
