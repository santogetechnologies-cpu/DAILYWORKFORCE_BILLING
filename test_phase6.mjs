// Automated Verification Suite for Universal ERP Phase 6: Vendors, Subcontractors & Payment Disbursements
import { vendorService } from './src/services/vendorService.ts';
import { worksService } from './src/services/worksService.ts';
import { billingService } from './src/services/billingService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: PHASE 6 ACCEPTANCE CRITERIA VERIFICATION');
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

// 1. Verify Vendors Directory & Master Profiles
const vendors = vendorService.getVendors();
assert(vendors.length >= 2, 'Vendors Directory Initialized', `Found ${vendors.length} commercial partners`);

const apexVendor = vendors.find(v => v.vendor_code === 'VEN-001');
assert(apexVendor && apexVendor.vendor_type === 'subcontractor' && apexVendor.tds_section === '194C' && apexVendor.tds_rate_pct === 2.0,
  'Subcontractor Profile Configured with Statutory TDS Section 194C',
  `Vendor: ${apexVendor?.name}, TDS: Sec ${apexVendor?.tds_section} @ ${apexVendor?.tds_rate_pct}%`);

// 2. Vendor Rate Card Agreement
const initialRateCards = apexVendor?.rate_cards || [];
assert(initialRateCards.length >= 1 && initialRateCards[0].agreed_rate === 1800,
  'Price Agreement & Agreed Service Rate Card Verified',
  `Service: ${initialRateCards[0]?.item_or_service_name}, Rate: ₹${initialRateCards[0]?.agreed_rate}/${initialRateCards[0]?.uom}`);

// 3. Subcontract Work Order Issuance
const work = worksService.getWorks()[0];
const orders = vendorService.getSubcontractOrders();
assert(orders.length >= 1, 'Subcontract Orders Register Initialized', `Found ${orders.length} active orders`);

const order1 = orders.find(o => o.order_number === 'SC-2026-001');
assert(order1 && order1.order_value === 120000 && order1.advance_amount === 20000 && order1.retention_pct === 5.0,
  'Subcontract Order Specs & Retention Policy Validated',
  `Order: ${order1?.order_number}, Value: ₹${order1?.order_value}, Retention: ${order1?.retention_pct}%`);

// 4. Create Subcontractor Bill with Automated Deduction Formula
// Gross: 60,000 | Advance: 10,000 | Retention (5% of 60,000 = 3,000)
// Taxable: 60,000 - 10,000 - 3,000 = 47,000
// GST (18% of 47,000) = 8,460
// TDS (2% on 47,000) = 940
// Net Payable = 47,000 + 8,460 - 940 = 54,520
const newBill = vendorService.createSubcontractBill({
  bill_number: 'APX-INV-9925',
  order_id: order1.id,
  work_id: work.id,
  vendor_id: apexVendor.id,
  bill_date: '2026-11-17',
  due_date: '2026-12-17',
  gross_amount: 60000,
  advance_deduction: 10000,
  retention_pct: 5.0,
  penalty_deduction: 0,
  notes: 'Stage 2: Core penetrations for upper commercial floors'
});

assert(newBill.taxable_amount === 47000 &&
       newBill.gst_amount === 8460 &&
       newBill.tds_deduction === 940 &&
       newBill.net_payable === 54520,
  'Subcontractor Bill Computation: Advance, Retention & TDS (Sec 194C) Computed Accurately',
  `Gross: ₹60,000 -> Taxable: ₹${newBill.taxable_amount}, GST: ₹${newBill.gst_amount}, TDS: ₹${newBill.tds_deduction}, Net Payable: ₹${newBill.net_payable}`);

// 5. Multi-Tier Approval Gating: Manager Approval Blocked without Supervisor Verification
let unverifiedApprovalBlocked = false;
try {
  vendorService.approveBillByManager(newBill.id, 'Branch Manager');
} catch (err) {
  if (err.message.includes('Supervisor physical measurement verification required')) {
    unverifiedApprovalBlocked = true;
  }
}

assert(unverifiedApprovalBlocked,
  'Audit Defense: Manager Cannot Approve Bill Without Prior Supervisor Verification',
  'System strictly enforced supervisor measurement confirmation step');

