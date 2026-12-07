import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users2,
  Briefcase,
  FileSpreadsheet,
  HardHat,
  Banknote,
  Boxes,
  Receipt,
  Truck,
  Wallet,
  Wrench,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Building2,
  CalendarCheck,
  Calculator,
  HandCoins,
  TrendingUp,
  FileCheck,
  Plus,
  ClipboardList,
  ArrowLeftRight,
  Scale,
  Ruler,
  GitPullRequest,
  Award,
  CreditCard,
  FileText,
  Sparkles,
  LogOut,
  UserPlus,
  FolderPlus,
  Package,
  Layers,
  AlertTriangle,
  PackageX,
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  SlidersHorizontal,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { userService } from '../../services/userService';
import { ROLE_METADATA, isOwnerOrSuperadmin, normalizeUserRole } from '../../types/auth';

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, setCollapsed }) => {
  const [worksExpanded, setWorksExpanded] = useState(false);
  const [workforceExpanded, setWorkforceExpanded] = useState(false);
  const [expensesExpanded, setExpensesExpanded] = useState(false);
  const [quotationsExpanded, setQuotationsExpanded] = useState(false);
  const [billingExpanded, setBillingExpanded] = useState(false);
  const [inventoryExpanded, setInventoryExpanded] = useState(false);
  const [vendorsExpanded, setVendorsExpanded] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, role, signOut, branchName } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);
  const isManager = normalizeUserRole(role) === 'manager' || role?.toLowerCase() === 'manager' || profile?.role === 'manager';

  // Compute active user permissions (profile custom list or role defaults)
  const userPermissions = React.useMemo(() => {
    if (isSuperAdmin) return ['*'];
    if (profile?.permissions && profile.permissions.length > 0) {
      return profile.permissions;
    }
    return userService.getRolePermissions(role);
  }, [isSuperAdmin, profile?.permissions, role]);

  const hasPermission = (requiredKeys: string[]) => {
    if (isSuperAdmin) return true;
    if (userPermissions.includes('*')) return true;
    return requiredKeys.some(k => userPermissions.includes(k));
  };

  // Six Individual Permanent Navigation Buttons (Exact Order Specified by Requirements)
  const primaryButtons = [
    {
      id: 'dashboard',
      name: 'Dashboard',
      path: '/dashboard',
      basePath: '/dashboard',
      icon: LayoutDashboard,
      isDirectNav: true,
      requiredPermissions: [],
    },
    {
      id: 'register_customer',
      name: 'Register Customer',
      path: '/customers?action=register_customer',
      basePath: '/customers',
      actionKey: 'register_customer',
      icon: UserPlus,
      requiredPermissions: ['quotations.create', 'customers.create', 'customers.manage', 'quotations.view'],
    },
    {
      id: 'initialize_work',
      name: 'Initialize Central Work Record',
      path: '/works?action=initialize_work',
      basePath: '/works',
      actionKey: 'initialize_work',
      icon: FolderPlus,
      requiredPermissions: ['quotations.create', 'variations.create', 'works.create', 'works.view', 'costs.view_project'],
    },
    {
      id: 'record_expense',
      name: 'Record Direct Site Expense',
      path: '/expenses?action=record_expense',
      basePath: '/expenses',
      actionKey: 'record_expense',
      icon: Receipt,
      requiredPermissions: ['costs.view_project', 'payments.record_receipt', 'payments.process_vendor', 'expenses.create', 'expenses.view'],
    },
    {
      id: 'assign_worker',
      name: 'Assign Worker to Site / Shop',
      path: '/workforce/allotment?action=assign_worker',
      basePath: '/workforce/allotment',
      actionKey: 'assign_worker',
      icon: CalendarCheck,
      requiredPermissions: ['costs.view_labour', 'workforce.allot', 'payroll.view'],
    },
    {
      id: 'register_worker',
      name: 'Register New Worker Master',
      path: '/workforce/workers?action=register_worker',
      basePath: '/workforce/workers',
      actionKey: 'register_worker',
      icon: HardHat,
      requiredPermissions: ['costs.view_labour', 'workforce.manage', 'payroll.view'],
    },
  ];

  // Role-based filtering of the 6 primary buttons
  const authorizedPrimaryButtons = primaryButtons.filter(btn => {
    if (btn.isDirectNav) return true;
    if (isSuperAdmin) return true;
    if (isManager) {
      return hasPermission(btn.requiredPermissions);
    }
    return hasPermission(btn.requiredPermissions);
  });

  const handlePrimaryButtonClick = (
    e: React.MouseEvent,
    btn: typeof primaryButtons[0]
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (btn.isDirectNav) {
      navigate(btn.path);
      return;
    }

    const effectiveBranchId = isSuperAdmin ? undefined : profile?.branch_id;
    navigate(btn.path, {
      state: {
        openNew: true,
        action: btn.actionKey,
        branchId: effectiveBranchId,
        branchName: branchName,
        timestamp: Date.now(),
      },
    });
  };

  const isPrimaryButtonActive = (btn: typeof primaryButtons[0]) => {
    const searchParams = new URLSearchParams(location.search);
    const currentAction = searchParams.get('action') || (location.state as any)?.action;
    const hasOpenNew = Boolean((location.state as any)?.openNew);

    if (btn.id === 'dashboard') {
      return location.pathname === '/dashboard';
    }
    if (btn.id === 'register_customer') {
      return (
        location.pathname === '/customers' &&
        (currentAction === 'register_customer' || hasOpenNew)
      );
    }
    if (btn.id === 'initialize_work') {
      return (
        (location.pathname === '/works' || location.pathname === '/works/new') &&
        (currentAction === 'initialize_work' || hasOpenNew)
      );
    }
    if (btn.id === 'record_expense') {
      return (
        (location.pathname === '/expenses' || location.pathname === '/expenses/new') &&
        (currentAction === 'record_expense' || hasOpenNew)
      );
    }
    if (btn.id === 'assign_worker') {
      return location.pathname === '/workforce/allotment';
    }
    if (btn.id === 'register_worker') {
      return (
        location.pathname === '/workforce/workers' &&
        (currentAction === 'register_worker' || hasOpenNew)
      );
    }
    return false;
  };

  const isModuleAllowed = (path: string) => {
    if (isOwnerOrSuperadmin(role)) return true;
    
    // Check custom user module permissions if defined
    if (profile?.permissions && profile.permissions.length > 0) {
      const moduleKey = path.replace('/', '') as any;
      if (moduleKey && moduleKey !== 'dashboard' && !profile.permissions.includes(moduleKey)) {
        return false;
      }
    }

    switch (path) {
      case '/dashboard': return true;
      case '/customers': return ['manager', 'accountant', 'site_supervisor', 'customer'].includes(role);
      case '/works': return ['manager', 'accountant', 'site_supervisor', 'storekeeper', 'worker', 'customer'].includes(role);
      case '/quotations': return ['manager', 'accountant', 'customer'].includes(role);
      case '/workforce': return ['manager', 'site_supervisor', 'accountant', 'worker'].includes(role);
      case '/payroll': return ['manager', 'accountant', 'worker'].includes(role);
      case '/inventory': return ['manager', 'storekeeper', 'site_supervisor', 'worker'].includes(role);
      case '/billing': return ['manager', 'accountant', 'site_supervisor', 'customer'].includes(role);
      case '/vendors': return ['manager', 'accountant', 'site_supervisor', 'storekeeper'].includes(role);
      case '/expenses': return ['manager', 'accountant', 'site_supervisor'].includes(role);
      case '/services': return ['manager', 'accountant', 'site_supervisor', 'storekeeper', 'worker', 'customer'].includes(role);
      case '/admin': return false;
      default: return true;
    }
  };

  const isModuleActive = (modPath: string) => {
    const searchParams = new URLSearchParams(location.search);
    const currentAction = searchParams.get('action') || (location.state as any)?.action;
    const hasOpenNew = Boolean((location.state as any)?.openNew);

    if (modPath === '/customers') {
      return (
        location.pathname === '/customers' &&
        currentAction !== 'register_customer' &&
        !hasOpenNew
      );
    }
    if (modPath === '/works') {
      return (
        (location.pathname.startsWith('/works') &&
          currentAction !== 'initialize_work' &&
          !hasOpenNew) ||
        location.pathname.startsWith('/measurements') ||
        location.pathname.startsWith('/variations') ||
        location.pathname.startsWith('/handover')
      );
    }
    if (modPath === '/workforce') {
      return (
        location.pathname.startsWith('/workforce') &&
        location.pathname !== '/workforce/allotment' &&
        (location.pathname !== '/workforce/workers' ||
          (currentAction !== 'register_worker' && !hasOpenNew))
      );
    }
    if (modPath === '/expenses') {
      return (
        (location.pathname.startsWith('/expenses') &&
          currentAction !== 'record_expense' &&
          !hasOpenNew) ||
        location.pathname.startsWith('/finance')
      );
    }
    if (modPath === '/quotations') {
      return location.pathname.startsWith('/quotations') || location.pathname.startsWith('/contracts');
    }
    if (modPath === '/billing') {
      return location.pathname.startsWith('/billing');
    }
    if (modPath === '/inventory') {
      return location.pathname.startsWith('/inventory');
    }
    if (modPath === '/vendors') {
      return location.pathname.startsWith('/vendors');
    }
    if (modPath === '/payroll') {
      return location.pathname.startsWith('/payroll');
    }
    if (modPath === '/services') {
      return location.pathname.startsWith('/services');
    }
    if (modPath === '/admin') {
      return location.pathname.startsWith('/admin');
    }
    return location.pathname === modPath;
  };

  // Remaining ERP Modules (positioned below the 6 primary permanent buttons)
  const mainModules = [
    { name: 'Customers & Leads', path: '/customers', icon: Users2 },
    {
      name: 'Works & Projects',
      path: '/works',
      icon: Briefcase,
      subItems: [
        { name: 'Works Register', path: '/works', icon: Briefcase },
        { name: 'Industry Workflows', path: '/industry', icon: Sparkles },
        { name: 'Measurement Books', path: '/measurements', icon: Ruler },
        { name: 'Scope Variations', path: '/variations', icon: GitPullRequest },
        { name: 'Handover & Snags', path: '/handover', icon: Award },
      ],
    },
    {
      name: 'Quotations & Contracts',
      path: '/quotations',
      icon: FileSpreadsheet,
      subItems: [
        { name: 'Quotations Register', path: '/quotations', icon: FileSpreadsheet },
        { name: 'Build Quotation', path: '/quotations/new', icon: Plus },
        { name: 'Legal Contracts', path: '/contracts', icon: FileCheck },
      ],
    },
    {
      name: 'Workforce & Attendance',
      path: '/workforce',
      icon: HardHat,
      subItems: [
        { name: 'Worker Directory', path: '/workforce/workers', icon: Users2 },
        { name: 'Daily Allotment', path: '/workforce/allotment', icon: CalendarCheck },
        { name: 'Site Attendance', path: '/workforce/attendance', icon: ShieldCheck },
        { name: 'Cost Allocation', path: '/workforce/cost-allocation', icon: Calculator },
        { name: 'Worker Advances', path: '/workforce/advances', icon: HandCoins },
        { name: 'Worker Loans', path: '/workforce/loans', icon: Banknote },
      ],
    },
    {
      name: 'Payroll & Salary',
      path: '/payroll',
      icon: Banknote,
      subItems: [
        { name: 'Payroll Runs', path: '/payroll', icon: Banknote },
        { name: 'Worker Loans & EMI', path: '/workforce/loans', icon: HandCoins },
      ],
    },
    {
      name: 'Materials & Tools',
      path: '/inventory',
      icon: Boxes,
      subItems: [
        { name: 'Inventory Overview', path: '/inventory', icon: Boxes },
        { name: 'Item Master', path: '/inventory/items', icon: Package },
        { name: 'Stock Availability', path: '/inventory/availability', icon: Layers },
        { name: 'Low Stock Alerts', path: '/inventory/low-stock', icon: AlertTriangle },
        { name: 'Out of Stock', path: '/inventory/out-of-stock', icon: PackageX },
        { name: 'Stock Inward & PO', path: '/inventory/inward', icon: ArrowDownToLine },
        { name: 'Stock Outward', path: '/inventory/outward', icon: ArrowUpFromLine },
        { name: 'Stock Ledger', path: '/inventory/ledger', icon: BookOpen },
        { name: 'Stock Adjustments', path: '/inventory/adjustments', icon: SlidersHorizontal },
        { name: 'Stock Transfers', path: '/inventory/transfers', icon: ArrowLeftRight },
        { name: 'Site Requisitions', path: '/inventory/requisitions', icon: ClipboardList },
        { name: 'Reconciliation', path: '/inventory/reconciliation', icon: Scale },
        { name: 'Stock Reports', path: '/inventory/reports', icon: BarChart3 },
        { name: 'Tools Register', path: '/inventory/tools', icon: Wrench },
      ],
    },
    {
      name: 'Billing & Invoices',
      path: '/billing',
      icon: Receipt,
      subItems: [
        { name: 'Invoices Register', path: '/billing', icon: Receipt },
        { name: 'Create RA Bill', path: '/billing/new', icon: Plus },
        { name: 'Retention Ledger', path: '/billing/retention', icon: ShieldCheck },
      ],
    },
    {
      name: 'Vendors & Subcontract',
      path: '/vendors',
      icon: Truck,
      subItems: [
        { name: 'Vendors Directory', path: '/vendors', icon: Truck },
        { name: 'Subcontract Orders', path: '/vendors/orders', icon: FileText },
        { name: 'Subcontractor Bills', path: '/vendors/bills', icon: Receipt },
        { name: 'Disbursements', path: '/vendors/payments', icon: CreditCard },
      ],
    },
    {
      name: 'Expenses & Finance',
      path: '/expenses',
      icon: Wallet,
      subItems: [
        { name: 'Direct Expenses', path: '/expenses', icon: Receipt },
        { name: 'Supervisor Imprest', path: '/expenses/imprest', icon: Wallet },
        { name: 'Site P&L & Ledgers', path: '/finance/profitability', icon: TrendingUp },
      ],
    },
    {
      name: 'Services & AMC',
      path: '/services',
      icon: Wrench,
      subItems: [
        { name: 'Service Tickets', path: '/services', icon: Wrench },
        { name: 'AMC Contracts', path: '/services', icon: FileCheck },
        { name: 'Warranty Claims', path: '/services', icon: ShieldCheck },
      ],
    },
    { name: 'Settings & Admin', path: '/admin', icon: Settings },
  ];

  return (
    <aside
      className={`fixed top-0 left-0 z-40 h-screen transition-all duration-300 ease-in-out bg-[var(--erp-bg-sidebar)] text-[var(--erp-text-secondary)] flex flex-col border-r border-[var(--erp-border)] select-none ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-[var(--erp-border)] bg-[var(--erp-bg-sidebar)] transition-colors duration-200">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-[var(--erp-emerald)] flex items-center justify-center text-white font-bold text-lg shadow-xs shrink-0">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <span className="font-bold text-[var(--erp-text-primary)] text-base tracking-tight block">
                UNIVERSAL ERP
              </span>
              <span className="text-[10px] text-[var(--erp-emerald)] font-semibold uppercase tracking-wider block">
                Multi-Industry SaaS
              </span>
            </div>
          )}
        </div>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-lg text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)] transition-colors shrink-0 cursor-pointer"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1 sidebar-scrollbar">
        {/* Six Primary Permanent Navigation Buttons */}
        <div className="space-y-1">
          {authorizedPrimaryButtons.map(btn => {
            const Icon = btn.icon;
            const active = isPrimaryButtonActive(btn);

            return (
              <NavLink
                key={btn.id}
                to={btn.path}
                onClick={e => handlePrimaryButtonClick(e, btn)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group relative text-left cursor-pointer
                  ${
                    active
                      ? 'bg-[var(--erp-emerald-muted)] text-white font-semibold shadow-xs'
                      : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
                  }
                `}
                title={btn.name}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? 'text-white' : 'text-[var(--erp-text-secondary)] group-hover:text-[var(--erp-emerald)]'
                  } transition-colors`}
                  strokeWidth={1.85}
                />
                {!collapsed && (
                  <span className="truncate flex-1 text-[13px] leading-snug">
                    {btn.name}
                  </span>
                )}
                {collapsed && (
                  <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-[var(--erp-emerald-deep)] text-white text-xs rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-50 whitespace-nowrap">
                    {btn.name}
                  </div>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Visual Separator */}
        <div className="pt-2.5 pb-1.5">
          <div className="border-t border-[var(--erp-border)]" />
        </div>

        {/* Other ERP Modules */}
        <div className="space-y-1">
          {mainModules.filter(mod => isModuleAllowed(mod.path)).map(mod => {
            const Icon = mod.icon;
            const isWorks = mod.path === '/works';
            const isWorkforce = mod.path === '/workforce';
            const isExpenses = mod.path === '/expenses';
            const isQuotations = mod.path === '/quotations';
            const isBilling = mod.path === '/billing';
            const isInventory = mod.path === '/inventory';
            const isVendors = mod.path === '/vendors';
            const active = isModuleActive(mod.path);

            return (
              <div key={mod.name} className="space-y-1">
                <NavLink
                  to={mod.subItems ? mod.subItems[0].path : mod.path}
                  onClick={() => {
                    if (mod.subItems && !collapsed) {
                      if (isWorks) setWorksExpanded(!worksExpanded);
                      if (isWorkforce) setWorkforceExpanded(!workforceExpanded);
                      if (isExpenses) setExpensesExpanded(!expensesExpanded);
                      if (isQuotations) setQuotationsExpanded(!quotationsExpanded);
                      if (isBilling) setBillingExpanded(!billingExpanded);
                      if (isInventory) setInventoryExpanded(!inventoryExpanded);
                      if (isVendors) setVendorsExpanded(!vendorsExpanded);
                    }
                  }}
                  className={`
                    flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group relative
                    ${
                      active
                        ? 'bg-[var(--erp-emerald-muted)] text-white font-semibold shadow-xs'
                        : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
                    }
                  `}
                >
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      active ? 'text-white' : 'text-[var(--erp-text-secondary)] group-hover:text-[var(--erp-emerald)]'
                    } transition-colors`}
                    strokeWidth={1.85}
                  />
                  {!collapsed && (
                    <span className="truncate flex-1 text-[13px] leading-snug">{mod.name}</span>
                  )}
                  {/* Collapsed Tooltip */}
                  {collapsed && (
                    <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-[var(--erp-emerald-deep)] text-white text-xs rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-50 whitespace-nowrap">
                      {mod.name}
                    </div>
                  )}
                </NavLink>

              {/* Sub items for Vendors & Subcontract */}
              {!collapsed && isVendors && vendorsExpanded && mod.subItems && (
                <div className="pl-4 pr-1 py-1 space-y-0.5 border-l border-[var(--erp-border)] ml-5 my-1">
                  {mod.subItems.map(sub => {
                    const SubIcon = sub.icon;
                    return (
                      <NavLink
                        key={sub.name}
                        to={sub.path}
                        end={sub.path === '/vendors'}
                        className={({ isActive }) => `
                          flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
                          ${
                            isActive
                              ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold'
                              : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
                          }
                        `}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{sub.name}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}

              {/* Sub items for Works & Projects */}
              {!collapsed && isWorks && worksExpanded && mod.subItems && (
                <div className="pl-4 pr-1 py-1 space-y-0.5 border-l border-[var(--erp-border)] ml-5 my-1">
                  {mod.subItems.map(sub => {
                    const SubIcon = sub.icon;
                    return (
                      <NavLink
                        key={sub.name}
                        to={sub.path}
                        end={sub.path === '/works'}
                        className={({ isActive }) => `
                          flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
                          ${
                            isActive
                              ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold'
                              : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
                          }
                        `}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{sub.name}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}

              {/* Sub items for Materials & Tools */}
              {!collapsed && isInventory && inventoryExpanded && mod.subItems && (
                <div className="pl-4 pr-1 py-1 space-y-0.5 border-l border-[var(--erp-border)] ml-5 my-1">
                  {mod.subItems.map(sub => {
                    const SubIcon = sub.icon;
                    return (
                      <NavLink
                        key={sub.name}
                        to={sub.path}
                        end={sub.path === '/inventory'}
                        className={({ isActive }) => `
                          flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
                          ${
                            isActive
                              ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold'
                              : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
                          }
                        `}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{sub.name}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}

              {/* Sub items for Quotations & Contracts */}
              {!collapsed && isQuotations && quotationsExpanded && mod.subItems && (
                <div className="pl-4 pr-1 py-1 space-y-0.5 border-l border-[var(--erp-border)] ml-5 my-1">
                  {mod.subItems.map(sub => {
                    const SubIcon = sub.icon;
                    return (
                      <NavLink
                        key={sub.name}
                        to={sub.path}
                        className={({ isActive }) => `
                          flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
                          ${
                            isActive
                              ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold'
                              : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
                          }
                        `}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{sub.name}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}

              {/* Sub items for Workforce */}
              {!collapsed && isWorkforce && workforceExpanded && mod.subItems && (
                <div className="pl-4 pr-1 py-1 space-y-0.5 border-l border-[var(--erp-border)] ml-5 my-1">
                  {mod.subItems.map(sub => {
                    const SubIcon = sub.icon;
                    return (
                      <NavLink
                        key={sub.name}
                        to={sub.path}
                        className={({ isActive }) => `
                          flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
                          ${
                            isActive
                              ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold'
                              : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
                          }
                        `}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{sub.name}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}

              {/* Sub items for Billing */}
              {!collapsed && isBilling && billingExpanded && mod.subItems && (
                <div className="pl-4 pr-1 py-1 space-y-0.5 border-l border-[var(--erp-border)] ml-5 my-1">
                  {mod.subItems.map(sub => {
                    const SubIcon = sub.icon;
                    return (
                      <NavLink
                        key={sub.name}
                        to={sub.path}
                        className={({ isActive }) => `
                          flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
                          ${
                            isActive
                              ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold'
                              : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
                          }
                        `}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{sub.name}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}

              {/* Sub items for Expenses & Finance */}
              {!collapsed && isExpenses && expensesExpanded && mod.subItems && (
                <div className="pl-4 pr-1 py-1 space-y-0.5 border-l border-[var(--erp-border)] ml-5 my-1">
                  {mod.subItems.map(sub => {
                    const SubIcon = sub.icon;
                    return (
                      <NavLink
                        key={sub.name}
                        to={sub.path}
                        className={({ isActive }) => `
                          flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
                          ${
                            isActive
                              ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold'
                              : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
                          }
                        `}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{sub.name}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        </div>
      </div>

      {/* User Footer with Profile Card & Dedicated Logout Button */}
      <div className="p-3 border-t border-[var(--erp-border)] bg-[var(--erp-bg-sidebar)] transition-colors duration-200 space-y-2">
        <div
          className={`flex items-center p-2 rounded-xl bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] ${
            collapsed ? 'justify-center' : 'gap-2.5'
          }`}
          title={
            collapsed
              ? `${profile?.full_name || 'Administrator'} (${ROLE_METADATA[role]?.label || role.replace('_', ' ')} • ${branchName})`
              : undefined
          }
        >
          <div className="w-8 h-8 rounded-lg bg-[var(--erp-emerald)] flex items-center justify-center font-bold text-white text-xs shrink-0 uppercase">
            {profile?.full_name ? profile.full_name.substring(0, 2) : 'AD'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <span className="block text-xs font-semibold text-[var(--erp-text-primary)] truncate">
                {profile?.full_name || 'Administrator'}
              </span>
              <span className="block text-[10px] text-[var(--erp-emerald)] font-semibold uppercase tracking-wider truncate mt-0.5">
                {ROLE_METADATA[role]?.label || role.replace('_', ' ')} • {branchName}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => signOut()}
          title="Logout of ERP"
          aria-label="Logout"
          className={`w-full flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white hover:border-rose-600 active:scale-[0.99] font-semibold text-xs transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-rose-500/30 ${
            collapsed ? 'h-9 px-0' : 'px-3 py-2'
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
};
