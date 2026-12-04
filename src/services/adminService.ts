import {
  AuditLog,
  FinancialPeriodLock,
  NumberingSeries,
  SystemNotification,
  AuditAction,
  AlertType,
  AlertSeverity,
} from '../types/administration';
import { generateUUID } from '../utils/uuid';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
  safeDelete,
} from './persistenceHelper';

const INITIAL_SERIES: NumberingSeries[] = [
  {
    id: 'ser-001',
    document_type: 'work_order',
    prefix: 'WO-',
    suffix: '',
    current_number: 1,
    min_digits: 3,
    year_format: 'YYYY',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'ser-002',
    document_type: 'quotation',
    prefix: 'QT-',
    suffix: '',
    current_number: 1,
    min_digits: 3,
    year_format: 'YYYY',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'ser-003',
    document_type: 'contract',
    prefix: 'CNT-',
    suffix: '',
    current_number: 1,
    min_digits: 3,
    year_format: 'YYYY',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'ser-004',
    document_type: 'ra_bill',
    prefix: 'RA-',
    suffix: '',
    current_number: 1,
    min_digits: 3,
    year_format: 'YYYY',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'ser-005',
    document_type: 'tax_invoice',
    prefix: 'INV-',
    suffix: '',
    current_number: 1,
    min_digits: 3,
    year_format: 'YYYY',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'ser-006',
    document_type: 'service_ticket',
    prefix: 'TKT-',
    suffix: '',
    current_number: 1,
    min_digits: 3,
    year_format: 'YYYY',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'ser-007',
    document_type: 'payroll_run',
    prefix: 'PR-',
    suffix: '',
    current_number: 1,
    min_digits: 2,
    year_format: 'YYYY',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const isMockNotification = (n: Partial<SystemNotification> | null | undefined): boolean => {
  if (!n) return false;
  const id = (n.id || '').trim().toLowerCase();
  const title = (n.title || '').trim().toLowerCase();
  const refId = (n.reference_id || '').trim().toUpperCase();
  const msg = (n.message || '').trim().toLowerCase();
  return (
    ['notif-001', 'notif-002', 'notif-003', 'notif-004'].includes(id) ||
    ['WO-2026-003', 'EXP-884', 'TOOL-401', 'INV-2026-009'].includes(refId) ||
    title.includes('unbilled wip aging') ||
    title.includes('material overrun threshold') ||
    title.includes('tool return inspection') ||
    title.includes('milestone invoice overdue') ||
    msg.includes('wo-2026-003') ||
    msg.includes('chennai metro project')
  );
};

export const INITIAL_NOTIFICATIONS: SystemNotification[] = [];

class AdminStore extends BaseStore {
  private series: NumberingSeries[] = [...INITIAL_SERIES];
  private locks: FinancialPeriodLock[] = [];
  private notifications: SystemNotification[] = [];
  private auditLogs: AuditLog[] = [];

  constructor() {
    super();
    this.series = loadCache<NumberingSeries[]>('erp_numbering_series', [...INITIAL_SERIES]);
    this.locks = loadCache<FinancialPeriodLock[]>('erp_financial_period_locks', []);
    const cachedNotifs = loadCache<SystemNotification[]>('erp_system_notifications', []);
    this.notifications = cachedNotifs.filter(n => !isMockNotification(n));
    saveCache('erp_system_notifications', this.notifications);
    this.auditLogs = loadCache<AuditLog[]>('erp_audit_logs', []);

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [remoteSeries, remoteLocks, remoteNotifs, remoteLogs] = await Promise.all([
      safeFetch<NumberingSeries>('numbering_series'),
      safeFetch<FinancialPeriodLock>('financial_period_locks'),
      safeFetch<SystemNotification>('system_notifications'),
      safeFetch<AuditLog>('audit_logs'),
    ]);

    let changed = false;
    if (remoteSeries && remoteSeries.length > 0) {
      this.series = remoteSeries;
      saveCache('erp_numbering_series', this.series);
      changed = true;
    }
    if (remoteLocks) {
      this.locks = remoteLocks;
      saveCache('erp_financial_period_locks', this.locks);
      changed = true;
    }
    if (remoteNotifs) {
      // Purge any mock notifications from Supabase
      const mockNotifs = remoteNotifs.filter(isMockNotification);
      for (const mn of mockNotifs) {
        if (mn.id) {
          safeDelete('system_notifications', mn.id).catch(() => {});
        }
      }
      this.notifications = remoteNotifs.filter(n => !isMockNotification(n));
      saveCache('erp_system_notifications', this.notifications);
      changed = true;
    }
    if (remoteLogs) {
      this.auditLogs = remoteLogs;
      saveCache('erp_audit_logs', this.auditLogs);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // =========================================================================
  // 1. FINANCIAL PERIOD LOCKING ENGINE
  // =========================================================================
  public getPeriodLocks(): FinancialPeriodLock[] {
    return [...this.locks];
  }

  public createPeriodLock(data: {
    fiscal_year: string;
    period_name: string;
    start_date: string;
    end_date: string;
    is_locked?: boolean;
    unlock_reason?: string;
  }): FinancialPeriodLock {
    const newLock: FinancialPeriodLock = {
      id: generateUUID(),
      fiscal_year: data.fiscal_year,
      period_name: data.period_name,
      start_date: data.start_date,
      end_date: data.end_date,
      is_locked: data.is_locked ?? true,
      unlock_reason: data.unlock_reason,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.locks.unshift(newLock);
    saveCache('erp_financial_period_locks', this.locks);
    this.notify();

    safeInsert('financial_period_locks', newLock);

    this.logAudit({
      entity_name: 'financial_period_locks',
      entity_id: newLock.id,
      action: newLock.is_locked ? 'LOCK' : 'UNLOCK',
      new_data: { period: newLock.period_name, is_locked: newLock.is_locked },
      performer_name: 'Financial Controller',
    });

    return newLock;
  }

  public togglePeriodLock(
    periodId: string,
    isLocked: boolean,
    reason?: string,
    performerName: string = 'Superadmin / CFO'
  ): FinancialPeriodLock {
    const lock = this.locks.find(l => l.id === periodId);
    if (!lock) throw new Error('Financial period not found.');

    const oldStatus = lock.is_locked;
    lock.is_locked = isLocked;
    lock.updated_at = new Date().toISOString();

    if (isLocked) {
      lock.locked_at = new Date().toISOString();
      lock.unlock_reason = reason || 'Financial period closed for audit.';
    } else {
      lock.unlocked_at = new Date().toISOString();
      lock.unlock_reason = reason || 'Superadmin override for audit reconciliation.';
    }

    saveCache('erp_financial_period_locks', this.locks);
    this.notify();

    safeUpdate('financial_period_locks', periodId, {
      is_locked: lock.is_locked,
      locked_at: lock.locked_at,
      unlocked_at: lock.unlocked_at,
      unlock_reason: lock.unlock_reason,
      updated_at: lock.updated_at,
    });

    this.logAudit({
      entity_name: 'financial_period_locks',
      entity_id: lock.id,
      action: isLocked ? 'LOCK' : 'UNLOCK',
      old_data: { is_locked: oldStatus },
      new_data: { is_locked: isLocked, reason: lock.unlock_reason },
      performer_name: performerName,
    });

    return lock;
  }

  public isDateInLockedPeriod(dateStr: string, branchId?: string): { isLocked: boolean; periodName?: string } {
    const matchedLock = this.locks.find(l => {
      if (!l.is_locked) return false;
      const withinDate = dateStr >= l.start_date && dateStr <= l.end_date;
      if (!withinDate) return false;
      if (l.branch_id && branchId && l.branch_id !== branchId) return false;
      return true;
    });

    if (matchedLock) {
      return { isLocked: true, periodName: matchedLock.period_name };
    }
    return { isLocked: false };
  }

  // =========================================================================
  // 2. DOCUMENT NUMBERING SERIES MANAGER
  // =========================================================================
  public getNumberingSeries(): NumberingSeries[] {
    return [...this.series];
  }

  public generateNextNumber(documentType: string): string {
    const item = this.series.find(s => s.document_type === documentType);
    if (!item) {
      return `DOC-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    }

    const currentYear = new Date().getFullYear();
    const yearPart = item.year_format === 'YYYY' ? `${currentYear}-` : item.year_format === 'YY' ? `${String(currentYear).slice(2)}-` : '';
    const numberPart = String(item.current_number).padStart(item.min_digits, '0');
    const formatted = `${item.prefix}${yearPart}${numberPart}${item.suffix || ''}`;

    item.current_number += 1;
    item.updated_at = new Date().toISOString();

    saveCache('erp_numbering_series', this.series);
    this.notify();

    safeUpdate('numbering_series', item.id, {
      current_number: item.current_number,
      updated_at: item.updated_at,
    });

    return formatted;
  }

  public updateNumberingSeries(id: string, patch: Partial<NumberingSeries>): NumberingSeries {
    const item = this.series.find(s => s.id === id);
    if (!item) throw new Error('Numbering series not found.');

    Object.assign(item, patch);
    item.updated_at = new Date().toISOString();

    saveCache('erp_numbering_series', this.series);
    this.notify();

    safeUpdate('numbering_series', id, patch);

    this.logAudit({
      entity_name: 'numbering_series',
      entity_id: item.id,
      action: 'UPDATE',
      new_data: { document_type: item.document_type, prefix: item.prefix, current: item.current_number },
      performer_name: 'System Administrator',
    });

    return item;
  }

  // =========================================================================
  // 3. IMMUTABLE AUDIT LOGGING
  // =========================================================================
  public getAuditLogs(): AuditLog[] {
    return [...this.auditLogs];
  }

  public logAudit(data: {
    entity_name: string;
    entity_id: string;
    action: AuditAction;
    old_data?: Record<string, any>;
    new_data?: Record<string, any>;
    performer_name?: string;
    ip_address?: string;
  }): AuditLog {
    const newEntry: AuditLog = {
      id: generateUUID(),
      entity_name: data.entity_name,
      entity_id: data.entity_id,
      action: data.action,
      old_data: data.old_data,
      new_data: data.new_data,
      performer_name: data.performer_name || 'System User',
      ip_address: data.ip_address || '127.0.0.1',
      created_at: new Date().toISOString(),
    };

    this.auditLogs.unshift(newEntry);
    saveCache('erp_audit_logs', this.auditLogs);
    this.notify();

    safeInsert('audit_logs', newEntry);

    return newEntry;
  }

  // =========================================================================
  // 4. SYSTEM NOTIFICATIONS
  // =========================================================================
  public getSystemNotifications(): { list: SystemNotification[]; unreadCount: number } {
    const list = this.notifications.filter(n => !isMockNotification(n));
    return {
      list,
      unreadCount: list.filter(n => !n.is_read).length,
    };
  }

  public markNotificationRead(id: string): void {
    const notif = this.notifications.find(n => n.id === id);
    if (notif) {
      notif.is_read = true;
      saveCache('erp_system_notifications', this.notifications);
      this.notify();
      safeUpdate('system_notifications', id, { is_read: true });
    }
  }

  public markAllNotificationsRead(): void {
    this.notifications.forEach(n => {
      n.is_read = true;
    });
    saveCache('erp_system_notifications', this.notifications);
    this.notify();
    this.notifications.forEach(n => {
      safeUpdate('system_notifications', n.id, { is_read: true });
    });
  }

  public clearAllNotifications(): void {
    this.notifications = [];
    saveCache('erp_system_notifications', this.notifications);
    this.notify();
  }

  public createNotification(data: {
    alert_type: AlertType;
    severity: AlertSeverity;
    title: string;
    message: string;
    reference_entity?: string;
    reference_id?: string;
  }): SystemNotification {
    const newNotif: SystemNotification = {
      id: generateUUID(),
      alert_type: data.alert_type,
      severity: data.severity,
      title: data.title,
      message: data.message,
      reference_entity: data.reference_entity,
      reference_id: data.reference_id,
      is_read: false,
      created_at: new Date().toISOString(),
    };

    this.notifications.unshift(newNotif);
    saveCache('erp_system_notifications', this.notifications);
    this.notify();

    safeInsert('system_notifications', newNotif);

    return newNotif;
  }
}

export const adminService = new AdminStore();
