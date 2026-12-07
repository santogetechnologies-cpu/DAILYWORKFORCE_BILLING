import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Plus, 
  Search, 
  DollarSign, 
  Calendar, 
  CheckCircle2, 
  TrendingDown,
  History
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { payrollService } from '../../services/payrollService';
import { workforceService } from '../../services/workforceService';
import { WorkerLoan, LoanRepayment } from '../../types/payroll';
import { Worker } from '../../types/workforce';

export const WorkerLoansView: React.FC = () => {
  const [loans, setLoans] = useState<WorkerLoan[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [selectedLoanForHistory, setSelectedLoanForHistory] = useState<WorkerLoan | null>(null);
  const [loanRepayments, setLoanRepayments] = useState<LoanRepayment[]>([]);

  // New Loan Form State
  const [workerId, setWorkerId] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [tenureMonths, setTenureMonths] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [purpose, setPurpose] = useState('');
  const [paymentMode, setPaymentMode] = useState<'bank_transfer' | 'cheque' | 'cash' | 'upi'>('bank_transfer');

  const loadData = () => {
    setLoans(payrollService.getLoans());
    const allWorkers = workforceService.getWorkers();
    setWorkers(allWorkers);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateLoan = (e: React.FormEvent) => {
    e.preventDefault();
    payrollService.createLoan({
      worker_id: workerId,
      principal_amount: Number(principalAmount) || 0,
      tenure_months: Number(tenureMonths) || 1,
      interest_rate_annual: Number(interestRate) || 0,
      purpose,
      payment_mode: paymentMode,
    });

    setWorkerId('');
    setPrincipalAmount('');
    setTenureMonths('');
    setInterestRate('');
    setPurpose('');
    setIsNewModalOpen(false);
    loadData();
  };

  const openRepaymentHistory = (loan: WorkerLoan) => {
    setSelectedLoanForHistory(loan);
    setLoanRepayments(payrollService.getRepaymentsForLoan(loan.id));
  };

  // KPIs
  const totalSanctioned = loans.reduce((acc, l) => acc + l.principal_amount, 0);
  const totalRecovered = loans.reduce((acc, l) => acc + l.total_recovered, 0);
  const totalOutstanding = loans.reduce((acc, l) => acc + l.outstanding_balance, 0);
  const activeCount = loans.filter(l => l.status === 'active').length;

  const filteredLoans = loans.filter(l =>
    l.loan_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    l.worker?.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    l.purpose?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Worker Loans & EMI Amortization
            </h1>
            <Badge variant="outline" className="border-teal-300 text-teal-800 bg-teal-50 text-xs">
              Module 06
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Company-sanctioned employee loans with automated monthly payroll deductions and balance ledgers
          </p>
        </div>

        <Button
          onClick={() => setIsNewModalOpen(true)}
          className="bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Sanction New Loan</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Principal Sanctioned</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            ₹{totalSanctioned.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Company Assisted Capital</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Principal Recovered</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-2">
            ₹{totalRecovered.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Recovered via Monthly Salary EMI</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Outstanding Balance</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            ₹{totalOutstanding.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Pending company asset value</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Loan Accounts</span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            {activeCount}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Workers currently under EMI</span>
        </Card>
      </div>

      {/* Loans Table */}
      <Card className="p-4 bg-white border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search loan number, worker or purpose..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9 bg-slate-50 border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">Loan No</th>
                <th className="py-3 px-4 font-medium">Worker Profile</th>
                <th className="py-3 px-4 font-medium">Sanction Details</th>
                <th className="py-3 px-4 font-medium text-right">Principal</th>
                <th className="py-3 px-4 font-medium text-right">Monthly EMI</th>
                <th className="py-3 px-4 font-medium text-right">Recovered</th>
                <th className="py-3 px-4 font-medium text-right">Outstanding</th>
                <th className="py-3 px-4 font-medium text-center">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLoans.map(loan => (
                <tr key={loan.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-900">
                    {loan.loan_number}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-900">{loan.worker?.full_name}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      {loan.worker?.worker_code} • {loan.worker?.trade}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-xs text-slate-700 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{loan.disbursement_date} ({loan.tenure_months} Mos)</span>
                    </div>
                    <div className="text-xs text-slate-500 truncate max-w-xs mt-0.5">{loan.purpose}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-medium text-slate-900">
                    ₹{loan.principal_amount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-800">
                    ₹{loan.emi_amount.toLocaleString('en-IN')}/mo
                  </td>
                  <td className="py-3.5 px-4 text-right font-medium text-emerald-600">
                    ₹{loan.total_recovered.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                    ₹{loan.outstanding_balance.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <Badge variant={loan.status === 'active' ? 'info' : 'success'}>
                      {loan.status.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openRepaymentHistory(loan)}
                      className="text-slate-600 hover:text-slate-900 flex items-center gap-1 ml-auto text-xs"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>History</span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: Sanction New Loan */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Sanction Company Worker Loan"
        maxWidth="xl"
      >
        <form onSubmit={handleCreateLoan} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Select Worker
            </label>
            <select
              className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
              value={workerId}
              onChange={e => setWorkerId(e.target.value)}
              required
            >
              <option value="">Select worker...</option>
              {workers.map(w => (
                <option key={w.id} value={w.id}>
                  {w.full_name} ({w.worker_code} - {w.trade}) [Daily Wage: ₹{w.base_daily_wage}]
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Principal Amount (₹)
              </label>
              <Input
                type="number"
                required
                min="1000"
                step="500"
                placeholder="Enter principal amount"
                value={principalAmount}
                onChange={e => setPrincipalAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Tenure (Months)
              </label>
              <Input
                type="number"
                required
                min="1"
                max="60"
                placeholder="Enter months"
                value={tenureMonths}
                onChange={e => setTenureMonths(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Annual Interest Rate (%)
              </label>
              <Input
                type="number"
                min="0"
                step="0.5"
                placeholder="Enter rate %"
                value={interestRate}
                onChange={e => setInterestRate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Disbursement Mode
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={paymentMode}
                onChange={e => setPaymentMode(e.target.value as any)}
              >
                <option value="bank_transfer">Direct Bank Transfer</option>
                <option value="upi">Company UPI</option>
                <option value="cheque">Bank Cheque</option>
                <option value="cash">Imprest Petty Cash</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Loan Purpose / End-Use
            </label>
            <Input
              required
              value={purpose}
              onChange={e => setPurpose(e.target.value)}
              placeholder="e.g. Tools equipment purchase / medical support"
            />
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
            <div className="flex justify-between text-slate-600">
              <span>Computed Monthly EMI:</span>
              <strong className="text-slate-900 font-mono text-sm">
                ₹{(Number(tenureMonths) || 0) > 0 ? Math.round((Number(principalAmount) || 0) / (Number(tenureMonths) || 1)).toLocaleString('en-IN') : 0} / month
              </strong>
            </div>
            <p className="text-[11px] text-slate-500">
              Deductions will begin automatically in the upcoming active monthly payroll run.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-slate-900 text-white">
              Sanction & Disburse Loan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Repayment History */}
      {selectedLoanForHistory && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedLoanForHistory(null)}
          title={`Repayment History: ${selectedLoanForHistory.loan_number} (${selectedLoanForHistory.worker?.full_name})`}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 rounded-lg text-xs">
              <div>
                <span className="text-slate-500">Principal:</span>
                <p className="font-semibold text-slate-900">₹{selectedLoanForHistory.principal_amount.toLocaleString('en-IN')}</p>
              </div>
              <div>
                <span className="text-slate-500">Recovered:</span>
                <p className="font-semibold text-emerald-600">₹{selectedLoanForHistory.total_recovered.toLocaleString('en-IN')}</p>
              </div>
              <div>
                <span className="text-slate-500">Balance:</span>
                <p className="font-semibold text-slate-900">₹{selectedLoanForHistory.outstanding_balance.toLocaleString('en-IN')}</p>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Source</th>
                    <th className="py-2 px-3 text-right">Repaid</th>
                    <th className="py-2 px-3 text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loanRepayments.map(rep => (
                    <tr key={rep.id}>
                      <td className="py-2 px-3 font-mono">{rep.repayment_date}</td>
                      <td className="py-2 px-3 capitalize text-slate-700">{rep.source.replace('_', ' ')}</td>
                      <td className="py-2 px-3 text-right font-medium text-emerald-600">₹{rep.total_repaid.toLocaleString('en-IN')}</td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">₹{rep.balance_after.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  {loanRepayments.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-400">
                        No repayments recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <Button variant="outline" onClick={() => setSelectedLoanForHistory(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
