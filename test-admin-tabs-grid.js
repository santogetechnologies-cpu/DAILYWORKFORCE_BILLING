/**
 * =====================================================================================
 * TEST SUITE: ADMINISTRATION TABS RESPONSIVE BUTTON GRID AUDIT
 * =====================================================================================
 * Verifies:
 * 1. Removal of horizontal scrolling (no overflow-x-auto or whitespace-nowrap on tab container).
 * 2. Conversion to responsive button grid (grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4).
 * 3. All 7 individual administration tabs present:
 *    - 1. User Management & RBAC
 *    - 2. Role Permissions Matrix
 *    - 3. Branch Management (guarded with isSuperAdmin)
 *    - 4. Financial Period Locks
 *    - 5. Numbering Series
 *    - 6. Immutable Audit Trail
 *    - 7. Anti-Leakage Alerts
 * 4. Preservation of existing icons, labels, badges, and counters.
 * 5. Distinct active state highlighting and hover transitions.
 * 6. Full preservation of all tab contents & logic below the grid.
 * =====================================================================================
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('======================================================================');
console.log('   STARTING ADMINISTRATION TABS RESPONSIVE GRID AUDIT');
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

const adminViewPath = path.resolve('src/features/administration/AdministrationView.tsx');
const adminViewContent = fs.readFileSync(adminViewPath, 'utf8');

// 1. Elimination of horizontal scrollbar & overflow-x-auto
runTest('1. Elimination of overflow-x-auto and whitespace-nowrap in navigation container', () => {
  // Navigation grid container must not have overflow-x-auto
  const navSectionMatch = adminViewContent.match(/Administration Navigation Buttons Grid[\s\S]*?<\/div>\s*\{/);
  assert(navSectionMatch, 'Navigation section must be present');
  const navSection = navSectionMatch[0];
  assert(!navSection.includes('overflow-x-auto'), 'Navigation must not contain overflow-x-auto');
  assert(!navSection.includes('whitespace-nowrap'), 'Navigation must not contain whitespace-nowrap');
});

// 2. Responsive grid implementation
runTest('2. Responsive button grid layout (1, 2, 3, 4 columns)', () => {
  assert(
    adminViewContent.includes('grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3'),
    'Must use responsive 1 to 4 column grid with gap-3'
  );
});

// 3. Tab 1: User Management & RBAC
runTest('3. Tab 1: User Management & RBAC button with icon & badge', () => {
  assert(adminViewContent.includes("onClick={() => setActiveTab('users')}"));
  assert(adminViewContent.includes('User Management & RBAC'));
  assert(adminViewContent.includes('<Users className="w-4 h-4"'));
});

// 4. Tab 2: Role Permissions Matrix
runTest('4. Tab 2: Role Permissions Matrix button with icon & badge', () => {
  assert(adminViewContent.includes("onClick={() => setActiveTab('matrix')}"));
  assert(adminViewContent.includes('Role Permissions Matrix'));
  assert(adminViewContent.includes('PDF 9.2 (A–I)'));
});

// 5. Tab 3: Branch Management
runTest('5. Tab 3: Branch Management button restricted to isSuperAdmin', () => {
  assert(adminViewContent.includes('{isSuperAdmin && ('));
  assert(adminViewContent.includes("onClick={() => setActiveTab('branches')}"));
  assert(adminViewContent.includes('Branch Management'));
  assert(adminViewContent.includes('<Building2 className="w-4 h-4"'));
});

// 6. Tab 4: Financial Period Locks
runTest('6. Tab 4: Financial Period Locks button with count badge', () => {
  assert(adminViewContent.includes("onClick={() => setActiveTab('locks')}"));
  assert(adminViewContent.includes('Financial Period Locks'));
  assert(adminViewContent.includes('{locks.length}'));
});

// 7. Tab 5: Numbering Series
runTest('7. Tab 5: Numbering Series button with count badge', () => {
  assert(adminViewContent.includes("onClick={() => setActiveTab('series')}"));
  assert(adminViewContent.includes('Numbering Series'));
  assert(adminViewContent.includes('{series.length}'));
});

// 8. Tab 6: Immutable Audit Trail
runTest('8. Tab 6: Immutable Audit Trail button with count badge', () => {
  assert(adminViewContent.includes("onClick={() => setActiveTab('audit')}"));
  assert(adminViewContent.includes('Immutable Audit Trail'));
  assert(adminViewContent.includes('{auditLogs.length}'));
});

// 9. Tab 7: Anti-Leakage Alerts
runTest('9. Tab 7: Anti-Leakage Alerts button with unread count badge', () => {
  assert(adminViewContent.includes("onClick={() => setActiveTab('notifications')}"));
  assert(adminViewContent.includes('Anti-Leakage Alerts'));
  assert(adminViewContent.includes('{unreadCount > 0 ?'));
});

// 10. Distinct active styling and click handling
runTest('10. Distinct active state styling and hover transitions', () => {
  assert(adminViewContent.includes("bg-purple-50/80 border-purple-600 shadow-sm ring-1 ring-purple-600/30"));
  assert(adminViewContent.includes("hover:border-slate-300 hover:bg-slate-50/80 text-slate-700"));
});

// 11. Preserved tab contents below the grid
runTest('11. Complete preservation of tab views below the button grid', () => {
  assert(adminViewContent.includes("{activeTab === 'users' && <UserManagementTab />}"));
  assert(adminViewContent.includes("{activeTab === 'matrix' && <PermissionMatrixTab />}"));
  assert(adminViewContent.includes("{activeTab === 'branches' && isSuperAdmin && <BranchManagementTab />}"));
  assert(adminViewContent.includes("{activeTab === 'locks' && ("));
  assert(adminViewContent.includes("{activeTab === 'series' && ("));
  assert(adminViewContent.includes("{activeTab === 'audit' && ("));
  assert(adminViewContent.includes("{activeTab === 'notifications' && ("));
});

console.log('\n======================================================================');
console.log(`SUMMARY: ${passCount} PASSED, ${failCount} FAILED out of ${passCount + failCount} tests.`);
console.log('======================================================================');

if (failCount > 0) {
  process.exit(1);
}
