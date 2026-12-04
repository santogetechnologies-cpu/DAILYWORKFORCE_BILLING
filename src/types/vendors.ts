// Universal Work, Site & Workforce ERP - Vendors, Subcontractors & Bill Types

export type VendorType = 
  | 'material_supplier'
  | 'subcontractor'
  | 'equipment_rental'
  | 'transport_logistics'
  | 'consultant';

export type SubcontractStatus = 
  | 'draft'
  | 'active'
  | 'completed'
  | 'terminated';

export type VendorBillStatus = 
  | 'submitted'
  | 'supervisor_verified'
  | 'approved'
  | 'paid'
  | 'partially_paid'
  | 'rejected';

export interface Vendor {
  id: string;
  branch_id?: string;
  vendor_code: string;
  name: string;
  company_name?: string;
  vendor_type: VendorType;
  trade?: string;
  contact_person?: string;
  phone: string;
  email?: string;
  gstin?: string;
  pan?: string;
  tds_section: string; // '194C' | '194J' | 'none'
  tds_rate_pct: number;
  credit_period_days: number;
  bank_name?: string;
  bank_account_no?: string;
  bank_ifsc?: string;
  address?: string;
  outstanding_payable: number;
  rating: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Joins
  rate_cards?: VendorRateCard[];
}

export interface VendorRateCard {
  id: string;
  vendor_id: string;
  item_or_service_name: string;
  uom: string;
  agreed_rate: number;
  valid_from: string;
  valid_until?: string;
  notes?: string;
  created_at: string;
}

export interface SubcontractOrder {
  id: string;
  branch_id?: string;
  order_number: string;
  work_id: string;
  vendor_id: string;
  title: string;
  scope_of_work: string;
  order_value: number;
  advance_amount: number;
  advance_paid: number;
  retention_pct: number;
  retention_withheld: number;
  start_date: string;
  target_completion_date: string;
  status: SubcontractStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
  // Joins
  work_title?: string;
  vendor_name?: string;
  vendor_phone?: string;
}

export interface SubcontractBill {
  id: string;
  branch_id?: string;
  bill_number: string;
  order_id: string;
  work_id: string;
  vendor_id: string;
  bill_date: string;
  due_date: string;
  gross_amount: number;
  advance_deduction: number;
  retention_deduction: number;
  tds_deduction: number;
  penalty_deduction: number;
  taxable_amount: number;
  gst_rate_pct: number;
  gst_amount: number;
  net_payable: number;
  amount_paid: number;
  balance_due: number;
  supervisor_verified: boolean;
  supervisor_verified_by?: string;
  supervisor_verified_at?: string;
  manager_approved: boolean;
  manager_approved_by?: string;
  manager_approved_at?: string;
  status: VendorBillStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
  // Joins
  order_number?: string;
  work_title?: string;
  vendor_name?: string;
}

export interface VendorPayment {
  id: string;
  branch_id?: string;
  payment_number: string;
  vendor_id: string;
  bill_id?: string;
  payment_date: string;
  amount: number;
  payment_mode: 'bank_transfer' | 'cheque' | 'upi' | 'cash';
  reference_or_utr?: string;
  bank_account_debited?: string;
  notes?: string;
  created_at: string;
  // Joins
  vendor_name?: string;
  bill_number?: string;
}
