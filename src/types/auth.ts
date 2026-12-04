// ==============================================================================
// PDF SECTION 9.2 ALIGNED USER ROLES & ROLE-BASED ACCESS CONTROL (RBAC)
// Source: Universal Work, Site, Workforce & Billing ERP - Section 9.2
// ==============================================================================

/**
 * PDF Section 9.2 Exact Roles:
 * 1. Owner / Superadmin (Single combined highest authority role)
 * 2. Manager
 * 3. Site Supervisor
 * 4. Accountant
 * 5. Storekeeper
 * 6. Employee / Worker
 * 7. Customer - Optional access
 */
export type UserRole = 
  | 'owner_superadmin' 
  | 'manager' 
  | 'site_supervisor' 
  | 'accountant' 
  | 'storekeeper' 
  | 'worker' 
  | 'customer'
  // Backward compatibility aliases:
  | 'superadmin'
  | 'owner';

/**
 * List of the exact 7 enterprise roles specified in PDF Section 9.2
 */
export const PDF_ROLES: UserRole[] = [
  'owner_superadmin',
  'manager',
  'site_supervisor',
  'accountant',
  'storekeeper',
  'worker',
  'customer',
];

export type ERPModule = 
  | 'dashboard'
  | 'customers'
  | 'works'
  | 'quotations'
  | 'workforce'
  | 'payroll'
  | 'inventory'
  | 'billing'
  | 'vendors'
  | 'expenses'
  | 'services'
  | 'admin';

export interface Branch {
  id: string;
  name: string;
  code: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

// ==============================================================================
// PDF SECTION 9.2 PERMISSION CATEGORIES (A TO I)
// ==============================================================================

export type PermissionCategoryKey =
  | 'viewing_costs'             // A. Viewing Costs
  | 'quotation_approval'        // B. Quotation Approval
  | 'discount_approval'         // C. Discount Approval
  | 'variation_approval'        // D. Variation Approval
  | 'payroll_access'            // E. Payroll Access
  | 'material_movements'        // F. Material Movements
  | 'payment_access'            // G. Payment Access
  | 'financial_period_control'  // H. Financial Period Control
  | 'project_closure';          // I. Project Closure

export type PermissionKey =
  // A. Viewing Costs
  | 'costs.view_material'
  | 'costs.view_labour'
  | 'costs.view_project'
  | 'costs.view_financial'
  // B. Quotation Approval
  | 'quotations.view'
  | 'quotations.create'
  | 'quotations.edit'
  | 'quotations.approve'
  // C. Discount Approval
  | 'discounts.apply_within_limit'
  | 'discounts.approve'
  | 'discounts.restrict_unauthorized'
  // D. Variation Approval
  | 'variations.view'
  | 'variations.create'
  | 'variations.approve_reject'
  // E. Payroll Access
  | 'payroll.view'
  | 'payroll.process'
  | 'payroll.approve'
  | 'payroll.view_salary'
  // F. Material Movements
  | 'materials.view_stock'
  | 'materials.receive'
  | 'materials.issue'
  | 'materials.transfer'
  | 'materials.approve_adjustments'
  // G. Payment Access
  | 'payments.view'
  | 'payments.record_receipt'
  | 'payments.process_vendor'
  | 'payments.approve'
  // H. Financial Period Control
  | 'period_control.view'
  | 'period_control.lock'
  | 'period_control.request_reopen'
  | 'period_control.approve_reopen'
  // I. Project Closure
  | 'closure.view'
  | 'closure.complete_checks'
  | 'closure.approve';

/**
 * 4 Distinct Permission States specified in PDF Section 9.2
 * These represent the calculated capability level per category, not additional roles.
 */
export type PermissionState = 'full_access' | 'view_only' | 'restricted' | 'no_access';

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  description: string;
  isApprovalOrWrite?: boolean;
}

export interface PermissionCategoryDefinition {
  key: PermissionCategoryKey;
  code: string; // 'A' through 'I'
  title: string;
  description: string;
  permissions: PermissionDefinition[];
}

