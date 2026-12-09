import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Layers,
  AlertTriangle,
  PackageX,
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  SlidersHorizontal,
  ArrowLeftRight,
  ClipboardList,
  Scale,
  BarChart3,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { isOwnerOrSuperadmin, normalizeUserRole } from '../../../types/auth';

interface NavTabItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  hideForWorker?: boolean;
}

const INVENTORY_TABS: NavTabItem[] = [
  { label: 'Inventory Overview', path: '/inventory', icon: LayoutDashboard, end: true },
  { label: 'Item Master', path: '/inventory/items', icon: Package },
  { label: 'Stock Availability', path: '/inventory/availability', icon: Layers },
  { label: 'Low Stock', path: '/inventory/low-stock', icon: AlertTriangle },
  { label: 'Out of Stock', path: '/inventory/out-of-stock', icon: PackageX },
  { label: 'Stock Inward & PO', path: '/inventory/inward', icon: ArrowDownToLine, hideForWorker: true },
  { label: 'Stock Outward', path: '/inventory/outward', icon: ArrowUpFromLine, hideForWorker: true },
  { label: 'Stock Ledger', path: '/inventory/ledger', icon: BookOpen, hideForWorker: true },
  { label: 'Stock Adjustments', path: '/inventory/adjustments', icon: SlidersHorizontal, hideForWorker: true },
  { label: 'Stock Transfers', path: '/inventory/transfers', icon: ArrowLeftRight, hideForWorker: true },
  { label: 'Material Requisitions', path: '/inventory/requisitions', icon: ClipboardList, hideForWorker: true },
  { label: 'Material Reconciliation', path: '/inventory/reconciliation', icon: Scale, hideForWorker: true },
  { label: 'Stock Reports', path: '/inventory/reports', icon: BarChart3, hideForWorker: true },
  { label: 'Tools Register', path: '/inventory/tools', icon: Wrench },
];

export const StockNavTabs: React.FC = () => {
  const { role } = useAuth();
  const norm = normalizeUserRole(role);
  const isWorkerOnly = norm === 'worker' && !isOwnerOrSuperadmin(role);

  const visibleTabs = isWorkerOnly
    ? INVENTORY_TABS.filter(t => !t.hideForWorker)
    : INVENTORY_TABS;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-2xs">
      <nav
        className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2"
        aria-label="Stock Management Navigation"
      >
        {visibleTabs.map(tab => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.path}
              to={tab.path}
              end={tab.end}
              className={({ isActive }) =>
                `inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border whitespace-nowrap transition-all duration-150 ${
                  isActive
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs font-semibold'
                    : 'bg-slate-50/80 text-slate-700 border-slate-200 hover:bg-emerald-50/60 hover:text-emerald-800 hover:border-emerald-300'
                }`
              }
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
