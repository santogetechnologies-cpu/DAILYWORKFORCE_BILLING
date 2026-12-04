import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  FileSpreadsheet,
  Plus,
  Search,
  CheckCircle2,
  FileCheck,
  TrendingUp,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { billingService } from '../../services/billingService';
import { Quotation } from '../../types/billing';

export const QuotationsListView: React.FC = () => {
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = () => {
    const list = billingService.getQuotations();
    setQuotations(list);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredQuotes = quotations.filter(q => {
    const term = search.toLowerCase();
    const matchesSearch =
      q.title.toLowerCase().includes(term) ||
      q.quotation_number.toLowerCase().includes(term) ||
      (q.customer?.name && q.customer.name.toLowerCase().includes(term));
    const matchesStatus = statusFilter === 'all' || q.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalQuotedValue = quotations.reduce((sum, q) => sum + q.grand_total, 0);
  const convertedCount = quotations.filter(q => q.status === 'converted_to_contract').length;
  const approvedCount = quotations.filter(q => q.status === 'approved').length;

  const handleConvert = (quoteId: string) => {
    try {
      const contract = billingService.convertQuotationToContract(quoteId);
      setSuccessMsg(`Quotation converted into Legal Contract ${contract.contract_number} with zero duplicates!`);
      setTimeout(() => setSuccessMsg(null), 3500);
      loadData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const getStatusBadge = (status: Quotation['status']) => {
    switch (status) {
      case 'converted_to_contract':
        return <Badge variant="success" dot>Contract Active</Badge>;
      case 'approved':
        return <Badge variant="info" dot>Customer Approved</Badge>;
      case 'pending_approval':
        return <Badge variant="warning" dot>Discount Approval Pending</Badge>;
      case 'draft':
        return <Badge variant="neutral" dot>Draft</Badge>;
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Quotations & Cost Estimates
            </h1>
            <Badge variant="purple">Module 04.1</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Itemized trade/area costing, wastage and contingency allowances, role-based discount controls, and one-click contract conversion.
          </p>
        </div>

        <NavLink to="/quotations/new">
          <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
            Create New Quotation
          </Button>
        </NavLink>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Quoted Pipeline"
          value={`₹${(totalQuotedValue / 100000).toFixed(2)}L`}
          subtitle="Cumulative submitted estimates"
          icon={<FileSpreadsheet className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Converted Contracts"
          value={convertedCount}
          subtitle="One-click conversion completed"
          icon={<FileCheck className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Customer Approved"
          value={approvedCount}
          subtitle="Ready for contract signing"
          icon={<CheckCircle2 className="w-5 h-5 text-blue-600" />}
        />
        <StatCard
          title="Average Profit Margin"
          value="24.5%"
          subtitle="Strict minimum margin guard"
          icon={<TrendingUp className="w-5 h-5 text-purple-600" />}
        />
      </div>

      {/* Quotations Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <CardTitle>Quotations Directory ({filteredQuotes.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-48 sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search quote number, customer..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
              />
            </div>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="converted_to_contract">Converted to Contract</option>
              <option value="approved">Approved</option>
              <option value="pending_approval">Pending Approval</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Quote Number & Title</th>
                  <th className="py-3 px-4">Customer & Project</th>
                  <th className="py-3 px-4 text-center">Pricing Mode</th>
                  <th className="py-3 px-4 text-center">Target Margin</th>
                  <th className="py-3 px-4 text-right">Grand Total (Inc. GST)</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQuotes.map(q => (
                  <tr key={q.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{q.title}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {q.quotation_number} (v{q.version_number})
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {q.customer?.company_name || q.customer?.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Valid until {q.valid_until}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center capitalize">
                      <span className="font-medium text-slate-700">
                        {q.pricing_type.replace('_', ' ')}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-semibold text-emerald-700">
                      {q.target_profit_margin_pct}%
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      ₹{q.grand_total.toLocaleString('en-IN')}
                      <span className="block text-[10px] text-slate-400 font-normal">
                        Taxable: ₹{q.taxable_amount.toLocaleString()}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {getStatusBadge(q.status)}
                    </td>

                    <td className="py-3.5 px-4 text-right space-x-2">
                      {q.status === 'approved' && (
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => handleConvert(q.id)}
                          title="Convert to Legal Contract without duplicate entry"
                        >
                          Convert to Contract
                        </Button>
                      )}

                      {q.status === 'converted_to_contract' && (
                        <NavLink to="/contracts">
                          <Button size="sm" variant="ghost" className="text-brand-600">
                            View Contract
                          </Button>
                        </NavLink>
                      )}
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
