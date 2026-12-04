export type WorkMode = 'shop_job_order' | 'site_project' | 'service_consultation';

export type WorkStatus =
  | 'enquiry'
  | 'survey'
  | 'quoted'
  | 'approved'
  | 'in_progress'
  | 'inspection'
  | 'completed'
  | 'closed'
  | 'on_hold'
  | 'cancelled';

export interface Customer {
  id: string;
  branch_id?: string;
  customer_code: string;
  name: string;
  company_name?: string;
  phone: string;
  email?: string;
  gstin?: string;
  pan?: string;
  billing_address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  credit_limit: number;
  outstanding_balance: number;
  is_active: boolean;
  sites?: CustomerSite[];
  created_at: string;
}

export interface CustomerSite {
  id: string;
  customer_id: string;
  site_name: string;
  site_address: string;
  contact_person?: string;
  contact_phone?: string;
  city?: string;
  is_primary: boolean;
}

export interface WorkStage {
  id: string;
  work_id: string;
  stage_number: number;
  name: string;
  description?: string;
  weightage_percentage: number;
  planned_start_date?: string;
  planned_end_date?: string;
  actual_end_date?: string;
  progress_percentage: number;
  is_completed: boolean;
  stage_value: number;
}

export interface SnagItem {
  id: string;
  work_id: string;
  stage_id?: string;
  title: string;
  description?: string;
  location_details?: string;
  photo_url?: string;
  assigned_to_worker_id?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  rework_cost: number;
  created_at: string;
}

export interface WorkRecord {
  id: string;
  branch_id?: string;
  work_number: string;
  title: string;
  customer_id?: string;
  customer?: Customer;
  site_id?: string;
  site?: CustomerSite;
  site_location?: string;
  work_mode: WorkMode;
  industry_type: string;
  scope_description?: string;
  estimated_value: number;
  contract_value: number;
  approved_variations_value: number;
  start_date: string;
  target_completion_date: string;
  actual_completion_date?: string;
  assigned_manager_id?: string;
  assigned_supervisor_id?: string;
  progress_percentage: number;
  status: WorkStatus;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  billing_method: 'milestone' | 'measurement' | 'fixed' | 'material_plus_labour' | 'delivery';
  stages?: WorkStage[];
  snags?: SnagItem[];
  created_at: string;
  updated_at: string;
}

export type Work = WorkRecord;

export type EnquirySource = 'call' | 'whatsapp' | 'website' | 'referral' | 'walk_in';
export type EnquiryStatus = 'new' | 'contacted' | 'survey_scheduled' | 'quoted' | 'converted' | 'lost';

export interface CustomerEnquiry {
  id: string;
  branch_id?: string;
  enquiry_number: string;
  customer_name: string;
  company_name?: string;
  phone: string;
  email?: string;
  source: EnquirySource;
  estimated_budget: number;
  project_location: string;
  requirements_summary: string;
  assigned_to_name?: string;
  status: EnquiryStatus;
  follow_up_date?: string;
  lost_reason?: string;
  converted_work_id?: string;
  created_at: string;
}

export type SurveyStatus = 'scheduled' | 'in_progress' | 'completed' | 'approved';

export interface SiteSurvey {
  id: string;
  branch_id?: string;
  survey_number: string;
  enquiry_id?: string;
  customer_name: string;
  phone: string;
  site_address: string;
  scheduled_date: string;
  assigned_staff: string;
  visit_charges: number;
  is_waived: boolean;
  waiver_reason?: string;
  measurements_summary?: string;
  photos_count: number;
  notes?: string;
  status: SurveyStatus;
  created_at: string;
}

