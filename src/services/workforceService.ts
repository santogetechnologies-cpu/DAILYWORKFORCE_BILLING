import { 
  Worker, 
  WorkerWageRate, 
  WorkforceAllotment, 
  SiteAttendance, 
  WorkerAdvance, 
  WorkStub,
  WorkerStatus 
} from '../types/workforce';
import { generateUUID } from '../utils/uuid';
import { branchService } from './branchService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
  safeDelete,
} from './persistenceHelper';

class WorkforceStore extends BaseStore {
  private workers: Worker[] = [];
  private wageRates: WorkerWageRate[] = [];
  private works: WorkStub[] = [];
  private allotments: WorkforceAllotment[] = [];
  private attendance: SiteAttendance[] = [];
  private advances: WorkerAdvance[] = [];

  constructor() {
    super();
    this.workers = loadCache<Worker[]>('erp_workers', []);
    this.wageRates = loadCache<WorkerWageRate[]>('erp_worker_wage_rates', []);
    this.allotments = loadCache<WorkforceAllotment[]>('erp_allotments', []);
    this.attendance = loadCache<SiteAttendance[]>('erp_site_attendance', []);
    this.advances = loadCache<WorkerAdvance[]>('erp_advances', []);

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [
      remoteWorkers,
      remoteWageRates,
      remoteAllotments,
      remoteAttendance,
      remoteAdvances,
      remoteWorks,
    ] = await Promise.all([
      safeFetch<Worker>('workers'),
      safeFetch<WorkerWageRate>('worker_wage_rates'),
      safeFetch<WorkforceAllotment>('workforce_allotments'),
      safeFetch<SiteAttendance>('site_attendance'),
      safeFetch<WorkerAdvance>('worker_advances'),
      safeFetch<WorkStub>('works'),
    ]);

    let changed = false;
    if (remoteWorkers) {
      this.workers = remoteWorkers;
      saveCache('erp_workers', this.workers);
      changed = true;
    }
    if (remoteWageRates) {
      this.wageRates = remoteWageRates;
      saveCache('erp_worker_wage_rates', this.wageRates);
      changed = true;
    }
    if (remoteAllotments) {
      this.allotments = remoteAllotments;
      saveCache('erp_allotments', this.allotments);
      changed = true;
    }
    if (remoteAttendance) {
      this.attendance = remoteAttendance;
      saveCache('erp_site_attendance', this.attendance);
      changed = true;
    }
    if (remoteAdvances) {
      this.advances = remoteAdvances;
      saveCache('erp_advances', this.advances);
      changed = true;
    }
    if (remoteWorks) {
      this.works = remoteWorks;
    }

    if (changed) {
      this.notify();
    }
  }

  // --- WORKERS ---
  public getWorkers(): Worker[] {
    return [...this.workers];
  }

  public getWorkerById(id: string): Worker | undefined {
    return this.workers.find(w => w.id === id);
  }

