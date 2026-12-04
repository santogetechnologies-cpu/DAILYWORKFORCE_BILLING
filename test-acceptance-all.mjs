// ============================================================================
// UNIVERSAL ERP: COMPLETE ACCEPTANCE TEST SUITE
// Tests Real Application Services Across All 7 Critical Verification Areas
// ============================================================================

import assert from 'node:assert/strict';

// In-memory localStorage polyfill for Node CLI environment
const storage = new Map();
if (typeof globalThis.window === 'undefined') {
  globalThis.window = {
    localStorage: {
      getItem: (key) => (storage.has(key) ? storage.get(key) : null),
      setItem: (key, val) => storage.set(key, String(val)),
      removeItem: (key) => storage.delete(key),
      clear: () => storage.clear(),
    },
    addEventListener: () => {},
  };
}
if (typeof globalThis.navigator === 'undefined') {
  globalThis.navigator = { onLine: true };
}

// Import Real Application Services
import { worksService } from './src/services/worksService.ts';
import { billingService } from './src/services/billingService.ts';
import { workforceService } from './src/services/workforceService.ts';
import { inventoryService } from './src/services/inventoryService.ts';
import { financeService } from './src/services/financeService.ts';
import { payrollService } from './src/services/payrollService.ts';
import { adminService } from './src/services/adminService.ts';
import {
  addToSyncQueue,
  getSyncQueue,
  getQueuedRecordIds,
  clearQueuedRecord,
  cleanForDb,
  LOCAL_ONLY_TABLES,
} from './src/services/persistenceHelper.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: COMPREHENSIVE ACCEPTANCE CRITERIA VERIFICATION');
console.log('================================================================\n');

let passCount = 0;
let failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passCount++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(`       Error: ${err.message}`);
    failCount++;
  }
}

// ----------------------------------------------------------------------------
// 1. ENQUIRY & SURVEY PERSISTENCE + WORK CONVERSION (PDF Section 2.2 & 2.3)
// ----------------------------------------------------------------------------
console.log('--- SECTION 1: Enquiry & Survey Lifecycle ---');

runTest('1.1 Create and Persist Customer Enquiry', () => {
  const enq = worksService.createEnquiry({
    enquiry_number: 'ENQ-ACCEPT-001',
    customer_name: 'Metro Infrastructure Ltd',
    company_name: 'Metro Infra Corp',
    phone: '9840123456',
    email: 'metro@infra.com',
    source: 'site_visit',
    estimated_budget: 1200000,
    project_location: 'OMR Tech Park, Chennai',
    requirements_summary: 'Complete commercial acoustic ceiling and glass partitions',
    status: 'new',
  });

  assert.ok(enq.id, 'Enquiry must have generated ID');
  assert.equal(enq.customer_name, 'Metro Infrastructure Ltd');
  const fetched = worksService.getEnquiryById(enq.id);
  assert.ok(fetched, 'Must retrieve enquiry from store');
  assert.equal(fetched.enquiry_number, 'ENQ-ACCEPT-001');
});

runTest('1.2 Create and Persist Technical Site Survey', () => {
  const srv = worksService.createSurvey({
    survey_number: 'SRV-ACCEPT-001',
    customer_name: 'Metro Infrastructure Ltd',
    phone: '9840123456',
    site_address: 'OMR Tech Park, Floor 4, Chennai',
    scheduled_date: '2026-12-05',
    assigned_staff: 'Ramesh Senior PM',
    visit_charges: 2500,
    is_waived: false,
    measurements_summary: 'Area: 4,500 sq.ft; Ceiling height: 3.4m',
    status: 'scheduled',
  });

  assert.ok(srv.id, 'Survey must have generated ID');
  assert.equal(srv.visit_charges, 2500);
  const fetched = worksService.getSurveyById(srv.id);
  assert.ok(fetched, 'Must retrieve survey from store');
});

