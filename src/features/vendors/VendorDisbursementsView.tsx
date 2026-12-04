import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  Plus, 
  CheckCircle2, 
  Search, 
  AlertTriangle
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { vendorService } from '../../services/vendorService';
import { VendorPayment, SubcontractBill, Vendor } from '../../types/vendors';

export const VendorDisbursementsView: React.FC = () => {
  const [payments, setPayments] = useState<VendorPayment[]>([]);
  const [bills, setBills] = useState<SubcontractBill[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State
  const [billId, setBillId] = useState('');
  const [amount, setAmount] = useState(43500);
  const [paymentMode, setPaymentMode] = useState<'bank_transfer' | 'cheque' | 'upi' | 'cash'>('bank_transfer');
  const [utr, setUtr] = useState('HDFCN26322991823');
  const [bankAccount, setBankAccount] = useState('HDFC Bank Current A/c - 502000889911');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    setPayments(vendorService.getPayments());
    const allBills = vendorService.getSubcontractBills().filter(b => b.balance_due > 0 && b.manager_approved);
    setBills(allBills);
    const allVendors = vendorService.getVendors();
    setVendors(allVendors);

    if (allBills.length > 0 && !billId) {
      setBillId(allBills[0].id);
      setAmount(allBills[0].balance_due);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedBill = bills.find(b => b.id === billId);
  const selectedVendor = selectedBill ? vendors.find(v => v.id === selectedBill.vendor_id) : null;

  const handleDisbursePayment = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!billId) return;

    try {
      vendorService.executeVendorPayment({
        bill_id: billId,
        amount: Number(amount),
        payment_mode: paymentMode,
        reference_or_utr: utr,
        bank_account_debited: bankAccount,
        notes
      });

      loadData();
      setIsNewModalOpen(false);
      setNotes('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Payment execution failed');
    }
  };

  const filteredPayments = payments.filter(p => 
    p.payment_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.vendor_name && p.vendor_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (p.reference_or_utr && p.reference_or_utr.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const totalDisbursed = payments.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <CreditCard className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Vendor Payment Disbursements</h1>
              <p className="text-sm text-slate-500">Bank transfers, UTR audit trails, cheque clearances & overpayment protection</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            if (bills.length > 0) {
              setBillId(bills[0].id);
              setAmount(bills[0].balance_due);
            }
            setIsNewModalOpen(true);
          }}
        >
          Disburse Payment
        </Button>
      </div>

      {/* KPI Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-navy-800">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Disbursed to Vendors</p>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">₹{totalDisbursed.toLocaleString('en-IN')}</h3>
          <p className="text-xs text-slate-500 mt-1">{payments.length} banking disbursement transactions</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-amber-500">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Approved Pending Bills</p>
          <h3 className="text-2xl font-bold text-amber-600 mt-1">{bills.length} Bills</h3>
          <p className="text-xs text-slate-500 mt-1">Cleared by management awaiting liquidity release</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-teal-600">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Overpayment Defense Engine</p>
          <h3 className="text-2xl font-bold text-teal-700 mt-1">Active (100% Gated)</h3>
          <p className="text-xs text-teal-600 font-medium mt-1">Strict ceiling against bill balance due</p>
        </Card>
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <p className="text-sm font-semibold text-red-800">{errorMessage}</p>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-red-500 text-xs font-bold uppercase">Dismiss</button>
        </div>
      )}

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search payment number, vendor or UTR..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
          />
        </div>
      </div>

      {/* Disbursements Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Payment Reference</th>
                <th className="px-5 py-3">Vendor / Supplier</th>
                <th className="px-5 py-3">Bill Ref</th>
                <th className="px-5 py-3">Payment Mode & UTR</th>
                <th className="px-5 py-3">Debited Account</th>
                <th className="px-5 py-3 text-right">Amount Paid</th>
                <th className="px-5 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                    No vendor payment disbursements recorded yet. Click "Disburse Payment" to execute one.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-mono font-bold text-slate-900">{pay.payment_number}</div>
                      <div className="text-xs text-slate-400">{pay.payment_date}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-800">{pay.vendor_name}</div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-600">
                      {pay.bill_number || 'Direct Payment'}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-800 capitalize">{pay.payment_mode.replace('_', ' ')}</div>
                      <div className="text-xs text-slate-400 font-mono">Ref: {pay.reference_or_utr || 'N/A'}</div>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600">
                      {pay.bank_account_debited}
                    </td>
                    <td className="px-5 py-4 text-right font-bold text-emerald-700">
                      ₹{pay.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: Disburse Payment */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Execute Vendor Payment Disbursement"
      >
        <form onSubmit={handleDisbursePayment} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Select Approved Bill to Pay</label>
            <select
              value={billId}
              onChange={e => {
                const bId = e.target.value;
                setBillId(bId);
                const b = bills.find(item => item.id === bId);
                if (b) setAmount(b.balance_due);
              }}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              required
            >
              {bills.map(b => (
                <option key={b.id} value={b.id}>
                  {b.bill_number} - {b.vendor_name} (Balance Due: ₹{b.balance_due.toLocaleString('en-IN')})
                </option>
              ))}
            </select>
          </div>

          {selectedBill && (
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 flex justify-between items-center">
              <div>
                <span>Vendor: <strong className="text-slate-800">{selectedVendor?.name}</strong></span>
                <span className="block text-[11px] text-slate-400">Bank: {selectedVendor?.bank_name} | A/C: {selectedVendor?.bank_account_no}</span>
              </div>
              <div className="text-right">
                <span>Maximum Due:</span>
                <span className="font-bold text-red-600 block text-sm">₹{selectedBill.balance_due.toLocaleString('en-IN')}</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Disbursement Amount (₹)"
              type="number"
              value={amount}
              onChange={e => setAmount(Number(e.target.value))}
              required
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Disbursement Mode</label>
              <select
                value={paymentMode}
                onChange={e => setPaymentMode(e.target.value as any)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="bank_transfer">Bank Transfer (NEFT / RTGS / IMPS)</option>
                <option value="cheque">Bank Cheque</option>
                <option value="upi">Corporate UPI</option>
                <option value="cash">Petty Cash</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Bank Transaction UTR / Cheque Ref"
              value={utr}
              onChange={e => setUtr(e.target.value)}
              placeholder="HDFCN26322991823"
              required
            />
            <Input
              label="Bank Account Debited"
              value={bankAccount}
              onChange={e => setBankAccount(e.target.value)}
              required
            />
          </div>

          <Input
            label="Payment Notes"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Payment released via treasury desk"
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Confirm & Post Payment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