// 6. Tier 1: Supervisor Measurement Verification
const verifiedBill = vendorService.verifyBillBySupervisor(newBill.id, 'Site Supervisor Ramesh');
assert(verifiedBill.supervisor_verified === true && verifiedBill.status === 'supervisor_verified',
  'Tier 1: Site Supervisor Measurement Signed & Verified',
  `Verified by ${verifiedBill.supervisor_verified_by} at ${verifiedBill.supervisor_verified_at}`);

// 7. Tier 2: Manager Final Approval & Vendor Outstanding Credited
const initialVendorPayable = apexVendor.outstanding_payable;
const approvedBill = vendorService.approveBillByManager(newBill.id, 'Aswin Superadmin');
const postVendorPayable = apexVendor.outstanding_payable;

assert(approvedBill.manager_approved === true &&
       approvedBill.status === 'approved' &&
       postVendorPayable === initialVendorPayable + approvedBill.net_payable,
  'Tier 2: Manager Approval Confirms Bill & Updates Vendor Outstanding Payable',
  `Vendor Payable: ₹${initialVendorPayable} -> ₹${postVendorPayable} (+₹${approvedBill.net_payable})`);

// 8. Order Retention Accumulation
const updatedOrder1 = vendorService.getSubcontractOrders().find(o => o.id === order1.id);
assert(updatedOrder1 && updatedOrder1.retention_withheld >= 2500 + 3000,
  'Subcontract Order Retention Withholding Ledger Updated',
  `Cumulative Retention Withheld: ₹${updatedOrder1?.retention_withheld}`);

// 9. Payment Disbursement: Overpayment Defense
let overpaymentBlocked = false;
try {
  vendorService.executeVendorPayment({
    bill_id: approvedBill.id,
    amount: approvedBill.net_payable + 5000, // Exceeds balance
    payment_mode: 'bank_transfer',
    reference_or_utr: 'UTR-TEST-OVERPAY'
  });
} catch (err) {
  if (err.message.includes('Overpayment Violation')) {
    overpaymentBlocked = true;
  }
}

assert(overpaymentBlocked,
  'Overpayment Defense: System Rejects Disbursements Exceeding Bill Balance Due',
  'Strict financial validation halted excess payment');

// 10. Execute Partial Payment Disbursement
const partialPayment = vendorService.executeVendorPayment({
  bill_id: approvedBill.id,
  amount: 20000,
  payment_mode: 'bank_transfer',
  reference_or_utr: 'HDFCN26322998811',
  bank_account_debited: 'HDFC Current A/c - 502000889911',
  notes: 'First tranche release'
});

assert(approvedBill.status === 'partially_paid' &&
       approvedBill.amount_paid === 20000 &&
       approvedBill.balance_due === 54520 - 20000,
  'Partial Payment Executed: Bill Marked Partially Paid with Accurate Balance Due',
  `Paid: ₹${approvedBill.amount_paid}, Balance Due: ₹${approvedBill.balance_due}`);

// 11. Execute Final Payment Disbursement to Settle Bill
const finalPayment = vendorService.executeVendorPayment({
  bill_id: approvedBill.id,
  amount: approvedBill.balance_due, // Settle remainder
  payment_mode: 'bank_transfer',
  reference_or_utr: 'HDFCN26322998899',
  notes: 'Final settlement'
});

assert(approvedBill.status === 'paid' && approvedBill.balance_due === 0,
  'Final Payment Disbursement Settles Bill in Full (Status: paid, Balance: ₹0.00)',
  `Bill ${approvedBill.bill_number} fully settled via Payment ${finalPayment.payment_number}`);

// 12. Non-Regression Safety Across All 5 Previous Modules
const allWorks = worksService.getWorks();
const allInvoices = billingService.getInvoices();
const allPayments = vendorService.getPayments();
assert(allWorks.length >= 3 && allInvoices.length >= 1 && allPayments.length === 2,
  'Non-Regression Integrity: Works, RA Bills & Vendor Ledgers Intact',
  `Works: ${allWorks.length}, RA Bills: ${allInvoices.length}, Disbursements: ${allPayments.length}`);

console.log('\n================================================================');
console.log(`PHASE 6 TEST SUMMARY: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================\n');

if (failCount > 0) {
  process.exit(1);
}