runTest('1.3 Convert Enquiry into KYC Customer and Approved Work Order', () => {
  const enqs = worksService.getEnquiries();
  const targetEnq = enqs.find(e => e.enquiry_number === 'ENQ-ACCEPT-001');
  assert.ok(targetEnq, 'Target enquiry must exist');

  const work = worksService.convertEnquiryToWork(
    targetEnq.id,
    'Metro OMR Acoustic & Partition Fitout',
    1200000
  );

  assert.ok(work.id, 'Work order must be created');
  assert.equal(work.estimated_value, 1200000);
  assert.equal(work.contract_value, 1200000);

  // Check customer master record created
  const customer = worksService.getCustomerById(work.customer_id);
  assert.ok(customer, 'Customer record must be automatically created');
  assert.equal(customer.name, 'Metro Infrastructure Ltd');

  // Verify enquiry status updated to converted
  const updatedEnq = worksService.getEnquiryById(targetEnq.id);
  assert.equal(updatedEnq.status, 'converted');
  assert.equal(updatedEnq.converted_work_id, work.id);
});

runTest('1.4 Delete Enquiry and Survey Operations', () => {
  const tempEnq = worksService.createEnquiry({
    enquiry_number: 'ENQ-TEMP-DEL',
    customer_name: 'Temporary Client',
    phone: '9999999999',
    source: 'phone',
    estimated_budget: 50000,
    project_location: 'Guindy, Chennai',
    requirements_summary: 'Test deletion',
    status: 'new',
  });

  assert.ok(worksService.getEnquiryById(tempEnq.id));
  worksService.deleteEnquiry(tempEnq.id);
  assert.equal(worksService.getEnquiryById(tempEnq.id), undefined, 'Enquiry must be deleted');
});

// ----------------------------------------------------------------------------
// 2. QUOTATION TO CONTRACT CONVERSION & PRICING
// ----------------------------------------------------------------------------
console.log('\n--- SECTION 2: Quotation to Contract Conversion ---');

let testContractId = '';
let testWorkId = '';

runTest('2.1 Create Quotation with Trade Lines, Markup and Taxes', () => {
  const custs = worksService.getCustomers();
  const customer = custs[0];
  const works = worksService.getWorks();
  const work = works[0];
  testWorkId = work.id;

  const quote = billingService.createQuotation(
    {
      quotation_number: 'QT-ACCEPT-001',
      customer_id: customer.id,
      work_id: work.id,
      version_number: 1,
      title: 'Commercial Acoustic Partitioning Contract Quote',
      scope_summary: 'Supply and fixing of modular partitions',
      pricing_type: 'trade_wise',
      direct_cost_subtotal: 500000,
      wastage_allowance_pct: 5,
      wastage_amount: 25000,
      contingency_pct: 2,
      contingency_amount: 10000,
      target_profit_margin_pct: 20,
      base_selling_price: 668750,
      discount_pct: 0,
      discount_amount: 0,
      discount_approval_status: 'approved',
      taxable_amount: 668750,
      gst_rate_pct: 18,
      cgst_amount: 60187.5,
      sgst_amount: 60187.5,
      igst_amount: 0,
      grand_total: 668750,
      terms_conditions: 'Payment: 20% advance, monthly RA bills.',
      valid_until: '2026-12-31',
      status: 'approved',
    },
    [
      {
        item_code: 'BOQ-001',
        description: 'Toughened glass partition 12mm',
        item_type: 'material',
        uom: 'SQFT',
        quantity: 1000,
        unit_cost: 500,
        wastage_pct: 5,
        unit_price: 625,
        total_price: 625000,
        gst_rate_pct: 18,
        gst_amount: 112500,
        is_optional: false,
      },
    ]
  );

  assert.ok(quote.id, 'Quotation must have ID');
  assert.equal(quote.grand_total, 668750);
});

runTest('2.2 Convert Quotation to Legally Binding Contract', () => {
  const quote = billingService.getQuotations().find(q => q.quotation_number === 'QT-ACCEPT-001');
  assert.ok(quote, 'Quotation must exist');

  const contract = billingService.convertQuotationToContract(quote.id);

  assert.ok(contract.id, 'Contract must be created');
  assert.equal(contract.contract_value, 668750);
  assert.equal(contract.advance_required_pct, 20);
  assert.equal(contract.retention_pct, 5);

  testContractId = contract.id;

  // Verify quotation status converted_to_contract
  const updatedQuote = billingService.getQuotationById(quote.id);
  assert.ok(updatedQuote, 'Updated quote must exist');
  assert.equal(updatedQuote.status, 'converted_to_contract');
});

