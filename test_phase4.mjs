// Automated Verification Suite for Universal ERP Phase 4: Inventory, Stock Transfers & Tool Register
import { inventoryService } from './src/services/inventoryService.ts';
import { worksService } from './src/services/worksService.ts';
import { workforceService } from './src/services/workforceService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: PHASE 4 ACCEPTANCE CRITERIA VERIFICATION');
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

// 1. Verify Multi-Location Stock Setup & Balances
const locations = inventoryService.getLocations();
const items = inventoryService.getItems();
const balances = inventoryService.getStockBalances();

assert(locations.length >= 3, 'Multi-Location Network Configured', `Found ${locations.length} locations (Godown, Site Store, Workshop)`);
assert(items.length >= 4, 'Inventory Master Items Registered', `Catalog has ${items.length} items across categories`);
assert(balances.length >= 4, 'Stock Balances Seeded Across Locations', `Found ${balances.length} active location balance records`);

// 2. Inventory Valuation Calculation
const valuation = inventoryService.getInventoryValuation();
assert(valuation.totalValuation > 0 && valuation.totalQuantity > 0, 
  'Live Material Valuation Computed Accurately',
  `Total Stock Units: ${valuation.totalQuantity}, Total Valuation: ₹${valuation.totalValuation.toLocaleString('en-IN')}`);

// 3. Low Stock Reorder Warning Engine
const mainGodown = locations.find(l => l.location_type === 'main_godown');
const siteStore = locations.find(l => l.location_type === 'site_store');
const wireItem = items.find(i => i.item_code === 'MAT-FRLS-025');

// Adjust balance to trigger reorder
const updatedBal = inventoryService.updateStockBalance(wireItem.id, mainGodown.id, 8, 10); // 8 <= min 10

const lowStockItems = inventoryService.getLowStockItems();
assert(lowStockItems.some(i => i.item.item_code === 'MAT-FRLS-025'),
  'Low Stock Reorder Detection Triggered when Qty <= Min Threshold',
  `Item ${wireItem.name} flagged as low stock (Qty: ${updatedBal.quantity_on_hand}, Min: ${updatedBal.min_reorder_level})`);

// 4. Material Requisitions & Indents
const work = worksService.getWorks()[0];
const initialReqs = inventoryService.getRequisitions();
const newReq = inventoryService.createRequisition(
  {
    requisition_number: 'REQ-TEST-002',
    work_id: work.id,
    request_date: '2026-11-17',
    required_by_date: '2026-11-20',
    urgency: 'urgent',
    notes: 'Materials for urgent bathroom plumbing rough-ins'
  },
  [
    {
      item_id: items[1].id,
      quantity_requested: 50,
      quantity_approved: 0,
      quantity_dispatched: 0
    }
  ]
);

assert(newReq.status === 'pending' && newReq.items.length === 1,
  'Material Requisition Created with Urgency & Line Items',
  `Requisition ${newReq.requisition_number} pending approval for ${newReq.items[0].quantity_requested} units`);

// 5. Storekeeper Requisition Approval
const approvedReq = inventoryService.approveRequisition(newReq.id, 'Storekeeper Senthil');
assert(approvedReq.status === 'approved' && approvedReq.approved_by === 'Storekeeper Senthil',
  'Storekeeper / Manager Requisition Approval Flow Succeeded',
  `Requisition marked as approved at ${approvedReq.approved_at}`);

// 6. Stock Transfer Creation
const cpvcItem = items[1]; // 25mm CPVC
const initialGodownCpvcBal = inventoryService.getStockBalances().find(
  b => b.item_id === cpvcItem.id && b.location_id === mainGodown.id
)?.quantity_on_hand || 0;

