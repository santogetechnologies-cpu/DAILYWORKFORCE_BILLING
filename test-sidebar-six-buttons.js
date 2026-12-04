/**
 * =====================================================================================
 * TEST SUITE: 6 DIRECT PERMANENT SIDEBAR BUTTONS & COMPLETE QUICK ACTION REMOVAL
 * =====================================================================================
 * Verifies:
 * 1. Exact 6 buttons in the exact specified order in Sidebar.tsx:
 *    Button 1: Dashboard
 *    Button 2: Register Customer
 *    Button 3: Initialize Central Work Record
 *    Button 4: Record Direct Site Expense
 *    Button 5: Assign Worker to Site / Shop
 *    Button 6: Register New Worker Master
 * 2. Complete absence of Quick Actions button, dropdown, heading, and badge.
 * 3. Individual Lucide icons assigned to all 6 buttons.
 * 4. Header.tsx has NO Quick Action button or dropdown.
 * 5. Other ERP modules are retained below the 6 buttons.
 * 6. Role-based visibility and automatic branch locking for Manager role.
 * =====================================================================================
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('======================================================================');
console.log('   STARTING 6-BUTTON SIDEBAR & QUICK ACTION REMOVAL AUDIT SUITE');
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
const headerPath = path.resolve('src/components/layout/Header.tsx');
const sidebarContent = fs.readFileSync(sidebarPath, 'utf8');
const headerContent = fs.readFileSync(headerPath, 'utf8');

// 1. Verify exact 6 buttons in exact order
runTest('1. Exact 6 sidebar buttons in required order', () => {
  const expectedOrder = [
    { id: 'dashboard', name: 'Dashboard' },
    { id: 'register_customer', name: 'Register Customer' },
    { id: 'initialize_work', name: 'Initialize Central Work Record' },
    { id: 'record_expense', name: 'Record Direct Site Expense' },
    { id: 'assign_worker', name: 'Assign Worker to Site / Shop' },
    { id: 'register_worker', name: 'Register New Worker Master' },
  ];

  expectedOrder.forEach(item => {
    assert(sidebarContent.includes(`id: '${item.id}'`), `Missing button id: ${item.id}`);
    assert(sidebarContent.includes(`name: '${item.name}'`), `Missing button name: ${item.name}`);
  });

  // Verify order in the array
  const idIndices = expectedOrder.map(item => sidebarContent.indexOf(`id: '${item.id}'`));
  for (let i = 0; i < idIndices.length - 1; i++) {
    assert(idIndices[i] < idIndices[i + 1], `Button ${expectedOrder[i].name} must come before ${expectedOrder[i + 1].name}`);
  }
});

// 2. Verify complete removal of Quick Actions button and dropdown from Header.tsx
runTest('2. Complete removal of Quick Action button and dropdown from top navigation (Header.tsx)', () => {
  assert(!headerContent.includes('Quick Action'), 'Header.tsx must NOT contain "Quick Action"');
  assert(!headerContent.includes('quickActionRef'), 'Header.tsx must NOT contain quickActionRef');
  assert(!headerContent.includes('quickCreateOpen'), 'Header.tsx must NOT contain quickCreateOpen');
  assert(!headerContent.includes('canShowQuickActionButton'), 'Header.tsx must NOT contain canShowQuickActionButton');
});

// 3. Verify complete removal of Quick Actions section, heading, and badge from Sidebar.tsx
runTest('3. Complete removal of Quick Actions expandable block, heading, and count badge from Sidebar.tsx', () => {
  assert(!sidebarContent.includes('quickActionsExpanded'), 'Sidebar.tsx must NOT contain quickActionsExpanded');
  assert(!sidebarContent.includes('QUICK ACTIONS'), 'Sidebar.tsx must NOT contain "QUICK ACTIONS" heading');
  assert(!sidebarContent.includes('canShowQuickActions'), 'Sidebar.tsx must NOT contain canShowQuickActions');
  assert(!sidebarContent.includes('authorizedQuickActions.length'), 'Sidebar.tsx must NOT contain quick action count badge');
});

// 4. Verify distinct individual Lucide icons for all 6 buttons
runTest('4. Individual Lucide icons for all 6 primary sidebar buttons', () => {
  const requiredIcons = [
    'LayoutDashboard',
    'UserPlus',
    'FolderPlus',
    'Receipt',
    'CalendarCheck',
    'HardHat',
  ];

  requiredIcons.forEach(icon => {
    assert(sidebarContent.includes(icon), `Sidebar.tsx must import and use ${icon}`);
  });
});

// 5. Verify ERP modules remain below the 6 primary buttons
runTest('5. Retaining all ERP modules below the 6 primary buttons', () => {
  const expectedModules = [
    'Customers & Leads',
    'Works & Projects',
    'Quotations & Contracts',
    'Workforce & Attendance',
    'Payroll & Salary',
    'Materials & Tools',
    'Billing & Invoices',
    'Vendors & Subcontract',
    'Expenses & Finance',
    'Services & AMC',
    'Settings & Admin',
  ];

  expectedModules.forEach(modName => {
    assert(sidebarContent.includes(`name: '${modName}'`), `Missing ERP module: ${modName}`);
  });

  // Verify visual separator exists
  assert(sidebarContent.includes('border-t border-navy-800/80'), 'Missing visual separator between buttons and ERP modules');
});

// 6. Verify role-based permissions and branch auto-locking in Sidebar.tsx
runTest('6. Role-based access and automatic branch locking for Manager', () => {
  // Check effectiveBranchId logic
  assert(
    sidebarContent.includes('const effectiveBranchId = isSuperAdmin ? undefined : profile?.branch_id;'),
    'Sidebar.tsx must automatically lock Manager actions to their assigned branch'
  );

  // Check state passing with openNew: true and branch details
  assert(sidebarContent.includes('openNew: true'), 'Action navigation must pass openNew: true');
  assert(sidebarContent.includes('branchId: effectiveBranchId'), 'Action navigation must pass branchId');
  assert(sidebarContent.includes('branchName: branchName'), 'Action navigation must pass branchName');
});

// 7. Verify responsive tooltip support in collapsed mode
runTest('7. Responsive tooltip support for collapsed sidebar layout', () => {
  assert(
    sidebarContent.includes('collapsed &&'),
    'Sidebar.tsx must support collapsed layout'
  );
  assert(
    sidebarContent.includes('opacity-0 pointer-events-none group-hover:opacity-100'),
    'Hover tooltip popover must be present for collapsed state'
  );
});

console.log('\n======================================================================');
console.log(`   TEST RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
console.log('======================================================================');

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('>>> ALL 6-BUTTON SIDEBAR REQUIREMENTS VERIFIED SUCCESSFULLY! <<<\n');
}