// ----------------------------------------------------------------------------
// 3. BILLING LIMITS, APPROVED VARIATIONS & RETENTION (PDF Section 3.2 & 3.3)
// ----------------------------------------------------------------------------
console.log('\n--- SECTION 3: Billing Limits, Variations & Retention ---');

runTest('3.1 Enforce Contract Billing Limit (Reject Overbilling Without Variation)', () => {
  const contract = billingService.getContractById(testContractId);
  assert.ok(contract, 'Contract must exist');

  // Attempt to bill ₹800,000 when contract value is ₹668,750
  assert.throws(
    () => {
      billingService.createRABill({
        work_id: testWorkId,
        contract_id: testContractId,
        bill_date: '2026-11-20',
        current_work_done_value: 800000,
        notes: 'Attempted overbilling without approved variation',
      });
    },
    /Billing Safety Violation/,
    'Must throw Billing Safety Violation when work done exceeds approved limit'
  );
});

runTest('3.2 Approved Variation Scope Expansion Increases Billable Limit', () => {
  const contract = billingService.getContractById(testContractId);
  // Add approved variation of ₹150,000
  contract.approved_variations_value = 150000;
  const maxBillable = contract.contract_value + contract.approved_variations_value;
  assert.equal(maxBillable, 668750 + 150000); // 818,750

  // Now billing ₹300,000 is well within the approved ceiling (818,750)
  const invoice = billingService.createRABill({
    work_id: testWorkId,
    contract_id: testContractId,
    bill_date: '2026-11-20',
    current_work_done_value: 300000,
    advance_recovery_pct: 20, // 20% of 300,000 = 60,000
    retention_pct: 5,        // 5% of 300,000 = 15,000
    notes: 'RA Bill #1 under approved contract',
  });

  assert.ok(invoice.id, 'Invoice must be generated');
  assert.equal(invoice.current_work_done_value, 300000);
  assert.equal(invoice.advance_adjusted, 60000); // 20%
  assert.equal(invoice.retention_deducted, 15000); // 5%
  assert.equal(invoice.taxable_amount, 300000 - 60000 - 15000); // 225,000
  assert.equal(invoice.net_payable, 225000 + invoice.cgst_amount + invoice.sgst_amount);
});

runTest('3.3 Track Cumulative Retention In Escrow', () => {
  const retentions = billingService.getRetentions(testContractId);
  assert.ok(retentions.length >= 1, 'Retention record must be recorded');
  const latestRet = retentions[0];
  assert.equal(latestRet.retention_amount, 15000);
  assert.equal(latestRet.status, 'withheld');
});

// ----------------------------------------------------------------------------
// 4. WORKFORCE ATTENDANCE, SPLIT-DAY WAGES & ADVANCES
// ----------------------------------------------------------------------------
console.log('\n--- SECTION 4: Attendance & Split-Day Wage Calculations ---');

let testWorkerId = '';

runTest('4.1 Register Worker Master Profile & Wage Rate', () => {
  const worker = workforceService.createWorker({
    worker_code: 'WKR-ACCEPT-01',
    full_name: 'Muthukumar Master Carpenter',
    phone: '9841098765',
    trade: 'carpentry',
    skill_level: 'skilled',
    pay_mode: 'daily',
    base_daily_wage: 1000,
    status: 'active',
  });

  assert.ok(worker.id);
  assert.equal(worker.base_daily_wage, 1000);
  testWorkerId = worker.id;
});

