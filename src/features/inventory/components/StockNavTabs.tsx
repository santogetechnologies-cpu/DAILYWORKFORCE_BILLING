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
    <div className="bg-white border border-slate-200 rounded-xl p-1.5 shadow-2xs overflow-x-auto">
      <nav className="flex items-center gap-1 min-w-max" aria-label="Stock Management Navigation">
        {visibleTabs.map(tab => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.path}
              to={tab.path}
              end={tab.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-emerald-700 text-white shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`
              }
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