export const PDF_PERMISSION_CATEGORIES: PermissionCategoryDefinition[] = [
  {
    key: 'viewing_costs',
    code: 'A',
    title: 'Viewing Costs',
    description: 'Control visibility over material, labour, and project cost breakdowns',
    permissions: [
      { key: 'costs.view_material', label: 'View Material Costs', description: 'See unit and batch purchase costs of inventory & site items' },
      { key: 'costs.view_labour', label: 'View Labour Costs', description: 'See daily worker wage rates and overtime expenses' },
      { key: 'costs.view_project', label: 'View Project Costs', description: 'See project budget vs actual spent margins' },
      { key: 'costs.view_financial', label: 'View Financial Information', description: 'Access executive financial summaries and balance sheets', isApprovalOrWrite: true },
    ],
  },
  {
    key: 'quotation_approval',
    code: 'B',
    title: 'Quotation Approval',
    description: 'Estimate generation, client rate revisions, and legal binding signoffs',
    permissions: [
      { key: 'quotations.view', label: 'View Quotations', description: 'Browse quotation registers and price estimates' },
      { key: 'quotations.create', label: 'Create Quotations', description: 'Draft new rate cards and quotation line items', isApprovalOrWrite: true },
      { key: 'quotations.edit', label: 'Edit Quotations', description: 'Modify line items, quantities, and markup percentages', isApprovalOrWrite: true },
      { key: 'quotations.approve', label: 'Approve Quotations', description: 'Final formal signoff converting quote to client contract', isApprovalOrWrite: true },
    ],
  },
  {
    key: 'discount_approval',
    code: 'C',
    title: 'Discount Approval',
    description: 'Governance over sales discounts, client concessions, and threshold limits',
    permissions: [
      { key: 'discounts.apply_within_limit', label: 'Apply Discounts Within Limit', description: 'Apply standard discount percentages within predefined limits', isApprovalOrWrite: true },
      { key: 'discounts.approve', label: 'Approve Discounts', description: 'Authorise special or above-threshold client discounts', isApprovalOrWrite: true },
      { key: 'discounts.restrict_unauthorized', label: 'Restrict Unauthorized Discounts', description: 'Enforce automatic lockouts when unapproved discounts are entered' },
    ],
  },
  {
    key: 'variation_approval',
    code: 'D',
    title: 'Variation Approval',
    description: 'Scope changes, extra work orders, site deviations, and client chargeables',
    permissions: [
      { key: 'variations.view', label: 'View Variations', description: 'View variation logs and pending scope additions' },
      { key: 'variations.create', label: 'Create Work Requests', description: 'Submit extra work or site deviation requests', isApprovalOrWrite: true },
      { key: 'variations.approve_reject', label: 'Approve / Reject Variations', description: 'Formally accept or decline scope variations and cost addenda', isApprovalOrWrite: true },
    ],
  },
  {
    key: 'payroll_access',
    code: 'E',
    title: 'Payroll Access',
    description: 'Worker compensation, statutory deductions, wage advances, and disbursement',
    permissions: [
      { key: 'payroll.view', label: 'View Payroll', description: 'View monthly payroll sheets and attendance summaries' },
      { key: 'payroll.process', label: 'Process Payroll', description: 'Compute deductions, advances, and net payable wages', isApprovalOrWrite: true },
      { key: 'payroll.approve', label: 'Approve Payroll', description: 'Final signoff authorising bank transfer / cash disbursement', isApprovalOrWrite: true },
      { key: 'payroll.view_salary', label: 'Access Salary Information', description: 'View individual confidential salary rates and historic ledger' },
    ],
  },
  {
    key: 'material_movements',
    code: 'F',
    title: 'Material Movements',
    description: 'Store inventory receipt, site dispatch, inter-site transit, and adjustments',
    permissions: [
      { key: 'materials.view_stock', label: 'View Stock', description: 'Check warehouse and site inventory levels' },
      { key: 'materials.receive', label: 'Receive Materials', description: 'Record GRN and incoming vendor deliveries', isApprovalOrWrite: true },
      { key: 'materials.issue', label: 'Issue Materials', description: 'Issue stock to site work orders and technicians', isApprovalOrWrite: true },
      { key: 'materials.transfer', label: 'Transfer Materials', description: 'Execute inter-branch and inter-site stock transfers', isApprovalOrWrite: true },
      { key: 'materials.approve_adjustments', label: 'Approve Stock Adjustments', description: 'Authorise write-offs, shrinkage, or audit adjustments', isApprovalOrWrite: true },
    ],
  },
  {
    key: 'payment_access',
    code: 'G',
    title: 'Payment Access',
    description: 'Customer inflows, vendor disbursements, subcontract vouchers, and approvals',
    permissions: [
      { key: 'payments.view', label: 'View Payments', description: 'Browse receipt and voucher histories' },
      { key: 'payments.record_receipt', label: 'Record Customer Receipts', description: 'Post client milestone and advance payments', isApprovalOrWrite: true },
      { key: 'payments.process_vendor', label: 'Process Vendor Payments', description: 'Prepare payment vouchers against supplier bills', isApprovalOrWrite: true },
      { key: 'payments.approve', label: 'Approve Payments', description: 'Authorize outward treasury / bank disbursements', isApprovalOrWrite: true },
    ],
  },
  {
    key: 'financial_period_control',
    code: 'H',
    title: 'Financial Period Control',
    description: 'Monthly and fiscal year closure locks, retroactive editing prevention, and reopen controls',
    permissions: [
      { key: 'period_control.view', label: 'View Financial Periods', description: 'Inspect open/locked months and closure audit trails' },
      { key: 'period_control.lock', label: 'Lock Financial Periods', description: 'Freeze past months to prevent retroactive data changes', isApprovalOrWrite: true },
      { key: 'period_control.request_reopen', label: 'Request Period Reopening', description: 'Submit an audited request to edit a closed month', isApprovalOrWrite: true },
      { key: 'period_control.approve_reopen', label: 'Approve Period Reopening', description: 'Grant temporary audited access to reopen closed periods', isApprovalOrWrite: true },
    ],
  },
  {
    key: 'project_closure',
    code: 'I',
    title: 'Project Closure',
    description: 'Final completion checks, snag clearance, retention release, and handover signoffs',
    permissions: [
      { key: 'closure.view', label: 'View Project Closure Info', description: 'Inspect project handover checklists and punch lists' },
      { key: 'closure.complete_checks', label: 'Complete Closure Checks', description: 'Verify physical site snag clearance and inventory returns', isApprovalOrWrite: true },
      { key: 'closure.approve', label: 'Approve Project Closure', description: 'Issue formal completion certificate and release retention', isApprovalOrWrite: true },
    ],
  },
];