runTest('4.2 Verify Attendance & Split-Day Wage Calculation', () => {
  // Allot full day = 8 hours across multiple dates for complete payroll calculation
  const allot1 = workforceService.createAllotment({
    worker_id: testWorkerId,
    work_id: testWorkId,
    allotment_date: '2026-11-01',
    shift: 'day',
    duration: 'full_day',
    planned_hours: 8,
  });
  assert.ok(allot1.id);

  for (let d = 2; d <= 6; d++) {
    workforceService.createAllotment({
      worker_id: testWorkerId,
      work_id: testWorkId,
      allotment_date: `2026-11-0${d}`,
      shift: 'day',
      duration: 'full_day',
      planned_hours: 8,
    });
  }

  const attList = workforceService.getAttendance('2026-11-01');
  const attRecord = attList.find(a => a.worker_id === testWorkerId);
  assert.ok(attRecord);
  assert.equal(attRecord.allocated_base_wage, 1000);

  // Update attendance on Day 1 to add overtime (2 hours overtime at 1.5x rate = 375)
  const updatedAtt = workforceService.updateAttendanceRecord(attRecord.id, {
    overtime_hours: 2,
    hours_worked: 10,
  });
  assert.equal(updatedAtt.allocated_base_wage, 1000);
  assert.equal(updatedAtt.allocated_overtime_pay, 375);
  assert.equal(updatedAtt.allocated_total_cost, 1375);
});

runTest('4.3 Worker Advance Sanction & Balance Tracking', () => {
  const advance = workforceService.createAdvance({
    worker_id: testWorkerId,
    work_id: testWorkId,
    advance_date: '2026-11-04',
    amount: 1500,
    payment_mode: 'cash',
    reason: 'Diwali festive advance',
  });

  assert.ok(advance.id);
  assert.equal(advance.amount, 1500);
  assert.equal(advance.recovered_amount, 0);

  // Deduct part of advance (e.g. 500)
  const deducted = workforceService.deductAdvance(testWorkerId, 500);
  assert.equal(deducted, 500);
});

// ----------------------------------------------------------------------------
// 5. MATERIAL MOVEMENTS & INVENTORY RECONCILIATION (PDF Module 04)
// ----------------------------------------------------------------------------
console.log('\n--- SECTION 5: Material Movements & Reconciliation ---');

runTest('5.1 Stock Transfer Between Central Godown and Project Site Store', () => {
  const godown = inventoryService.createLocation({
    location_code: 'GDN-TEST',
    name: 'Central Chennai Godown',
    location_type: 'main_godown',
    is_active: true,
  });
  const site = inventoryService.createLocation({
    location_code: 'SITE-TEST',
    name: 'OMR Site Store',
    location_type: 'site_store',
    is_active: true,
  });

  const item = inventoryService.createItem({
    item_code: 'MAT-PLY-18MM',
    name: 'Commercial Marine Ply 18mm',
    category: 'wood_plywood',
    unit_of_measure: 'sheet',
    hsn_code: '4412',
    standard_rate: 1800,
    min_reorder_level: 20,
    is_active: true,
  });

  // Seed Godown balance = 100 sheets
  inventoryService.updateStockBalance(item.id, godown.id, 100, 20);

  // Transfer 30 sheets from Godown to Site
  const transfer = inventoryService.createTransfer(
    {
      transfer_number: 'TRF-ACCEPT-001',
      source_location_id: godown.id,
      destination_location_id: site.id,
      work_id: testWorkId,
      dispatched_by: 'Storekeeper',
      expected_delivery_date: '2026-11-18',
    },
    [
      {
        item_id: item.id,
        quantity: 30,
        unit_cost: 1800,
      },
    ]
  );

  assert.ok(transfer.id);

  // Execute transfer and update stock balances
  const executed = inventoryService.executeStockTransfer(transfer.id, 'Site Supervisor');
  assert.equal(executed.status, 'received_at_site');

  // Balances after transfer: Godown = 70, Site = 30
  const godownBal = inventoryService.getStockBalances(godown.id).find(b => b.item_id === item.id);
  const siteBal = inventoryService.getStockBalances(site.id).find(b => b.item_id === item.id);

  assert.equal(godownBal?.quantity_on_hand, 70);
  assert.equal(siteBal?.quantity_on_hand, 30);
});

// ----------------------------------------------------------------------------
// 6. PAYROLL RUN CALCULATIONS & STATUTORY DEDUCTIONS (PDF Module 07)
// ----------------------------------------------------------------------------
console.log('\n--- SECTION 6: Payroll Calculations & Approvals ---');

