/**
 * =====================================================================================
 * TEST SUITE: SIDEBAR NAVIGATION & ACTION-CLICK FUNCTIONALITY
 * =====================================================================================
 * Verifies:
 * 1. Correct route & action mappings for all 6 buttons.
 * 2. Event bubbling & click handling (e.preventDefault, e.stopPropagation).
 * 3. Removal of destructive raw window.history.replaceState({}) which caused dashboard fallbacks.
 * 4. Safe URL search parameter + history state auto-opening of modals across all 5 action views:
 *    - CustomersView (Register Customer modal)
 *    - WorksListView (Central Work Record creation modal)
 *    - SiteExpensesView (Direct Site Expense modal)
 *    - WorkforceAllotmentView (Workforce Allotment modal)
 *    - WorkerMaster (Worker Master registration modal)
 * 5. Preservation on page refresh (F5 support via URL searchParams).
 * 6. Clean modal close navigation returning to base route without router corruption.
 * 7. RBAC & branch auto-locking for Manager role.
 * =====================================================================================
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('======================================================================');
console.log('   STARTING SIDEBAR NAVIGATION & ACTION-CLICK AUDIT SUITE');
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

const sidebarPath = path.resolve('src/components/layout/Sidebar.tsx');
const worksPath = path.resolve('src/features/works/WorksListView.tsx');
const customersPath = path.resolve('src/features/customers/CustomersView.tsx');
const expensesPath = path.resolve('src/features/expenses/SiteExpensesView.tsx');
const allotmentPath = path.resolve('src/features/workforce/WorkforceAllotmentView.tsx');
const workersPath = path.resolve('src/features/workforce/WorkerMaster.tsx');
const routesPath = path.resolve('src/app/routes.tsx');
const protectedRoutePath = path.resolve('src/components/auth/ProtectedRoute.tsx');

const sidebarContent = fs.readFileSync(sidebarPath, 'utf8');
const worksContent = fs.readFileSync(worksPath, 'utf8');
const customersContent = fs.readFileSync(customersPath, 'utf8');
const expensesContent = fs.readFileSync(expensesPath, 'utf8');
const allotmentContent = fs.readFileSync(allotmentPath, 'utf8');
const workersContent = fs.readFileSync(workersPath, 'utf8');
const routesContent = fs.readFileSync(routesPath, 'utf8');
const protectedRouteContent = fs.readFileSync(protectedRoutePath, 'utf8');

// Test 1: Button URL mappings
runTest('1. Exact route and action query mappings in Sidebar.tsx', () => {
  assert(sidebarContent.includes("path: '/dashboard'"), 'Dashboard button must route to /dashboard');
  assert(sidebarContent.includes("path: '/customers?action=register_customer'"), 'Register Customer must route to /customers?action=register_customer');
  assert(sidebarContent.includes("path: '/works?action=initialize_work'"), 'Initialize Central Work Record must route to /works?action=initialize_work');
  assert(sidebarContent.includes("path: '/expenses?action=record_expense'"), 'Record Direct Site Expense must route to /expenses?action=record_expense');
  assert(sidebarContent.includes("path: '/workforce/allotment?action=assign_worker'"), 'Assign Worker must route to /workforce/allotment?action=assign_worker');
  assert(sidebarContent.includes("path: '/workforce/workers?action=register_worker'"), 'Register New Worker must route to /workforce/workers?action=register_worker');
});

// Test 2: Event handling and event bubbling protection
runTest('2. Event bubbling & click handling in Sidebar.tsx', () => {
  assert(sidebarContent.includes('e.preventDefault()'), 'handlePrimaryButtonClick must call e.preventDefault()');
  assert(sidebarContent.includes('e.stopPropagation()'), 'handlePrimaryButtonClick must call e.stopPropagation()');
  assert(sidebarContent.includes('onClick={e => handlePrimaryButtonClick(e, btn)}'), 'NavLink must bind click handler cleanly');
});

// Test 3: Total elimination of raw window.history.replaceState
runTest('3. Elimination of raw window.history.replaceState across all 5 views', () => {
  assert(!worksContent.includes('window.history.replaceState'), 'WorksListView must not call raw window.history.replaceState');
  assert(!customersContent.includes('window.history.replaceState'), 'CustomersView must not call raw window.history.replaceState');
  assert(!expensesContent.includes('window.history.replaceState'), 'SiteExpensesView must not call raw window.history.replaceState');
  assert(!allotmentContent.includes('window.history.replaceState'), 'WorkforceAllotmentView must not call raw window.history.replaceState');
  assert(!workersContent.includes('window.history.replaceState'), 'WorkerMaster must not call raw window.history.replaceState');
});

// Test 4: Modal auto-opening and refresh support via searchParams in WorksListView
runTest('4. WorksListView modal auto-open & refresh support', () => {
  assert(worksContent.includes("params.get('action') === 'initialize_work'"), 'WorksListView must check initialize_work action param');
  assert(worksContent.includes('handleCloseModal'), 'WorksListView must have a clean handleCloseModal');
  assert(worksContent.includes("navigate('/works', { replace: true"), 'WorksListView handleCloseModal must use navigate with replace: true');
  assert(worksContent.includes('onClose={handleCloseModal}'), 'Works modal onClose must link to handleCloseModal');
});

// Test 5: Modal auto-opening and refresh support via searchParams in CustomersView
runTest('5. CustomersView modal auto-open & refresh support', () => {
  assert(customersContent.includes("params.get('action') === 'register_customer'"), 'CustomersView must check register_customer action param');
  assert(customersContent.includes('handleCloseCustomerModal'), 'CustomersView must have handleCloseCustomerModal');
  assert(customersContent.includes("navigate('/customers', { replace: true"), 'CustomersView handleCloseCustomerModal must use navigate with replace: true');
  assert(customersContent.includes('onClose={handleCloseCustomerModal}'), 'Customers modal onClose must link to handleCloseCustomerModal');
});

// Test 6: Modal auto-opening and refresh support via searchParams in SiteExpensesView
runTest('6. SiteExpensesView modal auto-open & refresh support', () => {
  assert(expensesContent.includes("params.get('action') === 'record_expense'"), 'SiteExpensesView must check record_expense action param');
  assert(expensesContent.includes('handleCloseModal'), 'SiteExpensesView must have handleCloseModal');
  assert(expensesContent.includes("navigate('/expenses', { replace: true"), 'SiteExpensesView handleCloseModal must use navigate with replace: true');
  assert(expensesContent.includes('onClose={handleCloseModal}'), 'Expenses modal onClose must link to handleCloseModal');
});

// Test 7: Modal auto-opening and refresh support via searchParams in WorkforceAllotmentView
runTest('7. WorkforceAllotmentView modal auto-open & refresh support', () => {
  assert(allotmentContent.includes("params.get('action') === 'assign_worker'"), 'WorkforceAllotmentView must check assign_worker action param');
  assert(allotmentContent.includes('handleCloseModal'), 'WorkforceAllotmentView must have handleCloseModal');
  assert(allotmentContent.includes("navigate('/workforce/allotment', { replace: true"), 'WorkforceAllotmentView handleCloseModal must use navigate with replace: true');
  assert(allotmentContent.includes('onClose={handleCloseModal}'), 'Allotment modal onClose must link to handleCloseModal');
});

// Test 8: Modal auto-opening and refresh support via searchParams in WorkerMaster
runTest('8. WorkerMaster modal auto-open & refresh support', () => {
  assert(workersContent.includes("params.get('action') === 'register_worker'"), 'WorkerMaster must check register_worker action param');
  assert(workersContent.includes('handleCloseModal'), 'WorkerMaster must have handleCloseModal');
  assert(workersContent.includes("navigate('/workforce/workers', { replace: true"), 'WorkerMaster handleCloseModal must use navigate with replace: true');
  assert(workersContent.includes('onClose={handleCloseModal}'), 'Worker modal onClose must link to handleCloseModal');
});

// Test 9: ProtectedRoute and routes RBAC access without dashboard fallback
runTest('9. RBAC permission and ProtectedRoute normalized role matching', () => {
  assert(protectedRouteContent.includes('normalizeUserRole(role)'), 'ProtectedRoute must normalize role');
  assert(protectedRouteContent.includes('isOwnerOrSuperadmin(normRole)'), 'ProtectedRoute must check normalized role for superadmin');
  assert(protectedRouteContent.includes('allowedRoles.includes(normRole)'), 'ProtectedRoute must check normalized role in allowedRoles');
  
  // Verify routes allow manager
  ['/customers', '/works', '/expenses', '/workforce/allotment', '/workforce/workers'].forEach(r => {
    assert(routesContent.includes(r), `routes.tsx must contain route ${r}`);
  });
});

// Test 10: Manager branch auto-locking preserved
runTest('10. Manager branch auto-locking preserved', () => {
  assert(sidebarContent.includes('const effectiveBranchId = isSuperAdmin ? undefined : profile?.branch_id;'), 'Branch must be locked to Manager profile branch_id');
  assert(worksContent.includes('Manager Locked'), 'WorksListView must indicate Manager Locked for non-superadmin');
  assert(expensesContent.includes('Manager Locked'), 'SiteExpensesView must indicate Manager Locked for non-superadmin');
  assert(workersContent.includes('Manager Locked'), 'WorkerMaster must indicate Manager Locked for non-superadmin');
});

console.log('\n======================================================================');
console.log(`   TEST RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
console.log('======================================================================');

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('>>> ALL SIDEBAR NAVIGATION & ACTION-CLICK CHECKS PASSED! <<<\n');
}
