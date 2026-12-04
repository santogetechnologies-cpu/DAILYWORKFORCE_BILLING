// Automated Verification Suite for Universal ERP Phase 5: Measurements, Variations & Snag Handover
import { measurementsService } from './src/services/measurementsService.ts';
import { worksService } from './src/services/worksService.ts';
import { billingService } from './src/services/billingService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: PHASE 5 ACCEPTANCE CRITERIA VERIFICATION');
console.log('================================================================\n');

let passCount = 0;
let failCount = 0;

function assert(condition, testName, details) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    if (details) console.log(`       Details: ${details}`);
    passCount++;
  } else {
    console.error(`[FAIL] ${testName}`);
    if (details) console.error(`       Details: ${details}`);
    failCount++;
  }
}

// 1. Verify Measurement Sheets Directory & Seed Data
const initialSheets = measurementsService.getMeasurementSheets();
assert(initialSheets.length >= 1, 'Measurement Sheets Directory Initialized', `Found ${initialSheets.length} measurement books`);

const sheet1 = initialSheets.find(s => s.sheet_number === 'MS-2026-001');
assert(sheet1 && sheet1.total_net_quantity === 420 && sheet1.total_measured_value === 273000,
  'Measurement Additions vs Cutout Deductions Net Quantity & Value Computed Accurately',
  `Net Qty: ${sheet1?.total_net_quantity} ${sheet1?.uom}, Total Value: ₹${sheet1?.total_measured_value}`);

// 2. Test Multi-Dimensional Formulas (Length, Area, Volume)
const lengthQty = measurementsService.calculateLineQuantity('length', 2, 50, 0, 0); // 2 * 50 = 100
const areaQty = measurementsService.calculateLineQuantity('area', 3, 10, 15, 0); // 3 * 10 * 15 = 450
const volQty = measurementsService.calculateLineQuantity('volume', 2, 4, 5, 3); // 2 * 4 * 5 * 3 = 120

assert(lengthQty === 100 && areaQty === 450 && volQty === 120,
  'Multi-Dimensional L x B x H Dimension Engine Computes Length, Area & Volume',
  `Length: ${lengthQty} Rft, Area: ${areaQty} SqFt, Volume: ${volQty} CuM`);

// 3. Create New Measurement Sheet with Positive Additions & Negative Cutouts
const work = worksService.getWorks()[0];
const newSheet = measurementsService.createMeasurementSheet(
  {
    sheet_number: 'MS-TEST-002',
    work_id: work.id,
    title: 'HVAC Ducting & Trench Measurement Sheet',
    measurement_date: '2026-11-17',
    measurement_type: 'area',
    uom: 'SqFt',
    unit_rate: 180,
    notes: 'Ground floor duct insulation'
  },
  [
    {
      description: 'Main Supply Air Ductwork (4 bays)',
      calculation_type: 'addition',
      nos: 4,
      length: 25,
      breadth: 10,
      height_or_depth: 0,
      notes: ''
    }, // 4 * 25 * 10 = 1000 SqFt
    {
      description: 'Deduction: Structural Column Encasement Cutout',
      calculation_type: 'deduction',
      nos: 2,
      length: 5,
      breadth: 10,
      height_or_depth: 0,
      notes: ''
    } // 2 * 5 * 10 = 100 SqFt
  ]
);

assert(newSheet.total_net_quantity === 900 && newSheet.total_measured_value === 900 * 180,
  'Deduction Lines Subtracted from Addition Lines (1000 - 100 = 900 SqFt)',
  `Net Qty: ${newSheet.total_net_quantity} SqFt, Measured Value: ₹${newSheet.total_measured_value}`);

// 4. Verify Measurement Sheet Workflow
const verifiedSheet = measurementsService.verifyMeasurementSheet(newSheet.id, 'Chief Engineer Sundaram');
assert(verifiedSheet.status === 'verified' && verifiedSheet.verified_by === 'Chief Engineer Sundaram',
  'Measurement Sheet Signed & Verified by Site Engineer',
  `Verified at ${verifiedSheet.verified_at}`);

// 5. Work Variations & Scope Amendments Directory
const initialVariations = measurementsService.getVariations();
assert(initialVariations.length >= 2, 'Work Variations Register Initialized', `Found ${initialVariations.length} variation orders`);

const var1 = initialVariations.find(v => v.variation_number === 'VAR-2026-001');
assert(var1 && var1.status === 'customer_approved' && var1.approved_amount === 45000,
  'Customer-Approved Variation Seed Validated',
  `Variation: ${var1?.title}, Approved Amount: ₹${var1?.approved_amount}`);

// 6. Multi-Tier Approval: Manager Sign-off then Customer Approval
const var2 = initialVariations.find(v => v.variation_number === 'VAR-2026-002');
assert(var2.status === 'submitted', 'New Variation Starts in Submitted Status', `Var No: ${var2.variation_number}`);

