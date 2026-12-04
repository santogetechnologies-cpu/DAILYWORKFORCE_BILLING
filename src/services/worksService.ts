import { WorkRecord, Customer, WorkStage, SnagItem, CustomerEnquiry, SiteSurvey, EnquiryStatus, SurveyStatus } from '../types/works';
import { generateUUID } from '../utils/uuid';
import { supabase } from '../lib/supabase/client';
import { branchService } from './branchService';
import { adminService } from './adminService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
  safeDelete,
} from './persistenceHelper';

export const isMockEnquiry = (e: Partial<CustomerEnquiry> | null | undefined): boolean => {
  if (!e) return false;
  const num = (e.enquiry_number || '').trim().toUpperCase();
  const name = (e.customer_name || '').trim().toLowerCase();
  const id = (e.id || '').trim().toLowerCase();
  return (
    ['ENQ-2026-101', 'ENQ-2026-102', 'ENQ-2026-103'].includes(num) ||
    ['enq-001', 'enq-002', 'enq-003'].includes(id) ||
    name.includes('vikram') ||
    name.includes('malhotra') ||
    name.includes('priya raman') ||
    name.includes('sundaram logistics')
  );
};

export const isMockSurvey = (s: Partial<SiteSurvey> | null | undefined): boolean => {
  if (!s) return false;
  const num = (s.survey_number || '').trim().toUpperCase();
  const name = (s.customer_name || '').trim().toLowerCase();
  const id = (s.id || '').trim().toLowerCase();
  return (
    ['SRV-2026-081', 'SRV-2026-079'].includes(num) ||
    ['srv-001', 'srv-002'].includes(id) ||
    name.includes('vikram') ||
    name.includes('malhotra') ||
    name.includes('sundaram logistics')
  );
};

class WorksStore extends BaseStore {
  private customers: Customer[] = [];
  private works: WorkRecord[] = [];
  private stages: WorkStage[] = [];
  private snags: SnagItem[] = [];
  private enquiries: CustomerEnquiry[] = [];
  private surveys: SiteSurvey[] = [];

