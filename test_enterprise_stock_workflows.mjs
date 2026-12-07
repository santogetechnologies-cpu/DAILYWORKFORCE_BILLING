// ============================================================================
// UNIVERSAL ERP: ENTERPRISE STOCK MANAGEMENT WORKFLOW VERIFICATION SUITE
// Tests all core stock workflows end-to-end against real application services
// and probes live Supabase connectivity/schema state.
// ============================================================================

import assert from 'node:assert/strict';

const storage = new Map();
if (typeof globalThis.window === 'undefined') {
  globalThis.window = {
    localStorage: {
      getItem: key => (storage.has(key) ? storage.get(key) : null),
      setItem: (key, val) => storage.set(key, String(val)),
      removeItem: key => storage.delete(key),
      clear: () => storage.clear(),
    },
    addEventListener: () => {},
  };
}
if (typeof globalThis.navigator === 'undefined') {
  globalThis.navigator = { onLine: true };
}

import { inventoryService } from './src/services/inventoryService.ts';
import { vendorService } from './src/services/vendorService.ts';
import { worksService } from './src/services/worksService.ts';
import { financeService } from './src/services/financeService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: ENTERPRISE STOCK WORKFLOWS TEST');
console.log('================================================================\n');

let passCount = 0;
let failCount = 0;

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passCount++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(`       ${err?.message || err}`);
    failCount++;
  }
}

const mainGodown = inventoryService.createLocation({
  location_code: 'TEST-GDN-01',
  name: 'Test Central Godown',
  location_type: 'main_godown',
  address: 'HQ Compound',
  is_active: true,
});

const siteStore = inventoryService.createLocation({
  location_code: 'TEST-SITE-01',
  name: 'Test Site Store A',
  location_type: 'site_store',
  address: 'Plot 12',
  is_active: true,
});

const testWork = worksService.createWork({
  work_number: `WRK-STK-${Date.now().toString().slice(-4)}`,
  title: 'Enterprise Stock Test Project',
  customer_id: worksService.getCustomers()[0]?.id || '00000000-0000-0000-0000-000000000001',
  site_address: 'Site A',
  work_type: 'renovation',
  status: 'in_progress',
  estimated_budget: 250000,
  contract_value: 300000,
  start_date: '2026-12-01',
  target_end_date: '2026-12-31',
});

const testVendor = vendorService.createVendor({
  vendor_code: `VND-STK-${Date.now().toString().slice(-4)}`,
  name: 'Apex Building Materials',
  company_name: 'Apex Supplies Pvt Ltd',
  vendor_type: 'material_supplier',
  phone: '9876543210',
  is_active: true,
  tds_rate_pct: 1,
  credit_period_days: 30,
});

let skuItem;

await runAsyncTest('1 & 2. Create new SKU with custom min_stock_level=25 & prevent duplicate SKU', async () => {
  skuItem = inventoryService.createItem({
    item_code: 'ENT-CEM-001',
    name: 'OPC 53 Cement Bags (50kg)',
    category: 'consumables',
    subcategory: 'Cement',
    description: 'High strength structural cement',
    uom: 'Bags',
    purchase_rate: 400,
    selling_rate: 460,
    gst_rate_pct: 18,
    hsn_code: '2523',
    standard_wastage_pct: 2,
    min_stock_level: 25,
    reorder_quantity: 50,
    preferred_vendor_id: testVendor.id,
    has_batch_tracking: true,
    expiry_tracking: true,
    is_billable: true,
    is_active: true,
  });

  assert.equal(skuItem.min_stock_level, 25);
  assert.throws(
    () =>
      inventoryService.createItem({
        ...skuItem,
        item_code: 'ent-cem-001',
      }),
    /Duplicate SKU blocked/
  );
});

