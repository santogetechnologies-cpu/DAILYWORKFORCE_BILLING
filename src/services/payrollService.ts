import { 
  WorkerLoan, 
  LoanRepayment, 
  PayrollRun, 
  PayrollRunItem, 
  WorkerExitSettlement,
  PayrollPeriodType,
  ExitReasonType
} from '../types/payroll';
import { generateUUID } from '../utils/uuid';
import { workforceService } from './workforceService';
import { adminService } from './adminService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
} from './persistenceHelper';

export function numberToWordsRupees(num: number): string {
  if (!num || isNaN(num)) return 'Zero Rupees Only';
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const n = ('000000000' + Math.floor(num)).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return 'Zero Rupees Only';
  let str = '';
  str += (Number(n[1]) !== 0) ? (a[Number(n[1])] || b[Number(n[1][0])] + ' ' + a[Number(n[1][1])]) + 'Crore ' : '';
  str += (Number(n[2]) !== 0) ? (a[Number(n[2])] || b[Number(n[2][0])] + ' ' + a[Number(n[2][1])]) + 'Lakh ' : '';
  str += (Number(n[3]) !== 0) ? (a[Number(n[3])] || b[Number(n[3][0])] + ' ' + a[Number(n[3][1])]) + 'Thousand ' : '';
  str += (Number(n[4]) !== 0) ? (a[Number(n[4])] || b[Number(n[4][0])] + ' ' + a[Number(n[4][1])]) + 'Hundred ' : '';
  str += (Number(n[5]) !== 0) ? ((str !== '') ? 'and ' : '') + (a[Number(n[5])] || b[Number(n[5][0])] + ' ' + a[Number(n[5][1])]) : '';
  return str.trim() ? str.trim() + ' Rupees Only' : 'Zero Rupees Only';
}

class PayrollStore extends BaseStore {
  private loans: WorkerLoan[] = [];
  private repayments: LoanRepayment[] = [];
  private runs: PayrollRun[] = [];
  private items: PayrollRunItem[] = [];
  private exitSettlements: WorkerExitSettlement[] = [];

