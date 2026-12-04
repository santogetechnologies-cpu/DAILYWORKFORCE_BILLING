import assert from 'assert';
import { industryService } from './src/services/industryService.ts';
import { worksService } from './src/services/worksService.ts';
import { workforceService } from './src/services/workforceService.ts';
import { billingService } from './src/services/billingService.ts';
import { vendorService } from './src/services/vendorService.ts';
import { payrollService } from './src/services/payrollService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: PHASE 8 ACCEPTANCE CRITERIA VERIFICATION');
console.log('================================================================\n');

let passCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passCount++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(`       Error: ${err.message}`);
    process.exit(1);
  }
}

// 1. Jewellery Calculation Engine
runTest('Jewellery Job Orders Master Initialized', () => {
  const orders = industryService.getJewelleryOrders();
  assert(orders.length >= 1, 'Should find at least 1 seeded jewellery order');
  const order1 = orders[0];
  assert.strictEqual(order1.metal_type, 'gold_22k', 'Metal must be 22K Gold');
  assert.strictEqual(order1.daily_metal_rate_per_gram, 7250, 'Daily gold rate must be ₹7,250/g');
  console.log(`       Details: Located order ${order1.item_category} (${order1.purity_hallmark})`);
});

runTest('Jewellery Math: Net Weight, Wastage, Making Charges & Old Gold Scrap Melt Computed Accurately', () => {
  const calc = industryService.calculateJewelleryEstimate({
    gross_weight_grams: 48.500,
    stone_weight_carats: 4.250, // 4.25 * 0.2 = 0.85g
    stone_cost: 18500,
    daily_metal_rate_per_gram: 7250,
    wastage_percentage: 6.0,
    making_charge_type: 'per_gram',
    making_charge_rate: 650,
    old_gold_exchange_grams: 15.000,
    old_gold_purity_percent: 88.0,
  });

  // Net weight: 48.5 - 0.85 = 47.65g
  assert.strictEqual(calc.net_metal_weight_grams, 47.650, 'Net metal weight must be 47.65g');
  // Metal cost: (47.65 * 1.06) * 7250 = 366190
  assert.strictEqual(calc.total_metal_cost, 366190, 'Metal cost must be ₹3,66,190');
  // Making charges: 47.65 * 650 = 30973
  assert.strictEqual(calc.total_making_charges, 30973, 'Making charges must be ₹30,973');
  // Gross value: 366190 + 30973 + 18500 = 415663
  assert.strictEqual(calc.gross_job_value, 415663, 'Gross job value must be ₹4,15,663');
  // Old gold melt: (15 * 0.88) * 7250 * 0.98 = 93786
  assert.strictEqual(calc.old_gold_melt_value, 93786, 'Old gold melt credit must be ₹93,786');
  // Net customer payable: 415663 - 93786 = 321877
  assert.strictEqual(calc.net_customer_payable, 321877, 'Net customer payable must be ₹3,21,877');

  console.log(`       Details: Net Metal: ${calc.net_metal_weight_grams}g, Gross: ₹${calc.gross_job_value}, Melt Credit: ₹${calc.old_gold_melt_value}, Net: ₹${calc.net_customer_payable}`);
});

runTest('New Jewellery Job Order Registered with Assigned Karigar', () => {
  const newJewel = industryService.createJewelleryJobOrder({
    work_id: 'b0000000-0000-0000-0000-000000000003',
    metal_type: 'gold_22k',
    item_category: 'Bridal Choker Necklace with Pearls',
    daily_metal_rate_per_gram: 7250,
    gross_weight_grams: 36.5,
    stone_weight_carats: 2.5,
    stone_cost: 12000,
    wastage_percentage: 5.0,
    making_charge_type: 'per_gram',
    making_charge_rate: 600,
    karigar_worker_id: 'c0000000-0000-0000-0000-000000000001',
  });

  assert(newJewel.id, 'New jewellery order must have an ID');
  assert(newJewel.gross_job_value > 250000, 'Gross value must be computed');
  assert.strictEqual(newJewel.net_metal_weight_grams, 36.0, '36.5 - (2.5 * 0.2) = 36.0g');
  console.log(`       Details: Created ${newJewel.item_category}, Net Metal: ${newJewel.net_metal_weight_grams}g, Payable: ₹${newJewel.net_customer_payable}`);
});

// 2. Bespoke Tailoring Engine
runTest('Tailoring Job Orders Master Initialized', () => {
  const orders = industryService.getTailoringOrders();
  assert(orders.length >= 1, 'Should find at least 1 tailoring order');
  const order1 = orders[0];
  assert.strictEqual(order1.garment_type, 'suit_2pc', 'Garment must be 2pc Suit');
  assert.strictEqual(order1.shrinkage_wash_done, true, 'Fabric must have shrinkage pre-treatment');
  console.log(`       Details: Located order ${order1.garment_type} (${order1.fabric_name})`);
});

