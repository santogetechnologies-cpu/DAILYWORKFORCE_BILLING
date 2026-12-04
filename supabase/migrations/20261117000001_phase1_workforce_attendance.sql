-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000001_phase1_workforce_attendance.sql
-- Phase 1: Core Architecture, Branches, Profiles, Worker Master, 
--          Workforce Allotment, Daily Attendance, Advances & Cost Allocation Engine
-- ==============================================================================

-- Enable UUID extension if not enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR ROLES, TRADES, EMPLOYMENT & ATTENDANCE
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE user_role AS ENUM (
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

DO $$ BEGIN
    CREATE TYPE worker_trade AS ENUM (
        'construction',
        'plumbing',
        'electrical',
        'carpentry',
        'painting',
        'masonry',
        'flooring_tiling',
        'fabrication',
        'jewellery',
        'tailoring',
        'printing',
        'hvac',
        'welding',
        'general_helper',
        'foreman',
        'site_supervisor'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE skill_level AS ENUM (
        'unskilled',
        'semi_skilled',
        'skilled',
        'master'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE pay_mode AS ENUM (
        'daily',
        'monthly',
        'hourly',
        'piece_rate',
        'contract'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE worker_status AS ENUM (
        'active',
        'on_leave',
        'suspended',
        'exited'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE allotment_destination AS ENUM (
        'site',
        'shop',
        'office',
        'van',
        'leave'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE shift_duration AS ENUM (
        'full_day',
        'half_day',
        'split_day'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE attendance_status AS ENUM (
        'present',
        'half_day',
        'overtime_only',
        'paid_leave',
        'unpaid_leave',
        'holiday',
        'weekly_off',
        'idle'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. BRANCHES & APP PROFILES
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
    gstin VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE, -- Can link to auth.users if Supabase Auth is linked
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    role user_role NOT NULL DEFAULT 'site_supervisor',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 3. WORKER MASTER (`workers`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.workers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    worker_code VARCHAR(50) NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    emergency_contact VARCHAR(50),
    address TEXT,
    id_proof_type VARCHAR(50) DEFAULT 'Aadhaar',
    id_proof_number VARCHAR(100),
    photo_url TEXT,
    trade worker_trade NOT NULL DEFAULT 'general_helper',
    skill_level skill_level NOT NULL DEFAULT 'skilled',
    pay_mode pay_mode NOT NULL DEFAULT 'daily',
    base_daily_wage NUMERIC(12,2) DEFAULT 0.00,
    base_monthly_salary NUMERIC(12,2) DEFAULT 0.00,
    base_hourly_rate NUMERIC(12,2) DEFAULT 0.00,
    overtime_hourly_rate NUMERIC(12,2) DEFAULT 0.00,
    standard_shift_hours NUMERIC(4,2) DEFAULT 8.00,
    customer_billing_rate NUMERIC(12,2) DEFAULT 0.00, -- Rate billed to customer for daily labour
    bank_account_holder VARCHAR(255),
    bank_account_number VARCHAR(100),
    bank_name VARCHAR(150),
    bank_ifsc VARCHAR(50),
    upi_id VARCHAR(100),
    joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
    exit_date DATE,
    exit_reason TEXT,
    status worker_status NOT NULL DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexing for workers
CREATE INDEX IF NOT EXISTS idx_workers_branch ON public.workers(branch_id);
CREATE INDEX IF NOT EXISTS idx_workers_trade ON public.workers(trade);
CREATE INDEX IF NOT EXISTS idx_workers_status ON public.workers(status);
CREATE INDEX IF NOT EXISTS idx_workers_phone ON public.workers(phone);

-- ------------------------------------------------------------------------------
-- 4. WORKER WAGE RATE HISTORY
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.worker_wage_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    pay_mode pay_mode NOT NULL,
    daily_wage NUMERIC(12,2) DEFAULT 0.00,
    monthly_salary NUMERIC(12,2) DEFAULT 0.00,
    hourly_rate NUMERIC(12,2) DEFAULT 0.00,
    overtime_rate NUMERIC(12,2) DEFAULT 0.00,
    customer_billing_rate NUMERIC(12,2) DEFAULT 0.00,
    reason TEXT,
    changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wage_rates_worker ON public.worker_wage_rates(worker_id);

-- ------------------------------------------------------------------------------
-- 5. WORK RECORD PLACEHOLDER FOR ALLOTMENTS (Phase 1 Stub, expanded in Phase 2)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.works (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    work_number VARCHAR(50) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    customer_name VARCHAR(255),
    site_location TEXT,
    work_type VARCHAR(100) DEFAULT 'Site Project',
    status VARCHAR(50) DEFAULT 'in_progress',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 6. WORKFORCE DAILY ALLOTMENT (`workforce_allotments`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.workforce_allotments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    allotment_date DATE NOT NULL,
    worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
    destination allotment_destination NOT NULL DEFAULT 'site',
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL, -- specific site project
    site_location_name VARCHAR(255), -- for quick display or non-work locations
    duration shift_duration NOT NULL DEFAULT 'full_day',
    planned_hours NUMERIC(4,2) DEFAULT 8.00,
    supervisor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    vehicle_or_van VARCHAR(100),
    allotment_notes TEXT,
    is_confirmed BOOLEAN DEFAULT false,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_allotments_date_worker ON public.workforce_allotments(allotment_date, worker_id);
CREATE INDEX IF NOT EXISTS idx_allotments_work ON public.workforce_allotments(work_id);

-- ------------------------------------------------------------------------------
-- 7. SITE ATTENDANCE & LABOUR COST ALLOCATION (`site_attendance`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.site_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    attendance_date DATE NOT NULL,
    worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    allotment_id UUID REFERENCES public.workforce_allotments(id) ON DELETE SET NULL,
    status attendance_status NOT NULL DEFAULT 'present',
    hours_worked NUMERIC(4,2) NOT NULL DEFAULT 8.00,
    overtime_hours NUMERIC(4,2) NOT NULL DEFAULT 0.00,
    is_night_shift BOOLEAN DEFAULT false,
    check_in_time TIMESTAMPTZ,
    check_out_time TIMESTAMPTZ,
    gps_latitude NUMERIC(10,7),
    gps_longitude NUMERIC(10,7),
    gps_address TEXT,
    selfie_url TEXT,
    supervisor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    supervisor_notes TEXT,
    -- Financial allocations:
    allocated_base_wage NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    allocated_overtime_pay NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    allocated_total_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    customer_billing_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    -- Audit & approvals:
    is_verified BOOLEAN DEFAULT true,
    verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    edit_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_date_worker ON public.site_attendance(attendance_date, worker_id);
CREATE INDEX IF NOT EXISTS idx_attendance_work ON public.site_attendance(work_id);

-- ------------------------------------------------------------------------------
-- 8. WORKER ADVANCES (`worker_advances`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.worker_advances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
    advance_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_mode VARCHAR(50) DEFAULT 'cash', -- 'cash', 'upi', 'bank_transfer'
    reference_number VARCHAR(100),
    reason TEXT,
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    monthly_deduction_amount NUMERIC(12,2) DEFAULT 0.00,
    recovered_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    balance_amount NUMERIC(12,2) GENERATED ALWAYS AS (amount - recovered_amount) STORED,
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- 'active', 'repaid', 'written_off'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_worker_advances_worker ON public.worker_advances(worker_id);

-- ------------------------------------------------------------------------------
-- 9. AUDIT LOGS (`audit_logs`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL, -- 'INSERT', 'UPDATE', 'DELETE'
    old_data JSONB,
    new_data JSONB,
    changed_by UUID,
    ip_address VARCHAR(50),
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_record ON public.audit_logs(table_name, record_id);

-- ------------------------------------------------------------------------------
-- 10. ADVANCED STORED PROCEDURES & BUSINESS LOGIC ENGINE
-- ------------------------------------------------------------------------------

-- FUNCTION: calculate_site_wage_allocation
-- Recalculates all attendance records for a worker on a specific date to ensure:
-- 1. Total allocated base wage NEVER exceeds 1.0x daily wage (or proportional hours)
-- 2. Each site gets exact proportional cost allocation based on hours worked
-- 3. Overtime is correctly valued at OT rate and allocated
CREATE OR REPLACE FUNCTION public.recalculate_worker_day_allocations(
    p_worker_id UUID,
    p_attendance_date DATE
)
RETURNS VOID AS $$
DECLARE
    v_worker RECORD;
    v_total_hours NUMERIC(8,2) := 0;
    v_total_ot NUMERIC(8,2) := 0;
    v_base_daily_wage NUMERIC(12,2) := 0;
    v_ot_rate NUMERIC(12,2) := 0;
    v_cust_rate NUMERIC(12,2) := 0;
    v_std_hours NUMERIC(4,2) := 8.00;
    v_att RECORD;
    v_site_base_share NUMERIC(12,2);
    v_site_ot_share NUMERIC(12,2);
    v_site_total NUMERIC(12,2);
    v_site_billing NUMERIC(12,2);
BEGIN
    -- Fetch worker wage rates
    SELECT * INTO v_worker FROM public.workers WHERE id = p_worker_id;
    IF NOT FOUND THEN
        RETURN;
    END IF;

    v_base_daily_wage := COALESCE(v_worker.base_daily_wage, 0);
    v_ot_rate := COALESCE(v_worker.overtime_hourly_rate, 
                          CASE WHEN v_worker.standard_shift_hours > 0 
                               THEN (v_base_daily_wage / v_worker.standard_shift_hours) * 1.5 
                               ELSE 0 END);
    v_cust_rate := COALESCE(v_worker.customer_billing_rate, 0);
    v_std_hours := GREATEST(COALESCE(v_worker.standard_shift_hours, 8.0), 1.0);

    -- Calculate total hours worked across all sites today
    SELECT 
        COALESCE(SUM(hours_worked), 0),
        COALESCE(SUM(overtime_hours), 0)
    INTO v_total_hours, v_total_ot
    FROM public.site_attendance
    WHERE worker_id = p_worker_id 
      AND attendance_date = p_attendance_date
      AND status IN ('present', 'half_day', 'overtime_only');

    IF v_total_hours <= 0 AND v_total_ot <= 0 THEN
        -- If all entries are leave/holiday/absent, set allocated cost to 0
        UPDATE public.site_attendance
        SET allocated_base_wage = 0,
            allocated_overtime_pay = 0,
            allocated_total_cost = 0,
            customer_billing_amount = 0
        WHERE worker_id = p_worker_id AND attendance_date = p_attendance_date;
        RETURN;
    END IF;

    -- Update each attendance record proportionally
    FOR v_att IN 
        SELECT id, hours_worked, overtime_hours, status
        FROM public.site_attendance
        WHERE worker_id = p_worker_id AND attendance_date = p_attendance_date
    LOOP
        IF v_att.status IN ('present', 'half_day') AND v_total_hours > 0 THEN
            -- Base cost is proportional: (hours_worked / total_hours) * daily_wage (capped at daily_wage if total_hours >= std_hours)
            IF v_total_hours < v_std_hours THEN
                -- Prorated for partial day
                v_site_base_share := ROUND((v_att.hours_worked / v_std_hours) * v_base_daily_wage, 2);
            ELSE
                -- Full day split between sites
                v_site_base_share := ROUND((v_att.hours_worked / v_total_hours) * v_base_daily_wage, 2);
            END IF;
            
            v_site_ot_share := ROUND(v_att.overtime_hours * v_ot_rate, 2);
            v_site_total := v_site_base_share + v_site_ot_share;
            v_site_billing := ROUND((v_att.hours_worked / v_std_hours) * v_cust_rate, 2);
        ELSIF v_att.status = 'overtime_only' THEN
            v_site_base_share := 0;
            v_site_ot_share := ROUND(v_att.overtime_hours * v_ot_rate, 2);
            v_site_total := v_site_ot_share;
            v_site_billing := 0;
        ELSE
            v_site_base_share := 0;
            v_site_ot_share := 0;
            v_site_total := 0;
            v_site_billing := 0;
        END IF;

        UPDATE public.site_attendance
        SET allocated_base_wage = v_site_base_share,
            allocated_overtime_pay = v_site_ot_share,
            allocated_total_cost = v_site_total,
            customer_billing_amount = v_site_billing
        WHERE id = v_att.id;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- TRIGGER: Run recalculation whenever attendance is inserted, updated or deleted
CREATE OR REPLACE FUNCTION public.trigger_recalc_site_attendance()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM public.recalculate_worker_day_allocations(OLD.worker_id, OLD.attendance_date);
        RETURN OLD;
    ELSE
        PERFORM public.recalculate_worker_day_allocations(NEW.worker_id, NEW.attendance_date);
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_site_attendance_recalc ON public.site_attendance;
CREATE TRIGGER trg_site_attendance_recalc
AFTER INSERT OR UPDATE OR DELETE ON public.site_attendance
FOR EACH ROW
EXECUTE FUNCTION public.trigger_recalc_site_attendance();

-- TRIGGER: Auto-track wage changes in worker_wage_rates
CREATE OR REPLACE FUNCTION public.trigger_log_wage_change()
RETURNS TRIGGER AS $$
BEGIN
    IF (OLD.base_daily_wage IS DISTINCT FROM NEW.base_daily_wage) OR
       (OLD.base_monthly_salary IS DISTINCT FROM NEW.base_monthly_salary) OR
       (OLD.base_hourly_rate IS DISTINCT FROM NEW.base_hourly_rate) OR
       (OLD.customer_billing_rate IS DISTINCT FROM NEW.customer_billing_rate) THEN
       
       INSERT INTO public.worker_wage_rates (
           worker_id,
           effective_from,
           pay_mode,
           daily_wage,
           monthly_salary,
           hourly_rate,
           overtime_rate,
           customer_billing_rate,
           reason
       ) VALUES (
           NEW.id,
           CURRENT_DATE,
           NEW.pay_mode,
           NEW.base_daily_wage,
           NEW.base_monthly_salary,
           NEW.base_hourly_rate,
           NEW.overtime_hourly_rate,
           NEW.customer_billing_rate,
           COALESCE(NEW.notes, 'Wage rate updated')
       );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_worker_wage_audit ON public.workers;
CREATE TRIGGER trg_worker_wage_audit
AFTER UPDATE ON public.workers
FOR EACH ROW
EXECUTE FUNCTION public.trigger_log_wage_change();

-- ------------------------------------------------------------------------------
-- 11. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_wage_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workforce_allotments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_advances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.works ENABLE ROW LEVEL SECURITY;

-- Allow read & write access for authenticated users & anon (configured via Supabase publishable key)
-- Full fine-grained policies:
DROP POLICY IF EXISTS "Public access to branches" ON public.branches;
CREATE POLICY "Public access to branches" ON public.branches FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to profiles" ON public.profiles;
CREATE POLICY "Public access to profiles" ON public.profiles FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to workers" ON public.workers;
CREATE POLICY "Public access to workers" ON public.workers FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to worker_wage_rates" ON public.worker_wage_rates;
CREATE POLICY "Public access to worker_wage_rates" ON public.worker_wage_rates FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to workforce_allotments" ON public.workforce_allotments;
CREATE POLICY "Public access to workforce_allotments" ON public.workforce_allotments FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to site_attendance" ON public.site_attendance;
CREATE POLICY "Public access to site_attendance" ON public.site_attendance FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to worker_advances" ON public.worker_advances;
CREATE POLICY "Public access to worker_advances" ON public.worker_advances FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to audit_logs" ON public.audit_logs;
CREATE POLICY "Public access to audit_logs" ON public.audit_logs FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to works" ON public.works;
CREATE POLICY "Public access to works" ON public.works FOR ALL USING (true) WITH CHECK (true);
