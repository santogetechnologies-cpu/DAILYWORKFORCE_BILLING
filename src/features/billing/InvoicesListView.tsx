import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Receipt,
  Plus,
  Search,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { billingService } from '../../services/billingService';
import { Invoice } from '../../types/billing';

export const InvoicesListView: React.FC = () => {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const loadData = () => {
    const list = billingService.getInvoices();
    setInvoices(list);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredInvoices = invoices.filter(inv => {
    const term = search.toLowerCase();
    const matchesSearch =
      inv.invoice_number.toLowerCase().includes(term) ||
      (inv.customer?.name && inv.customer.name.toLowerCase().includes(term)) ||
      (inv.contract_number && inv.contract_number.toLowerCase().includes(term));
    const matchesType = typeFilter === 'all' || inv.invoice_type === typeFilter;
    return matchesSearch && matchesType;
  });

  const totalBilled = invoices.reduce((sum, inv) => sum + inv.net_payable, 0);
  const totalAdvanceAdjusted = invoices.reduce((sum, inv) => sum + inv.advance_adjusted, 0);
  const totalRetentionWithheld = invoices.reduce((sum, inv) => sum + inv.retention_deducted, 0);
  const totalOutstandingDue = invoices.reduce((sum, inv) => sum + inv.balance_due, 0);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Billing & Running Account (RA) Bills
            </h1>
            <Badge variant="purple">Module 08.1 Invoicing</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Progress billing engine respecting approved contract caps, automatic customer advance amortization, and statutory retention deductions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <NavLink to="/billing/retention">
            <Button variant="outline">
              Retention Ledger
            </Button>
          </NavLink>
          <NavLink to="/billing/new">
            <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
              Create RA Bill
            </Button>
          </NavLink>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Net Billed"
          value={`₹${(totalBilled / 100000).toFixed(2)}L`}
          subtitle="Net taxable + GST billed"
          icon={<Receipt className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Advances Amortized"
          value={`₹${(totalAdvanceAdjusted / 100000).toFixed(2)}L`}
          subtitle="Adjusted against progress bills"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Retention Withheld"
          value={`₹${totalRetentionWithheld.toLocaleString('en-IN')}`}
          subtitle="Held until warranty release"
          icon={<ShieldCheck className="w-5 h-5 text-purple-600" />}
        />
        <StatCard
          title="Pending Invoice Dues"
          value={`₹${totalOutstandingDue.toLocaleString('en-IN')}`}
          subtitle="Uncollected customer balances"
          icon={<AlertCircle className="w-5 h-5 text-amber-600" />}
        />
      </div>

      {/* Invoice Register Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <CardTitle>Invoices & Progress Bills Register ({filteredInvoices.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-48 sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search bill number, customer..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
              />
            </div>

            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
            >
              <option value="all">All Document Types</option>
              <option value="running_account_bill">Running Account (RA) Bill</option>
              <option value="final_tax_invoice">Final Tax Invoice</option>
              <option value="advance_invoice">Advance Invoice</option>
              <option value="retention_release">Retention Release</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Bill No & Type</th>
                  <th className="py-3 px-4">Customer & Contract</th>
                  <th className="py-3 px-4 text-right">Work Done Value</th>
                  <th className="py-3 px-4 text-right">Advance Adjusted</th>
                  <th className="py-3 px-4 text-right">Retention (5%)</th>
                  <th className="py-3 px-4 text-right">Net Payable</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map(inv => (
                  <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 font-mono">
                        {inv.invoice_number}
                      </div>
                      <div className="text-[10px] text-slate-400 capitalize">
                        {inv.invoice_type.replace(/_/g, ' ')} • {inv.bill_date}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {inv.customer?.company_name || inv.customer?.name}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {inv.contract_number}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      ₹{inv.current_work_done_value.toLocaleString('en-IN')}
                      <span className="block text-[10px] text-slate-400 font-normal">
                        Cumul: ₹{inv.cumulative_work_done_value.toLocaleString()}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono text-emerald-700 font-medium">
                      -₹{inv.advance_adjusted.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono text-purple-700 font-medium">
                      -₹{inv.retention_deducted.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      ₹{inv.net_payable.toLocaleString('en-IN')}
                      {inv.balance_due > 0 && (
                        <span className="block text-[10px] text-amber-600 font-normal">
                          Due: ₹{inv.balance_due.toLocaleString()}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Badge
                        variant={
                          inv.status === 'paid'
                            ? 'success'
                            : inv.status === 'partially_paid'
                            ? 'warning'
                            : 'info'
                        }
                      >
                        {inv.status.replace(/_/g, ' ')}
                      </Badge>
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
