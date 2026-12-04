import { Worker } from './workforce';

export type LoanStatus = 'active' | 'repaid' | 'written_off';
export type PayrollPeriodType = 'monthly' | 'weekly' | 'biweekly' | 'daily';
export type PayrollRunStatus = 'draft' | 'calculated' | 'approved' | 'disbursed' | 'cancelled';
export type PayrollPaymentStatus = 'pending' | 'processed' | 'paid' | 'hold';
export type ExitReasonType = 'resignation' | 'termination' | 'contract_end' | 'retirement';
export type SettlementStatus = 'draft' | 'approved' | 'paid';

export interface WorkerLoan {
  id: string;
  branch_id?: string;
  worker_id: string;
  worker?: Worker;
  loan_number: string;
  disbursement_date: string;
  principal_amount: number;
  interest_rate_annual: number;
  tenure_months: number;
  emi_amount: number;
  total_recovered: number;
  outstanding_balance: number;
  purpose?: string;
  payment_mode: 'bank_transfer' | 'cheque' | 'cash' | 'upi';
  reference_number?: string;
  status: LoanStatus;
  created_at: string;
  updated_at: string;
}

export interface LoanRepayment {
  id: string;
  loan_id: string;
  payroll_item_id?: string;
  repayment_date: string;
  principal_paid: number;
  interest_paid: number;
  total_repaid: number;
  balance_after: number;
  source: 'payroll_deduction' | 'direct_cash' | 'exit_settlement';
  created_at: string;
}

export interface PayrollRun {
  id: string;
  branch_id?: string;
  run_number: string;
  title: string;
  period_type: PayrollPeriodType;
  start_date: string;
  end_date: string;
  total_workers: number;
  total_gross_pay: number;
  total_deductions: number;
  total_net_pay: number;
  total_statutory_pf_ee: number;
  total_statutory_pf_er: number;
  total_statutory_esi_ee: number;
  total_statutory_esi_er: number;
  total_advances_recovered: number;
  total_loans_recovered: number;
  status: PayrollRunStatus;
  approved_by?: string;
  approved_at?: string;
  disbursed_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface PayrollRunItem {
  id: string;
  payroll_run_id: string;
  worker_id: string;
  worker?: Worker;
  days_in_period: number;
  days_worked: number;
  overtime_hours: number;
  paid_leaves: number;
  unpaid_leaves: number;
  basic_earned: number;
  overtime_earned: number;
  site_allowance: number;
  travel_food_allowance: number;
  bonus_incentive: number;
  gross_earnings: number;
  advance_deduction: number;
  loan_emi_deduction: number;
  pf_employee: number;
  pf_employer: number;
  esi_employee: number;
  esi_employer: number;
  professional_tax: number;
  damage_penalty: number;
  total_deductions: number;
  net_take_home: number;
  payment_status: PayrollPaymentStatus;
  disbursement_reference?: string;
  created_at: string;
  updated_at: string;
}

export interface WorkerExitSettlement {
  id: string;
  branch_id?: string;
  worker_id: string;
  worker?: Worker;
  settlement_number: string;
  exit_date: string;
  resignation_or_termination: ExitReasonType;
  last_working_day: string;
  unpaid_salary_days: number;
  unpaid_salary_amount: number;
  leave_encashment_days: number;
  leave_encashment_amount: number;
  gratuity_amount: number;
  bonus_pending: number;
  gross_settlement: number;
  outstanding_loan_deducted: number;
  outstanding_advance_deducted: number;
  tools_damage_deducted: number;
  tools_all_returned: boolean;
  total_exit_deductions: number;
  net_settlement_payable: number;
  settlement_status: SettlementStatus;
  payment_date?: string;
  payment_reference?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}
