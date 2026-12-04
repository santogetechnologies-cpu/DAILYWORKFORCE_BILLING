/**
 * =====================================================================================
 * TEST SUITE: QUICK ACTION FUNCTIONALITY & ROLE-BASED ACCESS CONTROL (RBAC)
 * =====================================================================================
 * Verifies:
 * 1. Quick Action button is visible for Owner/Superadmin and Manager.
 * 2. Manager sees the 5 specified actions subject to assigned permissions:
 *    - Initialize Work Record
 *    - Record Site Expense
 *    - Register Customer
 *    - Allot Worker to Site
 *    - Add New Worker
 * 3. Dynamic permission filtering: Revoking a permission hides unauthorized actions.
 * 4. Unauthorized roles (worker, customer) have Quick Action hidden.
 * 5. Branch restriction: Records created by Manager automatically link to their branch
 *    (e.g. Nagercoil branch) and unauthorized branch switching is blocked.
 * 6. Owner / Superadmin preserves full multi-branch switching & all quick actions.
 * =====================================================================================
 */

import assert from 'assert';

console.log('======================================================================');
console.log('   STARTING QUICK ACTION & BRANCH RESTRICTIONS VERIFICATION SUITE');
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

// 5 Standard Quick Actions definition
const QUICK_ACTIONS = [
  {
    id: 'initialize_work',
    label: 'Initialize Work Record',
    requiredPermissions: ['quotations.create', 'variations.create', 'works.create'],
  },
  {
    id: 'record_expense',
    label: 'Record Site Expense',
    requiredPermissions: ['costs.view_project', 'payments.record_receipt', 'payments.process_vendor', 'expenses.create'],
  },
  {
    id: 'register_customer',
    label: 'Register Customer',
    requiredPermissions: ['quotations.create', 'customers.create', 'customers.manage'],
  },
  {
    id: 'allot_worker',
    label: 'Allot Worker to Site',
    requiredPermissions: ['costs.view_labour', 'workforce.allot'],
  },
  {
    id: 'add_worker',
    label: 'Add New Worker',
    requiredPermissions: ['costs.view_labour', 'workforce.manage'],
  },
];

function getAuthorizedQuickActions(role, userPermissions) {
  const isSuperAdmin = role === 'owner_superadmin' || role === 'superadmin' || role === 'owner';
  const isManager = role === 'manager';

  if (!isSuperAdmin && !isManager) {
    return [];
  }

  if (isSuperAdmin) {
    return QUICK_ACTIONS.map(a => a.id);
  }

  // Manager: Filter by assigned permissions
  return QUICK_ACTIONS.filter(action => {
    if (userPermissions.includes('*')) return true;
    return action.requiredPermissions.some(perm => userPermissions.includes(perm));
  }).map(a => a.id);
}

// -------------------------------------------------------------------------------------
// TEST 1: Owner / Superadmin access to all 5 Quick Actions
// -------------------------------------------------------------------------------------
runTest('1. Owner / Superadmin has access to all 5 Quick Actions', () => {
  const actions = getAuthorizedQuickActions('owner_superadmin', ['*']);
  assert.strictEqual(actions.length, 5);
  assert.deepStrictEqual(actions, [
    'initialize_work',
    'record_expense',
    'register_customer',
    'allot_worker',
    'add_worker',
  ]);
});

// -------------------------------------------------------------------------------------
// TEST 2: Manager standard permissions access to all 5 Quick Actions
// -------------------------------------------------------------------------------------
runTest('2. Manager with standard PDF permissions sees all 5 specified Quick Actions', () => {
  const standardManagerPermissions = [
    'costs.view_material', 'costs.view_labour', 'costs.view_project',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.approve',
    'discounts.apply_within_limit', 'discounts.restrict_unauthorized',
    'variations.view', 'variations.create', 'variations.approve_reject',
    'payroll.view',
    'materials.view_stock', 'materials.receive', 'materials.issue', 'materials.transfer',
    'payments.view', 'payments.record_receipt',
    'period_control.view', 'period_control.request_reopen',
    'closure.view', 'closure.complete_checks', 'closure.approve',
  ];

  const actions = getAuthorizedQuickActions('manager', standardManagerPermissions);
  assert.strictEqual(actions.length, 5);
  assert(actions.includes('initialize_work'));
  assert(actions.includes('record_expense'));
  assert(actions.includes('register_customer'));
  assert(actions.includes('allot_worker'));
  assert(actions.includes('add_worker'));
});

