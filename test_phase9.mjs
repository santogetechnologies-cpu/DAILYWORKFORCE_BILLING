import assert from 'assert';
import { servicesEngine } from './src/services/servicesEngine.ts';
import { worksService } from './src/services/worksService.ts';
import { workforceService } from './src/services/workforceService.ts';
import { billingService } from './src/services/billingService.ts';
import { vendorService } from './src/services/vendorService.ts';
import { payrollService } from './src/services/payrollService.ts';
import { industryService } from './src/services/industryService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: PHASE 9 ACCEPTANCE CRITERIA VERIFICATION');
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

// 1. Service Tickets & Spares
runTest('Service Tickets Directory Initialized with Seeded Ticket', () => {
  const tickets = servicesEngine.getServiceTickets();
  assert(tickets.length >= 1, 'Should find at least 1 service ticket');
  const ticket1 = tickets.find(t => t.ticket_number === 'TKT-2026-001');
  assert(ticket1, 'TKT-2026-001 must exist');
  assert.strictEqual(ticket1.callout_inspection_fee, 500, 'Inspection fee must be ₹500');
  assert.strictEqual(ticket1.spares_cost, 1850, 'Spares cost must be ₹1,850');
  assert.strictEqual(ticket1.total_service_charge, 2850, 'Total charge must be ₹2,850');
  assert.strictEqual(ticket1.status, 'resolved', 'Status must be resolved');
  console.log(`       Details: Located ${ticket1.ticket_number}: ${ticket1.title}, Charge: ₹${ticket1.total_service_charge}`);
});

runTest('New Field Service Ticket Dispatched to Technician', () => {
  const newTicket = servicesEngine.createServiceTicket({
    customer_id: 'b0000000-0000-0000-0000-000000000001',
    work_id: 'b0000000-0000-0000-0000-000000000001',
    service_type: 'plumbing_leak',
    priority: 'high',
    title: 'Booster Pump Pressure Switch Tripping',
    issue_description: 'Pressure drops below 2 bar, causing continuous motor cycling.',
    site_location_address: 'Metro Plaza Tower B, Basement Water Plant',
    assigned_technician_id: 'c0000000-0000-0000-0000-000000000001', // Murugan K.
    scheduled_date: '2026-11-20',
  });

  assert(newTicket.id, 'New ticket must have an ID');
  assert.strictEqual(newTicket.status, 'dispatched', 'Assigned ticket must be in dispatched status');
  assert.strictEqual(newTicket.callout_inspection_fee, 500, 'Default inspection fee ₹500');
  console.log(`       Details: Dispatched ${newTicket.ticket_number} to technician Murugan K.`);
});

runTest('Consuming Spare Parts Dynamically Increases Service Ticket Billable Value', () => {
  const ticket = servicesEngine.getServiceTickets().find(t => t.ticket_number === 'TKT-2026-002');
  assert(ticket, 'Ticket 002 must exist');
  const preCharge = ticket.total_service_charge;

  // Add a spare part: Danfoss Pressure Switch (₹1,650)
  const spare = servicesEngine.addSpareToTicket(ticket.id, {
    item_name: 'Danfoss Pressure Switch KP-35',
    quantity: 1,
    unit_price: 1650,
  });

  assert.strictEqual(spare.total_price, 1650, 'Spare price must be ₹1,650');
  const updatedTicket = servicesEngine.getServiceTickets().find(t => t.id === ticket.id);
  assert.strictEqual(updatedTicket.spares_cost, 1650, 'Spares cost must be ₹1,650');
  assert.strictEqual(updatedTicket.total_service_charge, preCharge + 1650, 'Ticket total charge must include spare parts');
  console.log(`       Details: Added spare ${spare.item_name}, Total Ticket Charge: ₹${updatedTicket.total_service_charge}`);
});