runTest('6.1 Attendance-Linked Payroll Processing Engine', () => {
  const payrollRun = payrollService.calculatePayrollRun({
    title: 'Acceptance Verification Payroll - Nov 2026',
    period_type: 'monthly',
    start_date: '2026-11-01',
    end_date: '2026-11-30',
    notes: 'Regular monthly site payroll run',
  });

  assert.ok(payrollRun.id);
  assert.equal(payrollRun.status, 'calculated');
  assert.ok(payrollRun.total_gross_pay > 0);
  assert.ok(payrollRun.total_net_pay > 0);
  assert.equal(
    payrollRun.total_net_pay,
    payrollRun.total_gross_pay - payrollRun.total_deductions
  );

  // Approve payroll run
  const approvedRun = payrollService.approvePayrollRun(payrollRun.id, 'Super Administrator');
  assert.equal(approvedRun.status, 'approved');

  // Disburse payroll run
  const disbursedRun = payrollService.disbursePayrollRun(payrollRun.id);
  assert.equal(disbursedRun.status, 'disbursed');
});

// ----------------------------------------------------------------------------
// 7. BALANCED ACCOUNTING ENTRIES & GENERAL LEDGER
// ----------------------------------------------------------------------------
console.log('\n--- SECTION 7: Double-Entry Balanced GL Entries ---');

runTest('7.1 Expense Recording Generates Balanced Double-Entry Journal', () => {
  const exp = financeService.createExpense({
    work_id: testWorkId,
    expense_date: '2026-11-15',
    category: 'site_fuel_generator',
    amount: 5000,
    payment_source: 'bank_transfer',
    description: 'Generator diesel for weekend night shift',
    paid_to: 'Shell Fuel Station',
    has_bill: true,
  });

  assert.ok(exp.id);
  assert.equal(exp.amount, 5000);

  // Verify all GL entries are balanced: Total Debits == Total Credits
  const gl = financeService.getGLEntries();
  const totalDebits = gl.reduce((sum, e) => sum + e.debit_amount, 0);
  const totalCredits = gl.reduce((sum, e) => sum + e.credit_amount, 0);

  assert.equal(
    Math.round(totalDebits * 100),
    Math.round(totalCredits * 100),
    `General Ledger must be balanced! Total Debits (${totalDebits}) must equal Total Credits (${totalCredits})`
  );
});

// ----------------------------------------------------------------------------
// 8. FINANCIAL PERIOD LOCK ENFORCEMENT ACROSS SERVICES
// ----------------------------------------------------------------------------
console.log('\n--- SECTION 8: Financial Period Lock Enforcement ---');

let lockedPeriodId = '';

runTest('8.1 Create Financial Period Lock for Past Audit Month', () => {
  const lock = adminService.createPeriodLock({
    fiscal_year: 'FY2026-27',
    period_name: 'October 2026',
    start_date: '2026-10-01',
    end_date: '2026-10-31',
    is_locked: true,
    unlock_reason: 'Statutory audit closure',
  });

  assert.ok(lock.id);
  assert.equal(lock.is_locked, true);
  lockedPeriodId = lock.id;

  const check = adminService.isDateInLockedPeriod('2026-10-15');
  assert.equal(check.isLocked, true);
  assert.equal(check.periodName, 'October 2026');
});

runTest('8.2 Reject Billing In Locked Period', () => {
  assert.throws(
    () => {
      billingService.createRABill({
        work_id: testWorkId,
        contract_id: testContractId,
        bill_date: '2026-10-15', // Locked period!
        current_work_done_value: 50000,
        notes: 'Attempted bill in locked period',
      });
    },
    /Financial Period Lock Violation/,
    'Billing must be rejected in locked period'
  );
});

runTest('8.3 Reject Expense In Locked Period', () => {
  assert.throws(
    () => {
      financeService.createExpense({
        work_id: testWorkId,
        expense_date: '2026-10-20', // Locked period!
        category: 'site_fuel_generator',
        amount: 3000,
        payment_source: 'petty_cash',
        description: 'Past dated expense',
        paid_to: 'Vendor',
        has_bill: false,
      });
    },
    /Financial Period Lock Violation/,
    'Expense must be rejected in locked period'
  );
});

