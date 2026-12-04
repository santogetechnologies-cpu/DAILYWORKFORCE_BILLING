import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  Briefcase,
  Users2,
  FileSpreadsheet,
  FileCheck,
  Receipt,
  HardHat,
  Boxes,
  Truck,
  Wrench,
  LayoutDashboard,
  Wallet,
  Banknote,
  Settings,
  ArrowRight,
  CornerDownLeft,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin, normalizeUserRole } from '../../types/auth';
import { worksService } from '../../services/worksService';
import { billingService } from '../../services/billingService';
import { workforceService } from '../../services/workforceService';
import { inventoryService } from '../../services/inventoryService';
import { vendorService } from '../../services/vendorService';
import { servicesEngine } from '../../services/servicesEngine';

interface SearchResultItem {
  id: string;
  category:
    | 'Module'
    | 'Work'
    | 'Customer'
    | 'Enquiry'
    | 'Quotation'
    | 'Contract'
    | 'Invoice'
    | 'Worker'
    | 'Material'
    | 'Vendor'
    | 'Service';
  title: string;
  subtitle: string;
  code?: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface QuickRouteDef {
  id: string;
  title: string;
  subtitle: string;
  keywords: string;
  path: string;
  roles: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const ALL_ROLES = [
  'owner_superadmin',
  'superadmin',
  'owner',
  'manager',
  'site_supervisor',
  'accountant',
  'storekeeper',
  'worker',
  'customer',
];

const QUICK_ROUTES: QuickRouteDef[] = [
  {
    id: 'nav-dashboard',
    title: 'Dashboard',
    subtitle: 'Executive KPIs & branch overview',
    keywords: 'dashboard home kpi analytics overview',
    path: '/dashboard',
    roles: ALL_ROLES,
    icon: LayoutDashboard,
  },
  {
    id: 'nav-works',
    title: 'Works & Projects',
    subtitle: 'Central work register & progress',
    keywords: 'works projects sites wo jobs register',
    path: '/works',
    roles: ALL_ROLES,
    icon: Briefcase,
  },
  {
    id: 'nav-customers',
    title: 'Customers & Enquiries',
    subtitle: 'Customer master, leads & surveys',
    keywords: 'customers clients enquiries leads surveys kyc',
    path: '/customers',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'customer'],
    icon: Users2,
  },
  {
    id: 'nav-quotations',
    title: 'Quotations',
    subtitle: 'Estimates, BOQ quotes & approvals',
    keywords: 'quotations quotes estimates boq qt',
    path: '/quotations',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'customer'],
    icon: FileSpreadsheet,
  },
  {
    id: 'nav-contracts',
    title: 'Contracts',
    subtitle: 'Agreements & payment schedules',
    keywords: 'contracts agreements cnt retention',
    path: '/contracts',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'customer'],
    icon: FileCheck,
  },
  {
    id: 'nav-billing',
    title: 'Billing & RA Bills',
    subtitle: 'Tax invoices, RA bills & collections',
    keywords: 'billing invoices ra bills tax collection retention',
    path: '/billing',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'customer'],
    icon: Receipt,
  },
  {
    id: 'nav-workers',
    title: 'Workforce & Workers',
    subtitle: 'Worker master, trades & wages',
    keywords: 'workers workforce labour staff trades',
    path: '/workforce/workers',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor', 'accountant'],
    icon: HardHat,
  },
  {
    id: 'nav-allotment',
    title: 'Workforce Allotment',
    subtitle: 'Daily site & shop assignments',
    keywords: 'allotment assign workers deployment site',
    path: '/workforce/allotment',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor'],
    icon: HardHat,
  },
  {
    id: 'nav-attendance',
    title: 'Attendance Manager',
    subtitle: 'Daily shifts, OT & muster roll',
    keywords: 'attendance muster overtime shift',
    path: '/workforce/attendance',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor', 'accountant', 'worker'],
    icon: HardHat,
  },
  {
    id: 'nav-payroll',
    title: 'Payroll & Salary',
    subtitle: 'Salary runs, loans & payslips',
    keywords: 'payroll salary wages payslip loans',
    path: '/payroll',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'worker'],
    icon: Banknote,
  },
  {
    id: 'nav-inventory',
    title: 'Materials & Inventory',
    subtitle: 'Stock items, requisitions & tools',
    keywords: 'materials inventory stock store tools requisitions transfers',
    path: '/inventory',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor', 'worker'],
    icon: Boxes,
  },
  {
    id: 'nav-vendors',
    title: 'Vendors & Subcontractors',
    subtitle: 'Vendor directory, orders & bills',
    keywords: 'vendors subcontractors suppliers orders payments',
    path: '/vendors',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'storekeeper'],
    icon: Truck,
  },
  {
    id: 'nav-expenses',
    title: 'Site Expenses & Finance',
    subtitle: 'Direct site costs, imprest & P&L',
    keywords: 'expenses finance imprest profitability p&l cash',
    path: '/expenses',
    roles: ['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor'],
    icon: Wallet,
  },
  {
    id: 'nav-services',
    title: 'Services, AMC & Warranty',
    subtitle: 'Service tickets, AMC & warranty claims',
    keywords: 'services amc warranty tickets maintenance',
    path: '/services',
    roles: ALL_ROLES,
    icon: Wrench,
  },
  {
    id: 'nav-admin',
    title: 'Settings & Administration',
    subtitle: 'Branches, users, audit & period lock',
    keywords: 'admin settings users branches permissions audit lock',
    path: '/admin',
    roles: ['owner_superadmin', 'superadmin', 'owner'],
    icon: Settings,
  },
];