runTest('Resolving Service Ticket Computes Final Labor & Inspection Total', () => {
  const ticket = servicesEngine.getServiceTickets().find(t => t.ticket_number === 'TKT-2026-002');
  const resolved = servicesEngine.resolveServiceTicket(ticket.id, {
    resolution_summary: 'Replaced faulty Danfoss pressure switch and reset cutout threshold to 3.8 bar.',
    technician_labor_hours: 2.0, // 2 * 200 = 400
    customer_rating: 5,
  });

  assert.strictEqual(resolved.status, 'resolved', 'Status must be resolved');
  assert.strictEqual(resolved.technician_labor_hours, 2.0, 'Labor hours must be 2.0');
  // Total: Inspection 500 + Labor 400 + Spares 1650 = 2550
  assert.strictEqual(resolved.total_service_charge, 2550, 'Total billable service charge must be ₹2,550');
  assert(resolved.actual_visit_timestamp, 'Timestamp must be logged');
  console.log(`       Details: Resolved ${resolved.ticket_number}, Labor: 2.0 hrs, Final Charge: ₹${resolved.total_service_charge}`);
});

runTest('Warranty Shield: Warranty Service Calls Invoiced at Zero Charge to Customer', () => {
  const warTicket = servicesEngine.createServiceTicket({
    customer_id: 'b0000000-0000-0000-0000-000000000001',
    service_type: 'electrical_short',
    title: 'Control Panel Relay Buzzing',
    issue_description: 'Contactor chattering on low voltage',
    site_location_address: 'Substation Room',
    scheduled_date: '2026-11-21',
    is_under_warranty: true,
  });

  assert.strictEqual(warTicket.total_service_charge, 0, 'Under warranty service call must be ₹0');
  servicesEngine.addSpareToTicket(warTicket.id, {
    item_name: 'Siemens Auxiliary Contactor Block',
    quantity: 1,
    unit_price: 950,
  });

  const updatedWarTicket = servicesEngine.getServiceTickets().find(t => t.id === warTicket.id);
  assert.strictEqual(updatedWarTicket.total_service_charge, 0, 'Under warranty ticket remains ₹0 even with spares');
  console.log(`       Details: Warranty Ticket ${warTicket.ticket_number} strictly kept at ₹0 customer liability`);
});

// 2. Annual Maintenance Contracts (AMC)
runTest('AMC Contracts Master Initialized with Seeded Agreement', () => {
  const amcs = servicesEngine.getAMCContracts();
  assert(amcs.length >= 1, 'Should find at least 1 AMC contract');
  const amc1 = amcs.find(a => a.contract_number === 'AMC-2026-001');
  assert(amc1, 'AMC-2026-001 must exist');
  assert.strictEqual(amc1.contract_value, 96000, 'Contract value must be ₹96,000');
  assert.strictEqual(amc1.total_visits_included, 12, 'Must include 12 annual visits');
  assert.strictEqual(amc1.completed_visits_count, 10, '10 visits completed');
  console.log(`       Details: Located ${amc1.contract_number}: ${amc1.title}, Value: ₹${amc1.contract_value}`);
});

runTest('New AMC Contract Auto-Generates Preventive Maintenance Schedule', () => {
  const newAMC = servicesEngine.createAMCContract({
    customer_id: 'b0000000-0000-0000-0000-000000000001',
    title: 'Quarterly Hydro-Pneumatic Preventive Care Agreement',
    equipment_or_site_scope: 'Basement booster pumping stations and pressure balancing valves',
    start_date: '2026-12-01',
    end_date: '2027-11-30',
    billing_frequency: 'quarterly',
    contract_value: 48000,
    total_visits_included: 4,
  });

  assert(newAMC.id, 'New AMC must have an ID');
  assert.strictEqual(newAMC.total_visits_included, 4, 'Must have 4 visits');
  assert.strictEqual(newAMC.completed_visits_count, 0, 'Initial completed visits must be 0');

  // Verify scheduled visits were generated
  const contractsWithVisits = servicesEngine.getAMCContracts().find(a => a.id === newAMC.id);
  assert(contractsWithVisits.visits, 'Visits must be populated');
  assert.strictEqual(contractsWithVisits.visits.length, 4, 'Must have auto-generated 4 quarterly visit records');
  console.log(`       Details: Created ${newAMC.contract_number}, Generated ${contractsWithVisits.visits.length} quarterly preventive visits`);
});

