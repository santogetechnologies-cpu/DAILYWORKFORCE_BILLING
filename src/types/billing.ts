import { Customer } from './works';

export type QuotationStatus =
  | 'draft'
  | 'pending_approval'
  | 'sent_to_customer'
  | 'approved'
  | 'rejected'
  | 'converted_to_contract'
  | 'expired';

export type ContractStatus =
  | 'draft'
  | 'active'
  | 'in_progress'
  | 'completed'
  | 'terminated'
  | 'amended';

export type InvoiceType =
  | 'advance_invoice'
  | 'running_account_bill'
  | 'final_tax_invoice'
  | 'proforma_invoice'
  | 'retention_release'
  | 'credit_note'
  | 'debit_note';

export type InvoiceStatus =
  | 'draft'
  | 'approved'
  | 'sent'
  | 'partially_paid'
  | 'paid'
  | 'cancelled';

export interface QuotationItem {
  id: string;
  quotation_id?: string;
  item_type: 'material' | 'labour' | 'subcontract' | 'service';
  item_code?: string;
  description: string;
  area_or_room?: string;
  trade?: string;
  quantity: number;
  uom: string;
  unit_cost: number;
  wastage_pct: number;
  unit_price: number;
  total_price: number;
  gst_rate_pct: number;
  gst_amount: number;
  is_optional: boolean;
}

export interface Quotation {
  id: string;
  branch_id?: string;
  quotation_number: string;
  customer_id: string;
  customer?: Customer;
  work_id?: string;
  work_title?: string;
  version_number: number;
  title: string;
  scope_summary: string;
  pricing_type: 'room_wise' | 'area_wise' | 'trade_wise' | 'material_labour';
  
  direct_cost_subtotal: number;
  wastage_allowance_pct: number;
  wastage_amount: number;
  contingency_pct: number;
  contingency_amount: number;
  target_profit_margin_pct: number;
  base_selling_price: number;
  
  discount_pct: number;
  discount_amount: number;
  discount_approved_by?: string;
  discount_approval_status: 'not_required' | 'pending_approval' | 'approved' | 'rejected';
  
  taxable_amount: number;
  gst_rate_pct: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  grand_total: number;
  
  valid_until: string;
  terms_conditions?: string;
  status: QuotationStatus;
  items?: QuotationItem[];
  created_at: string;
  updated_at: string;
}

export interface ContractPaymentSchedule {
  id: string;
  contract_id: string;
  stage_id?: string;
  milestone_name: string;
  milestone_pct: number;
  milestone_value: number;
  due_date?: string;
  is_billed: boolean;
  billed_invoice_id?: string;
}

export interface Contract {
  id: string;
  branch_id?: string;
  contract_number: string;
  quotation_id?: string;
  work_id: string;
  work_title?: string;
  customer_id: string;
  customer?: Customer;
  title: string;
  scope_of_work?: string;
  
  contract_value: number;
  approved_variations_value: number;
  total_contract_value: number;
  
  advance_required_pct: number;
  advance_amount_required: number;
  advance_collected: number;
  
  retention_pct: number;
  retention_total_withheld: number;
  retention_released: number;
  retention_release_date?: string;
  
  warranty_period_months: number;
  penalty_terms?: string;
  terms_conditions?: string;
  start_date: string;
  target_completion_date: string;
  status: ContractStatus;
  schedules?: ContractPaymentSchedule[];
  created_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id?: string;
  stage_id?: string;
  description: string;
  area_or_item?: string;
  quantity: number;
  uom: string;
  agreed_rate: number;
  amount: number;
}

export interface Invoice {
  id: string;
  branch_id?: string;
  invoice_number: string;
  invoice_type: InvoiceType;
  work_id: string;
  work_title?: string;
  contract_id?: string;
  contract_number?: string;
  customer_id: string;
  customer?: Customer;
  bill_date: string;
  due_date: string;
  
  // Running Account Metrics
  previous_cumulative_billed: number;
  current_work_done_value: number;
  cumulative_work_done_value: number;
  
  // Deductions & Recoveries
  advance_adjusted: number;
  retention_deducted: number;
  other_deductions: number;
  
  taxable_amount: number;
  cgst_rate_pct: number;
  cgst_amount: number;
  sgst_rate_pct: number;
  sgst_amount: number;
  igst_rate_pct: number;
  igst_amount: number;
  
  net_payable: number;
  amount_paid: number;
  balance_due: number;
  
  status: InvoiceStatus;
  notes?: string;
  items?: InvoiceItem[];
  created_at: string;
}

export interface RetentionRecord {
  id: string;
  work_id: string;
  work_title?: string;
  contract_id?: string;
  contract_number?: string;
  invoice_id: string;
  invoice_number: string;
  customer_id: string;
  customer_name?: string;
  withheld_date: string;
  retention_amount: number;
  due_release_date: string;
  released_date?: string;
  status: 'withheld' | 'due_for_release' | 'released' | 'forfeited';
}