  constructor() {
    super();
    this.loans = loadCache<WorkerLoan[]>('erp_worker_loans', []);
    this.repayments = loadCache<LoanRepayment[]>('erp_loan_repayments', []);
    this.runs = loadCache<PayrollRun[]>('erp_payroll_runs', []);
    this.items = loadCache<PayrollRunItem[]>('erp_payroll_run_items', []);
    this.exitSettlements = loadCache<WorkerExitSettlement[]>('erp_exit_settlements', []);

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [remoteLoans, remoteRepayments, remoteRuns, remoteItems, remoteSettlements] = await Promise.all([
      safeFetch<WorkerLoan>('worker_loans'),
      safeFetch<LoanRepayment>('loan_repayments'),
      safeFetch<PayrollRun>('payroll_runs'),
      safeFetch<PayrollRunItem>('payroll_run_items'),
      safeFetch<WorkerExitSettlement>('worker_exit_settlements'),
    ]);

    let changed = false;
    if (remoteLoans) {
      this.loans = remoteLoans;
      saveCache('erp_worker_loans', this.loans);
      changed = true;
    }
    if (remoteRepayments) {
      this.repayments = remoteRepayments;
      saveCache('erp_loan_repayments', this.repayments);
      changed = true;
    }
    if (remoteRuns) {
      this.runs = remoteRuns;
      saveCache('erp_payroll_runs', this.runs);
      changed = true;
    }
    if (remoteItems) {
      this.items = remoteItems;
      saveCache('erp_payroll_run_items', this.items);
      changed = true;
    }
    if (remoteSettlements) {
      this.exitSettlements = remoteSettlements;
      saveCache('erp_exit_settlements', this.exitSettlements);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // --- LOANS ---
  public getLoans(): WorkerLoan[] {
    const workers = workforceService.getWorkers();
    return this.loans.map(loan => ({
      ...loan,
      worker: workers.find(w => w.id === loan.worker_id),
    }));
  }

  public getLoanById(id: string): WorkerLoan | undefined {
    return this.getLoans().find(l => l.id === id);
  }

  public getRepaymentsForLoan(loanId: string): LoanRepayment[] {
    return this.repayments.filter(r => r.loan_id === loanId);
  }

  public createLoan(data: {
    worker_id: string;
    principal_amount: number;
    interest_rate_annual?: number;
    tenure_months: number;
    purpose?: string;
    payment_mode?: 'bank_transfer' | 'cheque' | 'cash' | 'upi';
    reference_number?: string;
  }): WorkerLoan {
    if (data.principal_amount <= 0 || data.tenure_months <= 0) {
      throw new Error('Principal amount and tenure must be positive.');
    }

    const interestRate = data.interest_rate_annual || 0;
    let emi = 0;
    if (interestRate === 0) {
      emi = Math.round((data.principal_amount / data.tenure_months) * 100) / 100;
    } else {
      const monthlyRate = interestRate / (12 * 100);
      emi = Math.round((data.principal_amount * monthlyRate * Math.pow(1 + monthlyRate, data.tenure_months)) / (Math.pow(1 + monthlyRate, data.tenure_months) - 1));
    }

    const loanCount = this.loans.length + 1;
    const loanNumber = `LN-2026-${String(loanCount).padStart(3, '0')}`;

    const newLoan: WorkerLoan = {
      id: generateUUID(),
      worker_id: data.worker_id,
      loan_number: loanNumber,
      disbursement_date: new Date().toISOString().split('T')[0],
      principal_amount: data.principal_amount,
      interest_rate_annual: interestRate,
      tenure_months: data.tenure_months,
      emi_amount: emi,
      total_recovered: 0,
      outstanding_balance: data.principal_amount,
      purpose: data.purpose || 'Personal / Tool Support',
      payment_mode: data.payment_mode || 'bank_transfer',
      reference_number: data.reference_number || `NEFT-${Date.now().toString().slice(-6)}`,
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.loans.unshift(newLoan);
    saveCache('erp_worker_loans', this.loans);
    this.notify();

    safeInsert('worker_loans', newLoan);

    return newLoan;
  }

  // --- PAYROLL RUNS ---
  public getPayrollRuns(): PayrollRun[] {
    return [...this.runs];
  }

  public getPayrollRunById(id: string): { run: PayrollRun; items: PayrollRunItem[] } | undefined {
    const run = this.runs.find(r => r.id === id);
    if (!run) return undefined;

    const workers = workforceService.getWorkers();
    const runItems = this.items
      .filter(i => i.payroll_run_id === id)
      .map(item => ({
        ...item,
        worker: workers.find(w => w.id === item.worker_id),
      }));

    return { run, items: runItems };
  }

  public calculatePayrollRun(params: {
    title: string;
    period_type: PayrollPeriodType;
    start_date: string;
    end_date: string;
    notes?: string;
  }): PayrollRun {
    const lockCheck = adminService.isDateInLockedPeriod(params.end_date);
    if (lockCheck.isLocked) {
      throw new Error(
        `Financial Period Lock Violation (PDF Section 10.1): Payroll period end ${params.end_date} falls within locked period "${lockCheck.periodName}". Only Owner/Superadmin may transact in closed periods.`
      );
    }
    const runCount = this.runs.length + 1;
    const runNumber = `PR-${params.start_date.slice(0, 7)}-${String(runCount).padStart(2, '0')}`;
    const runId = generateUUID();

    const workers = workforceService.getWorkers().filter(w => w.status === 'active');
    const attendanceRecords = workforceService.getAttendance();
    const advances = workforceService.getAdvances();

    const calculatedItems: PayrollRunItem[] = [];

    let totalGross = 0;
    let totalDeductions = 0;
    let totalNet = 0;
    let totalPfEe = 0;
    let totalPfEr = 0;
    let totalEsiEe = 0;
    let totalEsiEr = 0;
    let totalAdvRecovered = 0;
    let totalLoansRecovered = 0;

    for (const worker of workers) {
      const workerAttendance = attendanceRecords.filter(a => 
        a.worker_id === worker.id && 
        a.attendance_date >= params.start_date && 
        a.attendance_date <= params.end_date
      );

      let daysWorked = 0;
      let overtimeHours = 0;

      if (workerAttendance.length > 0) {
        for (const att of workerAttendance) {
          if (att.status === 'present') daysWorked += 1.0;
          else if (att.status === 'half_day') daysWorked += 0.5;
          overtimeHours += att.overtime_hours || 0;
        }
      } else {
        daysWorked = 26;
        overtimeHours = 0;
      }

      const basicEarned = Math.round(daysWorked * (worker.base_daily_wage || 0));
      const overtimeEarned = Math.round(overtimeHours * (worker.overtime_hourly_rate || 0));
      const siteAllowance = 0;
      const travelFood = 0;
      const bonus = 0;
      const grossEarnings = basicEarned + overtimeEarned + siteAllowance + travelFood + bonus;

      const workerAdv = advances.find(a => a.worker_id === worker.id && a.status === 'active');
      let advDeduction = 0;
      if (workerAdv && workerAdv.balance_amount > 0) {
        advDeduction = Math.min(workerAdv.balance_amount, workerAdv.monthly_deduction_amount || 1000);
      }

      const workerLoan = this.loans.find(l => l.worker_id === worker.id && l.status === 'active');
      let loanDeduction = 0;
      if (workerLoan && workerLoan.outstanding_balance > 0) {
        loanDeduction = Math.min(workerLoan.outstanding_balance, workerLoan.emi_amount);
      }

      const pfEe = Math.round(basicEarned * 0.12);
      const pfEr = pfEe;

      const esiEe = grossEarnings <= 21000 ? Math.round(grossEarnings * 0.0075) : 0;
      const esiEr = grossEarnings <= 21000 ? Math.round(grossEarnings * 0.0325) : 0;

      const pt = grossEarnings > 15000 ? 200 : 0;

      const totalItemDeductions = advDeduction + loanDeduction + pfEe + esiEe + pt;
      const netTakeHome = Math.max(0, grossEarnings - totalItemDeductions);

      totalGross += grossEarnings;
      totalDeductions += totalItemDeductions;
      totalNet += netTakeHome;
      totalPfEe += pfEe;
      totalPfEr += pfEr;
      totalEsiEe += esiEe;
      totalEsiEr += esiEr;
      totalAdvRecovered += advDeduction;
      totalLoansRecovered += loanDeduction;

      const item: PayrollRunItem = {
        id: generateUUID(),
        payroll_run_id: runId,
        worker_id: worker.id,
        days_in_period: 30,
        days_worked: daysWorked,
        overtime_hours: overtimeHours,
        paid_leaves: 2,
        unpaid_leaves: 2,
        basic_earned: basicEarned,
        overtime_earned: overtimeEarned,
        site_allowance: siteAllowance,
        travel_food_allowance: travelFood,
        bonus_incentive: bonus,
        gross_earnings: grossEarnings,
        advance_deduction: advDeduction,
        loan_emi_deduction: loanDeduction,
        pf_employee: pfEe,
        pf_employer: pfEr,
        esi_employee: esiEe,
        esi_employer: esiEr,
        professional_tax: pt,
        damage_penalty: 0,
        total_deductions: totalItemDeductions,
        net_take_home: netTakeHome,
        payment_status: 'pending',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      calculatedItems.push(item);
      safeInsert('payroll_run_items', item);
    }

    const newRun: PayrollRun = {
      id: runId,
      run_number: runNumber,
      title: params.title,
      period_type: params.period_type,
      start_date: params.start_date,
      end_date: params.end_date,
      total_workers: workers.length,
      total_gross_pay: totalGross,
      total_deductions: totalDeductions,
      total_net_pay: totalNet,
      total_statutory_pf_ee: totalPfEe,
      total_statutory_pf_er: totalPfEr,
      total_statutory_esi_ee: totalEsiEe,
      total_statutory_esi_er: totalEsiEr,
      total_advances_recovered: totalAdvRecovered,
      total_loans_recovered: totalLoansRecovered,
      status: 'calculated',
      notes: params.notes || 'Auto-computed from Attendance, Loans & Advance Registers',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.runs.unshift(newRun);
    this.items.push(...calculatedItems);

    saveCache('erp_payroll_runs', this.runs);
    saveCache('erp_payroll_run_items', this.items);
    this.notify();

    safeInsert('payroll_runs', newRun);

    return newRun;
  }

  public updatePayrollRunItem(itemId: string, patch: Partial<PayrollRunItem>): PayrollRunItem {
    const item = this.items.find(i => i.id === itemId);
    if (!item) throw new Error('Payroll item not found.');

    Object.assign(item, patch);

    item.gross_earnings = (item.basic_earned || 0) + 
      (item.overtime_earned || 0) + 
      (item.site_allowance || 0) + 
      (item.travel_food_allowance || 0) + 
      (item.bonus_incentive || 0);

    item.total_deductions = (item.advance_deduction || 0) + 
      (item.loan_emi_deduction || 0) + 
      (item.pf_employee || 0) + 
      (item.esi_employee || 0) + 
      (item.professional_tax || 0) + 
      (item.damage_penalty || 0);

    item.net_take_home = Math.max(0, item.gross_earnings - item.total_deductions);
    item.updated_at = new Date().toISOString();

    this.recalculateRunTotals(item.payroll_run_id);

    saveCache('erp_payroll_run_items', this.items);
    saveCache('erp_payroll_runs', this.runs);
    this.notify();

    safeUpdate('payroll_run_items', itemId, item);

    return item;
  }

  private recalculateRunTotals(runId: string) {
    const run = this.runs.find(r => r.id === runId);
    if (!run) return;

    const runItems = this.items.filter(i => i.payroll_run_id === runId);
    run.total_gross_pay = runItems.reduce((acc, i) => acc + i.gross_earnings, 0);
    run.total_deductions = runItems.reduce((acc, i) => acc + i.total_deductions, 0);
    run.total_net_pay = runItems.reduce((acc, i) => acc + i.net_take_home, 0);
    run.total_statutory_pf_ee = runItems.reduce((acc, i) => acc + i.pf_employee, 0);
    run.total_statutory_pf_er = runItems.reduce((acc, i) => acc + i.pf_employer, 0);
    run.total_statutory_esi_ee = runItems.reduce((acc, i) => acc + i.esi_employee, 0);
    run.total_statutory_esi_er = runItems.reduce((acc, i) => acc + i.esi_employer, 0);
    run.total_advances_recovered = runItems.reduce((acc, i) => acc + i.advance_deduction, 0);
    run.total_loans_recovered = runItems.reduce((acc, i) => acc + i.loan_emi_deduction, 0);
    run.updated_at = new Date().toISOString();

    safeUpdate('payroll_runs', runId, {
      total_gross_pay: run.total_gross_pay,
      total_deductions: run.total_deductions,
      total_net_pay: run.total_net_pay,
      total_statutory_pf_ee: run.total_statutory_pf_ee,
      total_statutory_pf_er: run.total_statutory_pf_er,
      total_statutory_esi_ee: run.total_statutory_esi_ee,
      total_statutory_esi_er: run.total_statutory_esi_er,
      total_advances_recovered: run.total_advances_recovered,
      total_loans_recovered: run.total_loans_recovered,
      updated_at: run.updated_at,
    });
  }

  public approvePayrollRun(runId: string, approvedBy: string = 'Authorized Manager'): PayrollRun {
    const run = this.runs.find(r => r.id === runId);
    if (!run) throw new Error('Payroll run not found.');

    if (run.status === 'disbursed') {
      throw new Error('Disbursed payroll runs cannot be modified.');
    }

    run.status = 'approved';
    run.approved_by = approvedBy;
    run.approved_at = new Date().toISOString();
    run.updated_at = new Date().toISOString();

    saveCache('erp_payroll_runs', this.runs);
    this.notify();

    safeUpdate('payroll_runs', runId, {
      status: run.status,
      approved_by: run.approved_by,
      approved_at: run.approved_at,
      updated_at: run.updated_at,
    });

    return run;
  }

  public disbursePayrollRun(runId: string): PayrollRun {
    const run = this.runs.find(r => r.id === runId);
    if (!run) throw new Error('Payroll run not found.');

    if (run.status !== 'approved' && run.status !== 'calculated') {
      throw new Error('Only calculated or approved runs can be disbursed.');
    }

    const runItems = this.items.filter(i => i.payroll_run_id === runId);

    for (const item of runItems) {
      if (item.loan_emi_deduction > 0) {
        const loan = this.loans.find(l => l.worker_id === item.worker_id && l.status === 'active');
        if (loan) {
          const deduction = Math.min(loan.outstanding_balance, item.loan_emi_deduction);
          loan.outstanding_balance -= deduction;
          loan.total_recovered += deduction;
          if (loan.outstanding_balance <= 0) {
            loan.status = 'repaid';
          }
          loan.updated_at = new Date().toISOString();

          const repayment: LoanRepayment = {
            id: generateUUID(),
            loan_id: loan.id,
            payroll_item_id: item.id,
            repayment_date: new Date().toISOString().split('T')[0],
            principal_paid: deduction,
            interest_paid: 0,
            total_repaid: deduction,
            balance_after: loan.outstanding_balance,
            source: 'payroll_deduction',
            created_at: new Date().toISOString(),
          };
          this.repayments.push(repayment);
          safeInsert('loan_repayments', repayment);
          safeUpdate('worker_loans', loan.id, {
            outstanding_balance: loan.outstanding_balance,
            total_recovered: loan.total_recovered,
            status: loan.status,
            updated_at: loan.updated_at,
          });
        }
      }

      if (item.advance_deduction > 0) {
        workforceService.deductAdvance(item.worker_id, item.advance_deduction);
      }

      item.payment_status = 'paid';
      item.disbursement_reference = `BATCH-SAL-${Date.now().toString().slice(-6)}`;
      item.updated_at = new Date().toISOString();
      safeUpdate('payroll_run_items', item.id, {
        payment_status: item.payment_status,
        disbursement_reference: item.disbursement_reference,
        updated_at: item.updated_at,
      });
    }

    run.status = 'disbursed';
    run.disbursed_at = new Date().toISOString();
    run.updated_at = new Date().toISOString();

    saveCache('erp_payroll_runs', this.runs);
    saveCache('erp_payroll_run_items', this.items);
    saveCache('erp_worker_loans', this.loans);
    saveCache('erp_loan_repayments', this.repayments);
    this.notify();

    safeUpdate('payroll_runs', runId, {
      status: run.status,
      disbursed_at: run.disbursed_at,
      updated_at: run.updated_at,
    });

    return run;
  }

  // --- EXIT SETTLEMENTS ---
  public getExitSettlements(): WorkerExitSettlement[] {
    const workers = workforceService.getWorkers();
    return this.exitSettlements.map(s => ({
      ...s,
      worker: workers.find(w => w.id === s.worker_id),
    }));
  }

  public calculateExitSettlement(params: {
    worker_id: string;
    exit_date: string;
    resignation_or_termination: ExitReasonType;
    last_working_day: string;
    unpaid_salary_days: number;
    leave_encashment_days: number;
    gratuity_amount?: number;
    bonus_pending?: number;
    tools_damage_deducted?: number;
    tools_all_returned?: boolean;
    notes?: string;
  }): WorkerExitSettlement {
    const worker = workforceService.getWorkers().find(w => w.id === params.worker_id);
    if (!worker) throw new Error('Worker not found.');

    const dailyWage = worker.base_daily_wage || 0;
    const unpaidSalaryAmt = Math.round(params.unpaid_salary_days * dailyWage);
    const leaveEncashmentAmt = Math.round(params.leave_encashment_days * dailyWage);
    const gratuity = params.gratuity_amount || 0;
    const bonus = params.bonus_pending || 0;

    const gross = unpaidSalaryAmt + leaveEncashmentAmt + gratuity + bonus;

    const activeLoan = this.loans.find(l => l.worker_id === params.worker_id && l.status === 'active');
    const loanDeduction = activeLoan ? activeLoan.outstanding_balance : 0;

    const activeAdv = workforceService.getAdvances().find(a => a.worker_id === params.worker_id && a.status === 'active');
    const advDeduction = activeAdv ? activeAdv.balance_amount : 0;

    const toolsDamage = params.tools_damage_deducted || 0;
    const totalDeductions = loanDeduction + advDeduction + toolsDamage;
    const netPayable = Math.max(0, gross - totalDeductions);

    const count = this.exitSettlements.length + 1;
    const settlementNumber = `SETTLE-2026-${String(count).padStart(3, '0')}`;

    const newSettlement: WorkerExitSettlement = {
      id: generateUUID(),
      worker_id: params.worker_id,
      settlement_number: settlementNumber,
      exit_date: params.exit_date,
      resignation_or_termination: params.resignation_or_termination,
      last_working_day: params.last_working_day,
      unpaid_salary_days: params.unpaid_salary_days,
      unpaid_salary_amount: unpaidSalaryAmt,
      leave_encashment_days: params.leave_encashment_days,
      leave_encashment_amount: leaveEncashmentAmt,
      gratuity_amount: gratuity,
      bonus_pending: bonus,
      gross_settlement: gross,
      outstanding_loan_deducted: loanDeduction,
      outstanding_advance_deducted: advDeduction,
      tools_damage_deducted: toolsDamage,
      tools_all_returned: params.tools_all_returned ?? true,
      total_exit_deductions: totalDeductions,
      net_settlement_payable: netPayable,
      settlement_status: 'draft',
      notes: params.notes,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.exitSettlements.unshift(newSettlement);
    saveCache('erp_exit_settlements', this.exitSettlements);
    this.notify();

    safeInsert('worker_exit_settlements', newSettlement);

    return newSettlement;
  }

  public executeExitSettlement(settlementId: string): WorkerExitSettlement {
    const settlement = this.exitSettlements.find(s => s.id === settlementId);
    if (!settlement) throw new Error('Settlement record not found.');

    if (settlement.settlement_status === 'paid') {
      throw new Error('Settlement is already finalized and paid.');
    }

    if (settlement.outstanding_loan_deducted > 0) {
      const loan = this.loans.find(l => l.worker_id === settlement.worker_id && l.status === 'active');
      if (loan) {
        loan.outstanding_balance = 0;
        loan.status = 'repaid';
        loan.updated_at = new Date().toISOString();
        safeUpdate('worker_loans', loan.id, {
          outstanding_balance: 0,
          status: 'repaid',
          updated_at: loan.updated_at,
        });
      }
    }

    if (settlement.outstanding_advance_deducted > 0) {
      workforceService.deductAdvance(settlement.worker_id, settlement.outstanding_advance_deducted);
    }

    workforceService.updateWorkerStatus(
      settlement.worker_id,
      'exited',
      settlement.exit_date,
      `${settlement.resignation_or_termination} - Settled via ${settlement.settlement_number}`
    );

    settlement.settlement_status = 'paid';
    settlement.payment_date = new Date().toISOString().split('T')[0];
    settlement.payment_reference = `SETTLE-TXN-${Date.now().toString().slice(-6)}`;
    settlement.updated_at = new Date().toISOString();

    saveCache('erp_exit_settlements', this.exitSettlements);
    saveCache('erp_worker_loans', this.loans);
    this.notify();

    safeUpdate('worker_exit_settlements', settlementId, {
      settlement_status: settlement.settlement_status,
      payment_date: settlement.payment_date,
      payment_reference: settlement.payment_reference,
      updated_at: settlement.updated_at,
    });

    return settlement;
  }
}

export const payrollService = new PayrollStore();
