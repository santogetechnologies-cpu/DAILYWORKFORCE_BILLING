/**
 * =====================================================================================
 * TEST SUITE: TOPBAR NOTIFICATION ICON & DROPDOWN FUNCTIONALITY
 * =====================================================================================
 * Verifies:
 * 1. Header.tsx imports and connects to adminService.
 * 2. Real-time subscription to adminService for unread badge updates.
 * 3. Dynamic badge rendering (unreadCount > 0 displays badge, badge disappears when 0).
 * 4. Dropdown popover toggle on Bell icon click & outside click listener.
 * 5. All vs Unread filter tabs.
 * 6. "Mark all read" handler calling adminService.markAllNotificationsRead().
 * 7. Individual notification click handler marking notification read and routing to module.
 * 8. Deep-link navigation footer to /admin.
 * =====================================================================================
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('======================================================================');
console.log('   STARTING TOPBAR NOTIFICATION FUNCTIONALITY AUDIT');
console.log('======================================================================\n');

let passCount = 0;
let failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passCount++;
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err.message}`);
    failCount++;
  }
}

const headerPath = path.resolve('src/components/layout/Header.tsx');
const adminServicePath = path.resolve('src/services/adminService.ts');

const headerContent = fs.readFileSync(headerPath, 'utf8');
const adminServiceContent = fs.readFileSync(adminServicePath, 'utf8');

// 1. adminService notification methods
runTest('1. adminService provides INITIAL_NOTIFICATIONS and markAllNotificationsRead', () => {
  assert(adminServiceContent.includes('INITIAL_NOTIFICATIONS'), 'adminService must export INITIAL_NOTIFICATIONS');
  assert(adminServiceContent.includes('markAllNotificationsRead'), 'adminService must provide markAllNotificationsRead');
  assert(adminServiceContent.includes('getSystemNotifications'), 'adminService must provide getSystemNotifications');
});

// 2. Header component connection
runTest('2. Header imports adminService and subscribes to notifications', () => {
  assert(headerContent.includes("from '../../services/adminService'"), 'Header must import adminService');
  assert(headerContent.includes('adminService.subscribe'), 'Header must subscribe to real-time notification changes');
  assert(headerContent.includes('adminService.getSystemNotifications()'), 'Header must initialize with live notification state');
});

// 3. Dynamic badge counter
runTest('3. Notification Bell has dynamic unread badge counter', () => {
  assert(headerContent.includes('unreadCount > 0'), 'Badge must display conditionally based on unreadCount');
  assert(headerContent.includes('unreadCount > 9 ? \'9+\' : unreadCount'), 'Badge must display unread count value with 9+ ceiling');
});

// 4. Interactive dropdown toggle
runTest('4. Bell icon button toggles dropdown with click-outside listener', () => {
  assert(headerContent.includes('setNotificationOpen(!notificationOpen)'), 'Bell button must toggle notificationOpen state');
  assert(headerContent.includes('notifDropdownRef'), 'Must use ref to detect outside clicks');
  assert(headerContent.includes('notificationOpen && ('), 'Dropdown popover must render conditionally');
});

// 5. Filter tabs
runTest('5. Filter between All and Unread notifications', () => {
  assert(headerContent.includes("setNotifFilter('all')"), 'Must support filtering all notifications');
  assert(headerContent.includes("setNotifFilter('unread')"), 'Must support filtering unread notifications');
  assert(headerContent.includes('filteredNotifications'), 'Must compute filteredNotifications');
});

// 6. Mark all as read action
runTest('6. Header provides "Mark all read" action', () => {
  assert(headerContent.includes('handleMarkAllRead'), 'Header must define handleMarkAllRead');
  assert(headerContent.includes('adminService.markAllNotificationsRead()'), 'Must call adminService.markAllNotificationsRead');
});

// 7. Individual notification click & module routing
runTest('7. Clicking notification marks read and deep-links to module', () => {
  assert(headerContent.includes('handleNotificationClick'), 'Header must define handleNotificationClick');
  assert(headerContent.includes('adminService.markNotificationRead('), 'Must mark individual notification as read');
  assert(headerContent.includes("navigate('/works')"), 'Must route works alerts to /works');
  assert(headerContent.includes("navigate('/expenses')"), 'Must route expense alerts to /expenses');
});

// 8. Footer navigation to /admin
runTest('8. Footer link routes to Settings & Admin alerts tab', () => {
  assert(headerContent.includes("navigate('/admin')"), 'Footer must navigate to /admin');
  assert(headerContent.includes('View All Alerts in Settings & Admin'), 'Footer must contain link text');
});

console.log('\n======================================================================');
console.log(`SUMMARY: ${passCount} PASSED, ${failCount} FAILED out of ${passCount + failCount} tests.`);
console.log('======================================================================');

if (failCount > 0) {
  process.exit(1);
}