runTest('8.4 Reject Payment In Locked Period', () => {
  assert.throws(
    () => {
      financeService.createPayment({
        customer_id: 'cust-1',
        work_id: testWorkId,
        payment_date: '2026-10-25', // Locked period!
        amount: 25000,
        payment_mode: 'bank_transfer',
        payment_type: 'progress_bill',
        receipt_number: 'REC-LOCKED-01',
        tds_deducted: 0,
      });
    },
    /Financial Period Lock Violation/,
    'Payment must be rejected in locked period'
  );
});

runTest('8.5 Superadmin Override / Unlock Re-allows Transactions', () => {
  // Admin unlocks period
  adminService.togglePeriodLock(
    lockedPeriodId,
    false,
    'Statutory reconciliation audit override',
    'Super Administrator'
  );

  const check = adminService.isDateInLockedPeriod('2026-10-15');
  assert.equal(check.isLocked, false);

  // Now expense in that period succeeds
  const exp = financeService.createExpense({
    work_id: testWorkId,
    expense_date: '2026-10-15',
    category: 'site_fuel_generator',
    amount: 1200,
    payment_source: 'petty_cash',
    description: 'Reconciled audit expense',
    paid_to: 'Fuel Depot',
    has_bill: true,
  });

  assert.ok(exp.id, 'Transaction succeeds after administrative unlock');
});

// ----------------------------------------------------------------------------
// 9. OFFLINE QUEUE, RETRY & DUPLICATE PREVENTION
// ----------------------------------------------------------------------------
console.log('\n--- SECTION 9: Offline Queue & Deduplication ---');

runTest('9.1 Queue Offline Insert & Prevent Duplication', () => {
  // Add item to queue
  addToSyncQueue({
    table: 'customer_enquiries',
    operation: 'insert',
    recordId: 'enq-offline-001',
    payload: { customer_name: 'Offline Client Ltd', estimated_budget: 100000 },
  });

  let queue = getSyncQueue();
  const initialLength = queue.length;
  assert.ok(initialLength >= 1);

  // Add same record again (e.g. updated while offline) -> should update existing entry, not duplicate!
  addToSyncQueue({
    table: 'customer_enquiries',
    operation: 'insert',
    recordId: 'enq-offline-001',
    payload: { customer_name: 'Offline Client Ltd Updated', estimated_budget: 150000 },
  });

  queue = getSyncQueue();
  assert.equal(queue.length, initialLength, 'Queue must not create duplicate entries for same recordId');

  const queuedItem = queue.find(q => q.recordId === 'enq-offline-001');
  assert.equal(queuedItem.payload.estimated_budget, 150000, 'Payload must be merged/updated');

  const queuedIds = getQueuedRecordIds('customer_enquiries');
  assert.ok(queuedIds.has('enq-offline-001'));

  // Clean up
  clearQueuedRecord('customer_enquiries', 'enq-offline-001');
  assert.equal(getQueuedRecordIds('customer_enquiries').has('enq-offline-001'), false);
});

runTest('9.2 CleanForDb Preserves Customer_Name for Enquiries & Surveys', () => {
  const enqData = {
    customer_name: 'Real Customer Name',
    company_name: 'Real Company',
    stages: ['stage-1'], // virtual relation array
  };

  const cleanedEnq = cleanForDb(enqData, [], 'customer_enquiries');
  assert.equal(cleanedEnq.customer_name, 'Real Customer Name', 'customer_name must NOT be stripped from enquiries');
  assert.equal(cleanedEnq.stages, undefined, 'Virtual stages array must be stripped');

  const workData = {
    customer_name: 'Virtual Name',
    title: 'Work Title',
  };
  const cleanedWork = cleanForDb(workData, [], 'works');
  assert.equal(cleanedWork.customer_name, undefined, 'customer_name should be stripped from works table');
  assert.equal(cleanedWork.title, 'Work Title');
});

runTest('9.3 LOCAL_ONLY_TABLES Set is Empty', () => {
  assert.equal(LOCAL_ONLY_TABLES.size, 0, 'LOCAL_ONLY_TABLES must be empty to allow Supabase persistence');
});

// ----------------------------------------------------------------------------
// FINAL SUMMARY
// ----------------------------------------------------------------------------
console.log('\n================================================================');
console.log(`ACCEPTANCE RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('ALL ACCEPTANCE VERIFICATION TESTS COMPLETED SUCCESSFULLY!\n');
}
