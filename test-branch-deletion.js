/**
 * =====================================================================================
 * TEST SUITE: BRANCH MANAGEMENT DELETION FUNCTIONALITY
 * =====================================================================================
 * Verifies:
 * 1. branchService.deleteBranch method implementation:
 *    - Rejection of Main Headquarters (HQ-01) deletion.
 *    - Reassignment of assigned staff to Main Headquarters.
 *    - Safe removal from in-memory cache and persistence layer (safeDelete).
 *    - Audit logging of DELETE action with branch details.
 *    - Reactive notify() broadcast to active subscribers.
 * 2. BranchManagementTab.tsx UI Integration:
 *    - Trash2 icon import and rendering in table ACTIONS column.
 *    - Dedicated Delete Branch action button with hover styling.
 *    - Exclusion of delete button on protected Main Headquarters.
 *    - Delete confirmation modal displaying branch details and staff reassignment notice.
 *    - Edit modal integration with secondary delete trigger.
 * =====================================================================================
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('======================================================================');
console.log('   STARTING BRANCH MANAGEMENT DELETION VERIFICATION SUITE');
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

const branchServicePath = path.resolve('src/services/branchService.ts');
const branchTabPath = path.resolve('src/features/administration/BranchManagementTab.tsx');

const branchServiceContent = fs.readFileSync(branchServicePath, 'utf8');
const branchTabContent = fs.readFileSync(branchTabPath, 'utf8');

// 1. branchService method inspection
runTest('1. branchService imports safeDelete from persistenceHelper', () => {
  assert(
    branchServiceContent.includes('safeDelete') &&
    branchServiceContent.includes("from './persistenceHelper'"),
    'safeDelete must be imported in branchService.ts'
  );
});

runTest('2. branchService implements deleteBranch method', () => {
  assert(
    branchServiceContent.includes('public async deleteBranch('),
    'branchService must implement public async deleteBranch method'
  );
});

runTest('3. branchService protects Main Headquarters (HQ-01) from deletion', () => {
  assert(
    branchServiceContent.includes("branch.code === 'HQ-01'") &&
    branchServiceContent.includes('is protected and cannot be deleted'),
    'Main Headquarters (HQ-01) must be strictly protected from deletion'
  );
});

runTest('4. branchService reassigns staff of deleted branch to Main HQ', () => {
  assert(
    branchServiceContent.includes('userService.getUsers().filter(u => u.branch_id === id)') &&
    branchServiceContent.includes('MAIN_HQ_BRANCH.id'),
    'Assigned users must be automatically reassigned to Main Headquarters on branch deletion'
  );
});

runTest('5. branchService resets active branch selector if deleting active branch', () => {
  assert(
    branchServiceContent.includes('erp_active_branch_id') &&
    branchServiceContent.includes("'ALL'"),
    'Active branch selection must reset if currently pointing to deleted branch'
  );
});

runTest('6. branchService logs DELETE action to audit log', () => {
  assert(
    branchServiceContent.includes("action: 'DELETE'") &&
    branchServiceContent.includes("entity_name: 'branches'"),
    'Audit log must record DELETE action for branches'
  );
});

runTest('7. branchService broadcasts change via this.notify()', () => {
  assert(
    branchServiceContent.includes('this.notify()'),
    'Reactive notification must be triggered on branch deletion'
  );
});

// 2. BranchManagementTab UI inspection
runTest('8. BranchManagementTab imports Trash2 from lucide-react', () => {
  assert(
    branchTabContent.includes('Trash2'),
    'Trash2 icon must be imported in BranchManagementTab.tsx'
  );
});

runTest('9. BranchManagementTab renders Delete button in ACTIONS column', () => {
  assert(
    branchTabContent.includes('title="Delete Branch"') &&
    branchTabContent.includes('handleOpenDelete(b)') &&
    branchTabContent.includes('<Trash2'),
    'Delete button with Trash2 icon must be rendered in table Actions column'
  );
});

runTest('10. BranchManagementTab protects Main Headquarters from delete button rendering', () => {
  assert(
    branchTabContent.includes('!isHQ &&') &&
    branchTabContent.includes('handleOpenDelete'),
    'Delete button must not be available for Main Headquarters'
  );
});

runTest('11. BranchManagementTab has Delete Confirmation Modal with details', () => {
  assert(
    branchTabContent.includes('title="Confirm Branch Deletion"') &&
    branchTabContent.includes('handleConfirmDelete') &&
    branchTabContent.includes('Yes, Delete Branch'),
    'Delete Confirmation Modal must exist with confirmation action'
  );
});

runTest('12. BranchManagementTab displays staff reassignment notice in modal', () => {
  assert(
    branchTabContent.includes('Personnel Reassignment Notice') &&
    branchTabContent.includes('Main Headquarters (HQ-01)'),
    'Modal must inform user that assigned personnel will be reassigned to Main HQ'
  );
});

runTest('13. BranchManagementTab provides secondary Delete option inside Edit Modal', () => {
  assert(
    branchTabContent.includes('editingBranch?.code !== \'HQ-01\'') &&
    branchTabContent.includes('Delete Branch'),
    'Edit modal must also provide Delete Branch action for non-HQ branches'
  );
});

console.log('\n======================================================================');
console.log(`SUMMARY: ${passCount} PASSED, ${failCount} FAILED out of ${passCount + failCount} tests.`);
console.log('======================================================================');

if (failCount > 0) {
  process.exit(1);
}
