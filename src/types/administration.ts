export type AuditAction = 'INSERT' | 'UPDATE' | 'DELETE' | 'LOCK' | 'UNLOCK' | 'DISBURSE' | 'APPROVAL';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertType = 'cost_overrun' | 'negative_margin' | 'unbilled_wip' | 'unreturned_tool' | 'overdue_invoice' | 'sla_breach';

export interface AuditLog {
  id: string;
  branch_id?: string;
  entity_name: string;
  entity_id: string;
  action: AuditAction;
  old_data?: Record<string, any>;
  new_data?: Record<string, any>;
  performed_by?: string;
  performer_name: string;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

export interface FinancialPeriodLock {
  id: string;
  branch_id?: string;
  fiscal_year: string;
  period_name: string;
  start_date: string;
  end_date: string;
  is_locked: boolean;
  locked_by?: string;
  locked_at?: string;
  unlocked_at?: string;
  unlock_reason?: string;
  created_at: string;
  updated_at: string;
}

export interface NumberingSeries {
  id: string;
  branch_id?: string;
  document_type: string;
  prefix: string;
  suffix?: string;
  current_number: number;
  min_digits: number;
  year_format: 'YYYY' | 'YY' | 'NONE';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SystemNotification {
  id: string;
  branch_id?: string;
  alert_type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  reference_entity?: string;
  reference_id?: string;
  is_read: boolean;
  created_at: string;
}