const CATEGORY_BADGE_COLORS: Record<SearchResultItem['category'], string> = {
  Module: 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)]',
  Work: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  Customer: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
  Enquiry: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  Quotation: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
  Contract: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
  Invoice: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  Worker: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
  Material: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
  Vendor: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  Service: 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400',
};

export const GlobalSearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [storeTick, setStoreTick] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { role, branchId } = useAuth();

  const normalizedRole = normalizeUserRole(role);
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const canAccess = useCallback(
    (allowedRoles: string[]) => {
      if (isSuperAdmin) return true;
      return allowedRoles.includes(normalizedRole) || (role ? allowedRoles.includes(role.toLowerCase()) : false);
    },
    [isSuperAdmin, normalizedRole, role]
  );

  // Refresh index gently when stores emit changes while dropdown is open
  useEffect(() => {
    if (!isOpen && !mobileOpen) return;
    const bump = () => setStoreTick(t => t + 1);
    const unsubs = [
      worksService.subscribe(bump),
      billingService.subscribe(bump),
      workforceService.subscribe(bump),
      inventoryService.subscribe(bump),
      vendorService.subscribe(bump),
      servicesEngine.subscribe(bump),
    ];
    return () => {
      unsubs.forEach(u => u());
    };
  }, [isOpen, mobileOpen]);

  // Global keyboard shortcut: Ctrl+K or Cmd+K focuses navbar search
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        } else {
          desktopInputRef.current?.focus();
          setIsOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const matchesBranch = useCallback(
    (itemBranchId?: string) => {
      if (!branchId || branchId === 'ALL') return true;
      return !itemBranchId || itemBranchId === branchId;
    },
    [branchId]
  );

  const results = useMemo<SearchResultItem[]>(() => {
    // storeTick ensures memo recalculates on live store updates while open
    void storeTick;
    const q = query.trim().toLowerCase();
    const list: SearchResultItem[] = [];

    const authorizedRoutes = QUICK_ROUTES.filter(r => canAccess(r.roles));

    if (!q) {
      // Show top quick navigation modules when focused with an empty query
      return authorizedRoutes.slice(0, 6).map(r => ({
        id: r.id,
        category: 'Module',
        title: r.title,
        subtitle: r.subtitle,
        path: r.path,
        icon: r.icon,
      }));
    }

    // 1. Matching Modules / Pages
    for (const r of authorizedRoutes) {
      if (
        r.title.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q) ||
        r.keywords.includes(q)
      ) {
        list.push({
          id: r.id,
          category: 'Module',
          title: r.title,
          subtitle: r.subtitle,
          path: r.path,
          icon: r.icon,
        });
      }
    }

    // 2. Works & Projects
    if (canAccess(ALL_ROLES)) {
      for (const w of worksService.getWorks()) {
        if (!matchesBranch(w.branch_id)) continue;
        const custName = w.customer?.company_name || w.customer?.name || '';
        if (
          w.work_number.toLowerCase().includes(q) ||
          w.title.toLowerCase().includes(q) ||
          custName.toLowerCase().includes(q) ||
          w.industry_type.toLowerCase().includes(q)
        ) {
          list.push({
            id: `work-${w.id}`,
            category: 'Work',
            code: w.work_number,
            title: w.title,
            subtitle: custName ? `${custName} • ${w.status.replace('_', ' ')}` : w.industry_type,
            path: `/works/${w.id}`,
            icon: Briefcase,
          });
        }
      }
    }

    // 3. Customers & Enquiries
    if (canAccess(['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'customer'])) {
      for (const c of worksService.getCustomers()) {
        if (!matchesBranch(c.branch_id)) continue;
        if (
          c.customer_code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.company_name || '').toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.gstin || '').toLowerCase().includes(q)
        ) {
          list.push({
            id: `cust-${c.id}`,
            category: 'Customer',
            code: c.customer_code,
            title: c.company_name ? `${c.name} (${c.company_name})` : c.name,
            subtitle: c.phone || c.email || c.city || 'Customer Master',
            path: '/customers',
            icon: Users2,
          });
        }
      }

      for (const enq of worksService.getEnquiries()) {
        if (!matchesBranch(enq.branch_id)) continue;
        if (
          enq.enquiry_number.toLowerCase().includes(q) ||
          enq.customer_name.toLowerCase().includes(q) ||
          (enq.company_name || '').toLowerCase().includes(q) ||
          enq.phone.toLowerCase().includes(q)
        ) {
          list.push({
            id: `enq-${enq.id}`,
            category: 'Enquiry',
            code: enq.enquiry_number,
            title: enq.customer_name,
            subtitle: `${enq.project_location} • ${enq.status.replace('_', ' ')}`,
            path: '/customers',
            icon: Users2,
          });
        }
      }
    }

    // 4. Quotations & Contracts
    if (canAccess(['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'customer'])) {
      for (const qt of billingService.getQuotations()) {
        if (!matchesBranch(qt.branch_id)) continue;
        const custName = qt.customer?.company_name || qt.customer?.name || '';
        if (
          qt.quotation_number.toLowerCase().includes(q) ||
          (qt.work_title || '').toLowerCase().includes(q) ||
          custName.toLowerCase().includes(q)
        ) {
          list.push({
            id: `qt-${qt.id}`,
            category: 'Quotation',
            code: qt.quotation_number,
            title: qt.work_title || custName || qt.quotation_number,
            subtitle: custName ? `${custName} • ${qt.status}` : qt.status,
            path: '/quotations',
            icon: FileSpreadsheet,
          });
        }
      }

      for (const cnt of billingService.getContracts()) {
        if (!matchesBranch(cnt.branch_id)) continue;
        if (
          cnt.contract_number.toLowerCase().includes(q) ||
          cnt.title.toLowerCase().includes(q) ||
          (cnt.work_title || '').toLowerCase().includes(q)
        ) {
          list.push({
            id: `cnt-${cnt.id}`,
            category: 'Contract',
            code: cnt.contract_number,
            title: cnt.title,
            subtitle: cnt.work_title || cnt.status,
            path: '/contracts',
            icon: FileCheck,
          });
        }
      }
    }

    // 5. Invoices / RA Bills
    if (canAccess(['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'customer'])) {
      for (const inv of billingService.getInvoices()) {
        if (!matchesBranch(inv.branch_id)) continue;
        const custName = inv.customer?.company_name || inv.customer?.name || '';
        if (
          inv.invoice_number.toLowerCase().includes(q) ||
          (inv.work_title || '').toLowerCase().includes(q) ||
          custName.toLowerCase().includes(q)
        ) {
          list.push({
            id: `inv-${inv.id}`,
            category: 'Invoice',
            code: inv.invoice_number,
            title: inv.work_title || custName || inv.invoice_number,
            subtitle: `${custName ? `${custName} • ` : ''}${inv.status.replace('_', ' ')}`,
            path: '/billing',
            icon: Receipt,
          });
        }
      }
    }

    // 6. Workers
    if (canAccess(['owner_superadmin', 'superadmin', 'owner', 'manager', 'site_supervisor', 'accountant'])) {
      for (const wk of workforceService.getWorkers()) {
        if (!matchesBranch(wk.branch_id)) continue;
        if (
          wk.worker_code.toLowerCase().includes(q) ||
          wk.full_name.toLowerCase().includes(q) ||
          wk.phone.toLowerCase().includes(q) ||
          wk.trade.toLowerCase().includes(q)
        ) {
          list.push({
            id: `wk-${wk.id}`,
            category: 'Worker',
            code: wk.worker_code,
            title: wk.full_name,
            subtitle: `${wk.trade} • ${wk.phone}`,
            path: '/workforce/workers',
            icon: HardHat,
          });
        }
      }
    }

    // 7. Inventory Materials
    if (canAccess(['owner_superadmin', 'superadmin', 'owner', 'manager', 'storekeeper', 'site_supervisor', 'worker'])) {
      for (const item of inventoryService.getItems()) {
        if (!matchesBranch(item.branch_id)) continue;
        if (
          item.item_code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        ) {
          list.push({
            id: `inv-item-${item.id}`,
            category: 'Material',
            code: item.item_code,
            title: item.name,
            subtitle: `${item.category} • ${item.uom}`,
            path: '/inventory',
            icon: Boxes,
          });
        }
      }
    }

    // 8. Vendors & Subcontractors
    if (canAccess(['owner_superadmin', 'superadmin', 'owner', 'manager', 'accountant', 'site_supervisor', 'storekeeper'])) {
      for (const v of vendorService.getVendors()) {
        if (!matchesBranch(v.branch_id)) continue;
        if (
          v.vendor_code.toLowerCase().includes(q) ||
          v.name.toLowerCase().includes(q) ||
          (v.company_name || '').toLowerCase().includes(q) ||
          (v.trade || '').toLowerCase().includes(q) ||
          v.phone.toLowerCase().includes(q)
        ) {
          list.push({
            id: `vendor-${v.id}`,
            category: 'Vendor',
            code: v.vendor_code,
            title: v.company_name ? `${v.name} (${v.company_name})` : v.name,
            subtitle: v.trade || v.vendor_type,
            path: '/vendors',
            icon: Truck,
          });
        }
      }
    }

    // 9. Service Tickets
    if (canAccess(ALL_ROLES)) {
      for (const t of servicesEngine.getServiceTickets()) {
        if (!matchesBranch(t.branch_id)) continue;
        if (
          t.ticket_number.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.service_type.toLowerCase().includes(q) ||
          t.issue_description.toLowerCase().includes(q)
        ) {
          list.push({
            id: `svc-${t.id}`,
            category: 'Service',
            code: t.ticket_number,
            title: t.title || t.service_type,
            subtitle: `${t.service_type} • ${t.priority} • ${t.status}`,
            path: '/services',
            icon: Wrench,
          });
        }
      }
    }

    return list.slice(0, 12);
  }, [query, storeTick, canAccess, matchesBranch]);

  // Keep active highlight index within bounds
  useEffect(() => {
    setActiveIndex(0);
  }, [query, isOpen, mobileOpen]);

  const handleSelect = (item: SearchResultItem) => {
    setIsOpen(false);
    setMobileOpen(false);
    setQuery('');
    navigate(item.path);
  };

  const handleSearchTrigger = () => {
    if (results.length > 0 && (isOpen || mobileOpen) && query.trim()) {
      const chosen = results[activeIndex] || results[0];
      handleSelect(chosen);
      return;
    }
    desktopInputRef.current?.focus();
    setIsOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      setActiveIndex(prev => (results.length > 0 ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results.length > 0) {
        handleSelect(results[activeIndex] || results[0]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setMobileOpen(false);
      desktopInputRef.current?.blur();
    }
  };

  const renderResultsList = () => (
    <div className="overflow-hidden">
      <div className="px-3 py-2 border-b border-[var(--erp-border)] bg-[var(--erp-bg-elevated)] flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--erp-text-secondary)]">
          {query.trim() ? `Matches (${results.length})` : 'Quick Jump Modules'}
        </span>
        <span className="text-[10px] text-[var(--erp-text-secondary)] flex items-center gap-1">
          <CornerDownLeft className="w-3 h-3" />
          <span>Enter to open</span>
        </span>
      </div>

      {results.length === 0 ? (
        <div className="py-8 px-4 text-center">
          <Search className="w-6 h-6 text-[var(--erp-text-secondary)] mx-auto mb-2 opacity-60" />
          <p className="text-xs font-semibold text-[var(--erp-text-primary)]">
            No matching records found
          </p>
          <p className="text-[11px] text-[var(--erp-text-secondary)] mt-0.5">
            Try searching by work code, customer name, invoice, worker, or module.
          </p>
        </div>
      ) : (
        <div className="max-h-80 overflow-y-auto divide-y divide-[var(--erp-border)]">
          {results.map((item, idx) => {
            const Icon = item.icon;
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(item)}
                className={`w-full text-left px-3 py-2.5 flex items-center gap-3 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--erp-emerald-soft)]'
                    : 'hover:bg-[var(--erp-bg-elevated)]'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] flex items-center justify-center shrink-0 text-[var(--erp-emerald)]">
                  <Icon className="w-4 h-4" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                        CATEGORY_BADGE_COLORS[item.category]
                      }`}
                    >
                      {item.category}
                    </span>
                    {item.code && (
                      <span className="text-[10px] font-mono font-semibold text-[var(--erp-text-secondary)] shrink-0">
                        {item.code}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-[var(--erp-text-primary)] truncate">
                      {item.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--erp-text-secondary)] truncate mt-0.5">
                    {item.subtitle}
                  </p>
                </div>

                <ArrowRight
                  className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                    isActive
                      ? 'text-[var(--erp-emerald)] opacity-100'
                      : 'text-[var(--erp-text-secondary)] opacity-40'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Inline Search Bar + Clickable Search Button */}
      <div className="relative hidden md:block w-64 lg:w-80" ref={containerRef}>
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={handleSearchTrigger}
            title="Search ERP (Ctrl+K)"
            aria-label="Search ERP"
            className="absolute left-1.5 p-1.5 rounded-lg text-[var(--erp-text-secondary)] hover:text-[var(--erp-emerald)] hover:bg-[var(--erp-emerald-soft)] transition-colors cursor-pointer z-10"
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          <input
            ref={desktopInputRef}
            type="text"
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={e => {
              setQuery(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search works, customers, codes..."
            aria-label="Search works, customers, codes"
            className="w-full pl-9 pr-14 py-1.5 text-xs bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] rounded-xl focus:outline-none focus:border-[var(--erp-emerald)] focus:bg-[var(--erp-bg-card)] transition-all text-[var(--erp-text-primary)] placeholder:text-[var(--erp-text-secondary)]"
          />

          <div className="absolute right-2 flex items-center gap-1">
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  desktopInputRef.current?.focus();
                }}
                title="Clear search"
                aria-label="Clear search"
                className="p-1 rounded-md text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-card)] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[var(--erp-bg-card)] border border-[var(--erp-border)] text-[var(--erp-text-secondary)] pointer-events-none">
                Ctrl K
              </kbd>
            )}
          </div>
        </div>

        {isOpen && (
          <div className="absolute right-0 mt-2 w-96 bg-[var(--erp-bg-card)] rounded-2xl shadow-xl border border-[var(--erp-border)] z-50 animate-in fade-in zoom-in-95 duration-150">
            {renderResultsList()}
          </div>
        )}
      </div>

      {/* Mobile / Small Screen Search Button */}
      <button
        type="button"
        onClick={() => {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        }}
        title="Search ERP"
        aria-label="Search ERP"
        className="md:hidden p-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] active:scale-95 transition-all cursor-pointer"
      >
        <Search className="w-4 h-4" />
      </button>

      {/* Mobile Search Overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-start justify-center p-4 pt-20"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[var(--erp-bg-card)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-3 border-b border-[var(--erp-border)] flex items-center gap-2 bg-[var(--erp-bg-elevated)]">
              <Search className="w-4 h-4 text-[var(--erp-emerald)] shrink-0" />
              <input
                ref={mobileInputRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search works, customers, codes..."
                className="flex-1 bg-transparent text-sm text-[var(--erp-text-primary)] placeholder:text-[var(--erp-text-secondary)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    mobileInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="p-1 text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close search"
                className="px-2 py-1 text-xs font-medium text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] cursor-pointer"
              >
                Esc
              </button>
            </div>
            {renderResultsList()}
          </div>
        </div>
      )}
    </>
  );
};
