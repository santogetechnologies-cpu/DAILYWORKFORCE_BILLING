import { 
  ServiceTicket, 
  TicketSpare, 
  AMCContract, 
  AMCVisit, 
  WarrantyClaim,
  TicketPriority,
  AMCFrequency,
  WarrantyRootCause
} from '../types/services';
import { generateUUID } from '../utils/uuid';
import { worksService } from './worksService';
import { workforceService } from './workforceService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
} from './persistenceHelper';

class ServicesStore extends BaseStore {
  private tickets: ServiceTicket[] = [];
  private spares: TicketSpare[] = [];
  private amcContracts: AMCContract[] = [];
  private amcVisits: AMCVisit[] = [];
  private warrantyClaims: WarrantyClaim[] = [];

  constructor() {
    super();
    this.tickets = loadCache<ServiceTicket[]>('erp_service_tickets', []);
    this.spares = loadCache<TicketSpare[]>('erp_ticket_spares', []);
    this.amcContracts = loadCache<AMCContract[]>('erp_amc_contracts', []);
    this.amcVisits = loadCache<AMCVisit[]>('erp_amc_visits', []);
    this.warrantyClaims = loadCache<WarrantyClaim[]>('erp_warranty_claims', []);

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [
      remoteTickets,
      remoteSpares,
      remoteAMCs,
      remoteVisits,
      remoteClaims,
    ] = await Promise.all([
      safeFetch<ServiceTicket>('service_tickets'),
      safeFetch<TicketSpare>('ticket_spares'),
      safeFetch<AMCContract>('amc_contracts'),
      safeFetch<AMCVisit>('amc_visits'),
      safeFetch<WarrantyClaim>('warranty_claims'),
    ]);

    let changed = false;
    if (remoteTickets) {
      this.tickets = remoteTickets;
      saveCache('erp_service_tickets', this.tickets);
      changed = true;
    }
    if (remoteSpares) {
      this.spares = remoteSpares;
      saveCache('erp_ticket_spares', this.spares);
      changed = true;
    }
    if (remoteAMCs) {
      this.amcContracts = remoteAMCs;
      saveCache('erp_amc_contracts', this.amcContracts);
      changed = true;
    }
    if (remoteVisits) {
      this.amcVisits = remoteVisits;
      saveCache('erp_amc_visits', this.amcVisits);
      changed = true;
    }
    if (remoteClaims) {
      this.warrantyClaims = remoteClaims;
      saveCache('erp_warranty_claims', this.warrantyClaims);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // =========================================================================
  // 1. SERVICE TICKETS ENGINE
  // =========================================================================
  public getServiceTickets(): ServiceTicket[] {
    const customers = worksService.getCustomers();
    const works = worksService.getWorks();
    const workers = workforceService.getWorkers();

    return this.tickets.map(ticket => ({
      ...ticket,
      customer: customers.find(c => c.id === ticket.customer_id),
      work: works.find(w => w.id === ticket.work_id),
      technician: workers.find(w => w.id === ticket.assigned_technician_id),
      spares: this.spares.filter(s => s.ticket_id === ticket.id),
    }));
  }

  public createServiceTicket(data: {
    customer_id: string;
    work_id?: string;
    service_type: string;
    priority?: TicketPriority;
    title: string;
    issue_description: string;
    site_location_address: string;
    contact_person?: string;
    contact_phone?: string;
    assigned_technician_id?: string;
    scheduled_date: string;
    scheduled_time_slot?: string;
    callout_inspection_fee?: number;
    technician_hourly_rate?: number;
    is_under_warranty?: boolean;
  }): ServiceTicket {
    const count = this.tickets.length + 1;
    const ticketNumber = `TKT-2026-${String(count).padStart(3, '0')}`;
    const callout = data.callout_inspection_fee || 500;
    const hourly = data.technician_hourly_rate || 200;

    const newTicket: ServiceTicket = {
      id: generateUUID(),
      ticket_number: ticketNumber,
      customer_id: data.customer_id,
      work_id: data.work_id,
      service_type: data.service_type,
      priority: data.priority || 'medium',
      title: data.title,
      issue_description: data.issue_description,
      site_location_address: data.site_location_address,
      contact_person: data.contact_person,
      contact_phone: data.contact_phone,
      assigned_technician_id: data.assigned_technician_id,
      scheduled_date: data.scheduled_date,
      scheduled_time_slot: data.scheduled_time_slot || '10:00 AM - 01:00 PM',
      status: data.assigned_technician_id ? 'dispatched' : 'logged',
      callout_inspection_fee: callout,
      technician_labor_hours: 0,
      technician_hourly_rate: hourly,
      spares_cost: 0,
      total_service_charge: data.is_under_warranty ? 0 : callout,
      is_under_warranty: data.is_under_warranty || false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.tickets.unshift(newTicket);
    saveCache('erp_service_tickets', this.tickets);
    this.notify();

    safeInsert('service_tickets', newTicket);

    return newTicket;
  }

  public addSpareToTicket(ticketId: string, item: { item_name: string; quantity: number; unit_price: number }): TicketSpare {
    const ticket = this.tickets.find(t => t.id === ticketId);
    if (!ticket) throw new Error('Service ticket not found.');

    const totalPrice = Math.round(item.quantity * item.unit_price);
    const newSpare: TicketSpare = {
      id: generateUUID(),
      ticket_id: ticketId,
      item_name: item.item_name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total_price: totalPrice,
      created_at: new Date().toISOString(),
    };

    this.spares.push(newSpare);

    const ticketSpares = this.spares.filter(s => s.ticket_id === ticketId);
    ticket.spares_cost = ticketSpares.reduce((acc, s) => acc + s.total_price, 0);

    if (!ticket.is_under_warranty) {
      ticket.total_service_charge = ticket.callout_inspection_fee + 
        (ticket.technician_labor_hours * ticket.technician_hourly_rate) + 
        ticket.spares_cost;
    } else {
      ticket.total_service_charge = 0;
    }

    ticket.updated_at = new Date().toISOString();

    saveCache('erp_ticket_spares', this.spares);
    saveCache('erp_service_tickets', this.tickets);
    this.notify();

    safeInsert('ticket_spares', newSpare);
    safeUpdate('service_tickets', ticket.id, {
      spares_cost: ticket.spares_cost,
      total_service_charge: ticket.total_service_charge,
      updated_at: ticket.updated_at,
    });

    return newSpare;
  }

  public resolveServiceTicket(ticketId: string, data: {
    resolution_summary: string;
    technician_labor_hours: number;
    customer_rating?: number;
    is_under_warranty?: boolean;
  }): ServiceTicket {
    const ticket = this.tickets.find(t => t.id === ticketId);
    if (!ticket) throw new Error('Service ticket not found.');

    ticket.resolution_summary = data.resolution_summary;
    ticket.technician_labor_hours = data.technician_labor_hours;
    ticket.customer_rating = data.customer_rating || 5;
    ticket.status = 'resolved';
    ticket.actual_visit_timestamp = new Date().toISOString();

    if (data.is_under_warranty !== undefined) {
      ticket.is_under_warranty = data.is_under_warranty;
    }

    if (ticket.is_under_warranty) {
      ticket.total_service_charge = 0;
    } else {
      const laborCost = Math.round(ticket.technician_labor_hours * ticket.technician_hourly_rate);
      ticket.total_service_charge = ticket.callout_inspection_fee + laborCost + ticket.spares_cost;
    }

    ticket.updated_at = new Date().toISOString();

    saveCache('erp_service_tickets', this.tickets);
    this.notify();

    safeUpdate('service_tickets', ticketId, {
      resolution_summary: ticket.resolution_summary,
      technician_labor_hours: ticket.technician_labor_hours,
      customer_rating: ticket.customer_rating,
      status: ticket.status,
      actual_visit_timestamp: ticket.actual_visit_timestamp,
      is_under_warranty: ticket.is_under_warranty,
      total_service_charge: ticket.total_service_charge,
      updated_at: ticket.updated_at,
    });

    return ticket;
  }

  // =========================================================================
  // 2. AMC CONTRACTS & PREVENTIVE VISITS ENGINE
  // =========================================================================
  public getAMCContracts(): AMCContract[] {
    const customers = worksService.getCustomers();
    const workers = workforceService.getWorkers();

    return this.amcContracts.map(amc => ({
      ...amc,
      customer: customers.find(c => c.id === amc.customer_id),
      visits: this.amcVisits
        .filter(v => v.amc_id === amc.id)
        .map(v => ({
          ...v,
          technician: workers.find(w => w.id === v.assigned_technician_id),
        })),
    }));
  }

  public createAMCContract(data: {
    customer_id: string;
    title: string;
    equipment_or_site_scope: string;
    start_date: string;
    end_date: string;
    billing_frequency?: AMCFrequency;
    contract_value: number;
    total_visits_included: number;
    sla_response_hours?: number;
    notes?: string;
  }): AMCContract {
    const count = this.amcContracts.length + 1;
    const contractNumber = `AMC-2026-${String(count).padStart(3, '0')}`;
    const amcId = generateUUID();

    const newAMC: AMCContract = {
      id: amcId,
      contract_number: contractNumber,
      customer_id: data.customer_id,
      title: data.title,
      equipment_or_site_scope: data.equipment_or_site_scope,
      start_date: data.start_date,
      end_date: data.end_date,
      billing_frequency: data.billing_frequency || 'quarterly',
      contract_value: data.contract_value,
      total_visits_included: data.total_visits_included,
      completed_visits_count: 0,
      status: 'active',
      sla_response_hours: data.sla_response_hours || 4,
      notes: data.notes,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.amcContracts.unshift(newAMC);

    const numVisits = data.total_visits_included;
    const startDateObj = new Date(data.start_date);
    const intervalDays = Math.floor(365 / numVisits);

    for (let i = 1; i <= numVisits; i++) {
      const visitDate = new Date(startDateObj);
      visitDate.setDate(startDateObj.getDate() + (i * intervalDays));

      const visit: AMCVisit = {
        id: generateUUID(),
        amc_id: amcId,
        visit_number: i,
        scheduled_date: visitDate.toISOString().split('T')[0],
        checklist_status: 'pending',
        customer_signature_ack: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      this.amcVisits.push(visit);
      safeInsert('amc_visits', visit);
    }

    saveCache('erp_amc_contracts', this.amcContracts);
    saveCache('erp_amc_visits', this.amcVisits);
    this.notify();

    safeInsert('amc_contracts', newAMC);

    return newAMC;
  }

  public completeAMCVisit(visitId: string, notes: string): AMCVisit {
    const visit = this.amcVisits.find(v => v.id === visitId);
    if (!visit) throw new Error('AMC visit not found.');

    visit.checklist_status = 'completed';
    visit.actual_visit_date = new Date().toISOString().split('T')[0];
    visit.work_performed_notes = notes;
    visit.customer_signature_ack = true;
    visit.updated_at = new Date().toISOString();

    const amc = this.amcContracts.find(a => a.id === visit.amc_id);
    if (amc) {
      amc.completed_visits_count += 1;
      amc.updated_at = new Date().toISOString();
      safeUpdate('amc_contracts', amc.id, {
        completed_visits_count: amc.completed_visits_count,
        updated_at: amc.updated_at,
      });
    }

    saveCache('erp_amc_visits', this.amcVisits);
    saveCache('erp_amc_contracts', this.amcContracts);
    this.notify();

    safeUpdate('amc_visits', visitId, {
      checklist_status: visit.checklist_status,
      actual_visit_date: visit.actual_visit_date,
      work_performed_notes: visit.work_performed_notes,
      customer_signature_ack: visit.customer_signature_ack,
      updated_at: visit.updated_at,
    });

    return visit;
  }

  // =========================================================================
  // 3. WARRANTY CLAIMS & DEFECT TRACKING ENGINE
  // =========================================================================
  public getWarrantyClaims(): WarrantyClaim[] {
    const works = worksService.getWorks();
    const customers = worksService.getCustomers();
    const workers = workforceService.getWorkers();

    return this.warrantyClaims.map(claim => ({
      ...claim,
      work: works.find(w => w.id === claim.work_id),
      customer: customers.find(c => c.id === claim.customer_id),
      technician: workers.find(w => w.id === claim.assigned_technician_id),
    }));
  }

  public createWarrantyClaim(data: {
    work_id: string;
    customer_id: string;
    defect_title: string;
    defect_description: string;
    root_cause?: WarrantyRootCause;
    rectification_cost_labour?: number;
    rectification_cost_material?: number;
    is_recoverable_from_vendor?: boolean;
    vendor_recovery_amount?: number;
    assigned_technician_id?: string;
  }): WarrantyClaim {
    const count = this.warrantyClaims.length + 1;
    const claimNumber = `WAR-2026-${String(count).padStart(3, '0')}`;

    const labour = data.rectification_cost_labour || 0;
    const material = data.rectification_cost_material || 0;
    const totalCost = labour + material;

    const newClaim: WarrantyClaim = {
      id: generateUUID(),
      claim_number: claimNumber,
      work_id: data.work_id,
      customer_id: data.customer_id,
      defect_title: data.defect_title,
      defect_description: data.defect_description,
      reported_date: new Date().toISOString().split('T')[0],
      root_cause: data.root_cause || 'installation_fault',
      rectification_cost_labour: labour,
      rectification_cost_material: material,
      total_rectification_cost: totalCost,
      is_recoverable_from_vendor: data.is_recoverable_from_vendor || false,
      vendor_recovery_amount: data.vendor_recovery_amount || 0,
      assigned_technician_id: data.assigned_technician_id,
      status: 'logged',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.warrantyClaims.unshift(newClaim);
    saveCache('erp_warranty_claims', this.warrantyClaims);
    this.notify();

    safeInsert('warranty_claims', newClaim);

    return newClaim;
  }

  public rectifyWarrantyClaim(claimId: string, notes: string): WarrantyClaim {
    const claim = this.warrantyClaims.find(c => c.id === claimId);
    if (!claim) throw new Error('Warranty claim not found.');

    claim.status = 'rectified';
    claim.resolution_date = new Date().toISOString().split('T')[0];
    claim.resolution_notes = notes;
    claim.updated_at = new Date().toISOString();

    saveCache('erp_warranty_claims', this.warrantyClaims);
    this.notify();

    safeUpdate('warranty_claims', claimId, {
      status: claim.status,
      resolution_date: claim.resolution_date,
      resolution_notes: claim.resolution_notes,
      updated_at: claim.updated_at,
    });

    return claim;
  }
}

export const servicesEngine = new ServicesStore();
