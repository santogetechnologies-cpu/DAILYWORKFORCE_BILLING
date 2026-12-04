import { Customer } from './works';
import { Work } from './works';
import { Worker } from './workforce';

export type TicketPriority = 'low' | 'medium' | 'high' | 'emergency';
export type TicketStatus = 'logged' | 'dispatched' | 'in_progress' | 'resolved' | 'billed' | 'closed';
export type AMCFrequency = 'monthly' | 'quarterly' | 'half_yearly' | 'annual';
export type AMCStatus = 'active' | 'expiring_soon' | 'expired' | 'renewed' | 'terminated';
export type AMCVisitStatus = 'pending' | 'in_progress' | 'completed' | 'missed';
export type WarrantyRootCause = 'installation_fault' | 'material_defect' | 'customer_misuse' | 'site_condition';
export type WarrantyStatus = 'logged' | 'inspected' | 'rectified' | 'closed';

export interface ServiceTicket {
  id: string;
  branch_id?: string;
  ticket_number: string;
  customer_id: string;
  customer?: Customer;
  work_id?: string;
  work?: Work;
  service_type: string;
  priority: TicketPriority;
  title: string;
  issue_description: string;
  site_location_address: string;
  contact_person?: string;
  contact_phone?: string;
  assigned_technician_id?: string;
  technician?: Worker;
  scheduled_date: string;
  scheduled_time_slot?: string;
  actual_visit_timestamp?: string;
  status: TicketStatus;
  callout_inspection_fee: number;
  technician_labor_hours: number;
  technician_hourly_rate: number;
  spares_cost: number;
  total_service_charge: number;
  is_under_warranty: boolean;
  resolution_summary?: string;
  customer_rating?: number;
  spares?: TicketSpare[];
  created_at: string;
  updated_at: string;
}

export interface TicketSpare {
  id: string;
  ticket_id: string;
  item_id?: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  created_at: string;
}

export interface AMCContract {
  id: string;
  branch_id?: string;
  contract_number: string;
  customer_id: string;
  customer?: Customer;
  title: string;
  equipment_or_site_scope: string;
  start_date: string;
  end_date: string;
  billing_frequency: AMCFrequency;
  contract_value: number;
  total_visits_included: number;
  completed_visits_count: number;
  status: AMCStatus;
  sla_response_hours: number;
  notes?: string;
  visits?: AMCVisit[];
  created_at: string;
  updated_at: string;
}

export interface AMCVisit {
  id: string;
  amc_id: string;
  visit_number: number;
  scheduled_date: string;
  assigned_technician_id?: string;
  technician?: Worker;
  checklist_status: AMCVisitStatus;
  actual_visit_date?: string;
  work_performed_notes?: string;
  customer_signature_ack: boolean;
  created_at: string;
  updated_at: string;
}

export interface WarrantyClaim {
  id: string;
  branch_id?: string;
  claim_number: string;
  work_id: string;
  work?: Work;
  customer_id: string;
  customer?: Customer;
  defect_title: string;
  defect_description: string;
  reported_date: string;
  root_cause: WarrantyRootCause;
  rectification_cost_labour: number;
  rectification_cost_material: number;
  total_rectification_cost: number;
  is_recoverable_from_vendor: boolean;
  vendor_recovery_amount: number;
  assigned_technician_id?: string;
  technician?: Worker;
  status: WarrantyStatus;
  resolution_date?: string;
  resolution_notes?: string;
  created_at: string;
  updated_at: string;
}