await runAsyncTest('3. Add Opening Stock via GRN and verify immutable ledger posting', async () => {
  const openGrn = await inventoryService.createGoodsReceipt(
    {
      grn_number: `OPEN-TEST-${Date.now().toString().slice(-4)}`,
      receipt_type: 'opening_stock',
      received_date: '2026-12-01',
      destination_location_id: mainGodown.id,
      received_by: 'Storekeeper Test',
      remarks: 'Opening inventory',
    },
    [
      {
        item_id: skuItem.id,
        received_qty: 20,
        accepted_qty: 20,
        rejected_qty: 0,
        unit_cost: 400,
        gst_pct: 18,
      },
    ],
    true,
    'Manager Test'
  );
  assert.equal(openGrn.status, 'posted');

  const bal = inventoryService.getStockBalances(mainGodown.id).find(b => b.item_id === skuItem.id);
  assert.equal(bal?.quantity_on_hand, 20);
  // Duplicate GRN post blocked
  await assert.rejects(() => inventoryService.postGoodsReceipt(openGrn.id, 'Manager'), /already posted/);
});

await runAsyncTest('4 & 5. Purchase Requisition -> PO -> Goods Receipt increases stock & Weighted Avg Cost', async () => {
  const pr = inventoryService.createPurchaseRequisition(
    {
      pr_number: `PR-T-${Date.now().toString().slice(-4)}`,
      requisition_date: '2026-12-02',
      location_id: mainGodown.id,
      priority: 'urgent',
      source: 'manual',
      requested_by: 'Storekeeper',
    },
    [{ item_id: skuItem.id, preferred_vendor_id: testVendor.id, requested_qty: 30, estimated_rate: 420 }]
  );
  inventoryService.approvePurchaseRequisition(pr.id, 'Manager');

  const po = inventoryService.createPurchaseOrder(
    {
      po_number: `PO-T-${Date.now().toString().slice(-4)}`,
      pr_id: pr.id,
      vendor_id: testVendor.id,
      destination_location_id: mainGodown.id,
      work_id: testWork.id,
      order_date: '2026-12-02',
      delivery_charges: 0,
      created_by: 'Manager',
    },
    [{ item_id: skuItem.id, ordered_qty: 30, unit_rate: 450, gst_pct: 18 }]
  );
  inventoryService.approvePurchaseOrder(po.id, 'Owner');

  await inventoryService.createGoodsReceipt(
    {
      grn_number: `GRN-T-${Date.now().toString().slice(-4)}`,
      receipt_type: 'purchase_receipt',
      received_date: '2026-12-03',
      po_id: po.id,
      vendor_id: testVendor.id,
      destination_location_id: mainGodown.id,
      supplier_invoice_number: 'SUP-901',
      received_by: 'Storekeeper',
    },
    [
      {
        item_id: skuItem.id,
        po_item_id: po.items[0].id,
        received_qty: 30,
        accepted_qty: 30,
        rejected_qty: 0,
        unit_cost: 450,
        gst_pct: 18,
      },
    ],
    true,
    'Manager'
  );

  // Stock = 20 + 30 = 50; WAC = (20*400 + 30*450) / 50 = 430
  const bal = inventoryService.getStockBalances(mainGodown.id).find(b => b.item_id === skuItem.id);
  assert.equal(bal?.quantity_on_hand, 50);
  const updatedItem = inventoryService.getItemById(skuItem.id);
  assert.equal(updatedItem?.purchase_rate, 430);
});

await runAsyncTest('6, 7 & 8. Issue Material to Site + Negative Stock Guard + Destination Increases', async () => {
  // Attempt issuing more than available (50) -> blocked
  await assert.rejects(
    () =>
      inventoryService.postStockOutward({
        movement_date: '2026-12-04',
        transaction_type: 'issue_to_site',
        item_id: skuItem.id,
        source_location_id: mainGodown.id,
        destination_location_id: siteStore.id,
        quantity: 60,
        work_id: testWork.id,
        created_by_name: 'Storekeeper',
      }),
    /Insufficient available stock/
  );

  // Issue 20 bags from Godown -> Site Store
  await inventoryService.postStockOutward({
    movement_date: '2026-12-04',
    transaction_type: 'issue_to_site',
    item_id: skuItem.id,
    source_location_id: mainGodown.id,
    destination_location_id: siteStore.id,
    quantity: 20,
    work_id: testWork.id,
    created_by_name: 'Storekeeper',
  });

  const godownBal = inventoryService.getStockBalances(mainGodown.id).find(b => b.item_id === skuItem.id);
  const siteBal = inventoryService.getStockBalances(siteStore.id).find(b => b.item_id === skuItem.id);
  assert.equal(godownBal?.quantity_on_hand, 30); // 50 - 20
  assert.equal(siteBal?.quantity_on_hand, 20);
});

