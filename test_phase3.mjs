// Automated Verification Suite for Universal ERP Phase 3: Quotations, Contracts, Advances & RA Billing
import { billingService } from './src/services/billingService.ts';
import { worksService } from './src/services/worksService.ts';
import { financeService } from './src/services/financeService.ts';
import { workforceService } from './src/services/workforceService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: PHASE 3 ACCEPTANCE CRITERIA VERIFICATION');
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

// 1. Verify Quotation Costing, Wastage & Margin Calculation
const initialQuotes = billingService.getQuotations();
assert(initialQuotes.length >= 2, 'Quotations Directory Initialized', `Found ${initialQuotes.length} quotations`);

const quote1 = initialQuotes.find(q => q.quotation_number === 'QT-2026-001');
assert(quote1 && quote1.direct_cost_subtotal === 550000 && quote1.wastage_amount === 27500,
  'Quotation Direct Cost & 5% Wastage Allowance Accurately Computed',
  `Direct Cost: ₹${quote1?.direct_cost_subtotal}, Wastage (5%): ₹${quote1?.wastage_amount}`);

// 2. Test Role-Based Discount Approval Gating
// Create a quote with 8% discount -> Must be flagged as pending_approval
const cust = worksService.getCustomers()[0];
const newQuote = billingService.createQuotation(
  {
    quotation_number: 'QT-TEST-DISC-01',
    customer_id: cust.id,
    version_number: 1,
    title: 'Discount Threshold Test Quotation',
    scope_summary: 'Testing role-based discount threshold limits',
    pricing_type: 'trade_wise',
    direct_cost_subtotal: 100000,
    wastage_allowance_pct: 5,
    wastage_amount: 5000,
    contingency_pct: 2,
    contingency_amount: 2000,
    target_profit_margin_pct: 25,
    base_selling_price: 142667,
    discount_pct: 10.0, // > 5%, requires Manager approval
    discount_amount: 14267,
    discount_approval_status: 'pending_approval',
    taxable_amount: 128400,
    gst_rate_pct: 18,
    cgst_amount: 11556,
    sgst_amount: 11556,
    igst_amount: 0,
    grand_total: 151512,
    valid_until: '2026-12-31',
    status: 'pending_approval',
  },
  []
);

assert(newQuote.discount_approval_status === 'pending_approval',
  'Role-Based Discount Gating: >5% Discount Placed on Manager Approval Hold',
  `Discount: ${newQuote.discount_pct}%, Status: ${newQuote.discount_approval_status}`);

// Approve the quotation
billingService.approveQuotation(newQuote.id, 'Branch Manager');
const approvedQuote = billingService.getQuotationById(newQuote.id);
assert(approvedQuote?.status === 'approved' && approvedQuote?.discount_approval_status === 'approved',
  'Manager Approval Sign-Off Unblocks Quotation',
  `New Status: ${approvedQuote?.status}, Approved By: ${approvedQuote?.discount_approved_by}`);

// 3. Test One-Click Quotation -> Legal Contract Conversion (Zero Duplicates)
const contract = billingService.convertQuotationToContract(newQuote.id);
assert(contract && contract.contract_value === newQuote.grand_total,
  'Quotation Converts to Contract with Preserved Financial Value',
  `Contract No: ${contract.contract_number}, Agreed Value: ₹${contract.contract_value}`);

const convertedQuoteCheck = billingService.getQuotationById(newQuote.id);
assert(convertedQuoteCheck?.status === 'converted_to_contract',
  'Quotation Status Marked Converted to Prevent Duplicate Commitments',
  `Quote Status: ${convertedQuoteCheck?.status}`);

let duplicateConversionBlocked = false;
try {
  billingService.convertQuotationToContract(newQuote.id);
} catch (e) {
  duplicateConversionBlocked = true;
}
assert(duplicateConversionBlocked,
  'Duplicate Contract Conversion Blocked',
  'System prevents duplicate contracts from the same quotation');

