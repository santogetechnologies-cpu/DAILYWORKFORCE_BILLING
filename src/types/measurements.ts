// Universal Work, Site & Workforce ERP - Measurements, Variations & Snag Handover Types

export type MeasurementCalcType = 'addition' | 'deduction';

export type VariationType = 
  | 'additional_work'
  | 'reduced_scope'
  | 'revised_quantity'
  | 'rate_adjustment';

export type VariationStatus = 
  | 'draft'
  | 'submitted'
  | 'manager_approved'
  | 'customer_approved'
  | 'rejected'
  | 'billed';

export type HandoverStatus = 
  | 'draft'
  | 'pending_customer_signature'
  | 'signed_and_completed';

export interface MeasurementLine {
  id: string;
  sheet_id: string;
  line_number: number;
  description: string;
  calculation_type: MeasurementCalcType; // 'addition' adds to total, 'deduction' subtracts (cutouts, windows)
  nos: number;
  length: number;
  breadth: number;
  height_or_depth: number;
  line_quantity: number; // nos * length * (breadth || 1) * (height_or_depth || 1)
  notes?: string;
}

export interface MeasurementSheet {
  id: string;
  branch_id?: string;
  sheet_number: string;
  work_id: string;
  stage_id?: string;
  contract_id?: string;
  title: string;
  measurement_date: string;
  measurement_type: 'area' | 'volume' | 'length' | 'units' | 'custom';
  uom: string; // 'SqFt' | 'SqM' | 'Rft' | 'CuM' | 'Nos'
  recorded_by?: string;
  verified_by?: string;
  verified_at?: string;
  status: 'draft' | 'submitted' | 'verified' | 'billed';
  total_net_quantity: number; // Sum(Additions) - Sum(Deductions)
  unit_rate: number;
  total_measured_value: number; // total_net_quantity * unit_rate
  notes?: string;
  created_at: string;
  updated_at: string;
  // Joins
  work_title?: string;
  stage_name?: string;
  lines?: MeasurementLine[];
}

export interface WorkVariation {
  id: string;
  branch_id?: string;
  variation_number: string;
  work_id: string;
  contract_id?: string;
  title: string;
  variation_type: VariationType;
  scope_description: string;
  requested_by: string; // 'customer' | 'contractor' | 'consultant' | 'site_engineer'
  submission_date: string;
  estimated_cost: number;
  quoted_amount: number;
  approved_amount: number;
  status: VariationStatus;
  manager_approved_by?: string;
  manager_approved_at?: string;
  customer_approval_doc_url?: string;
  customer_approved_at?: string;
  is_billed: boolean;
  invoice_id?: string;
  created_at: string;
  updated_at: string;
  // Joins
  work_title?: string;
  contract_number?: string;
}

export interface HandoverCertificate {
  id: string;
  branch_id?: string;
  certificate_number: string;
  work_id: string;
  contract_id?: string;
  customer_id: string;
  handover_date: string;
  warranty_start_date: string;
  warranty_end_date: string;
  all_snags_resolved: boolean;
  material_reconciliation_closed: boolean;
  tools_returned_verified: boolean;
  customer_signoff_by?: string;
  customer_signoff_date?: string;
  contractor_signoff_by?: string;
  contractor_signoff_date?: string;
  status: HandoverStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
  // Joins
  work_title?: string;
  customer_name?: string;
  resolved_snags_count?: number;
  total_snags_count?: number;
}
