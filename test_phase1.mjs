// Verification Suite for Universal ERP Phase 1: Workforce, Allotment & Attendance Engine
import { workforceService } from './src/services/workforceService.ts';

console.log('================================================================');
console.log('UNIVERSAL ERP: PHASE 1 ACCEPTANCE CRITERIA VERIFICATION');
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

// 1. Verify Worker Master Data
const workers = workforceService.getWorkers();
assert(workers.length >= 5, 'Worker Master Initialized', `Found ${workers.length} registered personnel`);

const murugan = workers.find(w => w.worker_code === 'WKR-001');
assert(murugan && murugan.trade === 'plumbing' && murugan.base_daily_wage === 1100, 
  'Murugan Master Plumber Profile Validated', 
  `Trade: ${murugan?.trade}, Daily Wage: ₹${murugan?.base_daily_wage}`);

// 2. Test Historical Wage Audit Progression
const initialHistCount = workforceService.getWageRateHistory(murugan.id).length;
workforceService.updateWorker(murugan.id, { base_daily_wage: 1200 }, 'Annual Trade Promotion');
const updatedHist = workforceService.getWageRateHistory(murugan.id);
assert(updatedHist.length === initialHistCount + 1 && updatedHist[0].daily_wage === 1200,
  'Wage Modification Generates Audit History',
  `New Wage: ₹${updatedHist[0]?.daily_wage}, Reason: "${updatedHist[0]?.reason}"`);
// Revert back for consistency
workforceService.updateWorker(murugan.id, { base_daily_wage: 1100 }, 'Reverting test change');

// 3. Test Split-Day Allocation (Murugan assigned to 2 sites on same day: 4 hrs each)
const today = new Date().toISOString().split('T')[0];
const dayAtt = workforceService.getAttendance(today);
const muruganAtt = dayAtt.filter(a => a.worker_id === murugan.id);

assert(muruganAtt.length === 2, 'Split-Day Shifts Exist for Murugan', `Found ${muruganAtt.length} site shifts`);

const totalBaseAllocated = muruganAtt.reduce((sum, a) => sum + a.allocated_base_wage, 0);
assert(Math.abs(totalBaseAllocated - murugan.base_daily_wage) < 0.01,
  'Split-Day Wage Allocation Prevents Duplicate Full-Day Cost',
  `Site A Base: ₹${muruganAtt[0]?.allocated_base_wage}, Site B Base: ₹${muruganAtt[1]?.allocated_base_wage}, Sum: ₹${totalBaseAllocated} (Must equal daily wage ₹${murugan.base_daily_wage})`);

// 4. Test Duplicate Assignment Prevention
let duplicateBlocked = false;
try {
  // Selvan already has full_day assignment on today
  const selvan = workers.find(w => w.worker_code === 'WKR-002');
  workforceService.createAllotment({
    allotment_date: today,
    worker_id: selvan.id,
    destination: 'site',
    duration: 'full_day',
    planned_hours: 8,
    is_confirmed: true,
  });
} catch (e) {
  duplicateBlocked = true;
}
assert(duplicateBlocked, 'Duplicate Full-Day Assignment Blocked', 'Prevented duplicate shift allocation on same day');

// 5. Test Copy Previous Day Allotment
const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
const copied = workforceService.copyPreviousDayAllotments(tomorrow, today);
const tomorrowAllot = workforceService.getAllotments(tomorrow);
assert(copied > 0 && tomorrowAllot.length === copied,
  'Copy Previous Day Allotments Works Deterministically',
  `Copied ${copied} shift records from ${today} to ${tomorrow}`);

// 6. Test Worker Advance Disbursement and Recovery
const initialAdvances = workforceService.getAdvances();
const newAdv = workforceService.createAdvance({
  worker_id: murugan.id,
  advance_date: today,
  amount: 4000,
  payment_mode: 'upi',
  reference_number: 'TEST-UPI-99',
  reason: 'Test Advance Verification',
  monthly_deduction_amount: 2000,
});
assert(newAdv.amount === 4000 && newAdv.balance_amount === 4000,
  'Worker Advance Disbursed with Accurate Initial Balance',
  `Disbursed: ₹${newAdv.amount}, Open Balance: ₹${newAdv.balance_amount}`);

console.log('\n================================================================');
console.log(`VERIFICATION SUMMARY: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');

if (failCount > 0) process.exit(1);
