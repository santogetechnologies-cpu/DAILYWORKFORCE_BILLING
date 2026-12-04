import assert from 'assert';
import { payrollService, numberToWordsRupees } from './src/services/payrollService.ts';
import { workforceService } from './src/services/workforceService.ts';
import { worksService } from './src/services/worksService.ts';
import { billingService } from './src/services/billingService.ts';
import { vendorService } from './src/services/vendorService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: PHASE 7 ACCEPTANCE CRITERIA VERIFICATION');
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

// 1. Worker Loans & Sanctions
runTest('Payroll & Worker Loans Master Initialized', () => {
  const loans = payrollService.getLoans();
  assert(loans.length >= 1, 'Should find at least 1 seeded worker loan');
  const loan1 = loans.find(l => l.loan_number === 'LN-2026-001');
  assert(loan1, 'Seeded loan LN-2026-001 must exist');
  assert.strictEqual(loan1.principal_amount, 30000, 'Principal must be 30,000');
  assert.strictEqual(loan1.outstanding_balance, 24000, 'Outstanding balance must be 24,000');
  assert.strictEqual(loan1.emi_amount, 3000, 'Monthly EMI must be 3,000');
  console.log(`       Details: Loan ${loan1.loan_number} for Selvan R., Outstanding: ₹${loan1.outstanding_balance}`);
});

runTest('New Company Loan Sanction Computes Scheduled EMI Correctly', () => {
  const newLoan = payrollService.createLoan({
    worker_id: 'c0000000-0000-0000-0000-000000000003', // Senthil Nathan
    principal_amount: 20000,
    tenure_months: 10,
    interest_rate_annual: 0,
    purpose: 'Carpentry precision router machinery',
    payment_mode: 'bank_transfer',
  });

  assert(newLoan.id, 'New loan must have an ID');
  assert.strictEqual(newLoan.emi_amount, 2000, 'Zero-interest EMI on ₹20,000 over 10 mos must be ₹2,000');
  assert.strictEqual(newLoan.outstanding_balance, 20000, 'Initial outstanding balance must equal principal');
  assert.strictEqual(newLoan.status, 'active', 'Initial status must be active');
  console.log(`       Details: Sanctioned ${newLoan.loan_number}, EMI: ₹${newLoan.emi_amount}/mo`);
});

// 2. Attendance-Linked Payroll Processing Engine
runTest('Payroll Runs Directory Loaded with Seeded History', () => {
  const runs = payrollService.getPayrollRuns();
  assert(runs.length >= 2, 'Should have historical October run and current November run');
  const novRun = runs.find(r => r.run_number === 'PR-2026-11-M');
  assert(novRun, 'November 2026 run must exist');
  assert.strictEqual(novRun.status, 'calculated', 'November run must be in calculated status');
  console.log(`       Details: Located run ${novRun.run_number} (${novRun.title})`);
});

runTest('Statutory Formulas Accurately Computed (PF 12%, ESI 0.75%, PT ₹200)', () => {
  const novDetails = payrollService.getPayrollRunById('e0000000-0000-0000-0000-000000000002');
  assert(novDetails, 'Run details must exist');
  
  // Inspect Murugan K. (WKR-001)
  const muruganItem = novDetails.items.find(i => i.worker_id === 'c0000000-0000-0000-0000-000000000001');
  assert(muruganItem, 'Murugan payroll item must exist');
  assert.strictEqual(muruganItem.days_worked, 26, 'Days worked must be 26');
  assert.strictEqual(muruganItem.basic_earned, 28600, 'Basic earned must be 26 * 1100 = 28,600');
  assert.strictEqual(muruganItem.overtime_earned, 1600, 'OT pay must be 8 hrs * 200 = 1,600');
  assert.strictEqual(muruganItem.pf_employee, 3432, 'Employee PF must be 12% of 28,600 = 3,432');
  assert.strictEqual(muruganItem.professional_tax, 200, 'PT must be 200 for gross > 15,000');
  assert.strictEqual(muruganItem.advance_deduction, 1000, 'Advance deduction must be 1,000');
  assert.strictEqual(muruganItem.net_take_home, 26830, 'Net take-home must be 31,700 - 4,870 = 26,830');
  console.log(`       Details: Murugan Gross: ₹${muruganItem.gross_earnings}, Net Take-Home: ₹${muruganItem.net_take_home}`);
});

runTest('Loan EMI Automatically Scheduled into Payroll Item', () => {
  const novDetails = payrollService.getPayrollRunById('e0000000-0000-0000-0000-000000000002');
  const selvanItem = novDetails.items.find(i => i.worker_id === 'c0000000-0000-0000-0000-000000000002');
  assert(selvanItem, 'Selvan item must exist');
  assert.strictEqual(selvanItem.loan_emi_deduction, 3000, 'Loan EMI must be deducted as ₹3,000');
  assert.strictEqual(selvanItem.net_take_home, 19259, 'Net take-home must reflect EMI recovery');
  console.log(`       Details: Selvan Gross: ₹${selvanItem.gross_earnings}, Loan EMI: ₹${selvanItem.loan_emi_deduction}, Net: ₹${selvanItem.net_take_home}`);
});