  public createWorker(data: Omit<Worker, 'id' | 'created_at' | 'updated_at'>): Worker {
    const activeBranchId = data.branch_id || branchService.getCurrentBranchId();
    const newWorker: Worker = {
      ...data,
      branch_id: activeBranchId,
      id: generateUUID(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.workers.unshift(newWorker);
    saveCache('erp_workers', this.workers);

    // Initial wage record
    const newWageRate: WorkerWageRate = {
      id: generateUUID(),
      worker_id: newWorker.id,
      effective_from: newWorker.joining_date,
      pay_mode: newWorker.pay_mode,
      daily_wage: newWorker.base_daily_wage,
      monthly_salary: newWorker.base_monthly_salary,
      hourly_rate: newWorker.base_hourly_rate,
      overtime_rate: newWorker.overtime_hourly_rate,
      customer_billing_rate: newWorker.customer_billing_rate,
      reason: 'Initial wage at worker onboarding',
      created_at: new Date().toISOString(),
    };
    this.wageRates.push(newWageRate);
    saveCache('erp_worker_wage_rates', this.wageRates);

    this.notify();

    // Async Supabase persistence
    safeInsert('workers', newWorker);
    safeInsert('worker_wage_rates', newWageRate);

    return newWorker;
  }

  public updateWorker(id: string, updates: Partial<Worker>, reason?: string): Worker {
    const index = this.workers.findIndex(w => w.id === id);
    if (index === -1) throw new Error('Worker not found');

    const old = this.workers[index];
    const updated: Worker = {
      ...old,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.workers[index] = updated;
    saveCache('erp_workers', this.workers);

    // Check if wage rate changed
    if (
      updates.base_daily_wage !== undefined &&
      updates.base_daily_wage !== old.base_daily_wage
    ) {
      const newRate: WorkerWageRate = {
        id: generateUUID(),
        worker_id: id,
        effective_from: new Date().toISOString().split('T')[0],
        pay_mode: updated.pay_mode,
        daily_wage: updated.base_daily_wage,
        monthly_salary: updated.base_monthly_salary,
        hourly_rate: updated.base_hourly_rate,
        overtime_rate: updated.overtime_hourly_rate,
        customer_billing_rate: updated.customer_billing_rate,
        reason: reason || 'Wage rate modification',
        created_at: new Date().toISOString(),
      };
      this.wageRates.unshift(newRate);
      saveCache('erp_worker_wage_rates', this.wageRates);
      safeInsert('worker_wage_rates', newRate);
    }

    this.notify();

    // Async Supabase persistence
    safeUpdate('workers', id, updates);

    return updated;
  }

  // --- WAGE RATES ---
  public getWageRateHistory(workerId: string): WorkerWageRate[] {
    return this.wageRates.filter(r => r.worker_id === workerId);
  }

  // --- WORKS ---
  public getWorks(): WorkStub[] {
    return [...this.works];
  }

  // --- ALLOTMENTS ---
  public getAllotments(date: string): WorkforceAllotment[] {
    return this.allotments
      .filter(a => a.allotment_date === date)
      .map(a => ({
        ...a,
        worker: this.workers.find(w => w.id === a.worker_id),
        work_title: this.works.find(wk => wk.id === a.work_id)?.title,
      }));
  }

  public createAllotment(data: Omit<WorkforceAllotment, 'id' | 'created_at'>): WorkforceAllotment {
    const existing = this.allotments.filter(
      a => a.worker_id === data.worker_id && a.allotment_date === data.allotment_date
    );

    if (existing.length > 0) {
      const hasFullDay = existing.some(a => a.duration === 'full_day');
      if (hasFullDay || data.duration === 'full_day') {
        throw new Error(
          'Worker already has an existing full-day or shift assignment on this date. Use split-day or remove the existing allotment first.'
        );
      }
    }

    const activeBranchId = data.branch_id || branchService.getCurrentBranchId();
    const newAllotment: WorkforceAllotment = {
      ...data,
      branch_id: activeBranchId,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    this.allotments.push(newAllotment);
    saveCache('erp_allotments', this.allotments);

    // Sync or create corresponding attendance record
    this.createOrUpdateAttendanceFromAllotment(newAllotment);

    this.notify();

    // Async Supabase persistence
    safeInsert('workforce_allotments', newAllotment);

    return newAllotment;
  }

  public removeAllotment(id: string) {
    const allotment = this.allotments.find(a => a.id === id);
    this.allotments = this.allotments.filter(a => a.id !== id);
    saveCache('erp_allotments', this.allotments);

    if (allotment) {
      const attToRemove = this.attendance.find(att => att.allotment_id === id);
      this.attendance = this.attendance.filter(att => att.allotment_id !== id);
      saveCache('erp_site_attendance', this.attendance);
      if (attToRemove) {
        safeDelete('site_attendance', attToRemove.id);
      }
      this.recalculateWorkerDay(allotment.worker_id, allotment.allotment_date);
    }

    this.notify();
    safeDelete('workforce_allotments', id);
  }

  public copyPreviousDayAllotments(targetDate: string, sourceDate: string): number {
    const sourceAllotments = this.allotments.filter(a => a.allotment_date === sourceDate);
    let copiedCount = 0;

    for (const src of sourceAllotments) {
      const alreadyAllocated = this.allotments.some(
        a => a.worker_id === src.worker_id && a.allotment_date === targetDate
      );
      if (!alreadyAllocated) {
        const newAllotment: WorkforceAllotment = {
          ...src,
          id: generateUUID(),
          allotment_date: targetDate,
          is_confirmed: false,
          created_at: new Date().toISOString(),
        };
        this.allotments.push(newAllotment);
        this.createOrUpdateAttendanceFromAllotment(newAllotment);
        safeInsert('workforce_allotments', newAllotment);
        copiedCount++;
      }
    }

    saveCache('erp_allotments', this.allotments);
    saveCache('erp_site_attendance', this.attendance);
    this.notify();

    return copiedCount;
  }

  // --- ATTENDANCE & LABOUR COST ENGINE ---
  private createOrUpdateAttendanceFromAllotment(allotment: WorkforceAllotment) {
    const existing = this.attendance.find(a => a.allotment_id === allotment.id);
    if (!existing) {
      const newAtt: SiteAttendance = {
        id: generateUUID(),
        attendance_date: allotment.allotment_date,
        worker_id: allotment.worker_id,
        work_id: allotment.work_id,
        allotment_id: allotment.id,
        status: 'present',
        hours_worked: allotment.planned_hours || 8,
        overtime_hours: 0,
        is_night_shift: false,
        allocated_base_wage: 0,
        allocated_overtime_pay: 0,
        allocated_total_cost: 0,
        customer_billing_amount: 0,
        is_verified: true,
        created_at: new Date().toISOString(),
      };
      this.attendance.push(newAtt);
      saveCache('erp_site_attendance', this.attendance);
      safeInsert('site_attendance', newAtt);
    }
    this.recalculateWorkerDay(allotment.worker_id, allotment.allotment_date);
  }

  public getAttendance(date?: string): SiteAttendance[] {
    const list = date ? this.attendance.filter(a => a.attendance_date === date) : this.attendance;
    return list.map(a => ({
      ...a,
      worker: this.workers.find(w => w.id === a.worker_id),
      work_title: this.works.find(wk => wk.id === a.work_id)?.title || 'Shop / Workshop',
    }));
  }

  public updateAttendanceRecord(id: string, updates: Partial<SiteAttendance>): SiteAttendance {
    const index = this.attendance.findIndex(a => a.id === id);
    if (index === -1) throw new Error('Attendance record not found');

    const updated = {
      ...this.attendance[index],
      ...updates,
    };
    this.attendance[index] = updated;

    this.recalculateWorkerDay(updated.worker_id, updated.attendance_date);
    saveCache('erp_site_attendance', this.attendance);
    this.notify();

    safeUpdate('site_attendance', id, updates);

    return this.attendance[index];
  }

  public recalculateWorkerDay(workerId: string, date: string) {
    const worker = this.workers.find(w => w.id === workerId);
    if (!worker) return;

    const dayAttendance = this.attendance.filter(
      a => a.worker_id === workerId && a.attendance_date === date
    );

    const activePresentRecords = dayAttendance.filter(
      a => a.status === 'present' || a.status === 'half_day' || a.status === 'overtime_only'
    );

    const totalHoursWorked = activePresentRecords.reduce((sum, a) => sum + (a.hours_worked || 0), 0);
    const standardHours = worker.standard_shift_hours || 8;
    const baseDailyWage = worker.base_daily_wage || 0;
    const otRate = worker.overtime_hourly_rate || (baseDailyWage / standardHours) * 1.5;
    const custBillingRate = worker.customer_billing_rate || 0;

    for (const record of dayAttendance) {
      if (record.status === 'present' || record.status === 'half_day') {
        let siteBaseShare = 0;
        if (totalHoursWorked <= 0) {
          siteBaseShare = 0;
        } else if (totalHoursWorked < standardHours) {
          siteBaseShare = Math.round(((record.hours_worked / standardHours) * baseDailyWage) * 100) / 100;
        } else {
          siteBaseShare = Math.round(((record.hours_worked / totalHoursWorked) * baseDailyWage) * 100) / 100;
        }

        const otPay = Math.round((record.overtime_hours * otRate) * 100) / 100;
        const totalCost = siteBaseShare + otPay;
        const billingAmount = Math.round(((record.hours_worked / standardHours) * custBillingRate) * 100) / 100;

        record.allocated_base_wage = siteBaseShare;
        record.allocated_overtime_pay = otPay;
        record.allocated_total_cost = totalCost;
        record.customer_billing_amount = billingAmount;
      } else if (record.status === 'overtime_only') {
        const otPay = Math.round((record.overtime_hours * otRate) * 100) / 100;
        record.allocated_base_wage = 0;
        record.allocated_overtime_pay = otPay;
        record.allocated_total_cost = otPay;
        record.customer_billing_amount = 0;
      } else {
        record.allocated_base_wage = 0;
        record.allocated_overtime_pay = 0;
        record.allocated_total_cost = 0;
        record.customer_billing_amount = 0;
      }

      // Sync updated cost calculations to Supabase
      safeUpdate('site_attendance', record.id, {
        allocated_base_wage: record.allocated_base_wage,
        allocated_overtime_pay: record.allocated_overtime_pay,
        allocated_total_cost: record.allocated_total_cost,
        customer_billing_amount: record.customer_billing_amount,
      });
    }
  }

  public recalculateAllAttendanceForDate(date: string) {
    const workerIds = Array.from(
      new Set(this.allotments.filter(a => a.allotment_date === date).map(a => a.worker_id))
    );

    for (const allot of this.allotments.filter(a => a.allotment_date === date)) {
      if (!this.attendance.some(a => a.allotment_id === allot.id)) {
        this.createOrUpdateAttendanceFromAllotment(allot);
      }
    }

    for (const wId of workerIds) {
      this.recalculateWorkerDay(wId, date);
    }

    saveCache('erp_site_attendance', this.attendance);
    this.notify();
  }

  // --- ADVANCES ---
  public getAdvances(): WorkerAdvance[] {
    return this.advances.map(a => ({
      ...a,
      worker: this.workers.find(w => w.id === a.worker_id),
    }));
  }

  public createAdvance(data: Omit<WorkerAdvance, 'id' | 'recovered_amount' | 'balance_amount' | 'status' | 'created_at'>): WorkerAdvance {
    const newAdvance: WorkerAdvance = {
      ...data,
      id: generateUUID(),
      recovered_amount: 0,
      balance_amount: data.amount,
      status: 'active',
      created_at: new Date().toISOString(),
    };
    this.advances.unshift(newAdvance);
    saveCache('erp_advances', this.advances);
    this.notify();

    safeInsert('worker_advances', newAdvance);

    return newAdvance;
  }

  public deductAdvance(workerId: string, amount: number): number {
    const adv = this.advances.find(a => a.worker_id === workerId && a.status === 'active');
    if (!adv) return 0;
    const actualDeduction = Math.min(adv.balance_amount, amount);
    adv.recovered_amount += actualDeduction;
    adv.balance_amount -= actualDeduction;
    if (adv.balance_amount <= 0) {
      adv.status = 'repaid';
    }
    saveCache('erp_advances', this.advances);
    this.notify();

    safeUpdate('worker_advances', adv.id, {
      recovered_amount: adv.recovered_amount,
      balance_amount: adv.balance_amount,
      status: adv.status,
    });

    return actualDeduction;
  }

  public updateWorkerStatus(workerId: string, status: WorkerStatus, exitDate?: string, exitReason?: string): void {
    const w = this.workers.find(worker => worker.id === workerId);
    if (w) {
      w.status = status;
      if (exitDate) w.exit_date = exitDate;
      if (exitReason) w.exit_reason = exitReason;
      w.updated_at = new Date().toISOString();

      saveCache('erp_workers', this.workers);
      this.notify();

      safeUpdate('workers', workerId, {
        status,
        exit_date: exitDate,
        exit_reason: exitReason,
        updated_at: w.updated_at,
      });
    }
  }
}

export const workforceService = new WorkforceStore();
