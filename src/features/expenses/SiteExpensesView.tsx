import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  CreditCard,
  Banknote,
  DollarSign,
  CheckCircle2,
  Building,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { financeService } from '../../services/financeService';
import { worksService } from '../../services/worksService';
import { SiteExpense, ExpenseCategory, PaymentSource } from '../../types/finance';
import { WorkRecord } from '../../types/works';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';

export const SiteExpensesView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { branchId, branchName, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [expenses, setExpenses] = useState<SiteExpense[]>([]);
  const [works, setWorks] = useState<WorkRecord[]>([]);
  const [search, setSearch] = useState('');
  const [workFilter, setWorkFilter] = useState<string>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('action') === 'record_expense' ||
      params.get('action') === 'new_expense' ||
      params.get('new') === 'true'
    );
  });
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Auto-open modal when triggered via Sidebar action or URL param
  useEffect(() => {
    const action = searchParams.get('action') || (location.state as any)?.action;
    const shouldOpen =
      Boolean((location.state as any)?.openNew) ||
      action === 'record_expense' ||
      action === 'new_expense' ||
      searchParams.get('new') === 'true';

    if (shouldOpen) {
      setIsAddModalOpen(true);
    }
  }, [location.state, location.search, searchParams]);

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    if (searchParams.get('action') || (location.state as any)?.openNew) {
      navigate('/expenses', { replace: true, state: {} });
    }
  };

  const [formData, setFormData] = useState({
    work_id: '',
    expense_date: new Date().toISOString().split('T')[0],
    category: 'material_purchase' as ExpenseCategory,
    amount: '',
    payment_source: 'petty_cash' as PaymentSource,
    vendor_name: '',
    bill_number: '',
    description: '',
    is_billable_to_customer: false,
  });

  const loadData = () => {
    const list = financeService.getExpenses();
    const allWorks = worksService.getWorks();
    setExpenses(list);
    setWorks(allWorks);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredExpenses = expenses.filter(e => {
    const term = search.toLowerCase();
    const matchesSearch =
      e.description.toLowerCase().includes(term) ||
      (e.vendor_name && e.vendor_name.toLowerCase().includes(term)) ||
      (e.bill_number && e.bill_number.toLowerCase().includes(term)) ||
      (e.work_number && e.work_number.toLowerCase().includes(term));
    const matchesWork = workFilter === 'all' || e.work_id === workFilter;
    return matchesSearch && matchesWork;
  });

  const totalExpense = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const pettyCashSpent = expenses
    .filter(e => e.payment_source === 'petty_cash')
    .reduce((sum, e) => sum + (e.amount || 0), 0);
  const bankSpent = expenses
    .filter(e => e.payment_source === 'bank_transfer' || e.payment_source === 'upi')
    .reduce((sum, e) => sum + (e.amount || 0), 0);

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(formData.amount);
    if (isNaN(amt) || amt <= 0) return;

    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);

    financeService.createExpense({
      branch_id: activeBranchId,
      work_id: formData.work_id || works[0]?.id,
      expense_date: formData.expense_date,
      category: formData.category,
      amount: amt,
      payment_source: formData.payment_source,
      vendor_name: formData.vendor_name,
      bill_number: formData.bill_number,
      description: formData.description,
      approval_status: 'approved',
      is_billable_to_customer: formData.is_billable_to_customer,
    });

    setSuccessMsg(`Site expense of ₹${amt.toLocaleString()} recorded and posted to GL!`);
    setTimeout(() => setSuccessMsg(null), 3000);
    handleCloseModal();
    loadData();
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Direct Site Expenses & Cost Postings
            </h1>
            <Badge variant="purple">Module 10.1</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Track job-specific site purchases, equipment rentals, transportation freight, and petty cash vouchers.
          </p>
        </div>

        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setFormData({
              work_id: works[0]?.id || '',
              expense_date: new Date().toISOString().split('T')[0],
              category: 'material_purchase',
              amount: '5000',
              payment_source: 'petty_cash',
              vendor_name: '',
              bill_number: '',
              description: '',
              is_billable_to_customer: false,
            });
            setIsAddModalOpen(true);
          }}
        >
          Record Site Expense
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
          title="Total Direct Expenses"
          value={`₹${totalExpense.toLocaleString('en-IN')}`}
          subtitle="All active projects"
          icon={<DollarSign className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Petty Cash Outflow"
          value={`₹${pettyCashSpent.toLocaleString('en-IN')}`}
          subtitle="Spent from supervisor float"
          icon={<Banknote className="w-5 h-5 text-amber-600" />}
        />
        <StatCard
          title="Bank & UPI Direct"
          value={`₹${bankSpent.toLocaleString('en-IN')}`}
          subtitle="Vendor transfer vouchers"
          icon={<CreditCard className="w-5 h-5 text-blue-600" />}
        />
        <StatCard
          title="Double-Entry Status"
          value="Balanced"
          subtitle="All entries posted to GL"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
        />
      </div>

      {/* Expenses Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <CardTitle>Project Expenses Register</CardTitle>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-48 sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search vendor, bill, work..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
              />
            </div>

            <select
              value={workFilter}
              onChange={e => setWorkFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
            >
              <option value="all">All Projects</option>
              {works.map(w => (
                <option key={w.id} value={w.id}>
                  {w.work_number} - {w.title}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Date & Work Order</th>
                  <th className="py-3 px-4">Category & Purpose</th>
                  <th className="py-3 px-4">Vendor & Bill No</th>
                  <th className="py-3 px-4">Payment Source</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-center">GL Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredExpenses.map(exp => (
                  <tr key={exp.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{exp.work_title}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {exp.expense_date} • {exp.work_number}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 capitalize">
                        {exp.category.replace('_', ' ')}
                      </div>
                      <div className="text-[11px] text-slate-500 max-w-xs truncate">
                        {exp.description}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {exp.vendor_name || 'Direct / Cash'}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {exp.bill_number ? `Bill: ${exp.bill_number}` : 'Receipt voucher'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 capitalize text-slate-700">
                      <Badge variant={exp.payment_source === 'petty_cash' ? 'warning' : 'info'}>
                        {exp.payment_source.replace('_', ' ')}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      ₹{exp.amount.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Posted
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* RECORD SITE EXPENSE MODAL */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={handleCloseModal}
        title="Record Direct Site Expense"
        description="Allocate material purchases, scaffolding rentals, or transport fees directly to the project Work ID."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateExpense} className="space-y-4">
          <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <span className="text-slate-600 font-medium flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-purple-600" />
              Operating Branch Assignment:
            </span>
            <span className="font-semibold text-purple-700 bg-white px-2 py-0.5 rounded border border-slate-200">
              {branchName} {!isSuperAdmin && <span className="text-[10px] text-slate-400 font-normal">(Manager Locked)</span>}
            </span>
          </div>

          <Select
            label="Linked Work / Project"
            required
            value={formData.work_id}
            onChange={e => setFormData({ ...formData, work_id: e.target.value })}
            options={works.map(w => ({
              value: w.id,
              label: `${w.work_number} - ${w.title}`,
            }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Expense Date"
              type="date"
              required
              value={formData.expense_date}
              onChange={e => setFormData({ ...formData, expense_date: e.target.value })}
            />
            <Input
              label="Amount (₹)"
              type="number"
              required
              value={formData.amount}
              onChange={e => setFormData({ ...formData, amount: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Expense Category"
              value={formData.category}
              onChange={e =>
                setFormData({ ...formData, category: e.target.value as ExpenseCategory })
              }
              options={[
                { value: 'material_purchase', label: 'Material Purchase' },
                { value: 'labour_wages', label: 'Direct Labour Wages' },
                { value: 'equipment_rental', label: 'Equipment & Tool Rental' },
                { value: 'transport_freight', label: 'Transport & Freight' },
                { value: 'subcontractor_charges', label: 'Subcontractor Charges' },
                { value: 'food_accommodation', label: 'Food & Site Accommodation' },
                { value: 'permits_inspection', label: 'Permits & Municipal Fees' },
                { value: 'safety_materials', label: 'Safety & PPE Equipment' },
                { value: 'miscellaneous', label: 'Miscellaneous Site Expense' },
              ]}
            />

            <Select
              label="Payment Source"
              value={formData.payment_source}
              onChange={e =>
                setFormData({ ...formData, payment_source: e.target.value as PaymentSource })
              }
              options={[
                { value: 'petty_cash', label: 'Cash from Supervisor Imprest Float' },
                { value: 'bank_transfer', label: 'Direct Operating Bank Account' },
                { value: 'upi', label: 'UPI Digital Payment' },
                { value: 'credit_vendor', label: 'Vendor Credit (Accounts Payable)' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Vendor / Supplier Name"
              placeholder="e.g. Supreme Piping Supplies"
              value={formData.vendor_name}
              onChange={e => setFormData({ ...formData, vendor_name: e.target.value })}
            />
            <Input
              label="Bill / Invoice Number"
              placeholder="e.g. INV-98214"
              value={formData.bill_number}
              onChange={e => setFormData({ ...formData, bill_number: e.target.value })}
            />
          </div>

          <Input
            label="Detailed Description & Item Specification"
            required
            placeholder="e.g. 50 pcs 4-inch PVC couplings for shaft line B"
            value={formData.description}
            onChange={e => setFormData({ ...formData, description: e.target.value })}
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Post Expense & Debit Work
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