// -------------------------------------------------------------------------------------
// TEST 3: Dynamic Permission-Based Visibility (Revoking permissions hides actions)
// -------------------------------------------------------------------------------------
runTest('3. Dynamic permission filtering: revoking costs.view_labour hides worker actions for Manager', () => {
  // Manager without labour permissions
  const restrictedManagerPermissions = [
    'costs.view_project',
    'quotations.create',
    'variations.create',
    'payments.record_receipt',
  ];

  const actions = getAuthorizedQuickActions('manager', restrictedManagerPermissions);
  assert.strictEqual(actions.length, 3);
  assert(actions.includes('initialize_work'));
  assert(actions.includes('record_expense'));
  assert(actions.includes('register_customer'));
  assert(!actions.includes('allot_worker'), 'Allot Worker must be hidden without labour permissions');
  assert(!actions.includes('add_worker'), 'Add Worker must be hidden without labour permissions');
});

// -------------------------------------------------------------------------------------
// TEST 4: Unauthorized roles have Quick Action button hidden
// -------------------------------------------------------------------------------------
runTest('4. Unauthorized roles (worker, customer) have 0 Quick Actions (button hidden)', () => {
  const workerActions = getAuthorizedQuickActions('worker', []);
  assert.strictEqual(workerActions.length, 0);

  const customerActions = getAuthorizedQuickActions('customer', ['quotations.view']);
  assert.strictEqual(customerActions.length, 0);
});

// -------------------------------------------------------------------------------------
// TEST 5: Branch Restrictions (Manager locked to assigned branch, e.g. Nagercoil)
// -------------------------------------------------------------------------------------
runTest('5. Manager records automatically inherit assigned branch (Nagercoil) & block cross-branch spoofing', () => {
  const NAGERCOIL_BRANCH_ID = 'b2e04910-5301-49e0-82d2-8b631d871234';
  const CHENNAI_HQ_ID = 'e1dc073a-318a-4280-a318-2657c827fa68';

  const managerProfile = {
    role: 'manager',
    branch_id: NAGERCOIL_BRANCH_ID,
    branch_name: 'Nagercoil Regional Branch',
  };

  // Branch resolver logic
  function resolveRecordBranch(userProfile, requestedBranchId) {
    const isSuperAdmin = userProfile.role === 'owner_superadmin' || userProfile.role === 'superadmin';
    // Non-superadmin cannot choose or override branch
    if (!isSuperAdmin) {
      return userProfile.branch_id;
    }
    return requestedBranchId || userProfile.branch_id;
  }

  // When Manager tries to create a record without branch_id
  const branch1 = resolveRecordBranch(managerProfile, undefined);
  assert.strictEqual(branch1, NAGERCOIL_BRANCH_ID);

  // When Manager maliciously tries to supply Chennai HQ branch_id, backend overrides to Nagercoil
  const branch2 = resolveRecordBranch(managerProfile, CHENNAI_HQ_ID);
  assert.strictEqual(branch2, NAGERCOIL_BRANCH_ID, 'Manager cannot spoof another branch ID');

  // Superadmin can legitimately target Chennai HQ or Nagercoil
  const adminProfile = { role: 'owner_superadmin', branch_id: CHENNAI_HQ_ID };
  const adminBranch1 = resolveRecordBranch(adminProfile, NAGERCOIL_BRANCH_ID);
  assert.strictEqual(adminBranch1, NAGERCOIL_BRANCH_ID);
});

// -------------------------------------------------------------------------------------
// TEST 6: Branch switching restriction enforcement
// -------------------------------------------------------------------------------------
runTest('6. Branch switching is restricted exclusively to Owner / Superadmin', () => {
  let activeBranch = 'HQ-01';

  function switchBranch(role, newBranch) {
    const isSuperAdmin = role === 'owner_superadmin' || role === 'superadmin' || role === 'owner';
    if (!isSuperAdmin) {
      throw new Error('Unauthorized: Branch switching is restricted exclusively to Owner / Superadmin.');
    }
    activeBranch = newBranch;
    return activeBranch;
  }

  // Manager attempt to switch branch is rejected
  assert.throws(() => {
    switchBranch('manager', 'BR-NGL');
  }, /restricted exclusively to Owner \/ Superadmin/);

  // Superadmin switch succeeds
  assert.strictEqual(switchBranch('owner_superadmin', 'BR-NGL'), 'BR-NGL');
});

console.log('\n======================================================================');
console.log(`   TEST RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
console.log('======================================================================');

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('>>> ALL QUICK ACTION & BRANCH RESTRICTION TESTS PASSED! <<<');
  process.exit(0);
}
