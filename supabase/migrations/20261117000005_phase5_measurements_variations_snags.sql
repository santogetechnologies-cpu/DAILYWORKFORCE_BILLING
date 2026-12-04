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
