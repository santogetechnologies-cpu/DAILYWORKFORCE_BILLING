import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  HardHat,
  CalendarCheck,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  Briefcase,
  Building,
  Building2,
  Receipt,
  FileSpreadsheet,
  Boxes,
  Wallet,
  ShieldCheck,
  ClipboardList,
  Wrench,
  UserCheck,
  MapPin,
  Banknote,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole, normalizeUserRole } from '../../types/auth';

// Services
import { workforceService } from '../../services/workforceService';
import { worksService } from '../../services/worksService';
import { financeService } from '../../services/financeService';
import { billingService } from '../../services/billingService';
import { inventoryService } from '../../services/inventoryService';
import { branchService } from '../../services/branchService';
import { adminService } from '../../services/adminService';
import { measurementsService } from '../../services/measurementsService';

// ---------------------------------------------------------------------------
// Compact Local Presentation Primitives (Glasswindow Aesthetic)
// ---------------------------------------------------------------------------

interface KpiItem {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  badge?: string;
}

const KpiStrip: React.FC<{ items: KpiItem[] }> = ({ items }) => {
  const colsClass =
    items.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
      <div className={`grid ${colsClass} divide-y sm:divide-y-0 sm:divide-x divide-[var(--erp-border)]`}>
        {items.map((item) => (
          <div key={item.title} className="px-5 py-4 flex items-center gap-3.5 hover:bg-[var(--erp-elevated-hover)] transition-colors">
            <div className="w-10 h-10 rounded-full bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] flex items-center justify-center text-[var(--erp-emerald)] shrink-0">
              {item.icon}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[var(--erp-text-secondary)] truncate">{item.title}</p>
              <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                <span className="text-xl font-bold text-[var(--erp-text-primary)] tracking-tight">
                  {item.value}
                </span>
                {item.badge && (
                  <span className="text-[11px] font-semibold text-[var(--erp-emerald)] whitespace-nowrap">
                    {item.badge}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--erp-text-secondary)] truncate mt-0.5">{item.subtitle}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface CapsuleBarPoint {
  id: string;
  label: string;
  sublabel?: string;
  primaryPct: number;
  primaryText: string;
  secondaryText: string;
}

const AnalyticsCapsuleChart: React.FC<{
  title: string;
  primaryLegend: string;
  secondaryLegend: string;
  points: CapsuleBarPoint[];
  emptyMessage: string;
}> = ({ title, primaryLegend, secondaryLegend, points, emptyMessage }) => (
  <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] p-5">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
      <h2 className="text-sm font-semibold text-[var(--erp-text-primary)] tracking-tight">{title}</h2>
      <div className="flex items-center gap-4 text-[11px] text-[var(--erp-text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--erp-emerald-muted)] inline-block" />
          <span>{primaryLegend}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--erp-chart-track)] inline-block" />
          <span>{secondaryLegend}</span>
        </span>
      </div>
    </div>

    {points.length === 0 ? (
      <div className="h-44 flex items-center justify-center rounded-xl bg-[var(--erp-bg-elevated)] border border-dashed border-[var(--erp-border)] text-xs text-[var(--erp-text-secondary)]">
        {emptyMessage}
      </div>
    ) : (
      <div className="pt-2">
        <div className="h-44 flex items-end justify-between gap-3 sm:gap-5 px-2 border-b border-[var(--erp-border)] pb-3">
          {points.map((pt) => {
            const clamped = Math.max(8, Math.min(100, pt.primaryPct));
            return (
              <div
                key={pt.id}
                className="flex-1 flex flex-col items-center h-full justify-end group min-w-0"
                title={`${pt.label}: ${pt.primaryText} (${pt.secondaryText})`}
              >
                <div className="text-[10px] font-semibold text-[var(--erp-emerald)] mb-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                  {pt.primaryText}
                </div>
                <div className="w-full max-w-[38px] h-full bg-[var(--erp-chart-track)] rounded-t-lg rounded-b-sm flex items-end overflow-hidden">
                  <div
                    className="w-full bg-[var(--erp-emerald-muted)] group-hover:bg-[var(--erp-emerald)] rounded-t-lg transition-all duration-300"
                    style={{ height: `${clamped}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-start justify-between gap-3 sm:gap-5 px-2 pt-2.5">
          {points.map((pt) => (
            <div key={pt.id} className="flex-1 text-center min-w-0">
              <div className="text-[11px] font-medium text-[var(--erp-text-primary)] truncate">{pt.label}</div>
              {pt.sublabel && (
                <div className="text-[10px] text-[var(--erp-text-secondary)] truncate">{pt.sublabel}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

const StatusPill: React.FC<{ label: string; active?: boolean }> = ({ label, active = true }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
      active
        ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)]'
        : 'bg-[var(--erp-bg-elevated)] text-[var(--erp-text-secondary)] border border-[var(--erp-border)]'
    }`}
  >
    {label}
  </span>
);

export const DashboardView: React.FC = () => {
  const { role, branchName } = useAuth();
  const activeRole: UserRole = normalizeUserRole(role);

  // Global Data (Unchanged existing service calls & calculations)
  const today = new Date().toISOString().split('T')[0];
  const works = worksService.getWorks();
  const workers = workforceService.getWorkers();
  const todayAttendance = workforceService.getAttendance(today);
  const todayAllotments = workforceService.getAllotments(today);
  const profitabilities = financeService.getAllProjectProfitabilities();
  const invoices = billingService.getInvoices();
  const quotations = billingService.getQuotations();
  const items = inventoryService.getItems();
  const requisitions = inventoryService.getRequisitions();
  const tools = inventoryService.getTools();
  const branches = branchService.getBranches();

  // Common Aggregates (Unchanged)
  const activeWorkers = workers.filter(w => w.status === 'active').length;
  const presentCount = todayAttendance.filter(
    a => a.status === 'present' || a.status === 'half_day'
  ).length;

  const totalContractValue = works.reduce(
    (sum, w) => sum + (w.contract_value + (w.approved_variations_value || 0)),
    0
  );
  const totalEarnedRevenue = profitabilities.reduce((s, p) => s + p.earned_revenue, 0);
  const totalDirectCosts = profitabilities.reduce((s, p) => s + p.total_direct_costs, 0);
  const totalGrossProfit = totalEarnedRevenue - totalDirectCosts;
  const grossMargin = totalEarnedRevenue > 0 ? Math.round((totalGrossProfit / totalEarnedRevenue) * 100) : 0;

  // Total Billed, Retention, Pending Collection & Unbilled Work (PDF 11.1)
  const totalInvoiced = invoices.reduce((s, i) => s + (i.net_payable || 0), 0);
  const totalRetention = invoices.reduce((s, i) => s + (i.retention_deducted || 0), 0);
  const activeWorksCount = works.filter(w =>
    ['in_progress', 'planning', 'approved', 'inspection'].includes(w.status)
  ).length;
  const pendingCollection = invoices.reduce(
    (s, i) => s + Math.max(0, Number(i.balance_due ?? (i.net_payable - (i.amount_paid || 0)))),
    0
  );
  const unbilledWork = Math.max(0, totalEarnedRevenue - totalInvoiced);

  // Pending Approvals & Alerts for Owner Dashboard (PDF 11.4)
  const pendingQuotesCount = quotations.filter(
    q => q.status === 'pending_approval' || q.discount_approval_status === 'pending_approval'
  ).length;
  const pendingVariationsCount = measurementsService
    .getVariations()
    .filter(v => v.status === 'submitted').length;
  const pendingReqsCount = requisitions.filter(r => r.status === 'pending').length;
  const pendingAdjustmentsCount = inventoryService
    .getStockAdjustments()
    .filter(a => a.status === 'pending_approval').length;
  const pendingPOsCount = inventoryService
    .getPurchaseOrders()
    .filter(po => po.status === 'pending_approval').length;
  const unreadAlerts = adminService.getSystemNotifications().unreadCount;

  // Chart data derived directly from live existing works / invoices
  const worksChartPoints: CapsuleBarPoint[] = works.slice(0, 7).map(w => ({
    id: w.id,
    label: w.work_number,
    sublabel: w.title,
    primaryPct: w.progress_percentage || 0,
    primaryText: `${w.progress_percentage || 0}%`,
    secondaryText: `₹${(w.contract_value + (w.approved_variations_value || 0)).toLocaleString('en-IN')}`,
  }));

  const invoiceChartPoints: CapsuleBarPoint[] = invoices.slice(0, 7).map(inv => {
    const net = inv.net_payable || 0;
    const maxInv = Math.max(...invoices.slice(0, 7).map(i => i.net_payable || 0), 1);
    return {
      id: inv.id,
      label: inv.invoice_number,
      sublabel: inv.customer?.company_name || inv.customer?.name || 'Client',
      primaryPct: Math.round((net / maxInv) * 100),
      primaryText: `₹${(net / 1000).toFixed(0)}k`,
      secondaryText: inv.status || 'Active',
    };
  });

  return (
    <div className="space-y-5">
      {/* ========================================================================= */}
      {/* 1. OWNER / SUPERADMIN DASHBOARD                                           */}
      {/* ========================================================================= */}
      {activeRole === 'owner_superadmin' && (
        <div className="space-y-5 animate-in fade-in duration-300">
          {/* Compact Enterprise Header Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)]">
                  Owner &amp; Superadmin
                </span>
                <span className="text-xs text-[var(--erp-text-secondary)]">• {branchName}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--erp-text-primary)] tracking-tight">
                Enterprise Operations, Governance &amp; P&amp;L
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <NavLink
                to="/finance/profitability"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-emerald)] hover:bg-[var(--erp-emerald-deep)] text-white text-xs font-semibold transition-colors shadow-2xs"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Site Profitability</span>
              </NavLink>
              <NavLink
                to="/admin?tab=reports"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-primary)] text-xs font-semibold transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--erp-emerald)]" />
                <span>Reports &amp; Controls</span>
              </NavLink>
            </div>
          </div>

          {/* PDF Section 11.1 Owner Dashboard KPI Strip */}
          <KpiStrip
            items={[
              {
                title: 'Active Works',
                value: activeWorksCount,
                badge: `${works.length} total`,
                subtitle: `${works.length} work records in ${branchName}`,
                icon: <Briefcase className="w-4 h-4" />,
              },
              {
                title: 'Workers Present',
                value: `${presentCount} / ${activeWorkers}`,
                subtitle: `${todayAllotments.length} allotted today`,
                icon: <HardHat className="w-4 h-4" />,
              },
              {
                title: 'Pending Collection',
                value: `₹${(pendingCollection / 100000).toFixed(2)}L`,
                subtitle: `${invoices.filter(i => (i.balance_due ?? i.net_payable - (i.amount_paid || 0)) > 0).length} open invoices`,
                icon: <Receipt className="w-4 h-4" />,
              },
              {
                title: 'Unbilled Work',
                value: `₹${(unbilledWork / 100000).toFixed(2)}L`,
                badge: `+${grossMargin}% margin`,
                subtitle: `Gross profit ₹${(totalGrossProfit / 100000).toFixed(2)}L`,
                icon: <TrendingUp className="w-4 h-4" />,
              },
            ]}
          />

          {/* Main Dashboard 12-Col Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left 8 Cols: Analytics + Projects Table */}
            <div className="lg:col-span-8 space-y-5">
              <AnalyticsCapsuleChart
                title="Project Execution Progress"
                primaryLegend="Completion %"
                secondaryLegend="Contract Scope"
                points={worksChartPoints}
                emptyMessage="No active work orders recorded for this branch yet."
              />

              <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building className="w-4 h-4 text-[var(--erp-emerald)]" />
                    <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Live Projects Performance</h2>
                  </div>
                  <NavLink
                    to="/works"
                    className="text-xs font-semibold text-[var(--erp-emerald)] hover:text-[var(--erp-emerald-deep)] inline-flex items-center gap-1"
                  >
                    <span>View All Works</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </NavLink>
                </div>

                {works.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--erp-text-secondary)]">
                    No work records found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[var(--erp-border)] text-[11px] font-medium text-[var(--erp-text-secondary)]">
                          <th className="py-3 px-5">Project &amp; Client</th>
                          <th className="py-3 px-4">Code</th>
                          <th className="py-3 px-4 text-right">Contract Value</th>
                          <th className="py-3 px-5 text-right">Completion</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--erp-border)]">
                        {works.slice(0, 5).map(w => (
                          <tr key={w.id} className="hover:bg-[var(--erp-elevated-hover)] transition-colors">
                            <td className="py-3 px-5">
                              <NavLink
                                to={`/works/${w.id}`}
                                className="font-semibold text-[var(--erp-text-primary)] hover:text-[var(--erp-emerald)] block"
                              >
                                {w.title}
                              </NavLink>
                              <span className="text-[11px] text-[var(--erp-text-secondary)]">
                                {w.customer?.company_name || w.customer?.name || 'Client Account'}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-[var(--erp-text-secondary)]">
                              {w.work_number}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-[var(--erp-text-primary)]">
                              ₹{(w.contract_value + (w.approved_variations_value || 0)).toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-5 text-right">
                              <div className="inline-flex items-center gap-2 justify-end">
                                <div className="w-16 h-1.5 bg-[var(--erp-border)] rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[var(--erp-emerald-muted)] rounded-full"
                                    style={{ width: `${w.progress_percentage}%` }}
                                  />
                                </div>
                                <span className="font-mono font-semibold text-[var(--erp-text-primary)] w-8 text-right">
                                  {w.progress_percentage}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 Cols: Branches & Financial Summary */}
            <div className="lg:col-span-4 space-y-5">
              <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[var(--erp-emerald)]" />
                    <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Branch Locations</h2>
                  </div>
                  <NavLink to="/admin" className="text-xs font-semibold text-[var(--erp-emerald)] hover:text-[var(--erp-emerald-deep)]">
                    Manage
                  </NavLink>
                </div>
                <div className="p-3 space-y-2.5">
                  {branches.map(b => (
                    <div
                      key={b.id}
                      className="p-3 rounded-xl bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-[var(--erp-text-primary)] flex items-center gap-1.5">
                          <span className="truncate">{b.name}</span>
                          <span className="font-mono text-[10px] bg-[var(--erp-bg-card)] border border-[var(--erp-border)] px-1.5 py-0.2 rounded text-[var(--erp-text-secondary)]">
                            {b.code}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--erp-text-secondary)] mt-0.5 truncate">
                          {b.city || 'Headquarters'}
                          {b.state ? `, ${b.state}` : ''}
                        </div>
                      </div>
                      <StatusPill label={b.is_active ? 'Active' : 'Inactive'} active={b.is_active} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Approvals &amp; Alerts</h2>
                  <NavLink to="/admin?tab=notifications" className="text-xs font-semibold text-[var(--erp-emerald)] hover:underline">
                    View Alerts
                  </NavLink>
                </div>
                <div className="space-y-2 text-xs pt-1">
                  <NavLink to="/quotations" className="flex items-center justify-between py-1 border-b border-[var(--erp-border)] hover:text-[var(--erp-emerald)]">
                    <span className="text-[var(--erp-text-secondary)]">Pending Quotations / Discounts</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">{pendingQuotesCount}</span>
                  </NavLink>
                  <NavLink to="/variations" className="flex items-center justify-between py-1 border-b border-[var(--erp-border)] hover:text-[var(--erp-emerald)]">
                    <span className="text-[var(--erp-text-secondary)]">Pending Extra Work Variations</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">{pendingVariationsCount}</span>
                  </NavLink>
                  <NavLink to="/inventory/requisitions" className="flex items-center justify-between py-1 border-b border-[var(--erp-border)] hover:text-[var(--erp-emerald)]">
                    <span className="text-[var(--erp-text-secondary)]">Material Requisitions / POs</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">{pendingReqsCount + pendingPOsCount}</span>
                  </NavLink>
                  <NavLink to="/inventory/adjustments" className="flex items-center justify-between py-1 border-b border-[var(--erp-border)] hover:text-[var(--erp-emerald)]">
                    <span className="text-[var(--erp-text-secondary)]">Stock Adjustments Approval</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">{pendingAdjustmentsCount}</span>
                  </NavLink>
                  <NavLink to="/admin?tab=notifications" className="flex items-center justify-between py-1">
                    <span className="text-[var(--erp-text-secondary)]">Unread Leakage Alerts</span>
                    <span className="font-mono font-semibold text-rose-600">{unreadAlerts}</span>
                  </NavLink>
                </div>
              </div>

              <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Site Profitability &amp; Ledger</h2>
                <div className="space-y-2.5 text-xs pt-1">
                  <div className="flex items-center justify-between py-1 border-b border-[var(--erp-border)]">
                    <span className="text-[var(--erp-text-secondary)]">Earned Revenue</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">
                      ₹{(totalEarnedRevenue / 100000).toFixed(2)}L
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-[var(--erp-border)]">
                    <span className="text-[var(--erp-text-secondary)]">Total Billed Invoices</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">
                      ₹{(totalInvoiced / 100000).toFixed(2)}L
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-[var(--erp-border)]">
                    <span className="text-[var(--erp-text-secondary)]">Retention Withheld</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">
                      ₹{(totalRetention / 100000).toFixed(2)}L
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-[var(--erp-text-secondary)]">Direct Project Costs</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">
                      ₹{(totalDirectCosts / 100000).toFixed(2)}L
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. MANAGER DASHBOARD                                                      */}
      {/* ========================================================================= */}
      {activeRole === 'manager' && (
        <div className="space-y-5 animate-in fade-in duration-300">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] mb-1">
                Operations &amp; Project Delivery
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--erp-text-primary)] tracking-tight">
                Work Orders, Contracts &amp; Client Pipeline
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <NavLink
                to="/works"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-emerald)] hover:bg-[var(--erp-emerald-deep)] text-white text-xs font-semibold transition-colors shadow-2xs"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Works Register</span>
              </NavLink>
              <NavLink
                to="/quotations/new"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-primary)] text-xs font-semibold transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--erp-emerald)]" />
                <span>Build Quotation</span>
              </NavLink>
              <NavLink
                to="/billing/new"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-primary)] text-xs font-semibold transition-colors"
              >
                <Receipt className="w-3.5 h-3.5 text-[var(--erp-emerald)]" />
                <span>Create RA Bill</span>
              </NavLink>
            </div>
          </div>

          <KpiStrip
            items={[
              {
                title: 'Active Work Orders',
                value: works.length,
                subtitle: 'Projects under management',
                icon: <Briefcase className="w-4 h-4" />,
              },
              {
                title: 'Quotations in Pipeline',
                value: quotations.length,
                subtitle: 'Pending and active quotes',
                icon: <FileSpreadsheet className="w-4 h-4" />,
              },
              {
                title: 'Workers Present Today',
                value: presentCount,
                subtitle: `Out of ${activeWorkers} active personnel`,
                icon: <HardHat className="w-4 h-4" />,
              },
              {
                title: 'Contract Value Managed',
                value: `₹${(totalContractValue / 100000).toFixed(1)}L`,
                subtitle: 'Across approved contracts',
                icon: <TrendingUp className="w-4 h-4" />,
              },
            ]}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 space-y-5">
              <AnalyticsCapsuleChart
                title="Active Works Progress"
                primaryLegend="Completion %"
                secondaryLegend="Contract Target"
                points={worksChartPoints}
                emptyMessage="No active work orders recorded yet."
              />

              <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Active Works Register</h2>
                  <NavLink to="/works" className="text-xs font-semibold text-[var(--erp-emerald)] hover:text-[var(--erp-emerald-deep)]">
                    View All
                  </NavLink>
                </div>
                <div className="divide-y divide-[var(--erp-border)] text-xs">
                  {works.length === 0 ? (
                    <div className="p-8 text-center text-[var(--erp-text-secondary)]">No active works available.</div>
                  ) : (
                    works.map(w => (
                      <div key={w.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-[var(--erp-elevated-hover)] transition-colors">
                        <div>
                          <div className="font-semibold text-[var(--erp-text-primary)]">{w.title}</div>
                          <div className="text-[11px] text-[var(--erp-text-secondary)] font-mono">
                            {w.work_number} • {w.customer?.company_name || w.customer?.name || 'Commercial Client'}
                          </div>
                        </div>
                        <div className="w-28 text-right">
                          <span className="font-semibold text-[var(--erp-text-primary)]">{w.progress_percentage}% Done</span>
                          <div className="w-full h-1.5 bg-[var(--erp-border)] rounded-full mt-1 overflow-hidden">
                            <div className="h-full bg-[var(--erp-emerald-muted)] rounded-full" style={{ width: `${w.progress_percentage}%` }} />
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Recent Quotations</h2>
                  <NavLink to="/quotations" className="text-xs font-semibold text-[var(--erp-emerald)] hover:text-[var(--erp-emerald-deep)]">
                    View All
                  </NavLink>
                </div>
                <div className="p-3 space-y-2.5">
                  {quotations.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[var(--erp-text-secondary)]">No quotations found.</div>
                  ) : (
                    quotations.slice(0, 4).map(q => (
                      <div key={q.id} className="p-3 rounded-xl bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--erp-text-primary)] truncate">{q.title}</div>
                          <div className="text-[11px] text-[var(--erp-text-secondary)] font-mono mt-0.5">{q.quotation_number}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-semibold text-[var(--erp-text-primary)]">
                            ₹{(q.grand_total || 0).toLocaleString('en-IN')}
                          </div>
                          <StatusPill label={q.status} active={q.status === 'approved' || q.status === 'converted_to_contract'} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. SITE SUPERVISOR DASHBOARD                                              */}
      {/* ========================================================================= */}
      {activeRole === 'site_supervisor' && (
        <div className="space-y-5 animate-in fade-in duration-300">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] mb-1">
                Field Operations &amp; Site Execution
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--erp-text-primary)] tracking-tight">
                Daily Workforce Allotment &amp; Site Punch List
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <NavLink
                to="/workforce/allotment"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-emerald)] hover:bg-[var(--erp-emerald-deep)] text-white text-xs font-semibold transition-colors shadow-2xs"
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>Daily Allotment</span>
              </NavLink>
              <NavLink
                to="/workforce/attendance"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-primary)] text-xs font-semibold transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--erp-emerald)]" />
                <span>Site Attendance</span>
              </NavLink>
              <NavLink
                to="/inventory/requisitions"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-primary)] text-xs font-semibold transition-colors"
              >
                <ClipboardList className="w-3.5 h-3.5 text-[var(--erp-emerald)]" />
                <span>Raise Requisition</span>
              </NavLink>
            </div>
          </div>

          <KpiStrip
            items={[
              {
                title: 'Site Workers Today',
                value: presentCount,
                subtitle: 'Present on active sites',
                icon: <HardHat className="w-4 h-4" />,
              },
              {
                title: 'Daily Allotments',
                value: todayAllotments.length,
                subtitle: 'Shift deployments today',
                icon: <CalendarCheck className="w-4 h-4" />,
              },
              {
                title: 'Material Requisitions',
                value: requisitions.length,
                subtitle: 'Active site requisitions',
                icon: <ClipboardList className="w-4 h-4" />,
              },
              {
                title: 'Active Site Locations',
                value: works.length,
                subtitle: 'Customer sites under work',
                icon: <MapPin className="w-4 h-4" />,
              },
            ]}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Today&apos;s Worker Allotments</h2>
                <NavLink to="/workforce/allotment" className="text-xs font-semibold text-[var(--erp-emerald)] hover:text-[var(--erp-emerald-deep)]">
                  Manage Allotment
                </NavLink>
              </div>
              <div className="divide-y divide-[var(--erp-border)] text-xs">
                {todayAllotments.length === 0 ? (
                  <div className="p-8 text-center text-[var(--erp-text-secondary)]">
                    No worker allotments recorded for today yet.
                  </div>
                ) : (
                  todayAllotments.slice(0, 5).map(a => (
                    <div key={a.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-[var(--erp-elevated-hover)]">
                      <div>
                        <div className="font-semibold text-[var(--erp-text-primary)]">{a.worker?.full_name || 'Worker Operative'}</div>
                        <div className="text-[11px] text-[var(--erp-text-secondary)]">{a.destination} • {a.site_location_name || 'Main Job Site'}</div>
                      </div>
                      <StatusPill label="Allotted" active />
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Active Site Locations</h2>
                <NavLink to="/works" className="text-xs font-semibold text-[var(--erp-emerald)] hover:text-[var(--erp-emerald-deep)]">
                  View Works
                </NavLink>
              </div>
              <div className="divide-y divide-[var(--erp-border)] text-xs">
                {works.slice(0, 5).map(w => (
                  <div key={w.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-[var(--erp-elevated-hover)]">
                    <div>
                      <div className="font-semibold text-[var(--erp-text-primary)]">{w.title}</div>
                      <div className="text-[11px] text-[var(--erp-text-secondary)]">{w.site_location || 'Customer Site'}</div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[var(--erp-emerald)]">{w.progress_percentage}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. ACCOUNTANT DASHBOARD                                                   */}
      {/* ========================================================================= */}
      {activeRole === 'accountant' && (
        <div className="space-y-5 animate-in fade-in duration-300">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] mb-1">
                Finance, Ledger &amp; RA Billing
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--erp-text-primary)] tracking-tight">
                Billing Registers, Retention &amp; Payroll Balances
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <NavLink
                to="/billing"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-emerald)] hover:bg-[var(--erp-emerald-deep)] text-white text-xs font-semibold transition-colors shadow-2xs"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Invoices Register</span>
              </NavLink>
              <NavLink
                to="/payroll"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-primary)] text-xs font-semibold transition-colors"
              >
                <Banknote className="w-3.5 h-3.5 text-[var(--erp-emerald)]" />
                <span>Payroll Runs</span>
              </NavLink>
              <NavLink
                to="/expenses/imprest"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-primary)] text-xs font-semibold transition-colors"
              >
                <Wallet className="w-3.5 h-3.5 text-[var(--erp-emerald)]" />
                <span>Supervisor Imprest</span>
              </NavLink>
            </div>
          </div>

          <KpiStrip
            items={[
              {
                title: 'Total Billed Invoices',
                value: `₹${(totalInvoiced / 100000).toFixed(2)}L`,
                subtitle: `${invoices.length} invoices generated`,
                icon: <Receipt className="w-4 h-4" />,
              },
              {
                title: 'Retention Withheld',
                value: `₹${(totalRetention / 100000).toFixed(2)}L`,
                subtitle: 'Client security deductions',
                icon: <ShieldCheck className="w-4 h-4" />,
              },
              {
                title: 'Active Work Contracts',
                value: works.length,
                subtitle: 'Portfolio under billing',
                icon: <Briefcase className="w-4 h-4" />,
              },
              {
                title: 'Operating Gross Margin',
                value: `${grossMargin}%`,
                subtitle: 'Financial return rate',
                icon: <TrendingUp className="w-4 h-4" />,
              },
            ]}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 space-y-5">
              <AnalyticsCapsuleChart
                title="Recent Invoice Billing Distribution"
                primaryLegend="Net Payable"
                secondaryLegend="Relative Scale"
                points={invoiceChartPoints}
                emptyMessage="No billing invoices recorded yet."
              />

              <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Recent RA Billing Invoices</h2>
                  <NavLink to="/billing" className="text-xs font-semibold text-[var(--erp-emerald)] hover:text-[var(--erp-emerald-deep)]">
                    View All Bills
                  </NavLink>
                </div>
                <div className="divide-y divide-[var(--erp-border)] text-xs">
                  {invoices.length === 0 ? (
                    <div className="p-8 text-center text-[var(--erp-text-secondary)]">
                      No billing invoices recorded yet.
                    </div>
                  ) : (
                    invoices.slice(0, 5).map(inv => (
                      <div key={inv.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-[var(--erp-elevated-hover)]">
                        <div>
                          <div className="font-semibold text-[var(--erp-text-primary)]">{inv.invoice_number}</div>
                          <div className="text-[11px] text-[var(--erp-text-secondary)]">{inv.customer?.company_name || inv.customer?.name || 'Client Account'}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-[var(--erp-text-primary)]">₹{(inv.net_payable || 0).toLocaleString('en-IN')}</div>
                          <StatusPill label={inv.status || 'Active'} active />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Contract Financial Summary</h2>
                <div className="space-y-2.5 text-xs pt-1">
                  <div className="flex items-center justify-between py-1 border-b border-[var(--erp-border)]">
                    <span className="text-[var(--erp-text-secondary)]">Contract Portfolio</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">₹{(totalContractValue / 100000).toFixed(2)}L</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-[var(--erp-border)]">
                    <span className="text-[var(--erp-text-secondary)]">Earned Revenue</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">₹{(totalEarnedRevenue / 100000).toFixed(2)}L</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-[var(--erp-border)]">
                    <span className="text-[var(--erp-text-secondary)]">Direct Costs</span>
                    <span className="font-mono font-semibold text-[var(--erp-text-primary)]">₹{(totalDirectCosts / 100000).toFixed(2)}L</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-[var(--erp-text-secondary)]">Gross Profit</span>
                    <span className="font-mono font-semibold text-[var(--erp-emerald)]">₹{(totalGrossProfit / 100000).toFixed(2)}L</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. STOREKEEPER DASHBOARD                                                  */}
      {/* ========================================================================= */}
      {activeRole === 'storekeeper' && (
        <div className="space-y-5 animate-in fade-in duration-300">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] mb-1">
                Warehouse &amp; Stock Logistics
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--erp-text-primary)] tracking-tight">
                Materials Catalogue, Dispatches &amp; Equipment
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <NavLink
                to="/inventory"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-emerald)] hover:bg-[var(--erp-emerald-deep)] text-white text-xs font-semibold transition-colors shadow-2xs"
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>Stock Balances</span>
              </NavLink>
              <NavLink
                to="/inventory/requisitions"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-primary)] text-xs font-semibold transition-colors"
              >
                <ClipboardList className="w-3.5 h-3.5 text-[var(--erp-emerald)]" />
                <span>Site Requisitions</span>
              </NavLink>
              <NavLink
                to="/inventory/tools"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-primary)] text-xs font-semibold transition-colors"
              >
                <Wrench className="w-3.5 h-3.5 text-[var(--erp-emerald)]" />
                <span>Tools Register</span>
              </NavLink>
            </div>
          </div>

          <KpiStrip
            items={[
              {
                title: 'Catalogue SKUs',
                value: items.length,
                subtitle: 'Active inventory materials',
                icon: <Boxes className="w-4 h-4" />,
              },
              {
                title: 'Pending Requisitions',
                value: requisitions.length,
                subtitle: 'Awaiting fulfillment',
                icon: <ClipboardList className="w-4 h-4" />,
              },
              {
                title: 'Equipment & Tools',
                value: tools.length,
                subtitle: 'Registered tools in fleet',
                icon: <Wrench className="w-4 h-4" />,
              },
              {
                title: 'Active Works',
                value: works.length,
                subtitle: 'Receiving destination sites',
                icon: <Briefcase className="w-4 h-4" />,
              },
            ]}
          />

          <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Site Material Requisitions</h2>
              <NavLink to="/inventory/requisitions" className="text-xs font-semibold text-[var(--erp-emerald)] hover:text-[var(--erp-emerald-deep)]">
                Process Dispatches
              </NavLink>
            </div>
            <div className="divide-y divide-[var(--erp-border)] text-xs">
              {requisitions.length === 0 ? (
                <div className="p-8 text-center text-[var(--erp-text-secondary)]">
                  No active material requisitions pending.
                </div>
              ) : (
                requisitions.slice(0, 5).map(req => (
                  <div key={req.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-[var(--erp-elevated-hover)]">
                    <div>
                      <div className="font-semibold text-[var(--erp-text-primary)]">{req.requisition_number}</div>
                      <div className="text-[11px] text-[var(--erp-text-secondary)]">Required by: {req.required_by_date || 'Urgent'}</div>
                    </div>
                    <StatusPill label={req.status || 'Pending'} active={req.status === 'approved'} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. EMPLOYEE / WORKER DASHBOARD                                            */}
      {/* ========================================================================= */}
      {activeRole === 'worker' && (
        <div className="space-y-5 animate-in fade-in duration-300">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] mb-1">
              Worker Self-Service Portal
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--erp-text-primary)] tracking-tight">
              Daily Shift Schedule &amp; Attendance Record
            </h1>
          </div>

          <KpiStrip
            items={[
              {
                title: "Today's Shift",
                value: 'Site Deployed',
                subtitle: 'General Day Shift (8h)',
                icon: <CalendarCheck className="w-4 h-4" />,
              },
              {
                title: 'Attendance Status',
                value: 'Present',
                subtitle: 'Punched by site supervisor',
                icon: <CheckCircle2 className="w-4 h-4" />,
              },
              {
                title: 'Monthly Days Present',
                value: '22 Days',
                subtitle: 'Current payroll period',
                icon: <UserCheck className="w-4 h-4" />,
              },
              {
                title: 'Advance Balance',
                value: '₹0.00',
                subtitle: 'No outstanding deductions',
                icon: <Banknote className="w-4 h-4" />,
              },
            ]}
          />

          <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--erp-border)]">
              <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">Today&apos;s Duty Details</h2>
            </div>
            <div className="p-5">
              <div className="p-4 rounded-xl bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--erp-text-secondary)]">Assigned Project:</span>
                  <span className="font-semibold text-[var(--erp-text-primary)]">Commercial Electrical &amp; HVAC Installation</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--erp-text-secondary)]">Site Location:</span>
                  <span className="font-semibold text-[var(--erp-text-primary)]">Tech Park Campus, Phase 2</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--erp-text-secondary)]">Supervisor in Charge:</span>
                  <span className="font-semibold text-[var(--erp-text-primary)]">Site Field Supervisor (Grade A)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--erp-text-secondary)]">Assigned Transport / Van:</span>
                  <span className="font-semibold text-[var(--erp-text-primary)]">Route Van #04 (Morning 7:30 AM)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. CUSTOMER (CLIENT) DASHBOARD                                            */}
      {/* ========================================================================= */}
      {activeRole === 'customer' && (
        <div className="space-y-5 animate-in fade-in duration-300">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] mb-1">
              Client Project &amp; Milestone Tracking
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--erp-text-primary)] tracking-tight">
              Project Progress, Contract Milestones &amp; Variations
            </h1>
          </div>

          <KpiStrip
            items={[
              {
                title: 'Contracted Projects',
                value: works.length,
                subtitle: 'Active client work orders',
                icon: <Briefcase className="w-4 h-4" />,
              },
              {
                title: 'Overall Completion',
                value: '68%',
                subtitle: 'Average across all stages',
                icon: <TrendingUp className="w-4 h-4" />,
              },
              {
                title: 'Billed RA Invoices',
                value: invoices.length,
                subtitle: 'Approved progress bills',
                icon: <Receipt className="w-4 h-4" />,
              },
            ]}
          />

          <div className="bg-[var(--erp-bg-card)] rounded-2xl border border-[var(--erp-border)] shadow-[0_1px_3px_rgba(22,74,63,0.03)] overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--erp-border)]">
              <h2 className="text-sm font-semibold text-[var(--erp-text-primary)]">My Projects &amp; Milestones</h2>
            </div>
            <div className="divide-y divide-[var(--erp-border)] text-xs">
              {works.map(w => (
                <div key={w.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-[var(--erp-elevated-hover)]">
                  <div>
                    <div className="font-semibold text-[var(--erp-text-primary)] text-sm">{w.title}</div>
                    <div className="text-[11px] text-[var(--erp-text-secondary)] mt-0.5">{w.site_location || 'Customer Site'} • Ref: {w.work_number}</div>
                  </div>
                  <div className="w-36 text-right">
                    <span className="font-semibold text-[var(--erp-emerald)]">{w.progress_percentage}% Completed</span>
                    <div className="w-full h-1.5 bg-[var(--erp-border)] rounded-full mt-1 overflow-hidden">
                      <div className="h-full bg-[var(--erp-emerald-muted)] rounded-full" style={{ width: `${w.progress_percentage}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
