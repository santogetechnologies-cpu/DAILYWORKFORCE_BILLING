-- ============================================================================
-- MIGRATION: 20261130000016_fix_handle_new_user_trigger.sql
-- PURPOSE:
--   Fix "500: Database error saving new user" during Supabase Auth signUp.
--   1. Ensure user_role enum and profiles columns are complete.
--   2. Set explicit search_path = public on handle_new_user() SECURITY DEFINER.
--   3. Safely parse branch_id and role metadata without crashing auth.users INSERT.
-- ============================================================================

-- 1. Ensure all enterprise role enum values exist
DO $$ BEGIN
    ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'storekeeper';
    ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'worker';
    ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'customer';
    ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'owner_superadmin';
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 2. Ensure profiles columns exist
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS phone VARCHAR(50);

-- 3. Bulletproof Auth -> Profiles Provisioning Trigger Function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_branch_id UUID;
    v_raw_branch TEXT;
    v_role public.user_role := 'manager';
    v_raw_role TEXT;
    v_full_name TEXT;
BEGIN
    -- Resolve branch_id from metadata if valid UUID, else first branch
    v_raw_branch := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'branch_id', '')), '');
    IF v_raw_branch IS NOT NULL THEN
        BEGIN
            v_branch_id := v_raw_branch::UUID;
            IF NOT EXISTS (SELECT 1 FROM public.branches WHERE id = v_branch_id) THEN
                v_branch_id := NULL;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            v_branch_id := NULL;
        END;
    END IF;

    IF v_branch_id IS NULL THEN
        SELECT id INTO v_branch_id FROM public.branches ORDER BY created_at ASC LIMIT 1;
    END IF;

    -- Resolve role safely
    v_raw_role := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'role', '')), '');
    IF v_raw_role IS NOT NULL THEN
        BEGIN
            v_role := v_raw_role::public.user_role;
        EXCEPTION WHEN OTHERS THEN
            v_role := 'manager';
        END;
    END IF;

    IF LOWER(COALESCE(NEW.email, '')) = 'admin@billing.com' THEN
        v_role := 'superadmin';
    END IF;

    v_full_name := COALESCE(
        NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''),
        NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
        'ERP User'
    );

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
            v_branch_id,
            v_full_name,
            COALESCE(NEW.email, ''),
            v_role,
            true,
            '[]'::jsonb
        )
        ON CONFLICT (user_id) DO UPDATE SET
            full_name = EXCLUDED.full_name,
            email = EXCLUDED.email,
            branch_id = COALESCE(EXCLUDED.branch_id, public.profiles.branch_id),
            role = EXCLUDED.role,
            is_active = true,
            updated_at = NOW();
    EXCEPTION WHEN OTHERS THEN
        -- Never fail auth.users signup due to a downstream profile constraint
        RAISE WARNING '[handle_new_user] Profile sync warning for %: %', NEW.email, SQLERRM;
    END;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
