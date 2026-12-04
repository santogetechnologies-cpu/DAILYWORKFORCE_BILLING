-- ==============================================================================
-- UNIVERSAL ERP DATABASE MIGRATION - PHASE 8: SHOP JOB ORDER INDUSTRY VARIANTS
-- ==============================================================================
-- Description: Configurable Industry-Specific Workflows & Technical Specifications:
--              1. Jewellery (Purity rates, making charges, stone carats, old gold melt)
--              2. Tailoring & Apparel (Body measurements, fabric shrinkage, trials)
--              3. Commercial Printing (Paper GSM, CTP plates, impression runs, bindery)
--              4. Custom Manufacturing & Wood Joinery (BOM cut-lists, machine hours, finishes)
-- ==============================================================================

BEGIN;

-- 1. Jewellery Job Orders
CREATE TABLE IF NOT EXISTS jewellery_job_orders (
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
CREATE TABLE IF NOT EXISTS tailoring_job_orders (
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
CREATE TABLE IF NOT EXISTS printing_job_orders (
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
CREATE TABLE IF NOT EXISTS custom_mfg_job_orders (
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