runTest('Preventive Maintenance Visit Fulfillment Increments Contract Progress', () => {
  const amcContracts = servicesEngine.getAMCContracts();
  const amc = amcContracts.find(a => a.contract_number === 'AMC-2026-002');
  const targetVisit = amc.visits[0];
  assert(targetVisit, 'First visit must exist');

  const preCompleted = amc.completed_visits_count;
  const certified = servicesEngine.completeAMCVisit(targetVisit.id, 'Q1 inspection certified: pump impellers cleaned, pressure calibrated.');

  assert.strictEqual(certified.checklist_status, 'completed', 'Checklist status must be completed');
  assert.strictEqual(certified.customer_signature_ack, true, 'Customer acknowledgment must be true');

  const updatedAMC = servicesEngine.getAMCContracts().find(a => a.id === amc.id);
  assert.strictEqual(updatedAMC.completed_visits_count, preCompleted + 1, 'Completed visits count must increment');
  console.log(`       Details: Visit #${certified.visit_number} certified, AMC Progress: ${updatedAMC.completed_visits_count}/${updatedAMC.total_visits_included}`);
});

// 3. Warranty Claims & Defect Liability
runTest('Warranty Claims Master Initialized and Linked to Completed Work', () => {
  const claims = servicesEngine.getWarrantyClaims();
  assert(claims.length >= 1, 'Should find at least 1 warranty claim');
  const claim1 = claims.find(c => c.claim_number === 'WAR-2026-001');
  assert(claim1, 'WAR-2026-001 must exist');
  assert.strictEqual(claim1.work_id, 'b0000000-0000-0000-0000-000000000001', 'Must link to Metro Plaza Work ID');
  assert.strictEqual(claim1.total_rectification_cost, 2050, 'Total cost must be ₹2,050');
  assert.strictEqual(claim1.status, 'rectified', 'Status must be rectified');
  console.log(`       Details: Located ${claim1.claim_number}: ${claim1.defect_title}, Root Cause: ${claim1.root_cause}`);
});

runTest('Vendor Recoverable Defect Accurately Tracks Backcharge Amount', () => {
  const claim1 = servicesEngine.getWarrantyClaims().find(c => c.claim_number === 'WAR-2026-001');
  assert.strictEqual(claim1.is_recoverable_from_vendor, true, 'Claim must be recoverable from vendor');
  assert.strictEqual(claim1.vendor_recovery_amount, 850, 'Vendor recovery amount must be ₹850');
  console.log(`       Details: Manufacturer defective fitting backcharge of ₹${claim1.vendor_recovery_amount} successfully registered`);
});

runTest('New Warranty Defect Claim Logged & Rectified', () => {
  const newClaim = servicesEngine.createWarrantyClaim({
    work_id: 'b0000000-0000-0000-0000-000000000001',
    customer_id: 'b0000000-0000-0000-0000-000000000001',
    defect_title: 'Gate Valve Packing Gland Weepage',
    defect_description: 'Slow drip from stem gland during peak flow',
    root_cause: 'installation_fault',
    rectification_cost_labour: 800,
    rectification_cost_material: 450,
  });

  assert(newClaim.id, 'New claim must have an ID');
  assert.strictEqual(newClaim.total_rectification_cost, 1250, '800 + 450 = ₹1,250');
  assert.strictEqual(newClaim.status, 'logged', 'Status must be logged');

  // Rectify claim
  const rectified = servicesEngine.rectifyWarrantyClaim(newClaim.id, 'Stem gland packing repacked with graphite gland rope; leak halted under 5 bar pressure test.');
  assert.strictEqual(rectified.status, 'rectified', 'Status must be rectified');
  assert(rectified.resolution_date, 'Resolution date must be stamped');
  console.log(`       Details: Created and rectified ${rectified.claim_number}, Rework Cost: ₹${rectified.total_rectification_cost}`);
});

// 4. Cross-Phase Non-Regression Verification
runTest('Cross-Phase Non-Regression Integrity (Phases 1-8 Intact)', () => {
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

  const jewelOrders = industryService.getJewelleryOrders();
  assert(jewelOrders.length >= 1, 'Jewellery orders intact');

  console.log(`       Details: Workers: ${workers.length}, Works: ${works.length}, Contracts: ${contracts.length}, Runs: ${runs.length}, Jewellery: ${jewelOrders.length}`);
});

console.log('\n================================================================');
console.log(`PHASE 9 TEST SUMMARY: ${passCount} PASSED, 0 FAILED`);
console.log('================================================================\n');