  constructor() {
    super();
    this.customers = loadCache<Customer[]>('erp_customers', []);
    this.works = loadCache<WorkRecord[]>('erp_works', []);
    this.stages = loadCache<WorkStage[]>('erp_work_stages', []);
    this.snags = loadCache<SnagItem[]>('erp_snags', []);
    this.enquiries = loadCache<CustomerEnquiry[]>('erp_enquiries', []).filter(e => !isMockEnquiry(e));
    this.surveys = loadCache<SiteSurvey[]>('erp_surveys', []).filter(s => !isMockSurvey(s));

    // Save cleaned arrays to overwrite any legacy mock entries in browser localStorage
    saveCache('erp_enquiries', this.enquiries);
    saveCache('erp_surveys', this.surveys);

    // Async sync with Supabase in background
    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [
      remoteCustomers,
      remoteWorks,
      remoteStages,
      remoteSnags,
      remoteEnquiries,
      remoteSurveys,
    ] = await Promise.all([
      safeFetch<Customer>('customers'),
      safeFetch<WorkRecord>('works'),
      safeFetch<WorkStage>('work_stages'),
      safeFetch<SnagItem>('snag_items'),
      safeFetch<CustomerEnquiry>('customer_enquiries'),
      safeFetch<SiteSurvey>('site_surveys'),
    ]);

    let changed = false;
    if (remoteCustomers) {
      this.customers = remoteCustomers;
      saveCache('erp_customers', this.customers);
      changed = true;
    }
    if (remoteWorks) {
      this.works = remoteWorks;
      saveCache('erp_works', this.works);
      changed = true;
    }
    if (remoteStages) {
      this.stages = remoteStages;
      saveCache('erp_work_stages', this.stages);
      changed = true;
    }
    if (remoteSnags) {
      this.snags = remoteSnags;
      saveCache('erp_snags', this.snags);
      changed = true;
    }
    if (remoteEnquiries) {
      const remoteIds = new Set(remoteEnquiries.map(e => e.id));
      const localUnsynced = this.enquiries.filter(e => !remoteIds.has(e.id) && !isMockEnquiry(e));
      this.enquiries = [...remoteEnquiries, ...localUnsynced];
      saveCache('erp_enquiries', this.enquiries);
      changed = true;
    }
    if (remoteSurveys) {
      const remoteIds = new Set(remoteSurveys.map(s => s.id));
      const localUnsynced = this.surveys.filter(s => !remoteIds.has(s.id) && !isMockSurvey(s));
      this.surveys = [...remoteSurveys, ...localUnsynced];
      saveCache('erp_surveys', this.surveys);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // --- CUSTOMERS ---
  public getCustomers(): Customer[] {
    return [...this.customers];
  }

  public getCustomerById(id: string): Customer | undefined {
    return this.customers.find(c => c.id === id);
  }

  public createCustomer(data: Omit<Customer, 'id' | 'created_at'>): Customer {
    const activeBranchId = data.branch_id || branchService.getCurrentBranchId();
    const newCust: Customer = {
      ...data,
      branch_id: activeBranchId,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    this.customers.unshift(newCust);
    saveCache('erp_customers', this.customers);
    this.notify();

    // Async Supabase persistence
    safeInsert('customers', newCust);

    return newCust;
  }

  /**
   * Permanently delete a Customer record (Owner / Superadmin only).
   * Verifies Supabase deletion first so FK/RLS failures never desync local state.
   */
  public async deleteCustomer(
    id: string,
    performerName: string = 'Owner / Superadmin'
  ): Promise<{ success: boolean; error?: string }> {
    const cust = this.customers.find(c => c.id === id);
    if (!cust) {
      return { success: false, error: 'Customer record not found.' };
    }

    const { error } = await supabase
      .from('customers')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('[worksService.deleteCustomer] Supabase delete error:', error.message);
      if (error.code === '23503' || error.message.toLowerCase().includes('foreign key')) {
        return {
          success: false,
          error:
            'Cannot delete this customer because they have linked handover certificates, service tickets, AMC contracts, or warranty claims.',
        };
      }
      if (error.code === '42501' || error.message.toLowerCase().includes('row-level security')) {
        return {
          success: false,
          error: 'Unauthorized: Only Owner / Superadmin can delete customers.',
        };
      }
      return { success: false, error: error.message };
    }

    // Remove customer from local store & cache
    this.customers = this.customers.filter(c => c.id !== id);
    saveCache('erp_customers', this.customers);

    // Clear customer_id references on cached works to mirror DB ON DELETE SET NULL
    let worksChanged = false;
    this.works = this.works.map(w => {
      if (w.customer_id === id) {
        worksChanged = true;
        return { ...w, customer_id: undefined, customer: undefined };
      }
      return w;
    });
    if (worksChanged) {
      saveCache('erp_works', this.works);
    }

    this.notify();

    adminService.logAudit({
      entity_name: 'customers',
      entity_id: id,
      action: 'DELETE',
      old_data: {
        customer_code: cust.customer_code,
        name: cust.name,
        company_name: cust.company_name,
        phone: cust.phone,
        gstin: cust.gstin,
      },
      performer_name: performerName,
    });

    return { success: true };
  }

  // --- WORKS ---
  public getWorks(): WorkRecord[] {
    return this.works.map(w => ({
      ...w,
      customer: this.customers.find(c => c.id === w.customer_id),
      stages: this.stages.filter(s => s.work_id === w.id),
      snags: this.snags.filter(s => s.work_id === w.id),
    }));
  }

  public getWorkById(id: string): WorkRecord | undefined {
    const work = this.works.find(w => w.id === id);
    if (!work) return undefined;
    return {
      ...work,
      customer: this.customers.find(c => c.id === work.customer_id),
      stages: this.stages.filter(s => s.work_id === work.id),
      snags: this.snags.filter(s => s.work_id === work.id),
    };
  }

  public createWork(data: Omit<WorkRecord, 'id' | 'created_at' | 'updated_at'>): WorkRecord {
    const activeBranchId = data.branch_id || branchService.getCurrentBranchId();
    const newWork: WorkRecord = {
      ...data,
      branch_id: activeBranchId,
      id: generateUUID(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.works.unshift(newWork);
    saveCache('erp_works', this.works);
    this.notify();

    // Async Supabase persistence
    safeInsert('works', newWork);

    return newWork;
  }

  public updateWorkProgress(id: string, progress: number, status?: WorkRecord['status']): WorkRecord {
    const work = this.works.find(w => w.id === id);
    if (!work) throw new Error('Work record not found');
    work.progress_percentage = Math.min(100, Math.max(0, progress));
    if (status) work.status = status;
    work.updated_at = new Date().toISOString();

    saveCache('erp_works', this.works);
    this.notify();

    // Async Supabase persistence
    safeUpdate('works', id, {
      progress_percentage: work.progress_percentage,
      status: work.status,
      updated_at: work.updated_at,
    });

    return work;
  }

  public addWorkStage(data: Omit<WorkStage, 'id'>): WorkStage {
    const newStage: WorkStage = {
      ...data,
      id: generateUUID(),
    };
    this.stages.push(newStage);
    saveCache('erp_work_stages', this.stages);
    this.notify();

    // Async Supabase persistence
    safeInsert('work_stages', newStage);

    return newStage;
  }

  public addSnagItem(data: Omit<SnagItem, 'id' | 'created_at'>): SnagItem {
    const newSnag: SnagItem = {
      ...data,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    this.snags.unshift(newSnag);
    saveCache('erp_snags', this.snags);
    this.notify();

    // Async Supabase persistence
    safeInsert('snag_items', newSnag);

    return newSnag;
  }

  public updateSnagStatus(id: string, status: SnagItem['status']): SnagItem {
    const snag = this.snags.find(s => s.id === id);
    if (!snag) throw new Error('Snag item not found');
    snag.status = status;

    saveCache('erp_snags', this.snags);
    this.notify();

    // Async Supabase persistence
    safeUpdate('snag_items', id, { status });

    return snag;
  }

  public updateWorkApprovedVariations(id: string, amount: number): void {
    const work = this.works.find(w => w.id === id);
    if (work) {
      work.approved_variations_value = amount;
      work.updated_at = new Date().toISOString();

      saveCache('erp_works', this.works);
      this.notify();

      // Async Supabase persistence
      safeUpdate('works', id, {
        approved_variations_value: amount,
        updated_at: work.updated_at,
      });
    }
  }

  // --- ENQUIRIES & LEADS (PDF Section 2.2) ---
  public getEnquiries(branchId?: string): CustomerEnquiry[] {
    const list = this.enquiries.filter(e => !isMockEnquiry(e));
    if (!branchId || branchId === 'ALL') {
      return [...list];
    }
    return list.filter(e => !e.branch_id || e.branch_id === branchId);
  }

  public getEnquiryById(id: string): CustomerEnquiry | undefined {
    const found = this.enquiries.find(e => e.id === id);
    return isMockEnquiry(found) ? undefined : found;
  }

  public createEnquiry(data: Omit<CustomerEnquiry, 'id' | 'created_at'>): CustomerEnquiry {
    const newEnq: CustomerEnquiry = {
      ...data,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    this.enquiries.unshift(newEnq);
    saveCache('erp_enquiries', this.enquiries);
    this.notify();

    safeInsert('customer_enquiries', newEnq);
    return newEnq;
  }

  public updateEnquiryStatus(
    id: string,
    status: EnquiryStatus,
    extra?: Partial<CustomerEnquiry>
  ): CustomerEnquiry {
    const enq = this.enquiries.find(e => e.id === id);
    if (!enq) throw new Error('Enquiry not found');
    enq.status = status;
    if (extra) {
      Object.assign(enq, extra);
    }
    saveCache('erp_enquiries', this.enquiries);
    this.notify();

    safeUpdate('customer_enquiries', id, { status, ...extra });
    return enq;
  }

  public async deleteEnquiry(id: string): Promise<boolean> {
    this.enquiries = this.enquiries.filter(e => e.id !== id);
    saveCache('erp_enquiries', this.enquiries);
    this.notify();
    return await safeDelete('customer_enquiries', id);
  }

  // --- SITE SURVEYS & VISITS (PDF Section 2.3) ---
  public getSurveys(branchId?: string): SiteSurvey[] {
    const list = this.surveys.filter(s => !isMockSurvey(s));
    if (!branchId || branchId === 'ALL') {
      return [...list];
    }
    return list.filter(s => !s.branch_id || s.branch_id === branchId);
  }

  public getSurveyById(id: string): SiteSurvey | undefined {
    const found = this.surveys.find(s => s.id === id);
    return isMockSurvey(found) ? undefined : found;
  }

  public createSurvey(data: Omit<SiteSurvey, 'id' | 'created_at'>): SiteSurvey {
    const newSurvey: SiteSurvey = {
      ...data,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    this.surveys.unshift(newSurvey);
    saveCache('erp_surveys', this.surveys);
    this.notify();

    safeInsert('site_surveys', newSurvey);
    return newSurvey;
  }

  public updateSurveyStatus(
    id: string,
    status: SurveyStatus,
    extra?: Partial<SiteSurvey>
  ): SiteSurvey {
    const survey = this.surveys.find(s => s.id === id);
    if (!survey) throw new Error('Site survey not found');
    survey.status = status;
    if (extra) {
      Object.assign(survey, extra);
    }
    saveCache('erp_surveys', this.surveys);
    this.notify();

    safeUpdate('site_surveys', id, { status, ...extra });
    return survey;
  }

  public async deleteSurvey(id: string): Promise<boolean> {
    this.surveys = this.surveys.filter(s => s.id !== id);
    saveCache('erp_surveys', this.surveys);
    this.notify();
    return await safeDelete('site_surveys', id);
  }

  // Conversion: Enquiry to Work Order (PDF Section 2.2 & 2.3)
  public convertEnquiryToWork(enquiryId: string, workTitle: string, estimatedValue: number): WorkRecord {
    const enq = this.enquiries.find(e => e.id === enquiryId);
    if (!enq) throw new Error('Enquiry not found');

    // Find or create customer
    let cust = this.customers.find(
      c => c.name.toLowerCase() === enq.customer_name.toLowerCase() || c.phone === enq.phone
    );
    if (!cust) {
      cust = this.createCustomer({
        customer_code: `CUST-${Math.floor(1000 + Math.random() * 9000)}`,
        name: enq.customer_name,
        company_name: enq.company_name,
        phone: enq.phone,
        email: enq.email,
        city: 'Chennai',
        state: 'Tamil Nadu',
        credit_limit: estimatedValue * 0.5,
        outstanding_balance: 0,
        is_active: true,
        sites: [
          {
            id: 'site-' + Date.now(),
            customer_id: '',
            site_name: enq.project_location,
            site_address: enq.project_location,
            city: 'Chennai',
            is_primary: true,
          },
        ],
      });
    }

    const code = `WO-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const newWork = this.createWork({
      work_number: code,
      customer_id: cust.id,
      title: workTitle || enq.requirements_summary.slice(0, 50),
      work_mode: 'site_project',
      industry_type: 'interiors',
      site_location: enq.project_location,
      scope_description: enq.requirements_summary,
      estimated_value: estimatedValue || enq.estimated_budget,
      contract_value: estimatedValue || enq.estimated_budget,
      approved_variations_value: 0,
      start_date: new Date().toISOString().split('T')[0],
      target_completion_date: new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0],
      progress_percentage: 0,
      status: 'approved',
      priority: 'high',
      billing_method: 'milestone',
    });

    // Mark enquiry as converted
    this.updateEnquiryStatus(enquiryId, 'converted', {
      converted_work_id: newWork.id,
    });

    return newWork;
  }
}

export const worksService = new WorksStore();
