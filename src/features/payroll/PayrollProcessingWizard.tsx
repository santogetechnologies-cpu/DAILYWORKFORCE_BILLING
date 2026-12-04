import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  CheckCircle2, 
  Send, 
  Calendar, 
  Edit3, 
  FileText, 
  Search, 
  Users 
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { payrollService } from '../../services/payrollService';
import { PayrollRun, PayrollRunItem } from '../../types/payroll';

export const PayrollProcessingWizard: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [run, setRun] = useState<PayrollRun | null>(null);
  const [items, setItems] = useState<PayrollRunItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingItem, setEditingItem] = useState<PayrollRunItem | null>(null);

  // Edit Item Form State
  const [siteAllowance, setSiteAllowance] = useState(0);
  const [travelFoodAllowance, setTravelFoodAllowance] = useState(0);
  const [bonusIncentive, setBonusIncentive] = useState(0);
  const [damagePenalty, setDamagePenalty] = useState(0);
  const [advanceDeduction, setAdvanceDeduction] = useState(0);
  const [loanEmiDeduction, setLoanEmiDeduction] = useState(0);

  const loadRunDetails = () => {
    if (!id) return;
    const data = payrollService.getPayrollRunById(id);
    if (data) {
      setRun({ ...data.run });
      setItems([...data.items]);
    }
  };

  useEffect(() => {
    loadRunDetails();
  }, [id]);

  const handleApprove = () => {
    if (!id) return;
    payrollService.approvePayrollRun(id, 'General Manager / Financial Controller');
    loadRunDetails();
  };

  const handleDisburse = () => {
    if (!id) return;
    payrollService.disbursePayrollRun(id);
    loadRunDetails();
  };

  const openEditModal = (item: PayrollRunItem) => {
    setEditingItem(item);
    setSiteAllowance(item.site_allowance || 0);
    setTravelFoodAllowance(item.travel_food_allowance || 0);
    setBonusIncentive(item.bonus_incentive || 0);
    setDamagePenalty(item.damage_penalty || 0);
    setAdvanceDeduction(item.advance_deduction || 0);
    setLoanEmiDeduction(item.loan_emi_deduction || 0);
  };

  const handleSaveItemEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    payrollService.updatePayrollRunItem(editingItem.id, {
      site_allowance: Number(siteAllowance),
      travel_food_allowance: Number(travelFoodAllowance),
      bonus_incentive: Number(bonusIncentive),
      damage_penalty: Number(damagePenalty),
      advance_deduction: Number(advanceDeduction),
      loan_emi_deduction: Number(loanEmiDeduction),
    });

    setEditingItem(null);
    loadRunDetails();
  };

  if (!run) {
    return (
      <div className="p-8 text-center text-slate-500">
        <p>Loading payroll run record...</p>
      </div>
    );
  }

  const filteredItems = items.filter(i => 
    i.worker?.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    i.worker?.worker_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    i.worker?.trade.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/payroll')}
            className="text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            <span>All Runs</span>
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {run.title}
              </h1>
              <Badge
                variant={
                  run.status === 'disbursed'
                    ? 'success'
                    : run.status === 'approved'
                    ? 'info'
                    : 'warning'
                }
              >
                {run.status.toUpperCase()}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5 flex items-center gap-2">
              <span>{run.run_number}</span>
              <span>•</span>
              <Calendar className="w-3.5 h-3.5 text-slate-400 inline" />
              <span>{run.start_date} to {run.end_date}</span>
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {run.status === 'calculated' && (
            <Button
              onClick={handleApprove}
              className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Approve Payroll Run</span>
            </Button>
          )}

          {(run.status === 'approved' || run.status === 'calculated') && (
            <Button
              onClick={handleDisburse}
              className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>Disburse Batch Salary</span>
            </Button>
          )}

          {run.status === 'disbursed' && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-md text-emerald-800 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Disbursed & Reconciled ({run.disbursed_at?.slice(0, 10)})</span>
            </div>
          )}
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Gross Payroll Earnings</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            ₹{run.total_gross_pay.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Wages + Overtime + Site Allowances</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Deductions</span>
          <p className="text-2xl font-bold text-red-600 mt-1">
            ₹{run.total_deductions.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">PF, ESI, PT, Loans & Advances</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Net Take-Home Payable</span>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            ₹{run.total_net_pay.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Bank Batch Transfer Total</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Statutory Remittance</span>
          <p className="text-2xl font-bold text-indigo-700 mt-1">
            ₹{(run.total_statutory_pf_ee + run.total_statutory_pf_er).toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Combined EPFO Challan Value</span>
        </Card>
      </div>

      {/* Line Items Table */}
      <Card className="p-4 bg-white border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Filter worker by name, code or trade..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9 bg-slate-50 border-slate-200 text-sm"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
            <Users className="w-4 h-4 text-slate-400" />
            <span>{filteredItems.length} Worker Line Items</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 font-semibold">Worker Details</th>
                <th className="py-3 px-3 font-semibold text-center">Days / OT</th>
                <th className="py-3 px-3 font-semibold text-right">Basic Wages</th>
                <th className="py-3 px-3 font-semibold text-right">OT & Allowances</th>
                <th className="py-3 px-3 font-semibold text-right">Gross Earned</th>
                <th className="py-3 px-3 font-semibold text-right">PF (12%)</th>
                <th className="py-3 px-3 font-semibold text-right">ESI (0.75%)</th>
                <th className="py-3 px-3 font-semibold text-right">Advance / Loan</th>
                <th className="py-3 px-3 font-semibold text-right">Deductions</th>
                <th className="py-3 px-3 font-semibold text-right">Net Take-Home</th>
                <th className="py-3 px-3 font-semibold text-center">Status</th>
                <th className="py-3 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-900">{item.worker?.full_name}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {item.worker?.worker_code} • {item.worker?.trade} (₹{item.worker?.base_daily_wage}/d)
                    </div>
                  </td>

                  <td className="py-3 px-3 text-center font-mono">
                    <div>{item.days_worked} Days</div>
                    <div className="text-[11px] text-amber-600">+{item.overtime_hours} hrs OT</div>
                  </td>

                  <td className="py-3 px-3 text-right font-medium text-slate-900 font-mono">
                    ₹{item.basic_earned.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-slate-700">
                    <div>₹{(item.overtime_earned + item.site_allowance + item.travel_food_allowance + item.bonus_incentive).toLocaleString('en-IN')}</div>
                    {item.site_allowance > 0 && <span className="text-[10px] text-emerald-600 block">Site: ₹{item.site_allowance}</span>}
                  </td>

                  <td className="py-3 px-3 text-right font-bold text-slate-900 font-mono">
                    ₹{item.gross_earnings.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-slate-600">
                    ₹{item.pf_employee.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-slate-600">
                    ₹{item.esi_employee.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-amber-700">
                    {item.advance_deduction > 0 && <div>Adv: ₹{item.advance_deduction}</div>}
                    {item.loan_emi_deduction > 0 && <div>EMI: ₹{item.loan_emi_deduction}</div>}
                    {item.advance_deduction === 0 && item.loan_emi_deduction === 0 && <span>-</span>}
                  </td>

                  <td className="py-3 px-3 text-right font-medium text-red-600 font-mono">
                    -₹{item.total_deductions.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-bold text-emerald-700 font-mono text-sm">
                    ₹{item.net_take_home.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-center">
                    <Badge variant={item.payment_status === 'paid' ? 'success' : 'warning'}>
                      {item.payment_status.toUpperCase()}
                    </Badge>
                  </td>

                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {run.status !== 'disbursed' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(item)}
                          className="h-7 w-7 p-0 text-slate-500 hover:text-slate-800"
                          title="Adjust allowances/deductions"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/payroll/${run.id}/payslip/${item.worker_id}`)}
                        className="h-7 px-2 text-slate-700 hover:text-slate-900 flex items-center gap-1 font-medium text-xs"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Payslip</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Edit Line Item Modal */}
      {editingItem && (
        <Modal
          isOpen={true}
          onClose={() => setEditingItem(null)}
          title={`Adjust Payroll Item: ${editingItem.worker?.full_name}`}
        >
          <form onSubmit={handleSaveItemEdit} className="space-y-4">
            <div className="p-3 bg-slate-50 rounded-lg text-xs flex justify-between">
              <div>
                <span className="text-slate-500">Base Earned:</span>{' '}
                <strong className="text-slate-800">₹{editingItem.basic_earned}</strong>
              </div>
              <div>
                <span className="text-slate-500">Overtime:</span>{' '}
                <strong className="text-slate-800">₹{editingItem.overtime_earned}</strong>
              </div>
              <div>
                <span className="text-slate-500">PF EE:</span>{' '}
                <strong className="text-slate-800">₹{editingItem.pf_employee}</strong>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Site Allowance (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={siteAllowance}
                  onChange={e => setSiteAllowance(Number(e.target.value))}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Travel & Food (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={travelFoodAllowance}
                  onChange={e => setTravelFoodAllowance(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Bonus / Incentive (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={bonusIncentive}
                  onChange={e => setBonusIncentive(Number(e.target.value))}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Damage / Disciplinary Fine (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={damagePenalty}
                  onChange={e => setDamagePenalty(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Advance Deduction (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={advanceDeduction}
                  onChange={e => setAdvanceDeduction(Number(e.target.value))}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Loan EMI Deduction (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={loanEmiDeduction}
                  onChange={e => setLoanEmiDeduction(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={() => setEditingItem(null)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-slate-900 text-white">
                Save & Recalculate
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
