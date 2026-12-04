import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Printer, 
  Share2
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { payrollService, numberToWordsRupees } from '../../services/payrollService';
import { PayrollRun, PayrollRunItem } from '../../types/payroll';

export const PayslipViewer: React.FC = () => {
  const { runId, workerId } = useParams<{ runId: string; workerId: string }>();
  const navigate = useNavigate();

  const [run, setRun] = useState<PayrollRun | null>(null);
  const [item, setItem] = useState<PayrollRunItem | null>(null);

  useEffect(() => {
    if (!runId || !workerId) return;
    const runData = payrollService.getPayrollRunById(runId);
    if (runData) {
      setRun(runData.run);
      const matchedItem = runData.items.find(i => i.worker_id === workerId);
      if (matchedItem) {
        setItem(matchedItem);
      }
    }
  }, [runId, workerId]);

  if (!run || !item) {
    return (
      <div className="p-8 text-center text-slate-500">
        <p>Payslip record not found.</p>
        <Button variant="outline" onClick={() => navigate('/payroll')} className="mt-4">
          Back to Payroll
        </Button>
      </div>
    );
  }

  const worker = item.worker;
  const netInWords = numberToWordsRupees(item.net_take_home);

  const handlePrint = () => {
    window.print();
  };

  const handleWhatsAppShare = () => {
    const text = `*UNIVERSAL ERP - PAYSLIP: ${run.title}*\nEmployee: ${worker?.full_name} (${worker?.worker_code})\nDesignation: ${worker?.trade?.toUpperCase()}\nDays Worked: ${item.days_worked} | OT: ${item.overtime_hours} hrs\n*Gross Earnings: ₹${item.gross_earnings.toLocaleString('en-IN')}*\n*Total Deductions: ₹${item.total_deductions.toLocaleString('en-IN')}*\n*NET TAKE-HOME: ₹${item.net_take_home.toLocaleString('en-IN')}*\n_Credited to: ${worker?.bank_name} (${worker?.bank_account_number})_`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto print:m-0 print:p-0">
      {/* Top Controls Bar (hidden during print) */}
      <div className="flex items-center justify-between gap-4 print:hidden">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(`/payroll/${run.id}`)}
          className="text-slate-600 hover:text-slate-900 flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Payroll Run</span>
        </Button>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={handleWhatsAppShare}
            className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            <span>Share WhatsApp</span>
          </Button>

          <Button
            onClick={handlePrint}
            className="bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Print Payslip</span>
          </Button>
        </div>
      </div>

      {/* Official Payslip Printable Document */}
      <Card className="p-8 bg-white border border-slate-300 shadow-sm print:border-none print:shadow-none space-y-6">
        {/* Company Header */}
        <div className="border-b-2 border-slate-900 pb-5">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-slate-900 text-white rounded flex items-center justify-center font-bold text-sm">
                  U
                </div>
                <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">
                  Universal Work, Site & Billing ERP
                </h1>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Chennai Headquarters • GSTIN: 33AAAAA0000A1Z5 • EPFO Reg: TN/MAS/0091823
              </p>
            </div>

            <div className="text-right">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                Salary Statement
              </span>
              <p className="text-base font-bold text-slate-900 font-mono mt-0.5">
                {run.run_number}
              </p>
              <Badge variant="outline" className="text-[11px] font-mono mt-1">
                Pay Period: {run.start_date} to {run.end_date}
              </Badge>
            </div>
          </div>
        </div>

        {/* Worker Profile & Bank KYC Grid */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-xs border-b border-slate-200 pb-5">
          <div className="space-y-1.5">
            <div className="flex justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Employee Name:</span>
              <strong className="text-slate-900">{worker?.full_name}</strong>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Worker ID / Code:</span>
              <strong className="text-slate-900 font-mono">{worker?.worker_code}</strong>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Designation / Trade:</span>
              <strong className="text-slate-900 capitalize">{worker?.trade} ({worker?.skill_level})</strong>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Wage Structure:</span>
              <strong className="text-slate-900 font-mono">₹{worker?.base_daily_wage}/day (OT ₹{worker?.overtime_hourly_rate}/hr)</strong>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Bank & Account:</span>
              <strong className="text-slate-900 font-mono">{worker?.bank_name} - {worker?.bank_account_number}</strong>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">IFSC / UPI ID:</span>
              <strong className="text-slate-900 font-mono">{worker?.bank_ifsc || worker?.upi_id}</strong>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Working Days / Leaves:</span>
              <strong className="text-slate-900 font-mono">{item.days_worked} Days Worked | {item.paid_leaves} Paid Leave</strong>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Overtime Recorded:</span>
              <strong className="text-amber-700 font-mono">{item.overtime_hours} Hours</strong>
            </div>
          </div>
        </div>

        {/* Side-by-Side Earnings and Deductions Table */}
        <div className="grid grid-cols-2 gap-6 text-xs">
          {/* Earnings Column */}
          <div className="space-y-3">
            <div className="bg-slate-100 px-3 py-1.5 font-bold uppercase tracking-wider text-slate-800 text-[11px] rounded flex justify-between">
              <span>Earnings</span>
              <span>Amount (₹)</span>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Basic Earned Wages</span>
                <span className="font-mono font-medium text-slate-900">₹{item.basic_earned.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Overtime Wages ({item.overtime_hours} hrs)</span>
                <span className="font-mono font-medium text-slate-900">₹{item.overtime_earned.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Site Allowance</span>
                <span className="font-mono font-medium text-slate-900">₹{item.site_allowance.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Travel & Food Allowance</span>
                <span className="font-mono font-medium text-slate-900">₹{item.travel_food_allowance.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Performance Incentive / Bonus</span>
                <span className="font-mono font-medium text-slate-900">₹{item.bonus_incentive.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="flex justify-between p-2.5 bg-slate-50 border border-slate-200 rounded font-bold text-slate-900">
              <span>Total Gross Earnings (A)</span>
              <span className="font-mono">₹{item.gross_earnings.toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* Deductions Column */}
          <div className="space-y-3">
            <div className="bg-slate-100 px-3 py-1.5 font-bold uppercase tracking-wider text-slate-800 text-[11px] rounded flex justify-between">
              <span>Deductions</span>
              <span>Amount (₹)</span>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Provident Fund (EPF 12%)</span>
                <span className="font-mono font-medium text-red-600">₹{item.pf_employee.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Employee State Insurance (ESIC 0.75%)</span>
                <span className="font-mono font-medium text-red-600">₹{item.esi_employee.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Professional Tax (PT)</span>
                <span className="font-mono font-medium text-red-600">₹{item.professional_tax.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Company Advance Recovery</span>
                <span className="font-mono font-medium text-amber-700">₹{item.advance_deduction.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Worker Loan EMI Deduction</span>
                <span className="font-mono font-medium text-amber-700">₹{item.loan_emi_deduction.toLocaleString('en-IN')}</span>
              </div>
              {item.damage_penalty > 0 && (
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">Damage / Disciplinary Fine</span>
                  <span className="font-mono font-medium text-red-600">₹{item.damage_penalty.toLocaleString('en-IN')}</span>
                </div>
              )}
            </div>

            <div className="flex justify-between p-2.5 bg-slate-50 border border-slate-200 rounded font-bold text-red-700">
              <span>Total Deductions (B)</span>
              <span className="font-mono">₹{item.total_deductions.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* Net Take-Home Highlight Banner */}
        <div className="p-4 bg-emerald-50 border-2 border-emerald-500 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
              Net Take-Home Salary (A - B)
            </span>
            <p className="text-sm italic text-emerald-900 mt-0.5">
              {netInWords}
            </p>
          </div>
          <div className="text-right">
            <span className="text-3xl font-black text-emerald-800 font-mono">
              ₹{item.net_take_home.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Employer Statutory Contributions Reference */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded text-xs text-slate-600 flex justify-between items-center">
          <div>
            <strong>Employer Statutory Contributions:</strong> PF (12%): ₹{item.pf_employer.toLocaleString('en-IN')} • ESI (3.25%): ₹{item.esi_employer.toLocaleString('en-IN')}
          </div>
          <div className="font-mono font-medium text-slate-900">
            Total CTC: ₹{(item.gross_earnings + item.pf_employer + item.esi_employer).toLocaleString('en-IN')}
          </div>
        </div>

        {/* Signatures Footer */}
        <div className="pt-10 flex justify-between text-xs text-slate-500">
          <div className="text-center w-48 border-t border-slate-400 pt-1">
            <span>Prepared By (Accountant)</span>
          </div>
          <div className="text-center w-48 border-t border-slate-400 pt-1">
            <span>Verified By (HR / GM)</span>
          </div>
          <div className="text-center w-48 border-t border-slate-400 pt-1">
            <span>Employee Signature / Ack</span>
          </div>
        </div>
      </Card>
    </div>
  );
};