// 3. Automated Payroll Batch Computation
runTest('Dynamic Attendance Auto-Collation Computes Working Days & OT', () => {
  const newRun = payrollService.calculatePayrollRun({
    title: 'December 2026 Workforce Pay Run',
    period_type: 'monthly',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
  });

  assert(newRun.id, 'New run must be generated');
  assert(newRun.total_workers >= 5, 'Must process all active workers');
  assert(newRun.total_gross_pay > 100000, 'Total gross pay must be positive');
  assert(newRun.total_net_pay > 0, 'Total net take-home must be positive');
  assert.strictEqual(newRun.status, 'calculated', 'Initial state must be calculated');
  console.log(`       Details: Run ${newRun.run_number}, Workers: ${newRun.total_workers}, Net: ₹${newRun.total_net_pay}`);
});

// 4. Line Item Adjustments & Real-Time Run Recalculation
runTest('Manual Allowance / Incentive Adjustments Recalculate Run Totals Dynamically', () => {
  const novDetails = payrollService.getPayrollRunById('e0000000-0000-0000-0000-000000000002');
  const senthilItem = novDetails.items.find(i => i.worker_id === 'c0000000-0000-0000-0000-000000000003');
  const preGross = senthilItem.gross_earnings;

  // Add ₹2,000 Diwali bonus incentive
  const updatedItem = payrollService.updatePayrollRunItem(senthilItem.id, {
    bonus_incentive: 2000,
  });

  assert.strictEqual(updatedItem.bonus_incentive, 2000, 'Bonus must be ₹2,000');
  assert.strictEqual(updatedItem.gross_earnings, preGross + 2000, 'Gross earnings must increase by ₹2,000');
  assert.strictEqual(updatedItem.net_take_home, 23676 + 2000, 'Net take-home must increase by ₹2,000');

  // Verify run totals updated
  const updatedRun = payrollService.getPayrollRuns().find(r => r.id === 'e0000000-0000-0000-0000-000000000002');
  assert.strictEqual(updatedRun.total_gross_pay, 125100 + 2000, 'Run gross total must reflect bonus');
  console.log(`       Details: Senthil New Net: ₹${updatedItem.net_take_home}, Run Gross: ₹${updatedRun.total_gross_pay}`);
});

// 5. Dual-Tier Approval Workflow
runTest('Management Authorization Approves Payroll Run', () => {
  const run = payrollService.approvePayrollRun('e0000000-0000-0000-0000-000000000002', 'General Manager');
  assert.strictEqual(run.status, 'approved', 'Status must be approved');
  assert(run.approved_at, 'Approval timestamp must be captured');
  console.log(`       Details: Run approved by ${run.approved_by} at ${run.approved_at}`);
});

// 6. Disbursement & Atomic Amortization
runTest('CRITICAL: Disbursement Atomically Amortizes Worker Loans & Advances', () => {
  const preLoan = payrollService.getLoans().find(l => l.loan_number === 'LN-2026-001');
  const preBalance = preLoan.outstanding_balance; // 24,000

  const preAdvance = workforceService.getAdvances().find(a => a.worker_id === 'c0000000-0000-0000-0000-000000000001');
  const preAdvBal = preAdvance.balance_amount;
  const preAdvRec = preAdvance.recovered_amount;

  // Execute Batch Disbursement
  const disbursedRun = payrollService.disbursePayrollRun('e0000000-0000-0000-0000-000000000002');
  assert.strictEqual(disbursedRun.status, 'disbursed', 'Run status must be disbursed');

  // Verify loan amortized
  const postLoan = payrollService.getLoans().find(l => l.loan_number === 'LN-2026-001');
  assert.strictEqual(postLoan.outstanding_balance, preBalance - 3000, 'Loan balance must reduce by ₹3,000');
  assert.strictEqual(postLoan.total_recovered, 6000 + 3000, 'Total recovered must increase by ₹3,000');

  // Verify advance amortized
  const postAdvance = workforceService.getAdvances().find(a => a.worker_id === 'c0000000-0000-0000-0000-000000000001');
  assert.strictEqual(postAdvance.balance_amount, preAdvBal - 1000, 'Advance balance must reduce by ₹1,000');
  assert.strictEqual(postAdvance.recovered_amount, preAdvRec + 1000, 'Recovered advance must increase by ₹1,000');

  // Verify loan repayment schedule audit trail
  const repayments = payrollService.getRepaymentsForLoan(postLoan.id);
  const latestRep = repayments[repayments.length - 1];
  assert.strictEqual(latestRep.principal_paid, 3000, 'Repayment amount must be ₹3,000');
  assert.strictEqual(latestRep.balance_after, 21000, 'Balance after must be 21,000');

  console.log(`       Details: Loan Balance: ₹${preBalance} -> ₹${postLoan.outstanding_balance}, Adv: ₹${preAdvBal} -> ₹${postAdvance.balance_amount}`);
});