/**
 * Calculates the permission state for a given category:
 * - 'full_access': All permissions in this category are enabled
 * - 'view_only': Only view permissions are enabled (no write/approval)
 * - 'restricted': Some permissions are granted, but approvals/writes are partial
 * - 'no_access': Zero permissions are granted
 */
export function getCategoryPermissionState(
  category: PermissionCategoryDefinition,
  activePermissions: string[]
): PermissionState {
  if (!activePermissions || activePermissions.length === 0) return 'no_access';
  if (activePermissions.includes('*')) return 'full_access';

  const categoryKeys = category.permissions.map(p => p.key);
  const grantedInCat = categoryKeys.filter(k => activePermissions.includes(k));

  if (grantedInCat.length === 0) return 'no_access';
  if (grantedInCat.length === categoryKeys.length) return 'full_access';

  const hasWriteOrApproval = category.permissions
    .filter(p => p.isApprovalOrWrite)
    .some(p => activePermissions.includes(p.key));

  if (!hasWriteOrApproval) return 'view_only';
  return 'restricted';
}

/**
 * PDF Section 9.2 Recommended Default Permissions Matrix
 * Configurable by Owner / Superadmin at any time.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, PermissionKey[]> = {
  // 1. Owner / Superadmin: Unrestricted full enterprise control
  owner_superadmin: [
    'costs.view_material', 'costs.view_labour', 'costs.view_project', 'costs.view_financial',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.approve',
    'discounts.apply_within_limit', 'discounts.approve', 'discounts.restrict_unauthorized',
    'variations.view', 'variations.create', 'variations.approve_reject',
    'payroll.view', 'payroll.process', 'payroll.approve', 'payroll.view_salary',
    'materials.view_stock', 'materials.receive', 'materials.issue', 'materials.transfer', 'materials.approve_adjustments',
    'payments.view', 'payments.record_receipt', 'payments.process_vendor', 'payments.approve',
    'period_control.view', 'period_control.lock', 'period_control.request_reopen', 'period_control.approve_reopen',
    'closure.view', 'closure.complete_checks', 'closure.approve',
  ],
  superadmin: [
    'costs.view_material', 'costs.view_labour', 'costs.view_project', 'costs.view_financial',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.approve',
    'discounts.apply_within_limit', 'discounts.approve', 'discounts.restrict_unauthorized',
    'variations.view', 'variations.create', 'variations.approve_reject',
    'payroll.view', 'payroll.process', 'payroll.approve', 'payroll.view_salary',
    'materials.view_stock', 'materials.receive', 'materials.issue', 'materials.transfer', 'materials.approve_adjustments',
    'payments.view', 'payments.record_receipt', 'payments.process_vendor', 'payments.approve',
    'period_control.view', 'period_control.lock', 'period_control.request_reopen', 'period_control.approve_reopen',
    'closure.view', 'closure.complete_checks', 'closure.approve',
  ],
  owner: [
    'costs.view_material', 'costs.view_labour', 'costs.view_project', 'costs.view_financial',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.approve',
    'discounts.apply_within_limit', 'discounts.approve', 'discounts.restrict_unauthorized',
    'variations.view', 'variations.create', 'variations.approve_reject',
    'payroll.view', 'payroll.process', 'payroll.approve', 'payroll.view_salary',
    'materials.view_stock', 'materials.receive', 'materials.issue', 'materials.transfer', 'materials.approve_adjustments',
    'payments.view', 'payments.record_receipt', 'payments.process_vendor', 'payments.approve',
    'period_control.view', 'period_control.lock', 'period_control.request_reopen', 'period_control.approve_reopen',
    'closure.view', 'closure.complete_checks', 'closure.approve',
  ],
  // 2. Manager: High-level operations, approvals, site coordination
  manager: [
    'costs.view_material', 'costs.view_labour', 'costs.view_project',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.approve',
    'discounts.apply_within_limit', 'discounts.restrict_unauthorized',
    'variations.view', 'variations.create', 'variations.approve_reject',
    'payroll.view',
    'materials.view_stock', 'materials.receive', 'materials.issue', 'materials.transfer',
    'payments.view', 'payments.record_receipt',
    'period_control.view', 'period_control.request_reopen',
    'closure.view', 'closure.complete_checks', 'closure.approve',
  ],
  // 3. Site Supervisor: On-site execution, work measurements, material movements
  site_supervisor: [
    'costs.view_material', 'costs.view_labour',
    'quotations.view',
    'variations.view', 'variations.create',
    'materials.view_stock', 'materials.receive', 'materials.issue', 'materials.transfer',
    'closure.view', 'closure.complete_checks',
  ],
  // 4. Accountant: Complete financial ledger, payroll, vendor bills, period controls
  accountant: [
    'costs.view_material', 'costs.view_labour', 'costs.view_project', 'costs.view_financial',
    'quotations.view', 'quotations.create', 'quotations.edit',
    'discounts.apply_within_limit',
    'payroll.view', 'payroll.process', 'payroll.approve', 'payroll.view_salary',
    'payments.view', 'payments.record_receipt', 'payments.process_vendor', 'payments.approve',
    'period_control.view', 'period_control.lock', 'period_control.request_reopen',
    'closure.view',
  ],
  // 5. Storekeeper: Material movements, inventory balances, tools register
  storekeeper: [
    'costs.view_material',
    'materials.view_stock', 'materials.receive', 'materials.issue', 'materials.transfer', 'materials.approve_adjustments',
  ],
  // 6. Employee / Worker: Secure default-deny / personal operational visibility
  worker: [
    // Default-deny until authorized by Superadmin
  ],
  // 7. Customer: Optional progress and estimate review
  customer: [
    'quotations.view',
    'variations.view',
    'closure.view',
  ],
};

export interface UserProfile {
  id: string;
  user_id: string;
  branch_id?: string;
  branch_name?: string;
  branch_code?: string;
  full_name: string;
  email: string;
  phone?: string;
  role: UserRole;
  is_active: boolean;
  avatar_url?: string;
  permissions?: string[]; // Granular permission keys or module names
  created_at: string;
  updated_at?: string;
}

export interface AuthState {
  user: any | null;
  profile: UserProfile | null;
  role: UserRole;
  branchId?: string;
  branchName: string;
  selectedBranchId?: string;
  selectedBranchName?: string;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export const ROLE_DEFAULT_MODULES: Record<UserRole, ERPModule[]> = {
  owner_superadmin: [
    'dashboard', 'customers', 'works', 'quotations', 'workforce',
    'payroll', 'inventory', 'billing', 'vendors', 'expenses', 'services', 'admin'
  ],
  superadmin: [
    'dashboard', 'customers', 'works', 'quotations', 'workforce',
    'payroll', 'inventory', 'billing', 'vendors', 'expenses', 'services', 'admin'
  ],
  owner: [
    'dashboard', 'customers', 'works', 'quotations', 'workforce',
    'payroll', 'inventory', 'billing', 'vendors', 'expenses', 'services', 'admin'
  ],
  manager: [
    'dashboard', 'customers', 'works', 'quotations', 'workforce',
    'payroll', 'inventory', 'billing', 'vendors', 'expenses', 'services'
  ],
  site_supervisor: [
    'dashboard', 'customers', 'works', 'workforce',
    'inventory', 'billing', 'vendors', 'expenses', 'services'
  ],
  accountant: [
    'dashboard', 'customers', 'works', 'quotations', 'workforce',
    'payroll', 'billing', 'vendors', 'expenses', 'services'
  ],
  storekeeper: [
    'dashboard', 'works', 'inventory', 'vendors', 'services'
  ],
  worker: [
    'dashboard', 'works', 'workforce', 'payroll', 'services'
  ],
  customer: [
    'dashboard', 'customers', 'works', 'quotations', 'billing', 'services'
  ],
};

/**
 * EXACT METADATA FOR THE 7 PDF SECTION 9.2 ROLES
 */