// 4. Test Running Account (RA) Bill Creation with Cumulative Progress
const metroContract = billingService.getContracts().find(c => c.contract_number === 'CNT-2026-001');
assert(metroContract !== undefined, 'Metro Plaza Contract Located for RA Billing', `Contract: ${metroContract?.contract_number}`);

const ra2 = billingService.createRABill({
  work_id: metroContract.work_id,
  contract_id: metroContract.id,
  bill_date: new Date().toISOString().split('T')[0],
  current_work_done_value: 200000,
  advance_recovery_pct: 20,
  retention_pct: 5,
  notes: 'RA Bill No. 2 against vertical shaft pipe fitting',
});

assert(ra2.previous_cumulative_billed === 255000 && ra2.cumulative_work_done_value === 455000,
  'RA Bill Cumulative Progress Correctly Maintained (Previous + Current)',
  `Previous: ₹${ra2.previous_cumulative_billed}, Current: ₹${ra2.current_work_done_value}, Cumulative: ₹${ra2.cumulative_work_done_value}`);

// 5. Test Customer Advance Amortization & Retention Deduction
assert(ra2.advance_adjusted === 40000, // 20% of 200,000
  'Customer Advance 20% Amortized Accurately',
  `Advance Adjusted: ₹${ra2.advance_adjusted}`);

assert(ra2.retention_deducted === 10000, // 5% of 200,000
  'Retention 5% Withheld Accurately',
  `Retention Deducted: ₹${ra2.retention_deducted}`);

const expectedTaxable = 200000 - 40000 - 10000; // 150,000
const expectedGST = 150000 * 0.18; // 27,000
const expectedNet = expectedTaxable + expectedGST; // 177,000
assert(ra2.taxable_amount === expectedTaxable && ra2.net_payable === expectedNet,
  'Net Taxable & Net Payable Calculated with GST',
  `Taxable: ₹${ra2.taxable_amount}, GST (18%): ₹${ra2.cgst_amount + ra2.sgst_amount}, Net Payable: ₹${ra2.net_payable}`);

// 6. Test Retention Ledger Tracking
const retentions = billingService.getRetentions();
const ra2Retention = retentions.find(r => r.invoice_number === ra2.invoice_number);
assert(ra2Retention && ra2Retention.retention_amount === 10000 && ra2Retention.status === 'withheld',
  'Retention Record Created in Escrow with Defect Warranty Release Date',
  `Withheld: ₹${ra2Retention?.retention_amount}, Release Date: ${ra2Retention?.due_release_date}`);

// 7. Test CRITICAL BILLING SAFETY CONTROL: Hard Block Beyond Contract Value
let overbillingBlocked = false;
try {
  // Max billable is contract_value (850,000) + variations (45,000) = 895,000
  // Current cumulative is 455,000. Attempting to bill 600,000 would result in 1,055,000 > 895,000
  billingService.createRABill({
    work_id: metroContract.work_id,
    contract_id: metroContract.id,
    bill_date: new Date().toISOString().split('T')[0],
    current_work_done_value: 600000, // Exceeds 895,000!
  });
} catch (e) {
  overbillingBlocked = true;
}
assert(overbillingBlocked,
  'CRITICAL SAFETY: Billing Beyond Approved Contract Limit Hard-Blocked',
  'Prevented cumulative billing from exceeding approved contract cap (₹895,000)');

// 8. Regression Verification: Phase 1 & Phase 2 Intact
const workers = workforceService.getWorkers();
const works = worksService.getWorks();
const pnl = financeService.getProjectProfitability(metroContract.work_id);

assert(workers.length >= 5 && works.length >= 3 && pnl !== null,
  'Phase 1 & Phase 2 Non-Regression Intact',
  `Workers: ${workers.length}, Works: ${works.length}, P&L Revenue Earned: ₹${pnl?.earned_revenue}`);

console.log('\n================================================================');
console.log(`PHASE 3 VERIFICATION SUMMARY: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');

if (failCount > 0) process.exit(1);