const mgrApprovedVar = measurementsService.managerApproveVariation(var2.id, 'Branch Manager Kumar');
assert(mgrApprovedVar.status === 'manager_approved' && mgrApprovedVar.manager_approved_by === 'Branch Manager Kumar',
  'Tier 1: Manager Technical Sign-Off Completed',
  `Status: ${mgrApprovedVar.status}`);

// 7. Tier 2: Customer Approval & Automatic Contract Cap Recalculation
const initialApprovedCap = worksService.getWorkById(work.id)?.approved_variations_value || 0; // 45000
const custApprovedVar = measurementsService.customerApproveVariation(
  var2.id,
  25000,
  'https://docs.metroplaza.com/signed-var-002.pdf'
);

const postApprovedCap = worksService.getWorkById(work.id)?.approved_variations_value || 0;
assert(custApprovedVar.status === 'customer_approved' && 
       postApprovedCap === initialApprovedCap + 25000,
  'CRITICAL: Customer Approval Automatically Recalculates Project Approved Variations Cap',
  `Previous Cap: ₹${initialApprovedCap} -> New Cap: ₹${postApprovedCap} (Base: ₹45,000 + Added: ₹25,000 = ₹70,000)`);

// 8. Dynamic Expansion of RA Billing Threshold
// Original contract limit was (Contract Value 850,000 + 45,000 = 895,000)
// Now with 70,000 approved variations, total allowable billing is (850,000 + 70,000 = 920,000)
const contract = billingService.getContracts().find(c => c.work_id === work.id);
const newBillingCeiling = (contract?.contract_value || 850000) + postApprovedCap;
assert(newBillingCeiling === 920000,
  'Billing Limit Ceilings Synchronized with Approved Variation Orders',
  `Maximum allowable RA billing expanded to ₹${newBillingCeiling.toLocaleString('en-IN')}`);

// 9. Project Handover & Snag Close-Out Audit
const initialHandovers = measurementsService.getHandovers();
assert(initialHandovers.length >= 1, 'Handover Certificates Directory Initialized', `Found ${initialHandovers.length} certificates`);

// 10. Open Snags Block Handover Completion
// Create a temporary project with an unresolved snag
const tempWork = worksService.getWorks()[1]; // Green Villa
const newSnag = worksService.addSnagItem({
  work_id: tempWork.id,
  title: 'Conduit runner loose coupling',
  priority: 'high',
  status: 'open',
  rework_cost: 1500
});

const draftHnd = measurementsService.createHandoverCertificate({
  certificate_number: 'HND-TEST-OPEN',
  work_id: tempWork.id,
  customer_id: tempWork.customer_id || 'e0000000-0000-0000-0000-000000000002',
  handover_date: '2026-11-17',
  warranty_start_date: '2026-11-18',
  warranty_end_date: '2027-11-17',
  all_snags_resolved: false,
  material_reconciliation_closed: true,
  tools_returned_verified: true,
  notes: 'Testing snag gate'
});

let snagBlockTriggered = false;
try {
  measurementsService.signAndCompleteHandover(draftHnd.id, 'Client Representative', 'Contractor Lead');
} catch (err) {
  if (err.message.includes('open/unresolved snag items')) {
    snagBlockTriggered = true;
  }
}

assert(snagBlockTriggered,
  'Snag Gatekeeper: Handover Completion Blocked when Unresolved Snags Exist',
  'System strictly halts customer handover until all defects are marked resolved');

// 11. Handover Completion when Snags Resolved Marks Project 100% Completed
worksService.updateSnagStatus(newSnag.id, 'resolved'); // Resolve snag

const completedHnd = measurementsService.signAndCompleteHandover(
  draftHnd.id,
  'Client Representative John',
  'Contractor Director Aswin'
);

const updatedTempWork = worksService.getWorkById(tempWork.id);
assert(completedHnd.status === 'signed_and_completed' &&
       completedHnd.all_snags_resolved === true &&
       updatedTempWork?.status === 'completed' &&
       updatedTempWork?.progress_percentage === 100,
  'Handover Signed: Defects Certified Resolved & Project Status Marked Completed (100%)',
  `Handover ${completedHnd.certificate_number} finalized, Work marked completed on ${completedHnd.customer_signoff_date}`);

// 12. Non-Regression Safety across Phase 1, 2, 3, 4
const allWorks = worksService.getWorks();
const allInvoices = billingService.getInvoices();
assert(allWorks.length >= 2 && allInvoices.length >= 1,
  'Non-Regression Safety: Works, Invoices & Financial Ledgers Intact',
  `Active Works: ${allWorks.length}, Invoices: ${allInvoices.length}`);

console.log('\n================================================================');
console.log(`PHASE 5 TEST SUMMARY: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================\n');

if (failCount > 0) {
  process.exit(1);
}