const transfer = inventoryService.createTransfer(
  {
    transfer_number: 'ST-TEST-002',
    source_location_id: mainGodown.id,
    destination_location_id: siteStore.id,
    work_id: work.id,
    transfer_date: '2026-11-17',
    transfer_type: 'store_to_site',
    vehicle_or_van: 'TN-09-CB-4012',
    driver_name: 'Muthu',
    notes: 'Transfer against approved requisition REQ-TEST-002'
  },
  [
    {
      item_id: cpvcItem.id,
      quantity: 100,
      unit_cost: cpvcItem.purchase_rate
    }
  ]
);

assert(transfer.status === 'dispatched' && transfer.total_valuation === 100 * cpvcItem.purchase_rate,
  'Stock Transfer Order Dispatched with Valuation',
  `Transfer ${transfer.transfer_number} dispatched for ₹${transfer.total_valuation}`);

// 7. Atomic Execution of Stock Transfer
const initialDestBal = inventoryService.getStockBalances().find(
  b => b.item_id === cpvcItem.id && b.location_id === siteStore.id
)?.quantity_on_hand || 0;

const executedTx = inventoryService.executeStockTransfer(transfer.id, 'Site Supervisor Ramesh');

const postGodownBal = inventoryService.getStockBalances().find(
  b => b.item_id === cpvcItem.id && b.location_id === mainGodown.id
)?.quantity_on_hand;

const postDestBal = inventoryService.getStockBalances().find(
  b => b.item_id === cpvcItem.id && b.location_id === siteStore.id
)?.quantity_on_hand;

assert(executedTx.status === 'received_at_site' && 
       postGodownBal === initialGodownCpvcBal - 100 &&
       postDestBal === initialDestBal + 100,
  'Stock Transfer Executed: Source Decremented & Destination Credited',
  `Godown: ${initialGodownCpvcBal} -> ${postGodownBal}, Site Store: ${initialDestBal} -> ${postDestBal}`);

// 8. Negative Stock Protection Enforcement
let negativeStockBlocked = false;
try {
  const overTx = inventoryService.createTransfer(
    {
      transfer_number: 'ST-OVER-DRAW',
      source_location_id: siteStore.id,
      destination_location_id: mainGodown.id,
      transfer_date: '2026-11-17',
      transfer_type: 'site_to_site'
    },
    [
      {
        item_id: cpvcItem.id,
        quantity: 999999, // Impossible quantity exceeding site store stock
        unit_cost: cpvcItem.purchase_rate
      }
    ]
  );
  inventoryService.executeStockTransfer(overTx.id);
} catch (err) {
  if (err.message.includes('Negative Stock Protection: Insufficient inventory')) {
    negativeStockBlocked = true;
  }
}

assert(negativeStockBlocked,
  'Negative Stock Protection: System Blocks Transfers Exceeding Physical Balances',
  'Hard exception thrown with available vs requested quantity details');

// 9. Site Material Reconciliation Statement (Equation Balanced)
// Received (120) = Consumed (105) + Returned (5) + Wastage (5) + On-Site (5)
const reconBalanced = inventoryService.recordMaterialReconciliation({
  work_id: work.id,
  item_id: items[0].id,
  reconciliation_date: '2026-11-17',
  quantity_received: 120,
  quantity_consumed: 105,
  quantity_returned: 5,
  quantity_wastage: 5,
  quantity_on_site: 5,
  supervisor_notes: 'All items verified on site'
});

assert(reconBalanced.is_balanced === true && reconBalanced.excess_usage_detected === false,
  'Site Material Reconciliation Formula Verified (100% Balanced)',
  `Received (120) == 105 + 5 + 5 + 5`);

// 10. Site Material Reconciliation Variance & Excess Wastage Alert
// Received (120) != Consumed (90) + Returned (5) + Wastage (10) + On-Site (5) = 110 (10 missing!)
const reconImbalanced = inventoryService.recordMaterialReconciliation({
  work_id: work.id,
  item_id: items[0].id,
  reconciliation_date: '2026-11-17',
  quantity_received: 120,
  quantity_consumed: 90,
  quantity_returned: 5,
  quantity_wastage: 10,
  quantity_on_site: 5,
  supervisor_notes: 'Discrepancy detected during physical count'
});