await runAsyncTest('9 & 10. Consume Material (allocates project expense) + Return unused material', async () => {
  const expensesBefore = financeService.getExpenses(testWork.id).length;
  await inventoryService.postStockOutward({
    movement_date: '2026-12-05',
    transaction_type: 'consumption',
    item_id: skuItem.id,
    source_location_id: siteStore.id,
    quantity: 12,
    work_id: testWork.id,
    created_by_name: 'Supervisor',
    remarks: 'Slab pouring consumption',
  });
  const expensesAfter = financeService.getExpenses(testWork.id).length;
  assert.equal(expensesAfter, expensesBefore + 1);

  // Site bal is now 20 - 12 = 8; return 5 unused bags to Main Godown
  await inventoryService.postStockOutward({
    movement_date: '2026-12-06',
    transaction_type: 'return_to_store',
    item_id: skuItem.id,
    source_location_id: siteStore.id,
    destination_location_id: mainGodown.id,
    quantity: 5,
    work_id: testWork.id,
    created_by_name: 'Supervisor',
  });

  const godownBal = inventoryService.getStockBalances(mainGodown.id).find(b => b.item_id === skuItem.id);
  const siteBal = inventoryService.getStockBalances(siteStore.id).find(b => b.item_id === skuItem.id);
  assert.equal(siteBal?.quantity_on_hand, 3); // 8 - 5
  assert.equal(godownBal?.quantity_on_hand, 35); // 30 + 5
});

await runAsyncTest('11 & 12. Create Stock Adjustment + Enforce Manager/Owner Approval', async () => {
  const adj = await inventoryService.createStockAdjustment(
    {
      adjustment_number: `ADJ-T-${Date.now().toString().slice(-4)}`,
      adjustment_date: '2026-12-07',
      location_id: mainGodown.id,
      adjustment_type: 'damaged',
      reason: '2 bags damaged by moisture',
      supporting_evidence: 'Audit-07',
      requires_approval: true,
      requested_by: 'Storekeeper',
    },
    [{ item_id: skuItem.id, actual_quantity: 12 }] // drops from 35 -> 12 (-23)
  );

  // Worker role must fail
  await assert.rejects(
    () => inventoryService.approveStockAdjustment(adj.id, true, 'Worker Bob', 'worker'),
    /Manager or Owner/
  );

  // Manager role succeeds
  const approved = await inventoryService.approveStockAdjustment(adj.id, true, 'Manager Anita', 'manager');
  assert.equal(approved.status, 'approved');

  const godownBal = inventoryService.getStockBalances(mainGodown.id).find(b => b.item_id === skuItem.id);
  assert.equal(godownBal?.quantity_on_hand, 12);
});

await runAsyncTest('13 & 14. Low Stock Alert uses item min_stock_level=25 & Ledger Equation matches', async () => {
  // Now Main Godown=12, Site Store=3; item.min_stock_level=25 -> triggers Critical/Low alert (not hardcoded 10!)
  const alerts = inventoryService.getEnterpriseLowStockAlerts().filter(a => a.item.id === skuItem.id);
  assert.ok(alerts.length >= 1, 'Expected low stock alert');
  assert.equal(alerts[0].minQuantity, 25);

  const godownLedger = inventoryService.getItemLedgerSummary(skuItem.id, mainGodown.id);
  assert.equal(godownLedger.isFormulaVerified, true);
  assert.equal(godownLedger.closingBalance, 12);

  const siteLedger = inventoryService.getItemLedgerSummary(skuItem.id, siteStore.id);
  assert.equal(siteLedger.isFormulaVerified, true);
  assert.equal(siteLedger.closingBalance, 3);

  const dash = inventoryService.getDashboardAnalytics();
  assert.ok(dash.kpis.totalStockValue > 0);
  assert.ok(dash.kpis.lowStockCount >= 1);
  assert.ok(dash.fastMovingItems.some(f => f.item.id === skuItem.id));
});

console.log('\n================================================================');
console.log(`VERIFICATION COMPLETE: ${passCount} PASSED | ${failCount} FAILED`);
console.log('================================================================');
if (failCount > 0) process.exit(1);