export const ROLE_METADATA: Record<UserRole, {
  label: string;
  badgeClass: string;
  description: string;
  priority: number;
}> = {
  owner_superadmin: {
    label: 'Owner / Superadmin',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-300 font-semibold',
    description: 'Supreme enterprise authority (PDF Section 9.2). Complete control over users, roles, permissions, branches, financial period locks, and audit logs.',
    priority: 1,
  },
  superadmin: {
    label: 'Owner / Superadmin',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-300 font-semibold',
    description: 'Supreme enterprise authority. Unified Owner / Superadmin access.',
    priority: 1,
  },
  owner: {
    label: 'Owner / Superadmin',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-300 font-semibold',
    description: 'Supreme enterprise authority. Unified Owner / Superadmin access.',
    priority: 1,
  },
  manager: {
    label: 'Manager',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-300 font-semibold',
    description: 'Operational leadership. Project management, team coordination, quotations, client variations, and site supervision.',
    priority: 2,
  },
  site_supervisor: {
    label: 'Site Supervisor',
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-300 font-semibold',
    description: 'On-site execution. Daily workforce attendance, measurement sheets, material issue/receipt, and snag checks.',
    priority: 3,
  },
  accountant: {
    label: 'Accountant',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold',
    description: 'Financial ledger operations, client RA billing, vendor payments, payroll processing, and period controls.',
    priority: 4,
  },
  storekeeper: {
    label: 'Storekeeper',
    badgeClass: 'bg-orange-100 text-orange-800 border-orange-300 font-semibold',
    description: 'Warehouse & material movements. Stock balances, GRN receipt, site dispatches, transfers, and tool registers.',
    priority: 5,
  },
  worker: {
    label: 'Employee / Worker',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300 font-medium',
    description: 'Field workforce operative. Secure default-deny access with assigned shift tasks, daily attendance, and payslips.',
    priority: 6,
  },
  customer: {
    label: 'Customer (Optional)',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-300 font-medium',
    description: 'Optional external client access. View project milestones, approve scope variations, and view handed-over bills.',
    priority: 7,
  },
};

