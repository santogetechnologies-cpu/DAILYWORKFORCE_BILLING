-- ==============================================================================
-- UNIVERSAL ERP DATABASE MIGRATION - PHASE 9: SERVICES, AMC & WARRANTY
-- ==============================================================================
-- Description: Service Tickets & Dispatch, Visit-Based Billing, Spare Parts,
--              Annual Maintenance Contracts (AMC), Preventive Schedules & Warranty Claims.
-- ==============================================================================

BEGIN;

-- 1. Service Tickets Table
CREATE TABLE IF NOT EXISTS service_tickets (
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
CREATE TABLE IF NOT EXISTS ticket_spares (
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
CREATE TABLE IF NOT EXISTS amc_contracts (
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
CREATE TABLE IF NOT EXISTS amc_visits (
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
CREATE TABLE IF NOT EXISTS warranty_claims (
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