runTest('Tailoring Anatomical Measurements & Fit Value Computed', () => {
  const order1 = industryService.getTailoringOrders()[0];
  assert.strictEqual(order1.chest_inches, 40.5, 'Chest must be 40.5 inches');
  assert.strictEqual(order1.waist_inches, 34.0, 'Waist must be 34.0 inches');
  assert.strictEqual(order1.hip_inches, 41.0, 'Hip must be 41.0 inches');
  // Base 6500 + Embroidery 1200 + Trims 850 = 8550
  assert.strictEqual(order1.total_tailoring_value, 8550, 'Total tailoring value must be ₹8,550');
  assert(new Date(order1.first_trial_date) < new Date(order1.final_delivery_date), 'Trial date must precede delivery date');
  console.log(`       Details: Measurements (Chest: ${order1.chest_inches}", Waist: ${order1.waist_inches}"), Total Value: ₹${order1.total_tailoring_value}`);
});

runTest('New Bespoke Apparel Job Order Created with Master Cutter', () => {
  const newTailor = industryService.createTailoringJobOrder({
    work_id: 'b0000000-0000-0000-0000-000000000003',
    garment_type: 'sherwani',
    fabric_source: 'in_house',
    fabric_name: 'Raw Silk Jacquard Cream & Gold',
    fabric_length_meters: 4.5,
    shrinkage_wash_done: true,
    chest_inches: 42.0,
    waist_inches: 36.0,
    stitching_base_rate: 8000,
    embroidery_handwork_charge: 4500,
    trim_accessories_charge: 1500,
    first_trial_date: '2026-12-10',
    final_delivery_date: '2026-12-18',
    master_tailor_worker_id: 'c0000000-0000-0000-0000-000000000003',
  });

  assert(newTailor.id, 'New tailoring order must have an ID');
  assert.strictEqual(newTailor.total_tailoring_value, 14000, '8000 + 4500 + 1500 = ₹14,000');
  console.log(`       Details: Created ${newTailor.garment_type}, Total Craftsmanship Value: ₹${newTailor.total_tailoring_value}`);
});

// 3. Commercial Printing & Packaging Engine
runTest('Printing Job Orders Master Initialized', () => {
  const orders = industryService.getPrintingOrders();
  assert(orders.length >= 1, 'Should find at least 1 printing order');
  const order1 = orders[0];
  assert.strictEqual(order1.print_method, 'offset', 'Method must be offset');
  assert.strictEqual(order1.quantity_copies, 2500, 'Copies must be 2,500');
  console.log(`       Details: Located order ${order1.product_category} (${order1.quantity_copies} copies)`);
});

runTest('Printing Estimator: Paper Stock, CTP Plates, Press Impressions & Bindery Verified', () => {
  const calc = industryService.calculatePrintingEstimate({
    quantity_copies: 2500,
    pages_count: 16,
    ups_per_sheet: 4, // 16 pages / 2 = 8 forms / 4 ups = 2 sheets per book => 5000 net sheets * 1.05 = 5250
    paper_rate_per_sheet: 3.50,
    ctp_plates_count: 16,
    plate_rate_each: 450, // 16 * 450 = 7200
    impression_rate_per_thousand: 350,
    lamination_type: 'thermal_matte',
    lamination_rate_per_sheet: 0.65,
    finishing_cost: 4500,
    binding_type: 'saddle_stitch',
    binding_rate_per_copy: 2.0, // 2500 * 2 = 5000
  });

  assert(calc.total_sheets_required > 5000, 'Must include 5% makeready spoilage');
  assert(calc.paper_cost > 0, 'Paper cost must be positive');
  assert.strictEqual(calc.plate_cost, 7200, '16 plates * ₹450 = ₹7,200');
  assert(calc.press_impression_cost > 0, 'Press impression cost must be positive');
  assert.strictEqual(calc.binding_cost, 5000, 'Binding cost must be ₹5,000');
  assert(calc.total_print_job_cost > 30000, 'Total print job cost must be computed');
  console.log(`       Details: Sheets: ${calc.total_sheets_required}, Plates: ₹${calc.plate_cost}, Bindery: ₹${calc.binding_cost}, Total: ₹${calc.total_print_job_cost}`);
});

