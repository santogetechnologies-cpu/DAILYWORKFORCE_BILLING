export type ExpenseCategory =
  | 'material_purchase'
  | 'labour_wages'
  | 'transport_freight'
  | 'equipment_rental'
  | 'subcontractor_charges'
  | 'food_accommodation'
  | 'permits_inspection'
  | 'safety_materials'
  | 'fuel_vehicle'
  | 'office_overhead'
  | 'miscellaneous';

export type PaymentSource = 'petty_cash' | 'bank_transfer' | 'upi' | 'credit_vendor';

export interface SiteExpense {
  id: string;
  branch_id?: string;
  work_id: string;
  work_title?: string;
  work_number?: string;
  expense_date: string;
  category: ExpenseCategory;
  amount: number;
  payment_source: PaymentSource;
  imprest_float_id?: string;
  vendor_name?: string;
  bill_number?: string;
  bill_attachment_url?: string;
  description: string;
  approval_status: 'pending' | 'approved' | 'rejected';
  approved_by?: string;
  approved_at?: string;
  is_billable_to_customer: boolean;
  created_at: string;
}

export interface ImprestFloat {
  id: string;
  supervisor_id: string;
  supervisor_name: string;
  account_name: string;
  float_limit: number;
  current_balance: number;
  status: 'active' | 'suspended';
  transactions?: ImprestTransaction[];
}

export interface ImprestTransaction {
  id: string;
  float_id: string;
  transaction_date: string;
  transaction_type: 'top_up' | 'site_expense' | 'refund_to_bank';
  amount: number;
  linked_expense_id?: string;
  reference_number?: string;
  notes?: string;
  balance_after: number;
  created_at: string;
}

export interface CustomerPayment {
  id: string;
  branch_id?: string;
  receipt_number: string;
  customer_id: string;
  customer_name?: string;
  work_id?: string;
  work_number?: string;
  payment_date: string;
  amount: number;
  payment_mode: 'cash' | 'upi' | 'bank_transfer' | 'cheque';
  payment_type: 'advance' | 'progress_bill' | 'final_settlement' | 'retention';
  bank_name?: string;
  reference_number?: string;
  tds_deducted: number;
  notes?: string;
  created_at: string;
}

export interface ProjectProfitability {
  work_id: string;
  work_number: string;
  title: string;
  customer_name: string;
  work_mode: string;
  contract_value: number;
  approved_variations: number;
  total_effective_contract: number;
  progress_pct: number;
  // Revenue separation (CRITICAL REQUIREMENT):
  earned_revenue: number;
  invoiced_revenue: number;
  collected_revenue: number;
  unbilled_work_value: number; // WIP = Earned - Invoiced
  // Cost breakdown:
  direct_labour_cost: number;
  direct_materials_cost: number;
  direct_expenses_cost: number;
  total_direct_costs: number;
  // Margins:
  gross_profit: number; // Earned Revenue - Total Direct Costs
  gross_profit_margin_pct: number;
  net_profit: number;
}

export interface GLEntry {
  id: string;
  entry_number: string;
  entry_date: string;
  account_code: string;
  account_name: string;
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  debit_amount: number;
  credit_amount: number;
  work_id?: string;
  work_number?: string;
  narration: string;
}
