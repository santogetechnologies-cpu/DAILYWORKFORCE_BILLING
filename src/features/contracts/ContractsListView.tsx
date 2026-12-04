import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  FileCheck,
  Search,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { billingService } from '../../services/billingService';
import { Contract } from '../../types/billing';

export const ContractsListView: React.FC = () => {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [search, setSearch] = useState('');

  const loadData = () => {
    const list = billingService.getContracts();
    setContracts(list);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredContracts = contracts.filter(c => {
    const term = search.toLowerCase();
    return (
      c.title.toLowerCase().includes(term) ||
      c.contract_number.toLowerCase().includes(term) ||
      (c.customer?.name && c.customer.name.toLowerCase().includes(term))
    );
  });

  const totalContractCommitments = contracts.reduce(
    (sum, c) => sum + (c.contract_value + c.approved_variations_value),
    0
  );
  const totalAdvancesCollected = contracts.reduce((sum, c) => sum + (c.advance_collected || 0), 0);
  const totalRetentionWithheld = contracts.reduce(
    (sum, c) => sum + (c.retention_total_withheld || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Legal Contracts & Milestone Schedules
            </h1>
            <Badge variant="success">Module 04.2 Contracts</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Binding commercial contracts converted from approved quotations, stage payment schedules, advance recovery and retention withholdings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <NavLink to="/billing/new">
            <Button variant="primary">
              Raise RA Bill
            </Button>
          </NavLink>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Contract Commitments"
          value={`₹${(totalContractCommitments / 100000).toFixed(2)}L`}
          subtitle={`${contracts.length} executing contracts`}
          icon={<FileCheck className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Advances Realized"
          value={`₹${(totalAdvancesCollected / 100000).toFixed(2)}L`}
          subtitle="Mobilization deposits in hand"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Retention Withholdings"
          value={`₹${totalRetentionWithheld.toLocaleString('en-IN')}`}
          subtitle="Contractual safety deposits"
          icon={<ShieldCheck className="w-5 h-5 text-purple-600" />}
        />
        <StatCard
          title="Standard Warranty"
          value="12 Months"
          subtitle="Defect liability coverage"
          icon={<Clock className="w-5 h-5 text-blue-600" />}
        />
      </div>

      {/* Contracts Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <CardTitle>Master Contract Register</CardTitle>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search contract number, title..."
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
                  <th className="py-3 px-4">Contract Number & Title</th>
                  <th className="py-3 px-4">Customer & Project</th>
                  <th className="py-3 px-4 text-right">Agreed Value</th>
                  <th className="py-3 px-4 text-center">Advance (20%)</th>
                  <th className="py-3 px-4 text-center">Retention (5%)</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredContracts.map(c => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{c.title}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{c.contract_number}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {c.customer?.company_name || c.customer?.name}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">{c.work_title}</div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      ₹{(c.contract_value + c.approved_variations_value).toLocaleString('en-IN')}
                      {c.approved_variations_value > 0 && (
                        <span className="block text-[10px] text-emerald-600 font-normal">
                          +₹{c.approved_variations_value.toLocaleString()} variation
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono">
                      <span className="text-emerald-700 font-semibold block">
                        ₹{c.advance_collected.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Required: ₹{c.advance_amount_required.toLocaleString()}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono">
                      <span className="text-purple-700 font-semibold block">
                        ₹{c.retention_total_withheld.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Until {c.retention_release_date || '1 yr'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Badge variant="success" dot>Active Contract</Badge>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <NavLink to="/billing/new">
                        <Button size="sm" variant="outline">
                          Raise Bill
                        </Button>
                      </NavLink>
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
