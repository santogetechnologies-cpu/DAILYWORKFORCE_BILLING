import React, { useState } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import {
  ArrowLeft,
  Calculator,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/Input';
import { billingService } from '../../services/billingService';

export const RABillCreatorView: React.FC = () => {
  const navigate = useNavigate();
  const contracts = billingService.getContracts();

  const [selectedContractId, setSelectedContractId] = useState<string>('');
  const [billDate, setBillDate] = useState<string>('');
  const [currentWorkDone, setCurrentWorkDone] = useState<string>('');
  const [advanceRecoveryPct, setAdvanceRecoveryPct] = useState<string>('');
  const [retentionPct, setRetentionPct] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedContract = contracts.find(c => c.id === selectedContractId);

  // Calculate previous cumulative billed for this contract
  const previousBills = billingService
    .getInvoices()
    .filter(
      inv =>
        inv.contract_id === selectedContractId &&
        inv.invoice_type === 'running_account_bill' &&
        inv.status !== 'cancelled'
    );
  const previousCumulative = previousBills.reduce(
    (sum, inv) => sum + (inv.current_work_done_value || 0),
    0
  );

  const curWorkVal = parseFloat(currentWorkDone) || 0;
  const newCumulative = previousCumulative + curWorkVal;
  const maxContractLimit = selectedContract
    ? selectedContract.contract_value + selectedContract.approved_variations_value
    : 0;

  // Safety check: is attempted billing exceeding contract limit?
  const isOverContractLimit = newCumulative > maxContractLimit;

  // Deductions
  const advPct = parseFloat(advanceRecoveryPct) || 0;
  const advanceAdjusted = Math.round(curWorkVal * (advPct / 100.0) * 100) / 100;

  const retPct = parseFloat(retentionPct) || 0;
  const retentionDeducted = Math.round(curWorkVal * (retPct / 100.0) * 100) / 100;

  const taxableAmount = Math.max(0, Math.round((curWorkVal - advanceAdjusted - retentionDeducted) * 100) / 100);
  const cgstAmount = Math.round(taxableAmount * 0.09 * 100) / 100;
  const sgstAmount = Math.round(taxableAmount * 0.09 * 100) / 100;
  const netPayable = Math.round((taxableAmount + cgstAmount + sgstAmount) * 100) / 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isOverContractLimit) {
      setErrorMsg(
        `Billing Safety Violation: Cumulative work done (₹${newCumulative.toLocaleString()}) exceeds approved contract limit of ₹${maxContractLimit.toLocaleString()}. Approved variation scope must be added to contract before billing.`
      );
      return;
    }

    try {
      billingService.createRABill({
        work_id: selectedContract!.work_id,
        contract_id: selectedContractId,
        bill_date: billDate,
        current_work_done_value: curWorkVal,
        advance_recovery_pct: advPct,
        retention_pct: retPct,
        notes: notes || 'Running Account Progress Bill',
      });

      navigate('/billing');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating RA Bill');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <NavLink
          to="/billing"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Invoices
        </NavLink>
        <Badge variant="purple">Running Account Bill Engine</Badge>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
            {errorMsg}
          </div>
        )}
        <Card className="p-5 space-y-4">
          <h3 className="font-semibold text-slate-900 text-sm border-b border-slate-100 pb-2">
            1. Contract Reference & Progress Period
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Select Legal Contract"
              required
              value={selectedContractId}
              onChange={e => setSelectedContractId(e.target.value)}
              options={[
                { value: '', label: 'Select contract...' },
                ...contracts.map(c => ({
                  value: c.id,
                  label: `${c.contract_number} - ${c.title} (${c.customer?.company_name || c.customer?.name})`,
                })),
              ]}
            />

            <Input
              label="Invoice / Measurement Date"
              type="date"
              required
              value={billDate}
              onChange={e => setBillDate(e.target.value)}
            />
          </div>

          {selectedContract && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
              <div>
                <span className="text-slate-400 block font-sans text-[10px] uppercase font-semibold">Contract Limit</span>
                <span className="font-bold text-slate-900">₹{maxContractLimit.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-sans text-[10px] uppercase font-semibold">Prev Billed</span>
                <span className="font-semibold text-slate-800">₹{previousCumulative.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-sans text-[10px] uppercase font-semibold">Advance Dep</span>
                <span className="font-semibold text-emerald-700">₹{selectedContract.advance_collected.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-sans text-[10px] uppercase font-semibold">Max Remaining</span>
                <span className="font-bold text-blue-700">₹{Math.max(0, maxContractLimit - previousCumulative).toLocaleString('en-IN')}</span>
              </div>
            </div>
          )}
        </Card>

        {/* Step 2: Measurements & Work Done */}
        <Card className="p-5 space-y-4">
          <h3 className="font-semibold text-slate-900 text-sm border-b border-slate-100 pb-2">
            2. Progress Work Done Value & Amortization
          </h3>

          <Input
            label="Current Period Work Done Value (₹)"
            type="number"
            min="0"
            placeholder="Enter work done value"
            required
            value={currentWorkDone}
            onChange={e => setCurrentWorkDone(e.target.value)}
          />

          <Input
            label="Measurement Notes / Site Ref"
            placeholder="e.g. Hydro-testing completed on shafts A & B"
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Advance Amortization %"
              type="number"
              min="0"
              max="100"
              placeholder="Enter %"
              value={advanceRecoveryPct}
              onChange={e => setAdvanceRecoveryPct(e.target.value)}
            />
            <Input
              label="Retention Withheld %"
              type="number"
              min="0"
              max="100"
              placeholder="Enter %"
              value={retentionPct}
              onChange={e => setRetentionPct(e.target.value)}
            />
          </div>

          {/* CRITICAL BILLING SAFETY VIOLATION WARNING */}
          {isOverContractLimit && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold text-sm text-red-950">
                  Billing Safety Violation: Contract Cap Exceeded
                </strong>
                <p className="mt-1 leading-relaxed text-red-900">
                  Attempted cumulative work done value is <strong>₹{newCumulative.toLocaleString()}</strong>, which exceeds the approved contract value of <strong>₹{maxContractLimit.toLocaleString()}</strong> by <strong>₹{(newCumulative - maxContractLimit).toLocaleString()}</strong>.
                </p>
                <p className="mt-1 text-[11px] text-red-700 italic">
                  The system prevents overbilling. You must log and approve a Contract Variation before this bill can be generated.
                </p>
              </div>
            </div>
          )}

          {!isOverContractLimit && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Cumulative work done (₹{newCumulative.toLocaleString()}) is within the approved contract limit of ₹{maxContractLimit.toLocaleString()}.</span>
            </div>
          )}
        </Card>

        {/* Step 3: Financial Calculations */}
        <Card className="p-5 space-y-3 bg-slate-50/60">
          <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
            <Calculator className="w-4 h-4 text-brand-600" />
            Running Account Bill Mathematical Breakdown
          </h3>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-200/80">
              <span className="text-slate-600">Current Period Gross Work Done</span>
              <span className="font-mono font-bold text-slate-900">
                ₹{curWorkVal.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex justify-between py-1.5 border-b border-slate-200/80 text-emerald-700">
              <span>Less: Customer Advance Recovery ({advPct}%)</span>
              <span className="font-mono font-semibold">
                -₹{advanceAdjusted.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex justify-between py-1.5 border-b border-slate-200/80 text-purple-700">
              <span>Less: Retention Withheld ({retPct}%)</span>
              <span className="font-mono font-semibold">
                -₹{retentionDeducted.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex justify-between py-1.5 border-b border-slate-200/80">
              <span className="font-semibold text-slate-800">Net Taxable Amount</span>
              <span className="font-mono font-bold text-slate-900">
                ₹{taxableAmount.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex justify-between py-1.5 border-b border-slate-200/80 text-slate-600">
              <span>CGST (9%) + SGST (9%)</span>
              <span className="font-mono font-semibold">
                +₹{(cgstAmount + sgstAmount).toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex justify-between py-3 bg-slate-900 text-white px-4 rounded-xl font-bold text-sm">
              <span>Net Amount Payable by Customer</span>
              <span className="font-mono">₹{netPayable.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </Card>

        <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
          <Button type="button" variant="secondary" onClick={() => navigate('/billing')}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isOverContractLimit}>
            Approve & Raise RA Bill
          </Button>
        </div>
      </form>
    </div>
  );
};
