import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { financeService } from '../../services/financeService';
import { ImprestFloat } from '../../types/finance';

export const ImprestFloatView: React.FC = () => {
  const [imprest, setImprest] = useState<ImprestFloat | null>(null);
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = () => {
    const data = financeService.getImprestFloat();
    setImprest(data);
  };

  useEffect(() => {
    loadData();
  }, []);

  if (!imprest) return null;

  const handleTopUp = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(topUpAmount);
    if (isNaN(amt) || amt <= 0) return;

    financeService.topUpImprest(
      amt,
      referenceNo || `CHQ-${Date.now().toString().slice(-4)}`,
      notes || 'Supervisor float top-up'
    );

    setSuccessMsg(`Replenished ₹${amt.toLocaleString()} to supervisor float!`);
    setTimeout(() => setSuccessMsg(null), 3000);
    setTopUpAmount('');
    setReferenceNo('');
    setNotes('');
    setIsTopUpOpen(false);
    loadData();
  };

  const totalSpent = (imprest.transactions || [])
    .filter(t => t.transaction_type === 'site_expense')
    .reduce((s, t) => s + t.amount, 0);

  const totalReplenished = (imprest.transactions || [])
    .filter(t => t.transaction_type === 'top_up')
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Supervisor Imprest / Petty Cash Float
            </h1>
            <Badge variant="warning">Module 10.2 Cash Float</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Cash float issued to site supervisors with receipt photo validation, top-up replenishments and real-time cash balance.
          </p>
        </div>

        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setTopUpAmount('');
            setReferenceNo('');
            setNotes('');
            setIsTopUpOpen(true);
          }}
        >
          Replenish Float (Top-Up)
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
          title="Current Cash Balance"
          value={`₹${imprest.current_balance.toLocaleString('en-IN')}`}
          subtitle={`Limit: ₹${imprest.float_limit.toLocaleString('en-IN')}`}
          icon={<Wallet className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Supervisor In Charge"
          value={imprest.supervisor_name.split(' ')[0]}
          subtitle="Site Operations Custodian"
          icon={<UserCheck className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Total Cash Disbursed"
          value={`₹${totalReplenished.toLocaleString('en-IN')}`}
          subtitle="Cumulative top-ups from bank"
          icon={<ArrowDownLeft className="w-5 h-5 text-blue-600" />}
        />
        <StatCard
          title="Site Expenses Cleared"
          value={`₹${totalSpent.toLocaleString('en-IN')}`}
          subtitle="Backed by cash vouchers"
          icon={<ArrowUpRight className="w-5 h-5 text-amber-600" />}
        />
      </div>

      {/* Imprest Transaction Audit Log */}
      <Card>
        <CardHeader>
          <CardTitle>Imprest Float Cash Movement Audit</CardTitle>
          <span className="text-xs text-slate-500">
            Every withdrawal and top-up logged with resulting cash balance
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Transaction Type</th>
                  <th className="py-3 px-4">Voucher / Reference</th>
                  <th className="py-3 px-4">Narration / Notes</th>
                  <th className="py-3 px-4 text-right">Inflow (Top-Up)</th>
                  <th className="py-3 px-4 text-right">Outflow (Spent)</th>
                  <th className="py-3 px-4 text-right">Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {imprest.transactions?.map(tx => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-slate-700">
                      {tx.transaction_date}
                    </td>

                    <td className="py-3.5 px-4">
                      {tx.transaction_type === 'top_up' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <ArrowDownLeft className="w-3 h-3" /> Top-Up Inflow
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          <ArrowUpRight className="w-3 h-3" /> Site Outflow
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-slate-800">
                      {tx.reference_number || 'Cash Voucher'}
                    </td>

                    <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                      {tx.notes}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700">
                      {tx.transaction_type === 'top_up'
                        ? `+₹${tx.amount.toLocaleString('en-IN')}`
                        : '—'}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-red-600">
                      {tx.transaction_type === 'site_expense'
                        ? `-₹${tx.amount.toLocaleString('en-IN')}`
                        : '—'}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      ₹{tx.balance_after.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* TOP UP MODAL */}
      <Modal
        isOpen={isTopUpOpen}
        onClose={() => setIsTopUpOpen(false)}
        title="Replenish Supervisor Cash Float"
        description="Disburse operational petty cash from bank account to site supervisor."
        maxWidth="md"
      >
        <form onSubmit={handleTopUp} className="space-y-4">
          <Input
            label="Replenishment Amount (₹)"
            type="number"
            min="1"
            placeholder="Enter replenishment amount"
            required
            value={topUpAmount}
            onChange={e => setTopUpAmount(e.target.value)}
          />
          <Input
            label="Bank Cheque / UTR Reference"
            required
            placeholder="e.g. CHQ-98124 / UTR-0021"
            value={referenceNo}
            onChange={e => setReferenceNo(e.target.value)}
          />
          <Input
            label="Approval Notes"
            placeholder="e.g. Approved monthly site imprest float top-up"
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIsTopUpOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Confirm Replenishment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
