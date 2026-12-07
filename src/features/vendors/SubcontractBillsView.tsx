import React, { useState, useEffect } from 'react';
import { 
  Receipt, 
  Plus, 
  CheckCircle2, 
  ShieldCheck, 
  Building2, 
  Briefcase, 
  Search,
  Calendar,
  AlertTriangle
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { vendorService } from '../../services/vendorService';
import { worksService } from '../../services/worksService';
import { SubcontractBill, SubcontractOrder, Vendor } from '../../types/vendors';
import { Work } from '../../types/works';

export const SubcontractBillsView: React.FC = () => {
  const [bills, setBills] = useState<SubcontractBill[]>([]);
  const [orders, setOrders] = useState<SubcontractOrder[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [selectedWorkId, setSelectedWorkId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State
  const [orderId, setOrderId] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState('');
  const [grossAmount, setGrossAmount] = useState('');
  const [advanceDeduction, setAdvanceDeduction] = useState('');
  const [penaltyDeduction, setPenaltyDeduction] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    setBills(vendorService.getSubcontractBills());
    const allOrders = vendorService.getSubcontractOrders();
    setOrders(allOrders);
    const allVendors = vendorService.getVendors();
    setVendors(allVendors);
    const allWorks = worksService.getWorks();
    setWorks(allWorks);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Compute live breakdown in modal
  const selectedOrder = orders.find(o => o.id === orderId);
  const selectedVendor = selectedOrder ? vendors.find(v => v.id === selectedOrder.vendor_id) : null;
  const grossNum = Number(grossAmount) || 0;
  const advanceDedNum = Number(advanceDeduction) || 0;
  const penaltyDedNum = Number(penaltyDeduction) || 0;
  const retRate = selectedOrder ? selectedOrder.retention_pct : 5.0;
  const retentionDeduction = Number(((grossNum * retRate) / 100).toFixed(2));
  const taxableAmount = Math.max(0, grossNum - advanceDedNum - retentionDeduction - penaltyDedNum);
  const gstAmount = Number(((taxableAmount * 18) / 100).toFixed(2));
  const tdsRate = selectedVendor ? selectedVendor.tds_rate_pct : 2.0;
  const tdsDeduction = Number(((taxableAmount * tdsRate) / 100).toFixed(2));
  const netPayable = Number((taxableAmount + gstAmount - tdsDeduction).toFixed(2));

  const handleCreateBill = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!selectedOrder) return;

    const nextBillNum = billNumber.trim() || `SUB-INV-${Date.now().toString().slice(-4)}`;
    const due = new Date(billDate);
    due.setDate(due.getDate() + (selectedVendor?.credit_period_days || 30));

    try {
      vendorService.createSubcontractBill({
        bill_number: nextBillNum,
        order_id: selectedOrder.id,
        work_id: selectedOrder.work_id,
        vendor_id: selectedOrder.vendor_id,
        bill_date: billDate,
        due_date: due.toISOString().split('T')[0],
        gross_amount: grossNum,
        advance_deduction: advanceDedNum,
        penalty_deduction: penaltyDedNum,
        notes
      });

      loadData();
      setIsNewModalOpen(false);
      setOrderId('');
      setBillNumber('');
      setBillDate('');
      setGrossAmount('');
      setAdvanceDeduction('');
      setPenaltyDeduction('');
      setNotes('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to create bill');
    }
  };

  const handleSupervisorVerify = (billId: string) => {
    vendorService.verifyBillBySupervisor(billId, 'Site Supervisor Ramesh');
    loadData();
  };

  const handleManagerApprove = (billId: string) => {
    vendorService.approveBillByManager(billId, 'Aswin Superadmin');
    loadData();
  };

  const filteredBills = bills.filter(b => {
    const matchesWork = selectedWorkId === 'all' || b.work_id === selectedWorkId;
    const matchesSearch = b.bill_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (b.vendor_name && b.vendor_name.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesWork && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <Receipt className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Subcontractor Bills & Purchase Invoices</h1>
              <p className="text-sm text-slate-500">Work verification, advance amortization, statutory TDS withholding & approval hierarchy</p>
            </div>
          </div>
        </div>
        <Button 
          variant="primary" 
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setIsNewModalOpen(true)}
        >
          Submit Subcontractor Bill
        </Button>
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

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-2">Filter Work:</span>
          <select
            value={selectedWorkId}
            onChange={e => setSelectedWorkId(e.target.value)}
            className="text-xs border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
          >
            <option value="all">All Projects</option>
            {works.map(w => (
              <option key={w.id} value={w.id}>{w.work_number} - {w.title}</option>
            ))}
          </select>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search bill number or vendor..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
          />
        </div>
      </div>

      {/* Bills List */}
      <div className="space-y-4">
        {filteredBills.length === 0 ? (
          <Card className="p-8 text-center text-slate-400">
            No subcontractor bills logged.
          </Card>
        ) : (
          filteredBills.map((bill) => {
            const isApproved = bill.status === 'approved' || bill.status === 'paid' || bill.status === 'partially_paid';

            return (
              <Card key={bill.id} className="p-5 border-l-4 border-l-navy-800">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center space-x-3">
                      <span className="font-mono text-sm font-bold text-slate-900">{bill.bill_number}</span>
                      <span className="text-xs text-slate-400 font-mono">({bill.order_number})</span>
                      <Badge 
                        variant={
                          bill.status === 'paid' ? 'success' :
                          bill.status === 'approved' ? 'info' :
                          bill.status === 'supervisor_verified' ? 'purple' : 'warning'
                        }
                        className="capitalize text-xs font-semibold"
                      >
                        {bill.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                        Subcontractor: {bill.vendor_name}
                      </span>
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {bill.work_title || 'Metro Plaza Commercial Fitout'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        Bill Date: {bill.bill_date} (Due: {bill.due_date})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Net Payable (Post TDS)</div>
                      <div className="text-lg font-bold text-slate-900">₹{bill.net_payable.toLocaleString('en-IN')}</div>
                      <div className="text-xs text-red-600 font-bold mt-0.5">
                        Balance Due: ₹{bill.balance_due.toLocaleString('en-IN')}
                      </div>
                    </div>

                    {!bill.supervisor_verified && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleSupervisorVerify(bill.id)}
                      >
                        Supervisor Verification
                      </Button>
                    )}

                    {bill.supervisor_verified && !bill.manager_approved && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<ShieldCheck className="w-4 h-4" />}
                        onClick={() => handleManagerApprove(bill.id)}
                      >
                        Manager Approval
                      </Button>
                    )}

                    {isApproved && (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                        <CheckCircle2 className="w-4 h-4" /> Ready for Payment
                      </span>
                    )}
                  </div>
                </div>

                {/* Financial Deductions Grid */}
                <div className="mt-4 pt-3 grid grid-cols-2 md:grid-cols-5 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div>
                    <span className="text-slate-400 block">Gross Work Done:</span>
                    <strong className="text-slate-900 font-mono">₹{bill.gross_amount.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Advance Adjusted:</span>
                    <strong className="text-amber-700 font-mono">-₹{bill.advance_deduction.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Retention Withheld (5%):</span>
                    <strong className="text-amber-700 font-mono">-₹{bill.retention_deduction.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">TDS Deducted (Sec 194C):</span>
                    <strong className="text-indigo-700 font-mono">-₹{bill.tds_deduction.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">GST Added (18%):</span>
                    <strong className="text-emerald-700 font-mono">+₹{bill.gst_amount.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal: New Subcontract Bill */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Submit Subcontractor Bill for Site Work"
      >
        <form onSubmit={handleCreateBill} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Subcontract Work Order</label>
            <select
              value={orderId}
              onChange={e => setOrderId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              required
            >
              <option value="">Select subcontract order...</option>
              {orders.map(o => (
                <option key={o.id} value={o.id}>{o.order_number} - {o.title} ({o.vendor_name})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Vendor Invoice / Bill No"
              value={billNumber}
              onChange={e => setBillNumber(e.target.value)}
              placeholder="APX-INV-9922"
              required
            />
            <Input
              label="Bill Date"
              type="date"
              value={billDate}
              onChange={e => setBillDate(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Input
              label="Gross Work Done (₹)"
              type="number"
              min="0"
              placeholder="Enter gross amount"
              value={grossAmount}
              onChange={e => setGrossAmount(e.target.value)}
              required
            />
            <Input
              label="Advance Amortized (₹)"
              type="number"
              min="0"
              placeholder="Enter advance"
              value={advanceDeduction}
              onChange={e => setAdvanceDeduction(e.target.value)}
              required
            />
            <Input
              label="Rework / Penalty (₹)"
              type="number"
              min="0"
              placeholder="Enter penalty"
              value={penaltyDeduction}
              onChange={e => setPenaltyDeduction(e.target.value)}
            />
          </div>

          {/* Live Breakdown Box */}
          <div className="p-4 bg-navy-50 rounded-lg border border-navy-200 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-700">
              <span>Gross Measured Work:</span>
              <span className="font-mono font-bold">₹{grossNum.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-amber-800">
              <span>Advance & Retention Deductions:</span>
              <span className="font-mono font-bold">-₹{(advanceDedNum + retentionDeduction).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-indigo-800">
              <span>Taxable Amount:</span>
              <span className="font-mono font-bold">₹{taxableAmount.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-emerald-800">
              <span>GST (18%):</span>
              <span className="font-mono font-bold">+₹{gstAmount.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-indigo-900">
              <span>Statutory TDS Withholding ({tdsRate}%):</span>
              <span className="font-mono font-bold">-₹{tdsDeduction.toLocaleString('en-IN')}</span>
            </div>
            <div className="pt-2 border-t border-navy-200 flex justify-between text-sm font-bold text-navy-950">
              <span>Net Payable Disbursement:</span>
              <span>₹{netPayable.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <Input
            label="Work Summary / Bill Remarks"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Certified against site measurement book MS-2026-001"
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Submit Subcontractor Bill
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
