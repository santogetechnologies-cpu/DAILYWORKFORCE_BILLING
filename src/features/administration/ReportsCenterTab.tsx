import React, { useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { worksService } from '../../services/worksService';
import { billingService } from '../../services/billingService';
import { workforceService } from '../../services/workforceService';
import { payrollService } from '../../services/payrollService';
import { inventoryService } from '../../services/inventoryService';
import { vendorService } from '../../services/vendorService';
import { financeService } from '../../services/financeService';
import { adminService } from '../../services/adminService';

type PdfReportCategory =
  | 'sales'
  | 'projects'
  | 'profitability'
  | 'billing'
  | 'collections'
  | 'workforce'
  | 'inventory'
  | 'vendors'
  | 'expenses'
  | 'compliance'
  | 'control';

const REPORT_CATEGORIES: { key: PdfReportCategory; label: string; subtitle: string }[] = [
  { key: 'sales', label: 'Sales', subtitle: 'Enquiry conversion, quotation status, lost opportunities' },
  { key: 'projects', label: 'Projects', subtitle: 'Work status, progress, delays, completion' },
  { key: 'profitability', label: 'Profitability', subtitle: 'Site P&L, budget vs actual, margin' },
  { key: 'billing', label: 'Billing', subtitle: 'Running bills, final bills, WIP, unbilled work' },
  { key: 'collections', label: 'Collections', subtitle: 'Receivables, overdue payments, cash flow' },
  { key: 'workforce', label: 'Workforce', subtitle: 'Attendance, payroll, overtime, productivity' },
  { key: 'inventory', label: 'Inventory', subtitle: 'Stock, transfers, returns, wastage' },
  { key: 'vendors', label: 'Vendors', subtitle: 'Subcontract costs, payables, rate comparison' },
  { key: 'expenses', label: 'Expenses', subtitle: 'Site expenses, overhead, imprest' },
  { key: 'compliance', label: 'Compliance', subtitle: 'GST, TDS, payroll statutory reports' },
  { key: 'control', label: 'Control', subtitle: 'Audit, discounts, overrides, financial variances' },
];

const fmtINR = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const ReportsCenterTab: React.FC = () => {
  const [category, setCategory] = useState<PdfReportCategory>('sales');

  const enquiries = worksService.getEnquiries();
  const works = worksService.getWorks();
  const quotations = billingService.getQuotations();
  const invoices = billingService.getInvoices();
  const payments = financeService.getPayments();
  const profitabilities = financeService.getAllProjectProfitabilities();
  const workers = workforceService.getWorkers();
  const attendance = workforceService.getAttendance();
  const payrollRuns = payrollService.getPayrollRuns();
  const availability = inventoryService.getStockAvailability();
  const movements = inventoryService.getStockMovements();
  const vendors = vendorService.getVendors();
  const subOrders = vendorService.getSubcontractOrders();
  const subBills = vendorService.getSubcontractBills();
  const expenses = financeService.getExpenses();
  const auditLogs = adminService.getAuditLogs();

  const buildReport = (): { headers: string[]; rows: (string | number)[][] } => {
    switch (category) {
      case 'sales':
        return {
          headers: ['Doc Type', 'Number', 'Customer / Party', 'Amount (₹)', 'Status', 'Notes / Lost Reason'],
          rows: [
            ...enquiries.map(e => [
              'Enquiry',
              e.enquiry_number,
              e.customer_name,
              e.estimated_budget,
              e.status,
              e.lost_reason || e.requirements_summary || '—',
            ]),
            ...quotations.map(q => [
              'Quotation',
              q.quotation_number,
              q.customer?.company_name || q.customer?.name || q.customer_id,
              q.grand_total,
              q.status,
              `Margin ${q.target_profit_margin_pct}% · Discount ${q.discount_pct}%`,
            ]),
          ],
        };

      case 'projects':
        return {
          headers: ['Work No', 'Title', 'Mode', 'Status', 'Progress %', 'Contract Value (₹)', 'Target End'],
          rows: works.map(w => [
            w.work_number,
            w.title,
            w.work_mode,
            w.status,
            `${w.progress_percentage}%`,
            w.contract_value + (w.approved_variations_value || 0),
            w.target_completion_date || '—',
          ]),
        };

      case 'profitability':
        return {
          headers: ['Work No', 'Project', 'Contract Value (₹)', 'Earned Revenue (₹)', 'Total Costs (₹)', 'Gross Profit (₹)', 'Margin %'],
          rows: profitabilities.map(p => {
            const margin = p.earned_revenue > 0 ? ((p.gross_profit / p.earned_revenue) * 100).toFixed(1) : '0.0';
            return [
              p.work_number,
              p.title,
              p.contract_value,
              p.earned_revenue,
              p.total_direct_costs,
              p.gross_profit,
              `${margin}%`,
            ];
          }),
        };

      case 'billing':
        return {
          headers: ['Invoice No', 'Type', 'Date', 'Taxable (₹)', 'GST (₹)', 'Retention (₹)', 'Net Payable (₹)', 'Status'],
          rows: invoices.map(i => [
            i.invoice_number,
            i.invoice_type,
            i.bill_date,
            i.taxable_amount,
            (i.cgst_amount || 0) + (i.sgst_amount || 0) + (i.igst_amount || 0),
            i.retention_deducted,
            i.net_payable,
            i.status,
          ]),
        };

      case 'collections':
        return {
          headers: ['Source', 'Ref / Invoice No', 'Date', 'Mode', 'Amount / Due (₹)', 'Status'],
          rows: [
            ...payments.map(p => [
              'Receipt',
              p.receipt_number,
              p.payment_date,
              p.payment_mode,
              p.amount,
              'Collected',
            ]),
            ...invoices
              .filter(i => (i.balance_due ?? i.net_payable - (i.amount_paid || 0)) > 0)
              .map(i => [
                'Receivable Due',
                i.invoice_number,
                i.due_date,
                'Pending',
                i.balance_due ?? Math.max(0, i.net_payable - (i.amount_paid || 0)),
                i.status,
              ]),
          ],
        };

      case 'workforce':
        return {
          headers: ['Record', 'Code / Period', 'Name / Scope', 'Trade / Metric', 'Base Rate / Payable (₹)', 'Status'],
          rows: [
            ...workers.map(w => [
              'Worker',
              w.worker_code,
              w.full_name,
              `${w.trade} (${w.pay_mode})`,
              w.base_daily_wage || w.base_monthly_salary || w.base_hourly_rate || 0,
              w.status,
            ]),
            ...payrollRuns.map(r => [
              'Payroll Run',
              r.run_number,
              `${r.start_date} to ${r.end_date}`,
              `${r.total_workers} workers`,
              r.total_net_pay,
              r.status,
            ]),
          ],
        };

      case 'inventory':
        return {
          headers: ['SKU', 'Material Item', 'On Hand', 'Available to Issue', 'Min Level', 'Stock Value (₹)', 'Status'],
          rows: availability.map(a => [
            a.item.item_code,
            a.item.name,
            `${a.totalAvailableQty} ${a.item.uom}`,
            `${a.availableToIssueQty} ${a.item.uom}`,
            a.minStockLevel,
            a.valuationAtPurchaseCost,
            a.status,
          ]),
        };

      case 'vendors':
        return {
          headers: ['Entity', 'Code / Bill No', 'Vendor / Subcontractor', 'Order / Bill Value (₹)', 'TDS / Balance (₹)', 'Status'],
          rows: [
            ...vendors.map(v => [
              'Vendor Master',
              v.vendor_code,
              v.company_name || v.name,
              0,
              v.outstanding_payable,
              v.is_active ? 'Active' : 'Inactive',
            ]),
            ...subOrders.map(o => [
              'Subcontract Order',
              o.order_number,
              o.vendor_name || o.vendor_id,
              o.order_value,
              o.advance_paid,
              o.status,
            ]),
            ...subBills.map(b => [
              'Vendor Bill',
              b.bill_number,
              b.vendor_name || b.vendor_id,
              b.gross_amount,
              b.tds_deduction,
              b.status,
            ]),
          ],
        };

      case 'expenses':
        return {
          headers: ['Date', 'Work / Project', 'Category', 'Payment Source', 'Description', 'Amount (₹)', 'Status'],
          rows: expenses.map(e => [
            e.expense_date,
            e.work_title || e.work_id,
            e.category,
            e.payment_source,
            e.description,
            e.amount,
            e.approval_status,
          ]),
        };

      case 'compliance': {
        const totalOutGst = invoices.reduce(
          (s, i) => s + (i.cgst_amount || 0) + (i.sgst_amount || 0) + (i.igst_amount || 0),
          0
        );
        const totalTds = subBills.reduce((s, b) => s + (b.tds_deduction || 0), 0);
        const totalPfEsi = payrollRuns.reduce(
          (s, r) => s + (r.total_statutory_pf_ee || 0) + (r.total_statutory_esi_ee || 0),
          0
        );
        return {
          headers: ['Statutory Head', 'Source Register', 'Records Count', 'Tax / Deduction Total (₹)'],
          rows: [
            ['Output GST (CGST + SGST + IGST)', 'Tax & RA Invoices', invoices.length, totalOutGst],
            ['Vendor TDS Withheld (194C / 194J)', 'Subcontractor Bills', subBills.length, totalTds],
            ['Payroll Statutory (PF / ESI / PT)', 'Payroll Runs', payrollRuns.length, totalPfEsi],
          ],
        };
      }

      case 'control':
        return {
          headers: ['Timestamp', 'Action', 'Module / Entity', 'Actor', 'Audit Summary'],
          rows: [
            ...auditLogs.slice(0, 50).map(l => [
              l.created_at,
              l.action,
              l.entity_name,
              l.performer_name,
              l.entity_id,
            ]),
            ...quotations
              .filter(q => q.discount_pct > 0)
              .map(q => [
                q.created_at,
                'DISCOUNT',
                `Quotation ${q.quotation_number}`,
                q.discount_approved_by || 'Pending',
                `Discount ${q.discount_pct}% (${q.discount_approval_status})`,
              ]),
            ...movements
              .filter(m => m.transaction_type.startsWith('adjustment'))
              .map(m => [
                m.movement_date,
                'STOCK_ADJUST',
                m.item_name || m.item_id,
                m.approved_by || m.created_by_name,
                `${m.direction === 'in' ? '+' : '-'}${m.quantity} ${m.uom || ''}`,
              ]),
          ],
        };
    }
  };

  const activeDef = REPORT_CATEGORIES.find(c => c.key === category)!;
  const data = buildReport();

  const handleExportCsv = () => {
    const csv = [
      data.headers.join(','),
      ...data.rows.map(row => row.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `erp_report_${category}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <Card className="lg:col-span-3 p-3 space-y-1 h-fit">
        <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Enterprise Reports
        </div>
        {REPORT_CATEGORIES.map(c => (
          <button
            key={c.key}
            type="button"
            onClick={() => setCategory(c.key)}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-all cursor-pointer ${
              category === c.key
                ? 'bg-emerald-700 text-white font-semibold'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {c.label}
          </button>
        ))}
      </Card>

      <Card className="lg:col-span-9 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-4 h-4 text-emerald-700 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">{activeDef.label} Report</h2>
              <p className="text-xs text-slate-500">{activeDef.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="neutral">{data.rows.length} rows</Badge>
            <Button size="sm" variant="secondary" icon={<Download className="w-3.5 h-3.5" />} onClick={handleExportCsv}>
              Export CSV
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
              <tr>
                {data.headers.map(h => (
                  <th key={h} className="px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {data.rows.length === 0 ? (
                <tr>
                  <td colSpan={data.headers.length} className="px-6 py-10 text-center text-slate-400">
                    No database records available for {activeDef.label} yet ({attendance.length} attendance logs indexed).
                  </td>
                </tr>
              ) : (
                data.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {row.map((cell, ci) => {
                      const isMoney = (data.headers[ci] || '').includes('₹');
                      return (
                        <td key={ci} className="px-4 py-3 text-slate-800 font-medium">
                          {isMoney && typeof cell === 'number' ? fmtINR(cell) : cell}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
