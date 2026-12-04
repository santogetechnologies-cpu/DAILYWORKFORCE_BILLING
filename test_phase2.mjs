// Automated Verification Suite for Universal ERP Phase 2: Works, Site Expenses, Imprest & Real-Time P&L
import { worksService } from './src/services/worksService.ts';
import { financeService } from './src/services/financeService.ts';
import { workforceService } from './src/services/workforceService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: PHASE 2 ACCEPTANCE CRITERIA VERIFICATION');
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

// 1. Verify Works Master & The 3 Work Modes
const works = worksService.getWorks();
assert(works.length >= 3, 'Central Works Directory Initialized', `Found ${works.length} active work orders`);

const siteProject = works.find(w => w.work_mode === 'site_project');
const shopOrder = works.find(w => w.work_mode === 'shop_job_order');
assert(siteProject !== undefined, 'Site Project Mode Supported', `Found: ${siteProject?.title} (${siteProject?.work_number})`);
assert(shopOrder !== undefined, 'Shop Job Order Mode Supported', `Found: ${shopOrder?.title} (${shopOrder?.work_number})`);

// 2. Verify Customer Multi-Site Address Linking
const customers = worksService.getCustomers();
const metroCust = customers.find(c => c.customer_code === 'CUST-001');
assert(metroCust && metroCust.sites && metroCust.sites.length > 0,
  'Customer Master & Multi-Site Address Linked',
  `Customer: ${metroCust?.company_name}, Primary Site: ${metroCust?.sites?.[0]?.site_name}`);

// 3. Test CRITICAL RULE: Revenue Separation (Earned vs Invoiced vs Collected)
const metroWorkId = 'b0000000-0000-0000-0000-000000000001';
const pnl = financeService.getProjectProfitability(metroWorkId);

assert(pnl !== null, 'Project P&L Engine Generates Real-Time Statement', `Work: ${pnl?.work_number}`);

const earned = pnl?.earned_revenue || 0;
const invoiced = pnl?.invoiced_revenue || 0;
const collected = pnl?.collected_revenue || 0;

assert(earned > 0 && invoiced > 0 && collected > 0,
  'All 3 Revenue Streams Generated with Actual Values',
  `Earned: ₹${earned}, Invoiced: ₹${invoiced}, Collected: ₹${collected}`);

assert(earned !== invoiced && invoiced !== collected,
  'CRITICAL: Invoiced, Collected & Earned Revenue are Strictly Separated',
  `Earned (₹${earned}) != Invoiced (₹${invoiced}) != Collected (₹${collected})`);

// 4. Test Live Labour Cost Allocation Integration from Phase 1
assert(pnl?.direct_labour_cost > 0,
  'Phase 1 Labour Costs Flow Directly into Phase 2 Project P&L',
  `Allocated Direct Labour: ₹${pnl?.direct_labour_cost}`);

// 5. Test Site Expense & Imprest Petty Cash Float Deduction
const imprestBefore = financeService.getImprestFloat();
const balanceBefore = imprestBefore.current_balance;

const testExp = financeService.createExpense({
  work_id: metroWorkId,
  expense_date: new Date().toISOString().split('T')[0],
  category: 'safety_materials',
  amount: 2500,
  payment_source: 'petty_cash',
  vendor_name: 'Metro Safety Gear',
  bill_number: 'SAFE-101',
  description: 'Safety helmets and high-visibility jackets for site visitors',
  approval_status: 'approved',
  is_billable_to_customer: false,
});

const imprestAfter = financeService.getImprestFloat();
assert(imprestAfter.current_balance === balanceBefore - 2500,
  'Petty Cash Site Expense Deducts from Supervisor Imprest Float',
  `Previous Balance: ₹${balanceBefore}, New Balance: ₹${imprestAfter.current_balance}`);

// 6. Test Imprest Float Replenishment (Top-Up)
financeService.topUpImprest(10000, 'CHQ-TEST-01', 'Replenishing test float');
const imprestReplenished = financeService.getImprestFloat();
assert(imprestReplenished.current_balance === imprestAfter.current_balance + 10000,
  'Supervisor Float Top-Up Replenishment Increases Balance',
  `Replenished Balance: ₹${imprestReplenished.current_balance}`);

// 7. Test Double-Entry General Ledger Balance (Debits == Credits)
const glEntries = financeService.getGLEntries();
const totalDebits = glEntries.reduce((s, g) => s + g.debit_amount, 0);
const totalCredits = glEntries.reduce((s, g) => s + g.credit_amount, 0);
const diff = Math.abs(totalDebits - totalCredits);

assert(diff < 0.01 && glEntries.length >= 6,
  'Double-Entry Accounting Integrity: Debits Equal Credits',
  `Total Debits: ₹${totalDebits.toFixed(2)}, Total Credits: ₹${totalCredits.toFixed(2)} (Diff: ₹${diff.toFixed(2)})`);

// 8. Regression Check: Phase 1 Worker Master & Split Attendance Intact
const workers = workforceService.getWorkers();
const today = new Date().toISOString().split('T')[0];
const dayAtt = workforceService.getAttendance(today);
assert(workers.length >= 5 && dayAtt.length >= 4,
  'Phase 1 Non-Regression: Worker Roster & Attendance Intact',
  `Workers: ${workers.length}, Attendance Rows: ${dayAtt.length}`);

console.log('\n================================================================');
console.log(`PHASE 2 VERIFICATION SUMMARY: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');

if (failCount > 0) process.exit(1);
