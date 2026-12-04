import React, { useState, useEffect } from 'react';
import {
  HandCoins,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  Banknote,
  QrCode,
  DollarSign,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { workforceService } from '../../services/workforceService';
import { WorkerAdvance, Worker } from '../../types/workforce';

export const WorkerAdvancesView: React.FC = () => {
  const [advances, setAdvances] = useState<WorkerAdvance[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [search, setSearch] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    worker_id: '',
    advance_date: new Date().toISOString().split('T')[0],
    amount: '',
    payment_mode: 'upi' as 'cash' | 'upi' | 'bank_transfer',
    reference_number: '',
    reason: '',
    monthly_deduction_amount: '',
  });

  const loadData = () => {
    const list = workforceService.getAdvances();
    const allWorkers = workforceService.getWorkers();
    setAdvances(list);
    setWorkers(allWorkers);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredAdvances = advances.filter(a => {
    const matchesSearch =
      a.worker?.full_name.toLowerCase().includes(search.toLowerCase()) ||
      a.reference_number?.toLowerCase().includes(search.toLowerCase()) ||
      a.reason?.toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
  });

  const totalDisbursed = advances.reduce((sum, a) => sum + (a.amount || 0), 0);
  const totalRecovered = advances.reduce((sum, a) => sum + (a.recovered_amount || 0), 0);
  const totalOutstanding = advances.reduce((sum, a) => sum + (a.balance_amount || 0), 0);
  const activeCount = advances.filter(a => a.status === 'active').length;

  const handleCreateAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(formData.amount);
    if (isNaN(amt) || amt <= 0) return;

    workforceService.createAdvance({
      worker_id: formData.worker_id,
      advance_date: formData.advance_date,
      amount: amt,
      payment_mode: formData.payment_mode,
      reference_number: formData.reference_number,
      reason: formData.reason,
      monthly_deduction_amount: parseFloat(formData.monthly_deduction_amount) || Math.round(amt / 2),
    });

    setSuccessMsg(`Advance of ₹${amt.toLocaleString()} recorded successfully!`);
    setTimeout(() => setSuccessMsg(null), 3000);
    setIsAddModalOpen(false);
    loadData();
  };

  const getModeIcon = (mode: string) => {
    switch (mode) {
      case 'upi':
        return <QrCode className="w-3.5 h-3.5 text-blue-600" />;
      case 'cash':
        return <Banknote className="w-3.5 h-3.5 text-emerald-600" />;
      case 'bank_transfer':
        return <CreditCard className="w-3.5 h-3.5 text-purple-600" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Worker Advances & Loan Recovery
            </h1>
            <Badge variant="warning">Module 05.5</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Track emergency loans, petty advances, monthly EMI payroll deductions and repayment balances.
          </p>
        </div>

        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setFormData({
              worker_id: workers[0]?.id || '',
              advance_date: new Date().toISOString().split('T')[0],
              amount: '3000',
              payment_mode: 'upi',
              reference_number: '',
              reason: '',
              monthly_deduction_amount: '1500',
            });
            setIsAddModalOpen(true);
          }}
        >
          Disburse New Advance
        </Button>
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
          title="Total Disbursed"
          value={`₹${totalDisbursed.toLocaleString()}`}
          subtitle="Cumulative employee advances"
          icon={<DollarSign className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Total Recovered"
          value={`₹${totalRecovered.toLocaleString()}`}
          subtitle="Via payroll deductions"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Outstanding Balance"
          value={`₹${totalOutstanding.toLocaleString()}`}
          subtitle="To be settled in future cycles"
          icon={<AlertCircle className="w-5 h-5 text-amber-600" />}
        />
        <StatCard
          title="Active Open Accounts"
          value={activeCount}
          subtitle="Workers with pending advances"
          icon={<HandCoins className="w-5 h-5 text-blue-600" />}
        />
      </div>

      {/* Advance Records Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <CardTitle>Advance Ledgers & Repayment Schedules</CardTitle>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search worker or voucher..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Date & Worker</th>
                  <th className="py-3 px-4">Disbursed Amount</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Purpose / Reason</th>
                  <th className="py-3 px-4 text-right">Recovered</th>
                  <th className="py-3 px-4 text-right">Outstanding Balance</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredAdvances.map(adv => (
                  <tr key={adv.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {adv.worker?.full_name}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {adv.advance_date} • {adv.worker?.worker_code}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      ₹{adv.amount.toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 capitalize font-medium text-slate-700">
                        {getModeIcon(adv.payment_mode)}
                        <span>{adv.payment_mode.replace('_', ' ')}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {adv.reference_number || 'Direct Payment'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-slate-600 italic">
                      {adv.reason || 'Personal assistance'}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono text-emerald-700 font-medium">
                      ₹{adv.recovered_amount.toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-amber-700">
                      ₹{adv.balance_amount.toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Badge variant={adv.balance_amount > 0 ? 'warning' : 'success'}>
                        {adv.balance_amount > 0 ? 'Repaying' : 'Settled'}
                      </Badge>
                    </td>
                  </tr>
                ))}

                {filteredAdvances.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                      No advance disbursements found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* RECORD ADVANCE MODAL */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Disburse Worker Advance"
        description="Record cash or digital advance. Automatically integrated into the payroll deduction engine."
        maxWidth="md"
      >
        <form onSubmit={handleCreateAdvance} className="space-y-4">
          <Select
            label="Worker"
            required
            value={formData.worker_id}
            onChange={e => setFormData({ ...formData, worker_id: e.target.value })}
            options={workers.map(w => ({
              value: w.id,
              label: `${w.full_name} (${w.worker_code} - ${w.trade})`,
            }))}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Disbursement Date"
              type="date"
              required
              value={formData.advance_date}
              onChange={e => setFormData({ ...formData, advance_date: e.target.value })}
            />
            <Input
              label="Advance Amount (₹)"
              type="number"
              required
              value={formData.amount}
              onChange={e => setFormData({ ...formData, amount: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Disbursement Mode"
              value={formData.payment_mode}
              onChange={e =>
                setFormData({
                  ...formData,
                  payment_mode: e.target.value as 'cash' | 'upi' | 'bank_transfer',
                })
              }
              options={[
                { value: 'upi', label: 'UPI / Immediate Transfer' },
                { value: 'cash', label: 'Cash from Petty Float' },
                { value: 'bank_transfer', label: 'Direct Bank NEFT/RTGS' },
              ]}
            />
            <Input
              label="Voucher / UTR Number"
              placeholder="e.g. UTR-982144"
              value={formData.reference_number}
              onChange={e => setFormData({ ...formData, reference_number: e.target.value })}
            />
          </div>

          <Input
            label="Recovery Deduction / Month (₹)"
            type="number"
            placeholder="e.g. 1500"
            value={formData.monthly_deduction_amount}
            onChange={e =>
              setFormData({ ...formData, monthly_deduction_amount: e.target.value })
            }
          />

          <Input
            label="Reason / Purpose"
            placeholder="e.g. Emergency family medical assistance"
            value={formData.reason}
            onChange={e => setFormData({ ...formData, reason: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Confirm Disbursement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
