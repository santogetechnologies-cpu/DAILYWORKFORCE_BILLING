import assert from 'node:assert/strict';
import { adminService } from './src/services/adminService.ts';

console.log('================================================================');
console.log('PHASE 10 AUTOMATED TEST SUITE: CONTROLS, AUDIT & PRODUCTION HARDENING');
console.log('================================================================\n');

async function runPhase10Tests() {
  let passedCount = 0;

  // --------------------------------------------------------------------------
  // TEST 1: Initial Series & Lock Registry Validation
  // --------------------------------------------------------------------------
  console.log('Test 1: Verifying Initial Series, Locks, and Notifications...');
  const initialSeries = adminService.getNumberingSeries();
  const initialLocks = adminService.getPeriodLocks();
  const initialAudit = adminService.getAuditLogs();
  const initialNotifs = adminService.getSystemNotifications();

  assert.ok(initialSeries.length >= 7, 'Must have at least 7 predefined numbering series');
  assert.ok(initialLocks.length >= 1, 'Must have initial September 2026 lock');
  assert.ok(initialAudit.length >= 1, 'Must have initial audit trail');
  assert.ok(initialNotifs.list.length >= 2, 'Must have at least 2 system notifications');
  assert.equal(initialNotifs.unreadCount, 2, 'Must have 2 unread notifications');
  console.log('  ✓ Initial state correctly loaded.');
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 2: Financial Period Lock Detection (Locked Date)
  // --------------------------------------------------------------------------
  console.log('\nTest 2: Verifying Financial Period Lock Detection for September 2026...');
  const lockedCheck = adminService.isDateInLockedPeriod('2026-09-15');
  assert.equal(lockedCheck.isLocked, true, 'Date 2026-09-15 must fall into locked period');
  assert.ok(lockedCheck.periodName?.includes('September 2026'), 'Locked period name must match September');
  console.log(`  ✓ Date 2026-09-15 correctly flagged as LOCKED (${lockedCheck.periodName})`);
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 3: Financial Period Open Date Validation
  // --------------------------------------------------------------------------
  console.log('\nTest 3: Verifying Unrestricted Access for Open Financial Period (Nov 2026)...');
  const openCheck = adminService.isDateInLockedPeriod('2026-11-17');
  assert.equal(openCheck.isLocked, false, 'Date 2026-11-17 must not be locked');
  assert.equal(openCheck.periodName, undefined, 'No period name should be attached to open dates');
  console.log('  ✓ Date 2026-11-17 correctly permitted for transactions');
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 4: Administrative Unlock with Audit Tracking
  // --------------------------------------------------------------------------
  console.log('\nTest 4: Testing Period Unlock Override with Forensic Audit Tracking...');
  const lockId = initialLocks[0].id;
  const auditLogsCountBefore = adminService.getAuditLogs().length;

  const unlockedPeriod = adminService.togglePeriodLock(
    lockId, 
    false, 
    'Statutory tax auditor requested ledger re-verification',
    'Senior Statutory Auditor'
  );

  assert.equal(unlockedPeriod.is_locked, false, 'Period must now be unlocked');
  assert.ok(unlockedPeriod.unlocked_at, 'Unlocked timestamp must be recorded');
  
  // Re-verify that date is now OPEN
  const checkAfterUnlock = adminService.isDateInLockedPeriod('2026-09-15');
  assert.equal(checkAfterUnlock.isLocked, false, 'Previously locked date must now be open');

  // Verify Audit Log generated
  const auditLogsAfter = adminService.getAuditLogs();
  assert.equal(auditLogsAfter.length, auditLogsCountBefore + 1, 'Audit log count must increment by 1');
  const latestAudit = auditLogsAfter[0];
  assert.equal(latestAudit.action, 'UNLOCK');
  assert.equal(latestAudit.performer_name, 'Senior Statutory Auditor');
  assert.equal(latestAudit.entity_name, 'financial_period_locks');
  console.log('  ✓ Period unlocked with forensic audit entry verified');
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 5: Period Re-locking
  // --------------------------------------------------------------------------
  console.log('\nTest 5: Re-locking Period Post Audit...');
  const relockedPeriod = adminService.togglePeriodLock(
    lockId, 
    true, 
    'Audit verification completed. Books resealed.',
    'Chief Financial Officer'
  );
  assert.equal(relockedPeriod.is_locked, true, 'Period must be re-locked');
  const checkAfterRelock = adminService.isDateInLockedPeriod('2026-09-15');
  assert.equal(checkAfterRelock.isLocked, true, 'Date must again be restricted');
  console.log('  ✓ Period re-locked successfully');
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 6: Adding New Fiscal Period
  // --------------------------------------------------------------------------
  console.log('\nTest 6: Creating and Locking New Fiscal Period (Q1 FY26)...');
  const newPeriod = adminService.createPeriodLock({
    fiscal_year: 'FY2026-27',
    period_name: 'April - June 2026 (Q1)',
    start_date: '2026-04-01',
    end_date: '2026-06-30',
    is_locked: true,
    unlock_reason: 'Annual audit closure',
  });

  assert.ok(newPeriod.id, 'New period must receive an ID');
  const checkNewPeriodDate = adminService.isDateInLockedPeriod('2026-05-15');
  assert.equal(checkNewPeriodDate.isLocked, true, 'May 15, 2026 must now be locked under Q1');
  console.log(`  ✓ New period ${newPeriod.period_name} locked and verified`);
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 7: Document Numbering Series Generation (Work Order)
  // --------------------------------------------------------------------------
  console.log('\nTest 7: Generating Sequential Number for Work Orders...');
  const currentYear = new Date().getFullYear();
  const nextWoNumber1 = adminService.generateNextNumber('work_order');
  assert.equal(nextWoNumber1, `WO-${currentYear}-004`, 'First next WO number must be WO-YYYY-004');

  const nextWoNumber2 = adminService.generateNextNumber('work_order');
  assert.equal(nextWoNumber2, `WO-${currentYear}-005`, 'Second next WO number must be WO-YYYY-005');
  console.log(`  ✓ Sequential Work Order numbers generated: ${nextWoNumber1}, ${nextWoNumber2}`);
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 8: Document Numbering Series Generation (Tax Invoice)
  // --------------------------------------------------------------------------
  console.log('\nTest 8: Generating Sequential Number for Tax Invoices...');
  const nextInv = adminService.generateNextNumber('tax_invoice');
  assert.equal(nextInv, `INV-${currentYear}-002`, 'First next INV number must be INV-YYYY-002');
  console.log(`  ✓ Sequential Invoice generated: ${nextInv}`);
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 9: Updating Numbering Series Formatting
  // --------------------------------------------------------------------------
  console.log('\nTest 9: Customizing Numbering Series Prefix and Padding...');
  const quotationSeries = adminService.getNumberingSeries().find(s => s.document_type === 'quotation');
  assert.ok(quotationSeries, 'Quotation series must exist');

  adminService.updateNumberingSeries(quotationSeries.id, {
    prefix: 'QUOT/',
    suffix: '/CORP',
    min_digits: 4,
    year_format: 'YY',
  });

  const nextQuot = adminService.generateNextNumber('quotation');
  const yy = String(currentYear).slice(2);
  assert.equal(nextQuot, `QUOT/${yy}-0003/CORP`, `Expected QUOT/${yy}-0003/CORP but got ${nextQuot}`);
  console.log(`  ✓ Custom formatted sequence generated: ${nextQuot}`);
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 10: Immutable Audit Logging Direct Invocation
  // --------------------------------------------------------------------------
  console.log('\nTest 10: Testing Immutable Forensic Audit Logging...');
  const auditCountPre = adminService.getAuditLogs().length;
  const auditRecord = adminService.logAudit({
    entity_name: 'disbursements',
    entity_id: 'disb-9999',
    action: 'DISBURSE',
    old_data: { status: 'PENDING', amount: 50000 },
    new_data: { status: 'PAID', amount: 50000, utr: 'UTR99881122' },
    performer_name: 'Senior Cashier',
    ip_address: '10.0.0.42',
  });

  assert.ok(auditRecord.id, 'Audit record must have ID');
  assert.equal(adminService.getAuditLogs().length, auditCountPre + 1, 'Audit log length must increment');
  assert.deepEqual(auditRecord.old_data, { status: 'PENDING', amount: 50000 });
  assert.deepEqual(auditRecord.new_data, { status: 'PAID', amount: 50000, utr: 'UTR99881122' });
  console.log('  ✓ Forensic audit trail verified with exact JSON snapshot diff');
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 11: System Notifications & Unread Counter
  // --------------------------------------------------------------------------
  console.log('\nTest 11: Testing Anti-Leakage Alert Notifications...');
  const notifsPre = adminService.getSystemNotifications();
  const unreadPre = notifsPre.unreadCount;

  const newAlert = adminService.createNotification({
    alert_type: 'negative_margin',
    severity: 'critical',
    title: 'Margin Breach Triggered',
    message: 'Work order WO-2026-002 actual costs exceed 90% of contract billing value.',
    reference_entity: 'works',
    reference_id: 'WO-2026-002',
  });

  const notifsPost = adminService.getSystemNotifications();
  assert.equal(notifsPost.unreadCount, unreadPre + 1, 'Unread count must increment by 1');
  assert.equal(notifsPost.list[0].id, newAlert.id, 'New alert must be first in list');
  console.log(`  ✓ Alert created: "${newAlert.title}" with unread counter increment`);
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 12: Marking Notification As Read
  // --------------------------------------------------------------------------
  console.log('\nTest 12: Marking Notification Read...');
  adminService.markNotificationRead(newAlert.id);
  const notifsAfterRead = adminService.getSystemNotifications();
  assert.equal(notifsAfterRead.unreadCount, unreadPre, 'Unread count must decrement back');
  const alertInList = notifsAfterRead.list.find(n => n.id === newAlert.id);
  assert.equal(alertInList?.is_read, true, 'Notification is_read must be true');
  console.log('  ✓ Notification marked as read and counter updated');
  passedCount++;

  // --------------------------------------------------------------------------
  // TEST 13: Non-existent Series Fallback Resilience
  // --------------------------------------------------------------------------
  console.log('\nTest 13: Verifying Fallback Sequence Generation Resilience...');
  const fallbackNumber = adminService.generateNextNumber('non_existent_doc_type');
  assert.ok(fallbackNumber.startsWith(`DOC-${currentYear}-`), 'Must produce standard resilient fallback number');
  console.log(`  ✓ Resilient fallback generated: ${fallbackNumber}`);
  passedCount++;

  console.log('\n================================================================');
  console.log(`ALL ${passedCount}/13 PHASE 10 CONTROLS & AUDIT TESTS PASSED!`);
  console.log('================================================================\n');
}

runPhase10Tests().catch((err) => {
  console.error('❌ PHASE 10 TEST FAILURE:', err);
  process.exit(1);
});