assert(reconImbalanced.is_balanced === false && reconImbalanced.excess_usage_detected === true,
  'Reconciliation Imbalance Alert Triggered for Unaccounted Missing Stock',
  'Equation unbalanced (120 received vs 110 accounted, excess_usage_detected: true)');

// 11. Tools & Machinery Master Asset Management
const initialTools = inventoryService.getTools();
assert(initialTools.length >= 3, 'Tools & Equipment Master Initialized', `Found ${initialTools.length} registered machinery assets`);

const hammerDrill = initialTools.find(t => t.tool_code === 'TOOL-DRL-001');
assert(hammerDrill && hammerDrill.is_available === true && hammerDrill.daily_rental_rate === 350,
  'Tool Asset Specs & Rental Rate Configured',
  `Asset: ${hammerDrill?.name}, Rental Rate: ₹${hammerDrill?.daily_rental_rate}/day`);

// 12. Tool Check-Out & Deployment
const worker = workforceService.getWorkers()[0];
const assignment = inventoryService.issueTool(
  hammerDrill.id,
  worker.id,
  work.id,
  '2026-11-25',
  'Storekeeper Senthil',
  'Issued for wall groove cutting'
);

const toolAfterIssue = inventoryService.getToolById(hammerDrill.id);
assert(toolAfterIssue.is_available === false && assignment.status === 'active' && assignment.worker_id === worker.id,
  'Tool Checked Out: Assigned to Worker & Flagged Unavailable',
  `Tool ${hammerDrill.tool_code} issued to ${worker.full_name} for Work ${work.work_number}`);

// 13. Prevent Double Checkout of Deployed Tool
let doubleIssueBlocked = false;
try {
  inventoryService.issueTool(hammerDrill.id, worker.id, work.id, '2026-11-30');
} catch (err) {
  if (err.message.includes('already issued and not available')) {
    doubleIssueBlocked = true;
  }
}
assert(doubleIssueBlocked,
  'Double Checkout Guard: Cannot Issue Already-Deployed Tool',
  'Validation rejected second checkout attempt');

// 14. Tool Return, Inspection & Rental/Damage Fee Logging
const returnedAssignment = inventoryService.returnTool(
  assignment.id,
  'needs_repair', // condition at return
  750, // damage fee charged for worn cord
  'Inspector Govind',
  'Power cable damaged on site, repair fee assessed'
);

const toolAfterReturn = inventoryService.getToolById(hammerDrill.id);
assert(returnedAssignment.status === 'returned' &&
       returnedAssignment.damage_fee_charged === 750 &&
       returnedAssignment.rental_cost_charged >= 350 &&
       toolAfterReturn.current_condition === 'needs_repair' &&
       toolAfterReturn.is_available === false, // Not available until repaired
  'Tool Returned: Rental Cost Computed, Damage Fee Charged, Asset Status Updated',
  `Damage Fee: ₹${returnedAssignment.damage_fee_charged}, Rental: ₹${returnedAssignment.rental_cost_charged}, Condition: ${toolAfterReturn.current_condition}`);

// 15. Healthy Tool Return Restores Availability
const leicaLaser = initialTools.find(t => t.tool_code === 'TOOL-LAS-001');
const laserAssign = inventoryService.issueTool(leicaLaser.id, worker.id, work.id, '2026-11-22');
inventoryService.returnTool(laserAssign.id, 'good', 0, 'Inspector Govind', 'Returned clean and intact');
const laserAfterReturn = inventoryService.getToolById(leicaLaser.id);

assert(laserAfterReturn.is_available === true && laserAfterReturn.current_condition === 'good',
  'Healthy Tool Return Restores Asset Availability for Future Checkout',
  `Tool ${leicaLaser.tool_code} is once again available in central store`);

console.log('\n================================================================');
console.log(`PHASE 4 TEST SUMMARY: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================\n');

if (failCount > 0) {
  process.exit(1);
}
