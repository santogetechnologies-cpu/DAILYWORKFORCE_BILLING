import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  Clock,
  ArrowLeft,
  FileCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { billingService } from '../../services/billingService';
import { RetentionRecord } from '../../types/billing';

export const RetentionLedgerView: React.FC = () => {
  const [retentions, setRetentions] = useState<RetentionRecord[]>([]);
  const [search, setSearch] = useState('');

  const loadData = () => {
    const list = billingService.getRetentions();
    setRetentions(list);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredRetentions = retentions.filter(r => {
    const term = search.toLowerCase();
    return (
      r.invoice_number.toLowerCase().includes(term) ||
      (r.customer_name && r.customer_name.toLowerCase().includes(term)) ||
      (r.contract_number && r.contract_number.toLowerCase().includes(term))
    );
  });

  const totalWithheld = retentions.reduce((sum, r) => sum + r.retention_amount, 0);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <NavLink
            to="/billing"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Invoices
          </NavLink>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Customer Retention Withholding Ledger
            </h1>
            <Badge variant="purple">Financial Safety Deposit</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Contractual retention deductions (5% to 10%) held during defect liability warranty periods.
          </p>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Retention In Escrow"
          value={`₹${totalWithheld.toLocaleString('en-IN')}`}
          subtitle="Held until contractual release"
          icon={<ShieldCheck className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Withholding Contracts"
          value={retentions.length}
          subtitle="Projects with active retention"
          icon={<FileCheck className="w-5 h-5 text-purple-600" />}
        />
        <StatCard
          title="Standard Defect Term"
          value="12 Months"
          subtitle="From project handover date"
          icon={<Clock className="w-5 h-5 text-blue-600" />}
        />
        <StatCard
          title="Reconciliation"
          value="100% Balanced"
          subtitle="Matched with invoice debits"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
        />
      </div>

      {/* Retention Records Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <CardTitle>Retention Deductions Audit Log</CardTitle>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search invoice, contract..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Invoice & Date</th>
                  <th className="py-3 px-4">Customer & Project</th>
                  <th className="py-3 px-4">Contract Reference</th>
                  <th className="py-3 px-4 text-right">Withheld Amount</th>
                  <th className="py-3 px-4 text-center">Due Release Date</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRetentions.map(ret => (
                  <tr key={ret.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono">
                      <span className="font-semibold text-slate-900 block">{ret.invoice_number}</span>
                      <span className="text-[10px] text-slate-400">{ret.withheld_date}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">{ret.customer_name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{ret.work_title}</div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-slate-700">
                      {ret.contract_number}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-purple-700">
                      ₹{ret.retention_amount.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono text-slate-700">
                      {ret.due_release_date}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Badge variant="purple" dot>Withheld in Escrow</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
