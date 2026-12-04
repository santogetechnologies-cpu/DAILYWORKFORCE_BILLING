export type WorkerTrade =
  | 'construction'
  | 'plumbing'
  | 'electrical'
  | 'carpentry'
  | 'painting'
  | 'masonry'
  | 'flooring_tiling'
  | 'fabrication'
  | 'jewellery'
  | 'tailoring'
  | 'printing'
  | 'hvac'
  | 'welding'
  | 'general_helper'
  | 'foreman'
  | 'site_supervisor';

export type SkillLevel = 'unskilled' | 'semi_skilled' | 'skilled' | 'master';

export type PayMode = 'daily' | 'monthly' | 'hourly' | 'piece_rate' | 'contract';

export type WorkerStatus = 'active' | 'on_leave' | 'suspended' | 'exited';

export type AllotmentDestination = 'site' | 'shop' | 'office' | 'van' | 'leave';

export type ShiftDuration = 'full_day' | 'half_day' | 'split_day';

export type AttendanceStatus =
  | 'present'
  | 'half_day'
  | 'overtime_only'
  | 'paid_leave'
  | 'unpaid_leave'
  | 'holiday'
  | 'weekly_off'
  | 'idle';

export interface Worker {
  id: string;
  branch_id?: string;
  worker_code: string;
  full_name: string;
  phone: string;
  emergency_contact?: string;
  address?: string;
  id_proof_type?: string;
  id_proof_number?: string;
  photo_url?: string;
  trade: WorkerTrade;
  skill_level: SkillLevel;
  pay_mode: PayMode;
  base_daily_wage: number;
  base_monthly_salary?: number;
  base_hourly_rate?: number;
  overtime_hourly_rate: number;
  standard_shift_hours: number;
  customer_billing_rate: number;
  bank_account_holder?: string;
  bank_account_number?: string;
  bank_name?: string;
  bank_ifsc?: string;
  upi_id?: string;
  joining_date: string;
  exit_date?: string;
  exit_reason?: string;
  status: WorkerStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface WorkerWageRate {
  id: string;
  worker_id: string;
  effective_from: string;
  pay_mode: PayMode;
  daily_wage: number;
  monthly_salary?: number;
  hourly_rate?: number;
  overtime_rate: number;
  customer_billing_rate: number;
  reason?: string;
  created_at: string;
}

export interface WorkforceAllotment {
  id: string;
  branch_id?: string;
  allotment_date: string;
  worker_id: string;
  worker?: Worker;
  destination: AllotmentDestination;
  work_id?: string;
  work_title?: string;
  site_location_name?: string;
  duration: ShiftDuration;
  planned_hours: number;
  supervisor_id?: string;
  vehicle_or_van?: string;
  allotment_notes?: string;
  is_confirmed: boolean;
  created_at: string;
}

export interface SiteAttendance {
  id: string;
  branch_id?: string;
  attendance_date: string;
  worker_id: string;
  worker?: Worker;
  work_id?: string;
  work_title?: string;
  allotment_id?: string;
  status: AttendanceStatus;
  hours_worked: number;
  overtime_hours: number;
  is_night_shift: boolean;
  check_in_time?: string;
  check_out_time?: string;
  gps_latitude?: number;
  gps_longitude?: number;
  gps_address?: string;
  selfie_url?: string;
  supervisor_id?: string;
  supervisor_notes?: string;
  allocated_base_wage: number;
  allocated_overtime_pay: number;
  allocated_total_cost: number;
  customer_billing_amount: number;
  is_verified: boolean;
  verified_by?: string;
  verified_at?: string;
  edit_reason?: string;
  created_at: string;
}

export interface WorkerAdvance {
  id: string;
  branch_id?: string;
  worker_id: string;
  worker?: Worker;
  advance_date: string;
  amount: number;
  payment_mode: 'cash' | 'upi' | 'bank_transfer';
  reference_number?: string;
  reason?: string;
  monthly_deduction_amount: number;
  recovered_amount: number;
  balance_amount: number;
  status: 'active' | 'repaid' | 'written_off';
  created_at: string;
}

export interface WorkStub {
  id: string;
  work_number: string;
  title: string;
  customer_name: string;
  site_location: string;
  work_type: string;
  status: string;
}
