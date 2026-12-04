import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  DollarSign,
  Building,
  CheckCircle2,
  ShieldCheck,
  Scale,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { financeService } from '../../services/financeService';
import { ProjectProfitability, GLEntry } from '../../types/finance';

export const SiteProfitabilityView: React.FC = () => {
  const [profitabilities, setProfitabilities] = useState<ProjectProfitability[]>([]);
  const [glEntries, setGlEntries] = useState<GLEntry[]>([]);
  const [activeTab, setActiveTab] = useState<'pnl' | 'gl'>('pnl');

  const loadData = () => {
    const list = financeService.getAllProjectProfitabilities();
    const entries = financeService.getGLEntries();
    setProfitabilities(list);
    setGlEntries(entries);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Aggregates
  const totalEarnedRevenue = profitabilities.reduce((s, p) => s + p.earned_revenue, 0);
  const totalInvoicedRevenue = profitabilities.reduce((s, p) => s + p.invoiced_revenue, 0);
  const totalCollectedRevenue = profitabilities.reduce((s, p) => s + p.collected_revenue, 0);
  const totalDirectCosts = profitabilities.reduce((s, p) => s + p.total_direct_costs, 0);
  const totalGrossProfit = totalEarnedRevenue - totalDirectCosts;
  const portfolioMargin =
    totalEarnedRevenue > 0
      ? Math.round((totalGrossProfit / totalEarnedRevenue) * 100)
      : 0;

  // GL Balance check
  const totalDebits = glEntries.reduce((s, g) => s + g.debit_amount, 0);
  const totalCredits = glEntries.reduce((s, g) => s + g.credit_amount, 0);
  const isGLBalanced = Math.abs(totalDebits - totalCredits) < 0.01;

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Real-Time Project Profitability & Financial P&L
            </h1>
            <Badge variant="success">Module 10.3 Core P&L</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Enterprise financial reconciliation strictly separating Invoiced, Collected and Earned Revenue with balanced double-entry GL postings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('pnl')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'pnl'
                ? 'bg-navy-850 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Project P&L View
          </button>
          <button
            onClick={() => setActiveTab('gl')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'gl'
                ? 'bg-navy-850 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Double-Entry Ledger Audit
          </button>
        </div>
      </div>

      {/* Critical Architecture Principle Card */}
      <div className="p-4 rounded-xl bg-slate-900 text-white flex items-start gap-3 shadow-sm">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs">
          <p className="font-bold text-sm text-white">
            Core Financial Rule: Three Distinct Revenue Classes
          </p>
          <p className="text-slate-300 leading-relaxed">
            The ERP never treats Invoiced, Collected and Earned Revenue as identical:
            <span className="block mt-1">
              • <strong className="text-emerald-400">Earned Revenue (₹{totalEarnedRevenue.toLocaleString('en-IN')})</strong>: Realized percentage of completion delivered.
              • <strong className="text-blue-400">Invoiced Revenue (₹{totalInvoicedRevenue.toLocaleString('en-IN')})</strong>: Formally billed amounts.
              • <strong className="text-purple-400">Collected Revenue (₹{totalCollectedRevenue.toLocaleString('en-IN')})</strong>: Cash/bank liquidity cleared.
            </span>
          </p>
        </div>
      </div>

      {/* Top Level KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Earned Revenue Recognized"
          value={`₹${(totalEarnedRevenue / 100000).toFixed(2)}L`}
          subtitle="Completion × Contract Value"
          icon={<TrendingUp className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Direct Costs Incurred"
          value={`₹${(totalDirectCosts / 100000).toFixed(2)}L`}
          subtitle="Labour + Materials + Freight"
          icon={<DollarSign className="w-5 h-5 text-red-600" />}
        />
        <StatCard
          title="Gross Portfolio Profit"
          value={`₹${(totalGrossProfit / 100000).toFixed(2)}L`}
          subtitle={`Overall Gross Margin: ${portfolioMargin}%`}
          trend={{ value: `+${portfolioMargin}%`, isPositive: true, label: 'margin' }}
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Total Cash Collected"
          value={`₹${(totalCollectedRevenue / 100000).toFixed(2)}L`}
          subtitle="Cleared bank payments"
          icon={<Building className="w-5 h-5 text-blue-600" />}
        />
      </div>

      {/* TAB 1: PROJECT P&L VIEW */}
      {activeTab === 'pnl' && (
        <Card>
          <CardHeader>
            <CardTitle>Project-Wise Profitability Breakdown</CardTitle>
            <span className="text-xs text-slate-500">
              Direct Labour cost loaded live from Phase 1 site attendance
            </span>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Project & Customer</th>
                    <th className="py-3 px-4 text-center">Progress %</th>
                    <th className="py-3 px-4 text-right">Earned Revenue</th>
                    <th className="py-3 px-4 text-right">Direct Labour Cost</th>
                    <th className="py-3 px-4 text-right">Direct Expenses</th>
                    <th className="py-3 px-4 text-right">Total Cost</th>
                    <th className="py-3 px-4 text-right">Gross Profit</th>
                    <th className="py-3 px-4 text-center">Gross Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profitabilities.map(p => (
                    <tr key={p.work_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{p.title}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {p.work_number} • {p.customer_name}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono font-semibold text-slate-800">
                        {p.progress_pct}%
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                        ₹{p.earned_revenue.toLocaleString('en-IN')}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          Contract: ₹{p.total_effective_contract.toLocaleString()}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-slate-700">
                        ₹{p.direct_labour_cost.toLocaleString('en-IN')}
                        <span className="block text-[10px] text-brand-600 font-normal">
                          Live from attendance
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-slate-700">
                        ₹{p.direct_expenses_cost.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900">
                        ₹{p.total_direct_costs.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700">
                        ₹{p.gross_profit.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {p.gross_profit_margin_pct}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: GENERAL LEDGER AUDIT */}
      {activeTab === 'gl' && (
        <Card>
          <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-brand-600" />
                Double-Entry General Ledger Postings
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Mathematical proof: Debits equal Credits across all financial events
              </p>
            </div>

            <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono">
              <span>Debits: <strong className="text-slate-900">₹{totalDebits.toLocaleString('en-IN')}</strong></span>
              <span>|</span>
              <span>Credits: <strong className="text-slate-900">₹{totalCredits.toLocaleString('en-IN')}</strong></span>
              <span>|</span>
              <span className={`font-semibold ${isGLBalanced ? 'text-emerald-700' : 'text-red-600'}`}>
                {isGLBalanced ? '✓ 100% Balanced' : 'Unbalanced'}
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Entry No & Date</th>
                    <th className="py-3 px-4">Account Code & Name</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Work Reference</th>
                    <th className="py-3 px-4">Narration</th>
                    <th className="py-3 px-4 text-right">Debit (₹)</th>
                    <th className="py-3 px-4 text-right">Credit (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {glEntries.map(entry => (
                    <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-900 block font-mono">{entry.entry_number}</span>
                        <span className="text-[11px] text-slate-400 font-mono">{entry.entry_date}</span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-800 block">{entry.account_name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">A/C: {entry.account_code}</span>
                      </td>

                      <td className="py-3 px-4 capitalize">
                        <Badge variant={entry.account_type === 'asset' || entry.account_type === 'expense' ? 'info' : 'purple'}>
                          {entry.account_type}
                        </Badge>
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-600">
                        {entry.work_number || 'General Depot'}
                      </td>

                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {entry.narration}
                      </td>

                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        {entry.debit_amount > 0 ? `₹${entry.debit_amount.toLocaleString('en-IN')}` : '—'}
                      </td>

                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-800">
                        {entry.credit_amount > 0 ? `₹${entry.credit_amount.toLocaleString('en-IN')}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
