-- ============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP - COMPLETE DATABASE SCHEMA
-- Generated for Supabase PostgreSQL 15+
-- ============================================================================

-- ============================================================================
-- MIGRATION: 20261117000001_phase1_workforce_attendance.sql
-- ============================================================================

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
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    entity_name VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL,
    old_data JSONB,
    new_data JSONB,
    performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    performer_name VARCHAR(255) DEFAULT 'System Administrator',
    ip_address VARCHAR(50) DEFAULT '127.0.0.1',
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Upgrade existing audit_logs columns if table already existed
DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'table_name'
    ) THEN
        ALTER TABLE public.audit_logs RENAME COLUMN table_name TO entity_name;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'record_id'
    ) THEN
        ALTER TABLE public.audit_logs RENAME COLUMN record_id TO entity_id;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'entity_name'
    ) THEN
        ALTER TABLE public.audit_logs ADD COLUMN entity_name VARCHAR(100) DEFAULT 'system';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'entity_id'
    ) THEN
        ALTER TABLE public.audit_logs ADD COLUMN entity_id VARCHAR(100) DEFAULT 'root';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'performer_name'
    ) THEN
        ALTER TABLE public.audit_logs ADD COLUMN performer_name VARCHAR(255) DEFAULT 'System Administrator';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'branch_id'
    ) THEN
        ALTER TABLE public.audit_logs ADD COLUMN branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_audit_entity ON public.audit_logs(entity_name, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_date ON public.audit_logs(created_at);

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


-- ============================================================================
-- MIGRATION: 20261117000002_phase2_works_expenses_profitability.sql
-- ============================================================================

-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000002_phase2_works_expenses_profitability.sql
-- Phase 2: Central Work Records, Customers, Site Expenses, Imprest Petty Cash,
--          Receipts, Double-Entry GL & Real-Time Project Profitability (P&L)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR WORKS, MODES, STAGES & EXPENSES
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE work_mode AS ENUM (
        'shop_job_order',
        'site_project',
        'service_consultation'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE work_status AS ENUM (
        'enquiry',
        'survey',
        'quoted',
        'approved',
        'in_progress',
        'inspection',
        'completed',
        'closed',
        'on_hold',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE expense_category_type AS ENUM (
        'material_purchase',
        'labour_wages',
        'transport_freight',
        'equipment_rental',
        'subcontractor_charges',
        'food_accommodation',
        'permits_inspection',
        'safety_materials',
        'fuel_vehicle',
        'office_overhead',
        'miscellaneous'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE payment_source AS ENUM (
        'petty_cash',
        'bank_transfer',
        'upi',
        'credit_vendor'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. CUSTOMER MASTER & SITE ADDRESSES (`customers`, `customer_sites`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    customer_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    company_name VARCHAR(255),
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    gstin VARCHAR(50),
    pan VARCHAR(50),
    billing_address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(20),
    credit_limit NUMERIC(12,2) DEFAULT 0.00,
    outstanding_balance NUMERIC(12,2) DEFAULT 0.00,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_branch ON public.customers(branch_id);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_gstin ON public.customers(gstin);

CREATE TABLE IF NOT EXISTS public.customer_sites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    site_name VARCHAR(255) NOT NULL,
    site_address TEXT NOT NULL,
    contact_person VARCHAR(150),
    contact_phone VARCHAR(50),
    city VARCHAR(100),
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_sites_cust ON public.customer_sites(customer_id);

-- ------------------------------------------------------------------------------
-- 3. EXPAND WORKS TABLE (`works`, `work_stages`)
-- ------------------------------------------------------------------------------

-- Ensure all central columns are present on works table
ALTER TABLE public.works 
    ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS site_id UUID REFERENCES public.customer_sites(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS work_mode work_mode DEFAULT 'site_project',
    ADD COLUMN IF NOT EXISTS industry_type VARCHAR(100) DEFAULT 'Construction',
    ADD COLUMN IF NOT EXISTS scope_description TEXT,
    ADD COLUMN IF NOT EXISTS estimated_value NUMERIC(12,2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS contract_value NUMERIC(12,2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS approved_variations_value NUMERIC(12,2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS start_date DATE,
    ADD COLUMN IF NOT EXISTS target_completion_date DATE,
    ADD COLUMN IF NOT EXISTS actual_completion_date DATE,
    ADD COLUMN IF NOT EXISTS assigned_manager_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS assigned_supervisor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS progress_percentage NUMERIC(5,2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS priority VARCHAR(50) DEFAULT 'medium',
    ADD COLUMN IF NOT EXISTS billing_method VARCHAR(50) DEFAULT 'milestone';

CREATE INDEX IF NOT EXISTS idx_works_customer ON public.works(customer_id);
CREATE INDEX IF NOT EXISTS idx_works_mode ON public.works(work_mode);
CREATE INDEX IF NOT EXISTS idx_works_supervisor ON public.works(assigned_supervisor_id);

-- Work Stages / Milestones
CREATE TABLE IF NOT EXISTS public.work_stages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    stage_number INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    weightage_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    planned_start_date DATE,
    planned_end_date DATE,
    actual_end_date DATE,
    progress_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    is_completed BOOLEAN DEFAULT false,
    stage_value NUMERIC(12,2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_work_stages_work ON public.work_stages(work_id);

-- Snag List / Defect Management
CREATE TABLE IF NOT EXISTS public.snag_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    stage_id UUID REFERENCES public.work_stages(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    location_details VARCHAR(255),
    photo_url TEXT,
    assigned_to_worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
    priority VARCHAR(50) DEFAULT 'medium',
    status VARCHAR(50) DEFAULT 'open', -- 'open', 'in_progress', 'resolved', 'closed'
    rework_cost NUMERIC(12,2) DEFAULT 0.00,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_snags_work ON public.snag_items(work_id);

-- ------------------------------------------------------------------------------
-- 4. SUPERVISOR IMPREST / PETTY CASH FLOAT
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.imprest_floats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    supervisor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    account_name VARCHAR(150) NOT NULL,
    float_limit NUMERIC(12,2) NOT NULL DEFAULT 25000.00,
    current_balance NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(supervisor_id)
);

CREATE TABLE IF NOT EXISTS public.imprest_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    float_id UUID NOT NULL REFERENCES public.imprest_floats(id) ON DELETE CASCADE,
    transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
    transaction_type VARCHAR(50) NOT NULL, -- 'top_up', 'site_expense', 'refund_to_bank'
    amount NUMERIC(12,2) NOT NULL,
    linked_expense_id UUID, -- links to site_expenses if type is site_expense
    reference_number VARCHAR(100),
    notes TEXT,
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    balance_after NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_imprest_tx_float ON public.imprest_transactions(float_id);

-- ------------------------------------------------------------------------------
-- 5. DIRECT SITE EXPENSES (`site_expenses`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.site_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    category expense_category_type NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_source payment_source NOT NULL DEFAULT 'petty_cash',
    imprest_float_id UUID REFERENCES public.imprest_floats(id) ON DELETE SET NULL,
    vendor_name VARCHAR(255),
    bill_number VARCHAR(100),
    bill_attachment_url TEXT,
    description TEXT NOT NULL,
    approval_status VARCHAR(50) NOT NULL DEFAULT 'approved', -- 'pending', 'approved', 'rejected'
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    is_billable_to_customer BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_expenses_work ON public.site_expenses(work_id);
CREATE INDEX IF NOT EXISTS idx_site_expenses_category ON public.site_expenses(category);
CREATE INDEX IF NOT EXISTS idx_site_expenses_date ON public.site_expenses(expense_date);

-- ------------------------------------------------------------------------------
-- 6. CUSTOMER RECEIPTS / INBOUND PAYMENTS (`customer_payments`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.customer_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    receipt_number VARCHAR(100) NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_mode VARCHAR(50) NOT NULL DEFAULT 'bank_transfer', -- 'cash', 'upi', 'bank_transfer', 'cheque'
    payment_type VARCHAR(50) NOT NULL DEFAULT 'advance', -- 'advance', 'progress_bill', 'final_settlement', 'retention'
    bank_name VARCHAR(150),
    reference_number VARCHAR(100),
    tds_deducted NUMERIC(12,2) DEFAULT 0.00,
    notes TEXT,
    unadjusted_balance NUMERIC(12,2) DEFAULT 0.00,
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cust_pay_customer ON public.customer_payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_cust_pay_work ON public.customer_payments(work_id);

-- ------------------------------------------------------------------------------
-- 7. DOUBLE-ENTRY GENERAL LEDGER ENGINE (`gl_accounts`, `gl_entries`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.gl_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_code VARCHAR(50) NOT NULL UNIQUE,
    account_name VARCHAR(150) NOT NULL,
    account_type VARCHAR(50) NOT NULL, -- 'asset', 'liability', 'equity', 'revenue', 'expense'
    parent_id UUID REFERENCES public.gl_accounts(id),
    current_balance NUMERIC(14,2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gl_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entry_number VARCHAR(100) NOT NULL,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    account_id UUID NOT NULL REFERENCES public.gl_accounts(id),
    debit_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    credit_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    reference_module VARCHAR(50), -- 'site_expense', 'labour_wage', 'customer_receipt', 'invoice'
    reference_id UUID,
    narration TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CHECK (debit_amount >= 0 AND credit_amount >= 0),
    CHECK ((debit_amount > 0 AND credit_amount = 0) OR (credit_amount > 0 AND debit_amount = 0))
);

CREATE INDEX IF NOT EXISTS idx_gl_entries_account ON public.gl_entries(account_id);
CREATE INDEX IF NOT EXISTS idx_gl_entries_work ON public.gl_entries(work_id);
CREATE INDEX IF NOT EXISTS idx_gl_entries_date ON public.gl_entries(entry_date);

-- ------------------------------------------------------------------------------
-- 8. STORED PROCEDURE: REAL-TIME SITE PROFITABILITY (P&L) CALCULATION
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_project_profitability(p_work_id UUID)
RETURNS TABLE (
    work_id UUID,
    work_number VARCHAR,
    title VARCHAR,
    contract_value NUMERIC,
    approved_variations NUMERIC,
    total_effective_contract NUMERIC,
    progress_pct NUMERIC,
    earned_revenue NUMERIC,
    invoiced_revenue NUMERIC,
    collected_revenue NUMERIC,
    unbilled_work_value NUMERIC,
    direct_labour_cost NUMERIC,
    direct_expenses_cost NUMERIC,
    total_direct_cost NUMERIC,
    gross_profit NUMERIC,
    gross_profit_margin_pct NUMERIC
) AS $$
DECLARE
    v_work RECORD;
    v_labour_cost NUMERIC := 0;
    v_expenses_cost NUMERIC := 0;
    v_invoiced NUMERIC := 0;
    v_collected NUMERIC := 0;
    v_effective_contract NUMERIC := 0;
    v_earned NUMERIC := 0;
    v_unbilled NUMERIC := 0;
    v_total_cost NUMERIC := 0;
    v_gross_profit NUMERIC := 0;
    v_margin NUMERIC := 0;
BEGIN
    SELECT * INTO v_work FROM public.works WHERE id = p_work_id;
    IF NOT FOUND THEN RETURN; END IF;

    v_effective_contract := COALESCE(v_work.contract_value, 0) + COALESCE(v_work.approved_variations_value, 0);
    v_earned := ROUND((COALESCE(v_work.progress_percentage, 0) / 100.0) * v_effective_contract, 2);

    -- Sum labour from site_attendance
    SELECT COALESCE(SUM(allocated_total_cost), 0) INTO v_labour_cost
    FROM public.site_attendance
    WHERE work_id = p_work_id;

    -- Sum direct site expenses
    SELECT COALESCE(SUM(amount), 0) INTO v_expenses_cost
    FROM public.site_expenses
    WHERE work_id = p_work_id AND approval_status = 'approved';

    -- Sum collections
    SELECT COALESCE(SUM(amount), 0) INTO v_collected
    FROM public.customer_payments
    WHERE work_id = p_work_id;

    -- Invoiced (for now from customer payments or billed milestone stages)
    SELECT COALESCE(SUM(stage_value), 0) INTO v_invoiced
    FROM public.work_stages
    WHERE work_id = p_work_id AND is_completed = true;

    v_unbilled := GREATEST(0, v_earned - v_invoiced);
    v_total_cost := v_labour_cost + v_expenses_cost;
    v_gross_profit := v_earned - v_total_cost;

    IF v_earned > 0 THEN
        v_margin := ROUND((v_gross_profit / v_earned) * 100.0, 2);
    ELSE
        v_margin := 0;
    END IF;

    RETURN QUERY SELECT 
        v_work.id,
        v_work.work_number,
        v_work.title,
        COALESCE(v_work.contract_value, 0.00),
        COALESCE(v_work.approved_variations_value, 0.00),
        v_effective_contract,
        COALESCE(v_work.progress_percentage, 0.00),
        v_earned,
        v_invoiced,
        v_collected,
        v_unbilled,
        v_labour_cost,
        v_expenses_cost,
        v_total_cost,
        v_gross_profit,
        v_margin;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.snag_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imprest_floats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imprest_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gl_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gl_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to customers" ON public.customers;
CREATE POLICY "Public access to customers" ON public.customers FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to customer_sites" ON public.customer_sites;
CREATE POLICY "Public access to customer_sites" ON public.customer_sites FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to work_stages" ON public.work_stages;
CREATE POLICY "Public access to work_stages" ON public.work_stages FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to snag_items" ON public.snag_items;
CREATE POLICY "Public access to snag_items" ON public.snag_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to imprest_floats" ON public.imprest_floats;
CREATE POLICY "Public access to imprest_floats" ON public.imprest_floats FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to imprest_transactions" ON public.imprest_transactions;
CREATE POLICY "Public access to imprest_transactions" ON public.imprest_transactions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to site_expenses" ON public.site_expenses;
CREATE POLICY "Public access to site_expenses" ON public.site_expenses FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to customer_payments" ON public.customer_payments;
CREATE POLICY "Public access to customer_payments" ON public.customer_payments FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to gl_accounts" ON public.gl_accounts;
CREATE POLICY "Public access to gl_accounts" ON public.gl_accounts FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to gl_entries" ON public.gl_entries;
CREATE POLICY "Public access to gl_entries" ON public.gl_entries FOR ALL USING (true) WITH CHECK (true);


-- ============================================================================
-- MIGRATION: 20261117000003_phase3_quotations_contracts_billing.sql
-- ============================================================================

-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000003_phase3_quotations_contracts_billing.sql
-- Phase 3: Quotations, Multi-Type Pricing, Role-Based Discounts, Contracts,
--          Advances, Running Account (RA) Bills & Retention Accounting
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR QUOTATIONS, CONTRACTS & BILLING
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE quotation_status AS ENUM (
        'draft',
        'pending_approval',
        'sent_to_customer',
        'approved',
        'rejected',
        'converted_to_contract',
        'expired'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE contract_status AS ENUM (
        'draft',
        'active',
        'in_progress',
        'completed',
        'terminated',
        'amended'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE invoice_type AS ENUM (
        'advance_invoice',
        'running_account_bill',
        'final_tax_invoice',
        'proforma_invoice',
        'retention_release',
        'credit_note',
        'debit_note'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE invoice_status AS ENUM (
        'draft',
        'approved',
        'sent',
        'partially_paid',
        'paid',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. QUOTATIONS MASTER & LINE ITEMS (`quotations`, `quotation_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.quotations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    quotation_number VARCHAR(100) NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    version_number INT NOT NULL DEFAULT 1,
    title VARCHAR(255) NOT NULL,
    scope_summary TEXT,
    pricing_type VARCHAR(50) DEFAULT 'trade_wise', -- 'room_wise', 'area_wise', 'trade_wise', 'material_labour'
    
    -- Financial calculations:
    direct_cost_subtotal NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    wastage_allowance_pct NUMERIC(5,2) DEFAULT 5.00,
    wastage_amount NUMERIC(14,2) DEFAULT 0.00,
    contingency_pct NUMERIC(5,2) DEFAULT 3.00,
    contingency_amount NUMERIC(14,2) DEFAULT 0.00,
    target_profit_margin_pct NUMERIC(5,2) DEFAULT 25.00,
    base_selling_price NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    
    -- Discount & approvals:
    discount_pct NUMERIC(5,2) DEFAULT 0.00,
    discount_amount NUMERIC(14,2) DEFAULT 0.00,
    discount_approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    discount_approval_status VARCHAR(50) DEFAULT 'not_required', -- 'not_required', 'pending_approval', 'approved', 'rejected'
    
    -- Tax & Totals:
    taxable_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    gst_rate_pct NUMERIC(5,2) DEFAULT 18.00,
    cgst_amount NUMERIC(14,2) DEFAULT 0.00,
    sgst_amount NUMERIC(14,2) DEFAULT 0.00,
    igst_amount NUMERIC(14,2) DEFAULT 0.00,
    grand_total NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    
    valid_until DATE NOT NULL,
    terms_conditions TEXT,
    status quotation_status NOT NULL DEFAULT 'draft',
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quotations_cust ON public.quotations(customer_id);
CREATE INDEX IF NOT EXISTS idx_quotations_work ON public.quotations(work_id);
CREATE INDEX IF NOT EXISTS idx_quotations_status ON public.quotations(status);

CREATE TABLE IF NOT EXISTS public.quotation_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id UUID NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
    item_type VARCHAR(50) NOT NULL DEFAULT 'material', -- 'material', 'labour', 'subcontract', 'service'
    item_code VARCHAR(50),
    description TEXT NOT NULL,
    area_or_room VARCHAR(100), -- 'Basement Riser', 'Master Bedroom', 'Tower A'
    trade VARCHAR(100), -- 'plumbing', 'electrical', 'carpentry'
    quantity NUMERIC(12,2) NOT NULL DEFAULT 1.00,
    uom VARCHAR(20) NOT NULL DEFAULT 'Nos', -- 'Nos', 'Rft', 'SqFt', 'CuM', 'Days', 'Hours'
    unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    wastage_pct NUMERIC(5,2) DEFAULT 0.00,
    unit_price NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_price NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    gst_rate_pct NUMERIC(5,2) DEFAULT 18.00,
    gst_amount NUMERIC(12,2) DEFAULT 0.00,
    is_optional BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quote_items_quote ON public.quotation_items(quotation_id);

-- ------------------------------------------------------------------------------
-- 3. CONTRACTS & PAYMENT SCHEDULES (`contracts`, `contract_payment_schedules`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.contracts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    contract_number VARCHAR(100) NOT NULL UNIQUE,
    quotation_id UUID REFERENCES public.quotations(id) ON DELETE SET NULL,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    scope_of_work TEXT,
    
    contract_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    approved_variations_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    total_contract_value NUMERIC(14,2) GENERATED ALWAYS AS (contract_value + approved_variations_value) STORED,
    
    -- Advance & Retention Terms:
    advance_required_pct NUMERIC(5,2) DEFAULT 20.00,
    advance_amount_required NUMERIC(14,2) DEFAULT 0.00,
    advance_collected NUMERIC(14,2) DEFAULT 0.00,
    
    retention_pct NUMERIC(5,2) DEFAULT 5.00,
    retention_total_withheld NUMERIC(14,2) DEFAULT 0.00,
    retention_released NUMERIC(14,2) DEFAULT 0.00,
    retention_release_date DATE,
    
    warranty_period_months INT DEFAULT 12,
    penalty_terms TEXT,
    terms_conditions TEXT,
    start_date DATE NOT NULL,
    target_completion_date DATE NOT NULL,
    actual_completion_date DATE,
    status contract_status NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contracts_work ON public.contracts(work_id);
CREATE INDEX IF NOT EXISTS idx_contracts_cust ON public.contracts(customer_id);

CREATE TABLE IF NOT EXISTS public.contract_payment_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
    stage_id UUID REFERENCES public.work_stages(id) ON DELETE SET NULL,
    milestone_name VARCHAR(255) NOT NULL,
    milestone_pct NUMERIC(5,2) NOT NULL,
    milestone_value NUMERIC(14,2) NOT NULL,
    due_date DATE,
    is_billed BOOLEAN DEFAULT false,
    billed_invoice_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contract_sched_contract ON public.contract_payment_schedules(contract_id);

-- ------------------------------------------------------------------------------
-- 4. INVOICES & RUNNING ACCOUNT (RA) BILLS (`invoices`, `invoice_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    invoice_number VARCHAR(100) NOT NULL UNIQUE,
    invoice_type invoice_type NOT NULL DEFAULT 'running_account_bill',
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    bill_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    
    -- RA Cumulative Tracking:
    previous_cumulative_billed NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    current_work_done_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    cumulative_work_done_value NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    
    -- Deductions & Adjustments:
    advance_adjusted NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    retention_deducted NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    other_deductions NUMERIC(14,2) DEFAULT 0.00,
    
    -- Taxable & GST:
    taxable_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    cgst_rate_pct NUMERIC(5,2) DEFAULT 9.00,
    cgst_amount NUMERIC(14,2) DEFAULT 0.00,
    sgst_rate_pct NUMERIC(5,2) DEFAULT 9.00,
    sgst_amount NUMERIC(14,2) DEFAULT 0.00,
    igst_rate_pct NUMERIC(5,2) DEFAULT 0.00,
    igst_amount NUMERIC(14,2) DEFAULT 0.00,
    
    net_payable NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    amount_paid NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    balance_due NUMERIC(14,2) GENERATED ALWAYS AS (net_payable - amount_paid) STORED,
    
    status invoice_status NOT NULL DEFAULT 'draft',
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_work ON public.invoices(work_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON public.invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_type ON public.invoices(invoice_type);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);

CREATE TABLE IF NOT EXISTS public.invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    stage_id UUID REFERENCES public.work_stages(id) ON DELETE SET NULL,
    description TEXT NOT NULL,
    area_or_item VARCHAR(100),
    quantity NUMERIC(12,2) NOT NULL DEFAULT 1.00,
    uom VARCHAR(20) NOT NULL DEFAULT 'Item',
    agreed_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON public.invoice_items(invoice_id);

-- ------------------------------------------------------------------------------
-- 5. RETENTION ACCOUNTING & TRACKING (`retention_records`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.retention_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    withheld_date DATE NOT NULL DEFAULT CURRENT_DATE,
    retention_amount NUMERIC(14,2) NOT NULL CHECK (retention_amount > 0),
    due_release_date DATE NOT NULL,
    released_date DATE,
    release_invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'withheld', -- 'withheld', 'due_for_release', 'released', 'forfeited'
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_retention_work ON public.retention_records(work_id);
CREATE INDEX IF NOT EXISTS idx_retention_status ON public.retention_records(status);

-- ------------------------------------------------------------------------------
-- 6. CRITICAL STORED PROCEDURE: PREVENT BILLING BEYOND CONTRACT VALUE
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.check_invoice_billing_limit()
RETURNS TRIGGER AS $$
DECLARE
    v_contract RECORD;
    v_max_billable NUMERIC := 0;
    v_total_cumulative NUMERIC := 0;
BEGIN
    -- Only check for RA Bills and Final Invoices
    IF NEW.invoice_type IN ('running_account_bill', 'final_tax_invoice') AND NEW.contract_id IS NOT NULL THEN
        SELECT * INTO v_contract FROM public.contracts WHERE id = NEW.contract_id;
        IF FOUND THEN
            v_max_billable := v_contract.total_contract_value;
            
            -- Cumulative work done cannot exceed maximum approved contract value
            IF NEW.cumulative_work_done_value > v_max_billable THEN
                RAISE EXCEPTION 'Billing Safety Violation: Cumulative billed work done (₹%) exceeds approved contract limit of ₹%. Approved variations must be added to contract before billing.',
                    NEW.cumulative_work_done_value, v_max_billable;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_invoice_limit_check ON public.invoices;
CREATE TRIGGER trg_invoice_limit_check
BEFORE INSERT OR UPDATE ON public.invoices
FOR EACH ROW
EXECUTE FUNCTION public.check_invoice_billing_limit();

-- ------------------------------------------------------------------------------
-- 7. STORED PROCEDURE: ONE-CLICK CONVERT QUOTATION TO LEGAL CONTRACT
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.convert_quotation_to_contract(p_quotation_id UUID)
RETURNS UUID AS $$
DECLARE
    v_quote RECORD;
    v_new_contract_id UUID;
    v_contract_num VARCHAR;
BEGIN
    SELECT * INTO v_quote FROM public.quotations WHERE id = p_quotation_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quotation not found';
    END IF;

    IF v_quote.status = 'converted_to_contract' THEN
        RAISE EXCEPTION 'Quotation has already been converted to a contract to prevent duplicate records.';
    END IF;

    v_contract_num := 'CNT-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(FLOOR(RANDOM() * 9000 + 1000)::TEXT, 4, '0');
    v_new_contract_id := gen_random_uuid();

    -- Insert into contracts
    INSERT INTO public.contracts (
        id,
        branch_id,
        contract_number,
        quotation_id,
        work_id,
        customer_id,
        title,
        scope_of_work,
        contract_value,
        approved_variations_value,
        advance_required_pct,
        advance_amount_required,
        advance_collected,
        retention_pct,
        warranty_period_months,
        terms_conditions,
        start_date,
        target_completion_date,
        status
    ) VALUES (
        v_new_contract_id,
        v_quote.branch_id,
        v_contract_num,
        v_quote.id,
        v_quote.work_id,
        v_quote.customer_id,
        v_quote.title,
        v_quote.scope_summary,
        v_quote.grand_total,
        0.00,
        20.00,
        ROUND(v_quote.grand_total * 0.20, 2),
        0.00,
        5.00,
        12,
        v_quote.terms_conditions,
        CURRENT_DATE,
        CURRENT_DATE + INTERVAL '60 days',
        'active'
    );

    -- Mark quotation as converted
    UPDATE public.quotations
    SET status = 'converted_to_contract',
        updated_at = NOW()
    WHERE id = p_quotation_id;

    RETURN v_new_contract_id;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_payment_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retention_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to quotations" ON public.quotations;
CREATE POLICY "Public access to quotations" ON public.quotations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to quotation_items" ON public.quotation_items;
CREATE POLICY "Public access to quotation_items" ON public.quotation_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to contracts" ON public.contracts;
CREATE POLICY "Public access to contracts" ON public.contracts FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to contract_payment_schedules" ON public.contract_payment_schedules;
CREATE POLICY "Public access to contract_payment_schedules" ON public.contract_payment_schedules FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to invoices" ON public.invoices;
CREATE POLICY "Public access to invoices" ON public.invoices FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to invoice_items" ON public.invoice_items;
CREATE POLICY "Public access to invoice_items" ON public.invoice_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to retention_records" ON public.retention_records;
CREATE POLICY "Public access to retention_records" ON public.retention_records FOR ALL USING (true) WITH CHECK (true);


-- ============================================================================
-- MIGRATION: 20261117000004_phase4_inventory_tools.sql
-- ============================================================================

-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000004_phase4_inventory_tools.sql
-- Phase 4: Multi-Location Stock, Requisitions, Store-to-Site Transfers,
--          Returns, Site Reconciliation & Tool / Equipment Register
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR INVENTORY, LOCATIONS & TOOLS
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE location_type AS ENUM (
        'main_godown',
        'site_store',
        'workshop',
        'van_stock',
        'customer_supplied'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE item_category AS ENUM (
        'pipes_fittings',
        'electrical_wiring',
        'lumber_wood',
        'paints_chemicals',
        'sanitary_fixtures',
        'tiles_flooring',
        'hardware_fasteners',
        'precious_metals',
        'fabrics_trims',
        'safety_ppe',
        'consumables'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE transfer_status AS ENUM (
        'draft',
        'dispatched',
        'received_at_site',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE tool_condition AS ENUM (
        'brand_new',
        'good',
        'fair',
        'needs_repair',
        'damaged',
        'lost'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. STOCK LOCATIONS (`stock_locations`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.stock_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    location_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    location_type location_type NOT NULL DEFAULT 'main_godown',
    work_id UUID REFERENCES public.works(id) ON DELETE CASCADE, -- Linked if type is site_store
    address TEXT,
    contact_person VARCHAR(150),
    contact_phone VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_loc_type ON public.stock_locations(location_type);
CREATE INDEX IF NOT EXISTS idx_stock_loc_work ON public.stock_locations(work_id);

-- ------------------------------------------------------------------------------
-- 3. INVENTORY ITEMS & STOCK BALANCES (`inventory_items`, `stock_balances`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    item_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category item_category NOT NULL,
    uom VARCHAR(20) NOT NULL DEFAULT 'Nos', -- 'Nos', 'Rft', 'SqFt', 'Ltr', 'Kg', 'Bags'
    purchase_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    selling_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    gst_rate_pct NUMERIC(5,2) DEFAULT 18.00,
    hsn_code VARCHAR(50),
    standard_wastage_pct NUMERIC(5,2) DEFAULT 5.00,
    is_billable BOOLEAN DEFAULT true,
    has_batch_tracking BOOLEAN DEFAULT false,
    primary_vendor_name VARCHAR(255),
    notes TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_items_cat ON public.inventory_items(category);
CREATE INDEX IF NOT EXISTS idx_inv_items_code ON public.inventory_items(item_code);

CREATE TABLE IF NOT EXISTS public.stock_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE CASCADE,
    quantity_on_hand NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (quantity_on_hand >= 0),
    min_reorder_level NUMERIC(12,2) DEFAULT 10.00,
    last_counted_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(item_id, location_id)
);

CREATE INDEX IF NOT EXISTS idx_stock_bal_item ON public.stock_balances(item_id);
CREATE INDEX IF NOT EXISTS idx_stock_bal_loc ON public.stock_balances(location_id);

-- ------------------------------------------------------------------------------
-- 4. MATERIAL REQUISITIONS (`material_requisitions`, `requisition_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.material_requisitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    requisition_number VARCHAR(100) NOT NULL UNIQUE,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    stage_id UUID REFERENCES public.work_stages(id) ON DELETE SET NULL,
    request_date DATE NOT NULL DEFAULT CURRENT_DATE,
    required_by_date DATE NOT NULL,
    urgency VARCHAR(50) DEFAULT 'normal', -- 'low', 'normal', 'urgent'
    supervisor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'dispatched', 'fulfilled', 'rejected'
    notes TEXT,
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mat_req_work ON public.material_requisitions(work_id);

CREATE TABLE IF NOT EXISTS public.requisition_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requisition_id UUID NOT NULL REFERENCES public.material_requisitions(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
    quantity_requested NUMERIC(12,2) NOT NULL CHECK (quantity_requested > 0),
    quantity_approved NUMERIC(12,2) DEFAULT 0.00,
    quantity_dispatched NUMERIC(12,2) DEFAULT 0.00,
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_req_items_req ON public.requisition_items(requisition_id);

-- ------------------------------------------------------------------------------
-- 5. STOCK TRANSFERS & RETURNS (`stock_transfers`, `transfer_items`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.stock_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    transfer_number VARCHAR(100) NOT NULL UNIQUE,
    source_location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE RESTRICT,
    destination_location_id UUID NOT NULL REFERENCES public.stock_locations(id) ON DELETE RESTRICT,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL, -- Target project
    transfer_date DATE NOT NULL DEFAULT CURRENT_DATE,
    transfer_type VARCHAR(50) NOT NULL DEFAULT 'store_to_site', -- 'store_to_site', 'site_to_site', 'site_to_store_return'
    vehicle_or_van VARCHAR(100),
    driver_name VARCHAR(150),
    status transfer_status NOT NULL DEFAULT 'dispatched',
    dispatched_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    received_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    received_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transfers_src ON public.stock_transfers(source_location_id);
CREATE INDEX IF NOT EXISTS idx_transfers_dest ON public.stock_transfers(destination_location_id);
CREATE INDEX IF NOT EXISTS idx_transfers_work ON public.stock_transfers(work_id);

CREATE TABLE IF NOT EXISTS public.transfer_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_id UUID NOT NULL REFERENCES public.stock_transfers(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
    quantity NUMERIC(12,2) NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_cost NUMERIC(14,2) GENERATED ALWAYS AS (quantity * unit_cost) STORED
);

CREATE INDEX IF NOT EXISTS idx_transfer_items_tx ON public.transfer_items(transfer_id);

-- ------------------------------------------------------------------------------
-- 6. SITE MATERIAL RECONCILIATIONS (`site_material_reconciliations`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.site_material_reconciliations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
    reconciliation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity_received NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    quantity_consumed NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    quantity_returned NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    quantity_wastage NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    quantity_on_site NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    is_balanced BOOLEAN GENERATED ALWAYS AS (
        ROUND(quantity_received, 2) = ROUND(quantity_consumed + quantity_returned + quantity_wastage + quantity_on_site, 2)
    ) STORED,
    excess_usage_detected BOOLEAN DEFAULT false,
    supervisor_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(work_id, item_id, reconciliation_date)
);

CREATE INDEX IF NOT EXISTS idx_mat_recon_work ON public.site_material_reconciliations(work_id);

-- ------------------------------------------------------------------------------
-- 7. TOOLS & EQUIPMENT REGISTER (`tools`, `tool_assignments`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    tool_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL, -- 'Power Tools', 'Piping Dies', 'Laser Levels', 'Generators', 'Safety Harnesses'
    serial_number VARCHAR(100),
    purchase_date DATE,
    purchase_value NUMERIC(12,2) DEFAULT 0.00,
    daily_rental_rate NUMERIC(12,2) DEFAULT 0.00,
    current_condition tool_condition NOT NULL DEFAULT 'good',
    current_location_id UUID REFERENCES public.stock_locations(id) ON DELETE SET NULL,
    assigned_to_worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
    assigned_to_work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    is_available BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tools_code ON public.tools(tool_code);
CREATE INDEX IF NOT EXISTS idx_tools_available ON public.tools(is_available);

CREATE TABLE IF NOT EXISTS public.tool_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tool_id UUID NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
    worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
    work_id UUID REFERENCES public.works(id) ON DELETE SET NULL,
    issued_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_return_date DATE NOT NULL,
    actual_return_date DATE,
    condition_at_issue tool_condition NOT NULL DEFAULT 'good',
    condition_at_return tool_condition,
    damage_fee_charged NUMERIC(12,2) DEFAULT 0.00,
    rental_cost_charged NUMERIC(12,2) DEFAULT 0.00,
    issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    inspected_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- 'active', 'returned', 'overdue', 'lost'
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tool_assign_tool ON public.tool_assignments(tool_id);
CREATE INDEX IF NOT EXISTS idx_tool_assign_worker ON public.tool_assignments(worker_id);
CREATE INDEX IF NOT EXISTS idx_tool_assign_work ON public.tool_assignments(work_id);

-- ------------------------------------------------------------------------------
-- 8. STORED PROCEDURE: EXECUTE TRANSFER & ADJUST BALANCES
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.execute_stock_transfer(
    p_transfer_id UUID
)
RETURNS VOID AS $$
DECLARE
    v_tx RECORD;
    v_item RECORD;
    v_src_balance NUMERIC;
BEGIN
    SELECT * INTO v_tx FROM public.stock_transfers WHERE id = p_transfer_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Transfer record not found'; END IF;

    FOR v_item IN SELECT * FROM public.transfer_items WHERE transfer_id = p_transfer_id LOOP
        -- Check source location balance
        SELECT quantity_on_hand INTO v_src_balance
        FROM public.stock_balances
        WHERE item_id = v_item.item_id AND location_id = v_tx.source_location_id;

        IF COALESCE(v_src_balance, 0) < v_item.quantity THEN
            RAISE EXCEPTION 'Negative Stock Protection: Insufficient inventory at source location for item %. Available: %, Requested: %',
                v_item.item_id, COALESCE(v_src_balance, 0), v_item.quantity;
        END IF;

        -- Deduct from source
        UPDATE public.stock_balances
        SET quantity_on_hand = quantity_on_hand - v_item.quantity,
            updated_at = NOW()
        WHERE item_id = v_item.item_id AND location_id = v_tx.source_location_id;

        -- Credit destination
        INSERT INTO public.stock_balances (item_id, location_id, quantity_on_hand, updated_at)
        VALUES (v_item.item_id, v_tx.destination_location_id, v_item.quantity, NOW())
        ON CONFLICT (item_id, location_id) DO UPDATE
        SET quantity_on_hand = public.stock_balances.quantity_on_hand + EXCLUDED.quantity_on_hand,
            updated_at = NOW();
    END LOOP;

    UPDATE public.stock_transfers
    SET status = 'received_at_site',
        received_at = NOW()
    WHERE id = p_transfer_id;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.stock_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_requisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requisition_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfer_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_material_reconciliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tool_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to stock_locations" ON public.stock_locations;
CREATE POLICY "Public access to stock_locations" ON public.stock_locations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to inventory_items" ON public.inventory_items;
CREATE POLICY "Public access to inventory_items" ON public.inventory_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to stock_balances" ON public.stock_balances;
CREATE POLICY "Public access to stock_balances" ON public.stock_balances FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to material_requisitions" ON public.material_requisitions;
CREATE POLICY "Public access to material_requisitions" ON public.material_requisitions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to requisition_items" ON public.requisition_items;
CREATE POLICY "Public access to requisition_items" ON public.requisition_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to stock_transfers" ON public.stock_transfers;
CREATE POLICY "Public access to stock_transfers" ON public.stock_transfers FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to transfer_items" ON public.transfer_items;
CREATE POLICY "Public access to transfer_items" ON public.transfer_items FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to site_material_reconciliations" ON public.site_material_reconciliations;
CREATE POLICY "Public access to site_material_reconciliations" ON public.site_material_reconciliations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to tools" ON public.tools;
CREATE POLICY "Public access to tools" ON public.tools FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to tool_assignments" ON public.tool_assignments;
CREATE POLICY "Public access to tool_assignments" ON public.tool_assignments FOR ALL USING (true) WITH CHECK (true);


-- ============================================================================
-- MIGRATION: 20261117000005_phase5_measurements_variations_snags.sql
-- ============================================================================

-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000005_phase5_measurements_variations_snags.sql
-- Phase 5: Measurement Sheets (L x B x H + Deductions), Work Variations & Scope
--          Amendments, Snag List Defect Tracking & Project Handover Certificates
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR MEASUREMENTS, VARIATIONS & HANDOVER
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE measurement_calc_type AS ENUM (
        'addition',
        'deduction'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE variation_type AS ENUM (
        'additional_work',
        'reduced_scope',
        'revised_quantity',
        'rate_adjustment'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE variation_status AS ENUM (
        'draft',
        'submitted',
        'manager_approved',
        'customer_approved',
        'rejected',
        'billed'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE handover_status AS ENUM (
        'draft',
        'pending_customer_signature',
        'signed_and_completed'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. MEASUREMENT SHEETS & CALCULATION LINES (`measurement_sheets`, `measurement_lines`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.measurement_sheets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    sheet_number VARCHAR(100) NOT NULL UNIQUE,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    stage_id UUID REFERENCES public.work_stages(id) ON DELETE SET NULL,
    contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    measurement_date DATE NOT NULL DEFAULT CURRENT_DATE,
    measurement_type VARCHAR(50) NOT NULL DEFAULT 'area', -- 'area', 'volume', 'length', 'units'
    uom VARCHAR(20) NOT NULL DEFAULT 'SqFt', -- 'SqFt', 'SqM', 'Rft', 'CuM', 'Nos'
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    status VARCHAR(50) NOT NULL DEFAULT 'draft', -- 'draft', 'submitted', 'verified', 'billed'
    total_net_quantity NUMERIC(14,3) NOT NULL DEFAULT 0.000,
    unit_rate NUMERIC(12,2) DEFAULT 0.00,
    total_measured_value NUMERIC(14,2) GENERATED ALWAYS AS (ROUND(total_net_quantity * unit_rate, 2)) STORED,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meas_sheet_work ON public.measurement_sheets(work_id);
CREATE INDEX IF NOT EXISTS idx_meas_sheet_stage ON public.measurement_sheets(stage_id);

CREATE TABLE IF NOT EXISTS public.measurement_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sheet_id UUID NOT NULL REFERENCES public.measurement_sheets(id) ON DELETE CASCADE,
    line_number INTEGER NOT NULL,
    description VARCHAR(255) NOT NULL,
    calculation_type measurement_calc_type NOT NULL DEFAULT 'addition',
    nos NUMERIC(8,2) NOT NULL DEFAULT 1.00 CHECK (nos > 0),
    length NUMERIC(10,3) NOT NULL DEFAULT 0.000,
    breadth NUMERIC(10,3) NOT NULL DEFAULT 0.000,
    height_or_depth NUMERIC(10,3) NOT NULL DEFAULT 0.000,
    line_quantity NUMERIC(14,3) NOT NULL DEFAULT 0.000,
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_meas_lines_sheet ON public.measurement_lines(sheet_id);

-- ------------------------------------------------------------------------------
-- 3. WORK VARIATIONS & SCOPE AMENDMENTS (`work_variations`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.work_variations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    variation_number VARCHAR(100) NOT NULL UNIQUE,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    variation_type variation_type NOT NULL DEFAULT 'additional_work',
    scope_description TEXT NOT NULL,
    requested_by VARCHAR(100) NOT NULL DEFAULT 'customer', -- 'customer', 'contractor', 'consultant', 'site_engineer'
    submission_date DATE NOT NULL DEFAULT CURRENT_DATE,
    estimated_cost NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    quoted_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    approved_amount NUMERIC(14,2) DEFAULT 0.00,
    status variation_status NOT NULL DEFAULT 'submitted',
    manager_approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    manager_approved_at TIMESTAMPTZ,
    customer_approval_doc_url TEXT,
    customer_approved_at TIMESTAMPTZ,
    is_billed BOOLEAN DEFAULT false,
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_work_var_work ON public.work_variations(work_id);
CREATE INDEX IF NOT EXISTS idx_work_var_status ON public.work_variations(status);

-- ------------------------------------------------------------------------------
-- 4. HANDOVER CERTIFICATES (`handover_certificates`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.handover_certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    certificate_number VARCHAR(100) NOT NULL UNIQUE,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    handover_date DATE NOT NULL DEFAULT CURRENT_DATE,
    warranty_start_date DATE NOT NULL,
    warranty_end_date DATE NOT NULL,
    all_snags_resolved BOOLEAN NOT NULL DEFAULT false,
    material_reconciliation_closed BOOLEAN NOT NULL DEFAULT false,
    tools_returned_verified BOOLEAN NOT NULL DEFAULT false,
    customer_signoff_by VARCHAR(150),
    customer_signoff_date DATE,
    contractor_signoff_by VARCHAR(150),
    contractor_signoff_date DATE,
    status handover_status NOT NULL DEFAULT 'draft',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hnd_work ON public.handover_certificates(work_id);
CREATE INDEX IF NOT EXISTS idx_hnd_cust ON public.handover_certificates(customer_id);

-- ------------------------------------------------------------------------------
-- 5. STORED PROCEDURE: RECALCULATE APPROVED VARIATIONS INTO CONTRACT LIMIT
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.recalculate_work_variation_cap(
    p_work_id UUID
)
RETURNS NUMERIC AS $$
DECLARE
    v_total_approved_variations NUMERIC(14,2) := 0.00;
BEGIN
    SELECT COALESCE(SUM(approved_amount), 0.00)
    INTO v_total_approved_variations
    FROM public.work_variations
    WHERE work_id = p_work_id AND status = 'customer_approved';

    UPDATE public.works
    SET approved_variations_value = v_total_approved_variations,
        updated_at = NOW()
    WHERE id = p_work_id;

    RETURN v_total_approved_variations;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.measurement_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.measurement_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_variations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handover_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to measurement_sheets" ON public.measurement_sheets;
CREATE POLICY "Public access to measurement_sheets" ON public.measurement_sheets FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to measurement_lines" ON public.measurement_lines;
CREATE POLICY "Public access to measurement_lines" ON public.measurement_lines FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to work_variations" ON public.work_variations;
CREATE POLICY "Public access to work_variations" ON public.work_variations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to handover_certificates" ON public.handover_certificates;
CREATE POLICY "Public access to handover_certificates" ON public.handover_certificates FOR ALL USING (true) WITH CHECK (true);


-- ============================================================================
-- MIGRATION: 20261117000006_phase6_vendors_subcontractors.sql
-- ============================================================================

-- ==============================================================================
-- UNIVERSAL WORK, SITE, WORKFORCE & BILLING ERP
-- Migration: 20261117000006_phase6_vendors_subcontractors.sql
-- Phase 6: Vendors, Suppliers, Rate Cards, Subcontract Orders, Verification,
--          TDS Withholding & Vendor Payment Disbursements
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENUMS FOR VENDORS & SUBCONTRACTORS
-- ------------------------------------------------------------------------------

DO $$ BEGIN
    CREATE TYPE vendor_type AS ENUM (
        'material_supplier',
        'subcontractor',
        'equipment_rental',
        'transport_logistics',
        'consultant'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE subcontract_status AS ENUM (
        'draft',
        'active',
        'completed',
        'terminated'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE vendor_bill_status AS ENUM (
        'submitted',
        'supervisor_verified',
        'approved',
        'paid',
        'partially_paid',
        'rejected'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ------------------------------------------------------------------------------
-- 2. VENDORS & SUPPLIERS MASTER (`vendors`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.vendors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    vendor_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    company_name VARCHAR(255),
    vendor_type vendor_type NOT NULL DEFAULT 'material_supplier',
    trade VARCHAR(100),
    contact_person VARCHAR(150),
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(100),
    gstin VARCHAR(50),
    pan VARCHAR(50),
    tds_section VARCHAR(20) DEFAULT '194C', -- '194C' (1% ind / 2% corp), '194J' (10% tech)
    tds_rate_pct NUMERIC(5,2) DEFAULT 2.00,
    credit_period_days INTEGER DEFAULT 30,
    bank_name VARCHAR(150),
    bank_account_no VARCHAR(100),
    bank_ifsc VARCHAR(50),
    address TEXT,
    outstanding_payable NUMERIC(14,2) DEFAULT 0.00,
    rating NUMERIC(3,1) DEFAULT 4.5,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vendors_code ON public.vendors(vendor_code);
CREATE INDEX IF NOT EXISTS idx_vendors_type ON public.vendors(vendor_type);

-- ------------------------------------------------------------------------------
-- 3. VENDOR RATE CARDS (`vendor_rate_cards`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.vendor_rate_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
    item_or_service_name VARCHAR(255) NOT NULL,
    uom VARCHAR(20) NOT NULL DEFAULT 'Nos',
    agreed_rate NUMERIC(12,2) NOT NULL CHECK (agreed_rate >= 0),
    valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_until DATE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rate_cards_vendor ON public.vendor_rate_cards(vendor_id);

-- ------------------------------------------------------------------------------
-- 4. SUBCONTRACT WORK ORDERS (`subcontract_orders`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.subcontract_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    order_number VARCHAR(100) NOT NULL UNIQUE,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    scope_of_work TEXT NOT NULL,
    order_value NUMERIC(14,2) NOT NULL CHECK (order_value > 0),
    advance_amount NUMERIC(14,2) DEFAULT 0.00,
    advance_paid NUMERIC(14,2) DEFAULT 0.00,
    retention_pct NUMERIC(5,2) DEFAULT 5.00,
    retention_withheld NUMERIC(14,2) DEFAULT 0.00,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    target_completion_date DATE NOT NULL,
    status subcontract_status NOT NULL DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sub_orders_work ON public.subcontract_orders(work_id);
CREATE INDEX IF NOT EXISTS idx_sub_orders_vendor ON public.subcontract_orders(vendor_id);

-- ------------------------------------------------------------------------------
-- 5. SUBCONTRACT BILLS & TDS WITHHOLDING (`subcontract_bills`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.subcontract_bills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    bill_number VARCHAR(100) NOT NULL,
    order_id UUID NOT NULL REFERENCES public.subcontract_orders(id) ON DELETE RESTRICT,
    work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    bill_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    gross_amount NUMERIC(14,2) NOT NULL CHECK (gross_amount > 0),
    advance_deduction NUMERIC(14,2) DEFAULT 0.00,
    retention_deduction NUMERIC(14,2) DEFAULT 0.00,
    tds_deduction NUMERIC(14,2) DEFAULT 0.00,
    penalty_deduction NUMERIC(14,2) DEFAULT 0.00,
    taxable_amount NUMERIC(14,2) GENERATED ALWAYS AS (ROUND(gross_amount - advance_deduction - retention_deduction - penalty_deduction, 2)) STORED,
    gst_rate_pct NUMERIC(5,2) DEFAULT 18.00,
    gst_amount NUMERIC(14,2) DEFAULT 0.00,
    net_payable NUMERIC(14,2) NOT NULL,
    amount_paid NUMERIC(14,2) DEFAULT 0.00,
    balance_due NUMERIC(14,2) NOT NULL,
    supervisor_verified BOOLEAN DEFAULT false,
    supervisor_verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    supervisor_verified_at TIMESTAMPTZ,
    manager_approved BOOLEAN DEFAULT false,
    manager_approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    manager_approved_at TIMESTAMPTZ,
    status vendor_bill_status NOT NULL DEFAULT 'submitted',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sub_bills_order ON public.subcontract_bills(order_id);
CREATE INDEX IF NOT EXISTS idx_sub_bills_vendor ON public.subcontract_bills(vendor_id);

-- ------------------------------------------------------------------------------
-- 6. VENDOR PAYMENTS & DISBURSEMENTS (`vendor_payments`)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.vendor_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    payment_number VARCHAR(100) NOT NULL UNIQUE,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    bill_id UUID REFERENCES public.subcontract_bills(id) ON DELETE SET NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    payment_mode VARCHAR(50) NOT NULL DEFAULT 'bank_transfer',
    reference_or_utr VARCHAR(100),
    bank_account_debited VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vend_payments_vend ON public.vendor_payments(vendor_id);
CREATE INDEX IF NOT EXISTS idx_vend_payments_bill ON public.vendor_payments(bill_id);

-- ------------------------------------------------------------------------------
-- 7. STORED PROCEDURE: RECORD VENDOR PAYMENT
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.execute_vendor_bill_payment(
    p_bill_id UUID,
    p_amount NUMERIC(14,2),
    p_payment_mode VARCHAR,
    p_utr VARCHAR,
    p_bank_debited VARCHAR
)
RETURNS VOID AS $$
DECLARE
    v_bill RECORD;
    v_new_paid NUMERIC(14,2);
    v_new_bal NUMERIC(14,2);
    v_status vendor_bill_status;
BEGIN
    SELECT * INTO v_bill FROM public.subcontract_bills WHERE id = p_bill_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Vendor bill not found'; END IF;

    IF p_amount > v_bill.balance_due THEN
        RAISE EXCEPTION 'Overpayment error: Amount ₹% exceeds bill outstanding balance ₹%', p_amount, v_bill.balance_due;
    END IF;

    v_new_paid := v_bill.amount_paid + p_amount;
    v_new_bal := v_bill.net_payable - v_new_paid;
    IF v_new_bal <= 0 THEN
        v_status := 'paid';
    ELSE
        v_status := 'partially_paid';
    END IF;

    UPDATE public.subcontract_bills
    SET amount_paid = v_new_paid,
        balance_due = v_new_bal,
        status = v_status,
        updated_at = NOW()
    WHERE id = p_bill_id;

    -- Update vendor outstanding payable
    UPDATE public.vendors
    SET outstanding_payable = GREATEST(0.00, outstanding_payable - p_amount),
        updated_at = NOW()
    WHERE id = v_bill.vendor_id;

    -- Log payment disbursement record
    INSERT INTO public.vendor_payments (
        payment_number,
        vendor_id,
        bill_id,
        amount,
        payment_mode,
        reference_or_utr,
        bank_account_debited
    )
    VALUES (
        'PAY-' || TO_CHAR(NOW(), 'YYYYMMDD-HH24MISS'),
        v_bill.vendor_id,
        p_bill_id,
        p_amount,
        p_payment_mode,
        p_utr,
        p_bank_debited
    );
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_rate_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcontract_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcontract_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access to vendors" ON public.vendors;
CREATE POLICY "Public access to vendors" ON public.vendors FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to vendor_rate_cards" ON public.vendor_rate_cards;
CREATE POLICY "Public access to vendor_rate_cards" ON public.vendor_rate_cards FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to subcontract_orders" ON public.subcontract_orders;
CREATE POLICY "Public access to subcontract_orders" ON public.subcontract_orders FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to subcontract_bills" ON public.subcontract_bills;
CREATE POLICY "Public access to subcontract_bills" ON public.subcontract_bills FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to vendor_payments" ON public.vendor_payments;
CREATE POLICY "Public access to vendor_payments" ON public.vendor_payments FOR ALL USING (true) WITH CHECK (true);


-- ============================================================================
-- MIGRATION: 20261117000007_phase7_complete_payroll.sql
-- ============================================================================

-- ==============================================================================
-- UNIVERSAL ERP DATABASE MIGRATION - PHASE 7: PAYROLL, LOANS & STATUTORY RULES
-- ==============================================================================
-- Description: Complete Payroll Processing (Daily/Weekly/Monthly), Worker Loans & EMI,
--              Statutory Compliance (PF/ESI/PT), Attendance Collation, Payslips & Exit Settlements.
-- ==============================================================================

-- BEGIN;

-- 1. Worker Loans Table
CREATE TABLE IF NOT EXISTS public.worker_loans (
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
CREATE TABLE IF NOT EXISTS public.payroll_runs (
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
CREATE TABLE IF NOT EXISTS public.payroll_run_items (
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
CREATE TABLE IF NOT EXISTS public.loan_repayments (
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
CREATE TABLE IF NOT EXISTS public.worker_exit_settlements (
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


-- ============================================================================
-- MIGRATION: 20261117000008_phase8_industry_variants.sql
-- ============================================================================

-- ==============================================================================
-- UNIVERSAL ERP DATABASE MIGRATION - PHASE 8: SHOP JOB ORDER INDUSTRY VARIANTS
-- ==============================================================================
-- Description: Configurable Industry-Specific Workflows & Technical Specifications:
--              1. Jewellery (Purity rates, making charges, stone carats, old gold melt)
--              2. Tailoring & Apparel (Body measurements, fabric shrinkage, trials)
--              3. Commercial Printing (Paper GSM, CTP plates, impression runs, bindery)
--              4. Custom Manufacturing & Wood Joinery (BOM cut-lists, machine hours, finishes)
-- ==============================================================================

-- BEGIN;

-- 1. Jewellery Job Orders
CREATE TABLE IF NOT EXISTS public.jewellery_job_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    metal_type TEXT NOT NULL CHECK (metal_type IN ('gold_24k', 'gold_22k', 'gold_18k', 'silver_925', 'platinum_950')),
    daily_metal_rate_per_gram NUMERIC(10,2) NOT NULL CHECK (daily_metal_rate_per_gram > 0),
    item_category TEXT NOT NULL, -- e.g. 'Necklace', 'Bangle', 'Ring', 'Earrings', 'Chain'
    purity_hallmark TEXT DEFAULT '916 BIS Hallmarked',
    gross_weight_grams NUMERIC(10,3) NOT NULL CHECK (gross_weight_grams > 0),
    stone_weight_carats NUMERIC(10,3) DEFAULT 0.000,
    stone_cost NUMERIC(12,2) DEFAULT 0.00,
    stone_description TEXT,
    net_metal_weight_grams NUMERIC(10,3) NOT NULL,
    wastage_percentage NUMERIC(5,2) DEFAULT 0.00 CHECK (wastage_percentage >= 0),
    making_charge_type TEXT DEFAULT 'per_gram' CHECK (making_charge_type IN ('per_gram', 'flat', 'percentage')),
    making_charge_rate NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    total_metal_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_making_charges NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    gross_job_value NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    old_gold_exchange_grams NUMERIC(10,3) DEFAULT 0.000,
    old_gold_purity_percent NUMERIC(5,2) DEFAULT 0.00,
    old_gold_melt_value NUMERIC(12,2) DEFAULT 0.00,
    net_customer_payable NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    design_reference_sketch TEXT,
    karigar_worker_id UUID REFERENCES workers(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jewellery_work ON jewellery_job_orders(work_id);

-- 2. Tailoring & Custom Apparel Job Orders
CREATE TABLE IF NOT EXISTS public.tailoring_job_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    garment_type TEXT NOT NULL, -- 'suit_2pc', 'suit_3pc', 'shirt', 'trousers', 'blouse', 'sherwani', 'lehenga'
    fabric_source TEXT DEFAULT 'customer' CHECK (fabric_source IN ('customer', 'in_house')),
    fabric_name TEXT,
    fabric_length_meters NUMERIC(6,2) NOT NULL,
    shrinkage_wash_done BOOLEAN DEFAULT true,
    chest_inches NUMERIC(5,2),
    waist_inches NUMERIC(5,2),
    hip_inches NUMERIC(5,2),
    shoulder_inches NUMERIC(5,2),
    sleeve_length_inches NUMERIC(5,2),
    neck_inches NUMERIC(5,2),
    inseam_inches NUMERIC(5,2),
    full_length_inches NUMERIC(5,2),
    lining_required BOOLEAN DEFAULT false,
    lining_fabric_type TEXT,
    stitching_base_rate NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    embroidery_handwork_charge NUMERIC(10,2) DEFAULT 0.00,
    trim_accessories_charge NUMERIC(10,2) DEFAULT 0.00,
    total_tailoring_value NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    first_trial_date DATE,
    final_delivery_date DATE NOT NULL,
    master_tailor_worker_id UUID REFERENCES workers(id) ON DELETE SET NULL,
    special_fit_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tailoring_work ON tailoring_job_orders(work_id);

-- 3. Commercial Printing Job Orders
CREATE TABLE IF NOT EXISTS public.printing_job_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    product_category TEXT NOT NULL, -- 'brochure', 'booklet', 'packaging_box', 'business_card', 'flyer'
    print_method TEXT DEFAULT 'offset' CHECK (print_method IN ('offset', 'digital', 'screen', 'flexo')),
    quantity_copies INTEGER NOT NULL CHECK (quantity_copies > 0),
    paper_type TEXT NOT NULL, -- 'art_paper', 'chromocell', 'maplitho', 'kraft', 'cardstock'
    paper_gsm INTEGER NOT NULL, -- 90, 130, 170, 250, 300, 350
    finished_size_inches TEXT NOT NULL, -- e.g. '8.27 x 11.69' (A4)
    open_flat_size_inches TEXT NOT NULL,
    pages_count INTEGER DEFAULT 1,
    ups_per_sheet INTEGER NOT NULL DEFAULT 1,
    total_sheets_required INTEGER NOT NULL,
    paper_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    ctp_plates_count INTEGER DEFAULT 4,
    plate_cost NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    impression_rate_per_thousand NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    press_impression_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    lamination_type TEXT DEFAULT 'none' CHECK (lamination_type IN ('none', 'matte', 'gloss', 'thermal_matte', 'velvet')),
    lamination_cost NUMERIC(10,2) DEFAULT 0.00,
    special_finishes TEXT, -- 'Spot UV, Gold Foil Stamping, Embossing, Die Punching'
    finishing_cost NUMERIC(10,2) DEFAULT 0.00,
    binding_type TEXT DEFAULT 'none' CHECK (binding_type IN ('none', 'saddle_stitch', 'perfect_bound', 'wiro', 'hard_case')),
    binding_cost NUMERIC(10,2) DEFAULT 0.00,
    total_print_job_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    delivery_packing_mode TEXT DEFAULT 'kraft_wrapped_bundles',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_printing_work ON printing_job_orders(work_id);

-- 4. Custom Manufacturing & Wood Joinery Job Orders
CREATE TABLE IF NOT EXISTS public.custom_mfg_job_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    product_type TEXT NOT NULL, -- 'modular_kitchen', 'teak_double_door', 'vanity_cabinet', 'wardrobe'
    primary_material TEXT NOT NULL, -- 'BWP Marine Ply 710', 'Solid Burma Teak', 'MDF Pre-lam', 'SS 304'
    finish_surface TEXT NOT NULL, -- 'High Gloss Acrylic', 'PU Matt Polish', '0.8mm Laminate', 'Melamine'
    hardware_specification TEXT, -- 'Hafele soft close, Blum hinges, Hettich channels'
    total_machine_hours NUMERIC(6,2) DEFAULT 0.0,
    machine_hourly_rate NUMERIC(10,2) DEFAULT 0.00,
    machining_cost NUMERIC(12,2) DEFAULT 0.00,
    raw_material_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    hardware_fittings_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    finishing_polish_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    assembly_labour_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_manufacturing_value NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    qc_inspection_passed BOOLEAN DEFAULT false,
    qc_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_custom_mfg_work ON custom_mfg_job_orders(work_id);

-- 5. Row Level Security Policies
ALTER TABLE jewellery_job_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE tailoring_job_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE printing_job_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_mfg_job_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable all for authenticated users on jewellery_job_orders"
    ON jewellery_job_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on tailoring_job_orders"
    ON tailoring_job_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on printing_job_orders"
    ON printing_job_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on custom_mfg_job_orders"
    ON custom_mfg_job_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);


-- ============================================================================
-- MIGRATION: 20261117000009_phase9_services_and_amc.sql
-- ============================================================================

-- ==============================================================================
-- UNIVERSAL ERP DATABASE MIGRATION - PHASE 9: SERVICES, AMC & WARRANTY
-- ==============================================================================
-- Description: Service Tickets & Dispatch, Visit-Based Billing, Spare Parts,
--              Annual Maintenance Contracts (AMC), Preventive Schedules & Warranty Claims.
-- ==============================================================================

-- BEGIN;

-- 1. Service Tickets Table
CREATE TABLE IF NOT EXISTS public.service_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    ticket_number TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    work_id UUID REFERENCES works(id) ON DELETE SET NULL,
    service_type TEXT NOT NULL, -- 'plumbing_leak', 'hvac_repair', 'electrical_short', 'carpentry_hinge', 'routine_check'
    priority TEXT DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'emergency')),
    title TEXT NOT NULL,
    issue_description TEXT NOT NULL,
    site_location_address TEXT NOT NULL,
    contact_person TEXT,
    contact_phone TEXT,
    assigned_technician_id UUID REFERENCES workers(id) ON DELETE SET NULL,
    scheduled_date DATE NOT NULL,
    scheduled_time_slot TEXT, -- '09:00 AM - 12:00 PM', '02:00 PM - 05:00 PM'
    actual_visit_timestamp TIMESTAMPTZ,
    status TEXT DEFAULT 'logged' CHECK (status IN ('logged', 'dispatched', 'in_progress', 'resolved', 'billed', 'closed')),
    callout_inspection_fee NUMERIC(10,2) DEFAULT 0.00,
    technician_labor_hours NUMERIC(5,2) DEFAULT 0.00,
    technician_hourly_rate NUMERIC(10,2) DEFAULT 0.00,
    spares_cost NUMERIC(10,2) DEFAULT 0.00,
    total_service_charge NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    is_under_warranty BOOLEAN DEFAULT false,
    resolution_summary TEXT,
    customer_rating INTEGER CHECK (customer_rating BETWEEN 1 AND 5),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tickets_customer ON service_tickets(customer_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON service_tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_technician ON service_tickets(assigned_technician_id);

-- 2. Service Ticket Spares Consumed Table
CREATE TABLE IF NOT EXISTS public.ticket_spares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES service_tickets(id) ON DELETE CASCADE,
    item_id UUID REFERENCES inventory_items(id) ON DELETE SET NULL,
    item_name TEXT NOT NULL,
    quantity NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0),
    total_price NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spares_ticket ON ticket_spares(ticket_id);

-- 3. AMC Contracts Table
CREATE TABLE IF NOT EXISTS public.amc_contracts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    contract_number TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    title TEXT NOT NULL,
    equipment_or_site_scope TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    billing_frequency TEXT DEFAULT 'quarterly' CHECK (billing_frequency IN ('monthly', 'quarterly', 'half_yearly', 'annual')),
    contract_value NUMERIC(12,2) NOT NULL CHECK (contract_value > 0),
    total_visits_included INTEGER NOT NULL CHECK (total_visits_included > 0),
    completed_visits_count INTEGER DEFAULT 0 CHECK (completed_visits_count >= 0),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'expiring_soon', 'expired', 'renewed', 'terminated')),
    sla_response_hours INTEGER DEFAULT 4,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_amc_customer ON amc_contracts(customer_id);
CREATE INDEX IF NOT EXISTS idx_amc_status ON amc_contracts(status);

-- 4. AMC Scheduled Visits Table
CREATE TABLE IF NOT EXISTS public.amc_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    amc_id UUID NOT NULL REFERENCES amc_contracts(id) ON DELETE CASCADE,
    visit_number INTEGER NOT NULL,
    scheduled_date DATE NOT NULL,
    assigned_technician_id UUID REFERENCES workers(id) ON DELETE SET NULL,
    checklist_status TEXT DEFAULT 'pending' CHECK (checklist_status IN ('pending', 'in_progress', 'completed', 'missed')),
    actual_visit_date DATE,
    work_performed_notes TEXT,
    customer_signature_ack BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_amc_visits_amc ON amc_visits(amc_id);

-- 5. Warranty Claims & Defect Tracking Table
CREATE TABLE IF NOT EXISTS public.warranty_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    claim_number TEXT NOT NULL UNIQUE,
    work_id UUID NOT NULL REFERENCES works(id) ON DELETE RESTRICT,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    defect_title TEXT NOT NULL,
    defect_description TEXT NOT NULL,
    reported_date DATE NOT NULL DEFAULT CURRENT_DATE,
    root_cause TEXT DEFAULT 'installation_fault' CHECK (root_cause IN ('installation_fault', 'material_defect', 'customer_misuse', 'site_condition')),
    rectification_cost_labour NUMERIC(10,2) DEFAULT 0.00,
    rectification_cost_material NUMERIC(10,2) DEFAULT 0.00,
    total_rectification_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    is_recoverable_from_vendor BOOLEAN DEFAULT false,
    vendor_recovery_amount NUMERIC(10,2) DEFAULT 0.00,
    assigned_technician_id UUID REFERENCES workers(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'logged' CHECK (status IN ('logged', 'inspected', 'rectified', 'closed')),
    resolution_date DATE,
    resolution_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_warranty_work ON warranty_claims(work_id);
CREATE INDEX IF NOT EXISTS idx_warranty_customer ON warranty_claims(customer_id);

-- 6. Row Level Security Policies
ALTER TABLE service_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_spares ENABLE ROW LEVEL SECURITY;
ALTER TABLE amc_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE amc_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE warranty_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable all for authenticated users on service_tickets"
    ON service_tickets FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on ticket_spares"
    ON ticket_spares FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on amc_contracts"
    ON amc_contracts FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on amc_visits"
    ON amc_visits FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable all for authenticated users on warranty_claims"
    ON warranty_claims FOR ALL TO authenticated USING (true) WITH CHECK (true);


-- ============================================================================
-- MIGRATION: 20261117000010_phase10_advanced_controls_audit.sql
-- ============================================================================

-- ==============================================================================
-- UNIVERSAL ERP DATABASE MIGRATION - PHASE 10: ADVANCED CONTROLS & AUDIT
-- ==============================================================================
-- Description: Immutable Audit Logging, Financial Period Locking,
--              Configurable Numbering Series, and Anti-Leakage Margin Defense.
-- ==============================================================================

-- BEGIN;

-- 1. Immutable Audit Logs Table (Created in Phase 1 and enhanced)
-- Audit logs indices ensured: idx_audit_entity, idx_audit_action, idx_audit_date

-- 2. Financial Period Locks Table
CREATE TABLE IF NOT EXISTS public.financial_period_locks (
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
CREATE TABLE IF NOT EXISTS public.numbering_series (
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
CREATE TABLE IF NOT EXISTS public.system_notifications (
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




-- ============================================================================
-- MIGRATION: 20261117000011_harden_rls_policies.sql
-- ============================================================================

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
    ('superadmin', '["costs.view_material","costs.view_labour","costs.view_project","costs.view_financial","quotations.view","quotations.create","quotations.edit","quotations.approve","discounts.apply_within_limit","discounts.approve","discounts.restrict_unauthorized","variations.view","variations.create","variations.approve_reject","payroll.view","payroll.process","payroll.approve","payroll.view_salary","materials.view_stock","materials.receive","materials.issue","materials.transfer","materials.approve_adjustments","payments.view","payments.record_receipt","payments.process_vendor","payments.approve","period_control.view","period_control.lock","period_control.request_reopen","period_control.approve_reopen","closure.view","closure.complete_checks","closure.approve"]'::jsonb, 'System Bootstrap'),
    ('manager', '["costs.view_material","costs.view_labour","costs.view_project","quotations.view","quotations.create","quotations.edit","quotations.approve","discounts.apply_within_limit","discounts.restrict_unauthorized","variations.view","variations.create","variations.approve_reject","payroll.view","materials.view_stock","materials.receive","materials.issue","materials.transfer","payments.view","payments.record_receipt","period_control.view","period_control.request_reopen","closure.view","closure.complete_checks","closure.approve"]'::jsonb, 'System Bootstrap'),
    ('site_supervisor', '["costs.view_material","costs.view_labour","quotations.view","variations.view","variations.create","materials.view_stock","materials.receive","materials.issue","materials.transfer","closure.view","closure.complete_checks"]'::jsonb, 'System Bootstrap'),
    ('accountant', '["costs.view_material","costs.view_labour","costs.view_project","costs.view_financial","quotations.view","quotations.create","quotations.edit","discounts.apply_within_limit","payroll.view","payroll.process","payroll.approve","payroll.view_salary","payments.view","payments.record_receipt","payments.process_vendor","payments.approve","period_control.view","period_control.lock","period_control.request_reopen","closure.view"]'::jsonb, 'System Bootstrap'),
    ('storekeeper', '["costs.view_material","materials.view_stock","materials.receive","materials.issue","materials.transfer","materials.approve_adjustments"]'::jsonb, 'System Bootstrap'),
    ('worker', '[]'::jsonb, 'System Bootstrap'),
    ('customer', '["quotations.view","variations.view","closure.view"]'::jsonb, 'System Bootstrap')
ON CONFLICT (role) DO UPDATE SET
    permissions = EXCLUDED.permissions,
    updated_at = NOW();

-- ==============================================================================
-- SEED HEADQUARTERS BRANCH & SUPERADMIN USER
-- ==============================================================================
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

-- Link admin@billing.com to Superadmin profile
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
    'e1dc073a-318a-4280-a318-2657c827fa68',
    'Super Administrator',
    'admin@billing.com',
    'superadmin',
    true,
    '["*"]'::jsonb
)
ON CONFLICT (user_id) DO UPDATE SET
    role = 'superadmin',
    is_active = true,
    branch_id = EXCLUDED.branch_id,
    permissions = EXCLUDED.permissions,
    updated_at = NOW();

-- Auto-confirm email in auth.users
UPDATE auth.users
SET email_confirmed_at = COALESCE(email_confirmed_at, NOW())
WHERE email = 'admin@billing.com' OR id = '83ff4390-4a8f-4cdf-9cbb-38fcd1fccd9c';

-- Final verification check
SELECT 
    (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public') AS total_erp_tables,
    p.email,
    p.role,
    p.is_active,
    b.name AS branch_name
FROM public.profiles p
LEFT JOIN public.branches b ON p.branch_id = b.id
WHERE p.email = 'admin@billing.com';