// 7. Full Loan Payoff Transition
runTest('Final EMI Payment Transitions Loan Status to Repaid', () => {
  // Create a small short-term loan of ₹2,000 with 1 month tenure
  const smallLoan = payrollService.createLoan({
    worker_id: 'c0000000-0000-0000-0000-000000000004', // Arumugam
    principal_amount: 2000,
    tenure_months: 1,
  });

  assert.strictEqual(smallLoan.status, 'active', 'Initial status active');

  // Simulate payroll run with this loan
  const testRun = payrollService.calculatePayrollRun({
    title: 'Short Pay Run',
    period_type: 'weekly',
    start_date: '2026-12-07',
    end_date: '2026-12-14',
  });

  payrollService.disbursePayrollRun(testRun.id);

  const updatedSmallLoan = payrollService.getLoans().find(l => l.id === smallLoan.id);
  assert.strictEqual(updatedSmallLoan.outstanding_balance, 0, 'Loan balance must be zero');
  assert.strictEqual(updatedSmallLoan.status, 'repaid', 'Loan status must automatically become repaid');
  console.log(`       Details: Loan ${smallLoan.loan_number} fully settled and marked status: ${updatedSmallLoan.status}`);
});

// 8. Worker Exit Settlement & Handover Clearance
runTest('Exit Settlement Computes Final Pay & Recovers Remaining Balances', () => {
  const settle = payrollService.calculateExitSettlement({
    worker_id: 'c0000000-0000-0000-0000-000000000005', // Manikandan (Helper)
    exit_date: '2026-12-15',
    resignation_or_termination: 'resignation',
    last_working_day: '2026-12-15',
    unpaid_salary_days: 10, // 10 * 650 = 6,500
    leave_encashment_days: 5, // 5 * 650 = 3,250
    gratuity_amount: 5000,
    bonus_pending: 1000,
    tools_damage_deducted: 500,
    tools_all_returned: false,
  });

  // Gross: 6,500 + 3,250 + 5,000 + 1,000 = 15,750
  assert.strictEqual(settle.gross_settlement, 15750, 'Gross settlement must be ₹15,750');
  // Deductions: 500 (tools damage)
  assert.strictEqual(settle.total_exit_deductions, 500, 'Total exit deductions must be ₹500');
  assert.strictEqual(settle.net_settlement_payable, 15250, 'Net payable must be ₹15,250');
  assert.strictEqual(settle.settlement_status, 'draft', 'Status must be draft');

  console.log(`       Details: Gross: ₹${settle.gross_settlement}, Deductions: ₹${settle.total_exit_deductions}, Net: ₹${settle.net_settlement_payable}`);
});

runTest('Exit Settlement Execution Marks Worker Exited & Clears Accounts', () => {
  const settlements = payrollService.getExitSettlements();
  const draftSettle = settlements.find(s => s.settlement_status === 'draft');
  assert(draftSettle, 'Draft settlement must exist');

  const executed = payrollService.executeExitSettlement(draftSettle.id);
  assert.strictEqual(executed.settlement_status, 'paid', 'Settlement must be paid');
  assert(executed.payment_reference, 'Payment reference must be recorded');

  // Verify worker status updated in Workforce Master
  const worker = workforceService.getWorkers().find(w => w.id === executed.worker_id);
  assert.strictEqual(worker.status, 'exited', 'Worker must be transitioned to exited');
  assert.strictEqual(worker.exit_date, executed.exit_date, 'Exit date must match');

  console.log(`       Details: Worker ${worker.full_name} status updated to: ${worker.status} on ${worker.exit_date}`);
});

// 9. Payslip Model & Number-to-Words Converter
runTest('Number-to-Words Engine Generates Formal Indian Rupee Prose', () => {
  assert.strictEqual(numberToWordsRupees(26830), 'Twenty Six Thousand Eight Hundred Thirty Rupees Only');
  assert.strictEqual(numberToWordsRupees(125000), 'One Lakh Twenty Five Thousand Rupees Only');
  assert.strictEqual(numberToWordsRupees(1500000), 'Fifteen Lakh Rupees Only');
  console.log(`       Details: ₹26,830 -> "${numberToWordsRupees(26830)}"`);
});

// 10. Non-Regression Verification
runTest('Cross-Phase Non-Regression Integrity (Phases 1-6 Intact)', () => {
  const workers = workforceService.getWorkers();
  assert(workers.length >= 5, 'Workers master intact');

  const works = worksService.getWorks();
  assert(works.length >= 3, 'Works master intact');

  const contracts = billingService.getContracts();
  assert(contracts.length >= 1, 'Contracts intact');

  const vendors = vendorService.getVendors();
  assert(vendors.length >= 2, 'Vendors directory intact');

  const orders = vendorService.getSubcontractOrders();
  assert(orders.length >= 1, 'Subcontract orders intact');

  console.log(`       Details: Workers: ${workers.length}, Works: ${works.length}, Contracts: ${contracts.length}, Vendors: ${vendors.length}`);
});

console.log('\n================================================================');
console.log(`PHASE 7 TEST SUMMARY: ${passCount} PASSED, 0 FAILED`);
console.log('================================================================\n');