/**
 * Normalizes role string to the PDF Section 9.2 unified roles
 */
export function normalizeUserRole(role: string | null | undefined): UserRole {
  if (!role) return 'worker';
  if (role === 'owner' || role === 'superadmin' || role === 'owner_superadmin') {
    return 'owner_superadmin';
  }
  return role as UserRole;
}

/**
 * Returns true if the user is Owner / Superadmin
 */
export function isOwnerOrSuperadmin(role: string | null | undefined): boolean {
  if (!role) return false;
  return role === 'owner_superadmin' || role === 'superadmin' || role === 'owner';
}

/**
 * PDF Section 9.2 Role-Based Landing Redirect
 * Directs all roles to their personalized role-based dashboard view
 */
export function getRoleRedirectPath(_role?: UserRole | string): string {
  return '/dashboard';
}

export interface StandardRoleAccount {
  role: UserRole;
  full_name: string;
  defaultPassword: string;
  branch_id?: string;
  branch_name?: string;
  branch_code?: string;
  permissions?: string[];
}

export const STANDARD_ROLE_ACCOUNTS: Record<string, StandardRoleAccount> = {
  'admin@billing.com': {
    role: 'owner_superadmin',
    full_name: 'Super Administrator',
    defaultPassword: 'admin123',
    branch_id: 'e1dc073a-318a-4280-a318-2657c827fa68',
    branch_name: 'Main Headquarters (HQ-01)',
    branch_code: 'HQ-01',
  },
  'manager@billing.com': {
    role: 'manager',
    full_name: 'Operations & Works Manager',
    defaultPassword: 'manager123',
    branch_id: 'e1dc073a-318a-4280-a318-2657c827fa68',
    branch_name: 'Main Headquarters (HQ-01)',
    branch_code: 'HQ-01',
  },
  'manager-ngl@billing.com': {
    role: 'manager',
    full_name: 'Nagercoil Regional Manager',
    defaultPassword: 'manager123',
    branch_name: 'Nagercoil Branch',
  },
  'supervisor@billing.com': {
    role: 'site_supervisor',
    full_name: 'Site Field Supervisor',
    defaultPassword: 'supervisor123',
    branch_id: 'e1dc073a-318a-4280-a318-2657c827fa68',
    branch_name: 'Main Headquarters (HQ-01)',
    branch_code: 'HQ-01',
  },
  'accountant@billing.com': {
    role: 'accountant',
    full_name: 'Chief Accountant & Controller',
    defaultPassword: 'accountant123',
    branch_id: 'e1dc073a-318a-4280-a318-2657c827fa68',
    branch_name: 'Main Headquarters (HQ-01)',
    branch_code: 'HQ-01',
  },
  'storekeeper@billing.com': {
    role: 'storekeeper',
    full_name: 'Central Materials Storekeeper',
    defaultPassword: 'storekeeper123',
    branch_id: 'e1dc073a-318a-4280-a318-2657c827fa68',
    branch_name: 'Main Headquarters (HQ-01)',
    branch_code: 'HQ-01',
  },
  'worker@billing.com': {
    role: 'worker',
    full_name: 'Field Workforce Specialist',
    defaultPassword: 'worker123',
    branch_id: 'e1dc073a-318a-4280-a318-2657c827fa68',
    branch_name: 'Main Headquarters (HQ-01)',
    branch_code: 'HQ-01',
  },
  'customer@billing.com': {
    role: 'customer',
    full_name: 'Corporate Client Representative',
    defaultPassword: 'customer123',
    branch_id: 'e1dc073a-318a-4280-a318-2657c827fa68',
    branch_name: 'Main Headquarters (HQ-01)',
    branch_code: 'HQ-01',
  },
};