runTest('New Commercial Printing Order Created with Imposition Sheets', () => {
  const newPrint = industryService.createPrintingJobOrder({
    work_id: 'b0000000-0000-0000-0000-000000000003',
    product_category: 'Pharmaceutical Packaging Box',
    print_method: 'offset',
    quantity_copies: 10000,
    paper_type: 'chromocell',
    paper_gsm: 350,
    finished_size_inches: '4 x 4 x 6',
    open_flat_size_inches: '12 x 18',
    pages_count: 1,
    ups_per_sheet: 4,
    paper_rate_per_sheet: 6.50,
    ctp_plates_count: 4,
    impression_rate_per_thousand: 400,
    lamination_type: 'gloss',
    special_finishes: 'Drip-off Effect & Die Punching',
    finishing_cost: 6500,
    binding_type: 'none',
  });

  assert(newPrint.id, 'New printing order must have an ID');
  assert(newPrint.total_sheets_required >= 2625, 'Imposition sheets must include spoilage');
  assert(newPrint.total_print_job_cost > 25000, 'Total job cost must be computed');
  console.log(`       Details: Created ${newPrint.product_category}, Sheets: ${newPrint.total_sheets_required}, Cost: ₹${newPrint.total_print_job_cost}`);
});

// 4. Custom Manufacturing & Wood Joinery Engine
runTest('Custom Manufacturing Orders Master Initialized', () => {
  const orders = industryService.getCustomMfgOrders();
  assert(orders.length >= 1, 'Should find at least 1 custom mfg order');
  const order1 = orders[0];
  assert.strictEqual(order1.product_type, 'Teak Wood Double Main Door & Ornate Frame', 'Product must be Teak Wood Door');
  assert.strictEqual(order1.qc_inspection_passed, true, 'QC inspection must be certified passed');
  console.log(`       Details: Located order ${order1.product_type} (${order1.primary_material})`);
});

runTest('Wood Joinery Machining Cost, BOM & Total Value Verified', () => {
  const order1 = industryService.getCustomMfgOrders()[0];
  assert.strictEqual(order1.total_machine_hours, 16, 'Machine hours must be 16 hrs');
  assert.strictEqual(order1.machining_cost, 7200, '16 hrs * ₹450 = ₹7,200');
  assert.strictEqual(order1.raw_material_cost, 58000, 'Raw material cost must be ₹58,000');
  assert.strictEqual(order1.hardware_fittings_cost, 14500, 'Hardware fittings must be ₹14,500');
  assert.strictEqual(order1.total_manufacturing_value, 107700, 'Total value must be ₹1,07,700');
  console.log(`       Details: Machining: ₹${order1.machining_cost}, Materials: ₹${order1.raw_material_cost}, Hardware: ₹${order1.hardware_fittings_cost}, Total: ₹${order1.total_manufacturing_value}`);
});

runTest('New Custom Manufacturing Order Created with Full Cut-List & Machining', () => {
  const newMfg = industryService.createCustomMfgOrder({
    work_id: 'b0000000-0000-0000-0000-000000000003',
    product_type: 'Bespoke Executive Credenza & Console Unit',
    primary_material: 'BWP Marine Ply 710 with Smoked Oak Veneer',
    finish_surface: 'Polyurethane (PU) 5% Matt Finish',
    hardware_specification: 'Blum Tip-On Push to Open Drawers, Hafele Concealed Slides',
    total_machine_hours: 8,
    machine_hourly_rate: 400,
    raw_material_cost: 28000,
    hardware_fittings_cost: 8500,
    finishing_polish_cost: 6500,
    assembly_labour_cost: 7500,
    qc_inspection_passed: true,
  });

  assert(newMfg.id, 'New manufacturing order must have an ID');
  assert.strictEqual(newMfg.machining_cost, 3200, '8 hrs * ₹400 = ₹3,200');
  // 3200 + 28000 + 8500 + 6500 + 7500 = 53700
  assert.strictEqual(newMfg.total_manufacturing_value, 53700, 'Total value must be ₹53,700');
  console.log(`       Details: Created ${newMfg.product_type}, Machining: ₹${newMfg.machining_cost}, Total Mfg Value: ₹${newMfg.total_manufacturing_value}`);
});

// 5. Cross-Phase Non-Regression Verification
runTest('Cross-Phase Non-Regression Integrity (Phases 1-7 Intact)', () => {
  const workers = workforceService.getWorkers();
  assert(workers.length >= 5, 'Workers master intact');

  const works = worksService.getWorks();
  assert(works.length >= 3, 'Works master intact');

  const contracts = billingService.getContracts();
  assert(contracts.length >= 1, 'Contracts intact');

  const vendors = vendorService.getVendors();
  assert(vendors.length >= 2, 'Vendors intact');

  const runs = payrollService.getPayrollRuns();
  assert(runs.length >= 2, 'Payroll runs intact');

  const loans = payrollService.getLoans();
  assert(loans.length >= 1, 'Loans register intact');

  console.log(`       Details: Workers: ${workers.length}, Works: ${works.length}, Contracts: ${contracts.length}, Runs: ${runs.length}, Loans: ${loans.length}`);
});

console.log('\n================================================================');
console.log(`PHASE 8 TEST SUMMARY: ${passCount} PASSED, 0 FAILED`);
console.log('================================================================\n');
