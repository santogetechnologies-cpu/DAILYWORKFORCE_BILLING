import { 
  MeasurementSheet, 
  MeasurementLine, 
  WorkVariation, 
  HandoverCertificate 
} from '../types/measurements';
import { generateUUID } from '../utils/uuid';
import { worksService } from './worksService';
import { billingService } from './billingService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
} from './persistenceHelper';

class MeasurementsService extends BaseStore {
  private sheets: MeasurementSheet[] = [];
  private variations: WorkVariation[] = [];
  private handovers: HandoverCertificate[] = [];

  constructor() {
    super();
    this.sheets = loadCache<MeasurementSheet[]>('erp_measurement_sheets', []);
    this.variations = loadCache<WorkVariation[]>('erp_work_variations', []);
    this.handovers = loadCache<HandoverCertificate[]>('erp_handover_certificates', []);

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [remoteSheets, remoteLines, remoteVariations, remoteHandovers] = await Promise.all([
      safeFetch<MeasurementSheet>('measurement_sheets'),
      safeFetch<MeasurementLine>('measurement_lines'),
      safeFetch<WorkVariation>('work_variations'),
      safeFetch<HandoverCertificate>('handover_certificates'),
    ]);

    let changed = false;
    if (remoteSheets) {
      if (remoteLines) {
        remoteSheets.forEach(s => {
          s.lines = remoteLines.filter(l => l.sheet_id === s.id);
        });
      }
      this.sheets = remoteSheets;
      saveCache('erp_measurement_sheets', this.sheets);
      changed = true;
    }
    if (remoteVariations) {
      this.variations = remoteVariations;
      saveCache('erp_work_variations', this.variations);
      changed = true;
    }
    if (remoteHandovers) {
      this.handovers = remoteHandovers;
      saveCache('erp_handover_certificates', this.handovers);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // ============================================================================
  // 1. MEASUREMENT SHEETS & FORMULA COMPUTATION
  // ============================================================================

  getMeasurementSheets(workId?: string): MeasurementSheet[] {
    let list = this.sheets;
    if (workId) {
      list = list.filter(s => s.work_id === workId);
    }
    return list.map(s => {
      const work = worksService.getWorkById(s.work_id);
      return {
        ...s,
        work_title: work?.title,
      };
    });
  }

  getSheetById(id: string): MeasurementSheet | undefined {
    return this.sheets.find(s => s.id === id);
  }

  calculateLineQuantity(
    type: 'area' | 'volume' | 'length' | 'units' | 'custom',
    nos: number,
    length: number,
    breadth: number,
    height_or_depth: number
  ): number {
    const validNos = nos > 0 ? nos : 1;
    if (type === 'length') {
      return Number((validNos * length).toFixed(3));
    }
    if (type === 'area') {
      const b = breadth > 0 ? breadth : 1;
      return Number((validNos * length * b).toFixed(3));
    }
    if (type === 'volume') {
      const b = breadth > 0 ? breadth : 1;
      const h = height_or_depth > 0 ? height_or_depth : 1;
      return Number((validNos * length * b * h).toFixed(3));
    }
    return Number(validNos.toFixed(3));
  }

  createMeasurementSheet(
    sheet: Omit<MeasurementSheet, 'id' | 'created_at' | 'updated_at' | 'total_net_quantity' | 'total_measured_value' | 'lines' | 'status'>,
    lines: Omit<MeasurementLine, 'id' | 'sheet_id' | 'line_quantity'>[]
  ): MeasurementSheet {
    const sheetId = generateUUID();
    let totalAdditions = 0;
    let totalDeductions = 0;

    const mappedLines: MeasurementLine[] = lines.map((l, idx) => {
      const qty = this.calculateLineQuantity(
        sheet.measurement_type,
        l.nos,
        l.length,
        l.breadth,
        l.height_or_depth
      );

      if (l.calculation_type === 'addition') {
        totalAdditions += qty;
      } else {
        totalDeductions += qty;
      }

      const line: MeasurementLine = {
        ...l,
        id: generateUUID(),
        sheet_id: sheetId,
        line_number: idx + 1,
        line_quantity: qty,
      };

      safeInsert('measurement_lines', line);

      return line;
    });

    const netQuantity = Number(Math.max(0, totalAdditions - totalDeductions).toFixed(3));
    const measuredValue = Number((netQuantity * sheet.unit_rate).toFixed(2));

    const newSheet: MeasurementSheet = {
      ...sheet,
      id: sheetId,
      status: 'submitted',
      total_net_quantity: netQuantity,
      total_measured_value: measuredValue,
      lines: mappedLines,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.sheets.unshift(newSheet);
    saveCache('erp_measurement_sheets', this.sheets);
    this.notify();

    safeInsert('measurement_sheets', newSheet);

    return newSheet;
  }

  verifyMeasurementSheet(sheetId: string, verifiedBy: string): MeasurementSheet {
    const sheet = this.sheets.find(s => s.id === sheetId);
    if (!sheet) throw new Error('Measurement sheet not found');
    sheet.status = 'verified';
    sheet.verified_by = verifiedBy;
    sheet.verified_at = new Date().toISOString();
    sheet.updated_at = new Date().toISOString();

    saveCache('erp_measurement_sheets', this.sheets);
    this.notify();

    safeUpdate('measurement_sheets', sheetId, {
      status: sheet.status,
      verified_by: sheet.verified_by,
      verified_at: sheet.verified_at,
      updated_at: sheet.updated_at,
    });

    return sheet;
  }

  // ============================================================================
  // 2. WORK VARIATIONS & SCOPE AMENDMENTS
  // ============================================================================

  getVariations(workId?: string): WorkVariation[] {
    let list = this.variations;
    if (workId) {
      list = list.filter(v => v.work_id === workId);
    }
    return list.map(v => {
      const work = worksService.getWorkById(v.work_id);
      return {
        ...v,
        work_title: work?.title,
      };
    });
  }

  createVariation(
    variation: Omit<WorkVariation, 'id' | 'created_at' | 'updated_at' | 'approved_amount' | 'status' | 'is_billed'>
  ): WorkVariation {
    const newVar: WorkVariation = {
      ...variation,
      id: generateUUID(),
      approved_amount: 0,
      status: 'submitted',
      is_billed: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.variations.unshift(newVar);
    saveCache('erp_work_variations', this.variations);
    this.notify();

    safeInsert('work_variations', newVar);

    return newVar;
  }

  managerApproveVariation(variationId: string, managerName: string): WorkVariation {
    const v = this.variations.find(item => item.id === variationId);
    if (!v) throw new Error('Variation not found');
    v.status = 'manager_approved';
    v.manager_approved_by = managerName;
    v.manager_approved_at = new Date().toISOString();
    v.updated_at = new Date().toISOString();

    saveCache('erp_work_variations', this.variations);
    this.notify();

    safeUpdate('work_variations', variationId, {
      status: v.status,
      manager_approved_by: v.manager_approved_by,
      manager_approved_at: v.manager_approved_at,
      updated_at: v.updated_at,
    });

    return v;
  }

  customerApproveVariation(
    variationId: string,
    approvedAmount: number,
    docUrl?: string
  ): WorkVariation {
    const v = this.variations.find(item => item.id === variationId);
    if (!v) throw new Error('Variation not found');

    v.status = 'customer_approved';
    v.approved_amount = approvedAmount;
    v.customer_approval_doc_url = docUrl;
    v.customer_approved_at = new Date().toISOString();
    v.updated_at = new Date().toISOString();

    this.recalculateWorkVariationCap(v.work_id);

    saveCache('erp_work_variations', this.variations);
    this.notify();

    safeUpdate('work_variations', variationId, {
      status: v.status,
      approved_amount: v.approved_amount,
      customer_approval_doc_url: v.customer_approval_doc_url,
      customer_approved_at: v.customer_approved_at,
      updated_at: v.updated_at,
    });

    return v;
  }

  recalculateWorkVariationCap(workId: string): number {
    const approvedTotal = this.variations
      .filter(v => v.work_id === workId && v.status === 'customer_approved')
      .reduce((sum, v) => sum + v.approved_amount, 0);

    worksService.updateWorkApprovedVariations(workId, approvedTotal);
    billingService.updateContractVariations(workId, approvedTotal);

    return approvedTotal;
  }

  // ============================================================================
  // 3. HANDOVER CERTIFICATES & COMPLETION AUDIT
  // ============================================================================

  getHandovers(workId?: string): HandoverCertificate[] {
    let list = this.handovers;
    if (workId) {
      list = list.filter(h => h.work_id === workId);
    }
    return list.map(h => {
      const work = worksService.getWorkById(h.work_id);
      const snags = work?.snags || [];
      const resolved = snags.filter(s => s.status === 'resolved' || s.status === 'closed').length;
      return {
        ...h,
        work_title: work?.title,
        customer_name: work?.customer?.name,
        total_snags_count: snags.length,
        resolved_snags_count: resolved,
      };
    });
  }

  createHandoverCertificate(
    data: Omit<HandoverCertificate, 'id' | 'created_at' | 'updated_at' | 'status'>
  ): HandoverCertificate {
    const newHandover: HandoverCertificate = {
      ...data,
      id: generateUUID(),
      status: 'pending_customer_signature',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.handovers.unshift(newHandover);
    saveCache('erp_handover_certificates', this.handovers);
    this.notify();

    safeInsert('handover_certificates', newHandover);

    return newHandover;
  }

  signAndCompleteHandover(
    handoverId: string,
    customerSignoffBy: string,
    contractorSignoffBy: string
  ): HandoverCertificate {
    const h = this.handovers.find(item => item.id === handoverId);
    if (!h) throw new Error('Handover record not found');

    const work = worksService.getWorkById(h.work_id);
    const snags = work?.snags || [];
    const openSnags = snags.filter(s => s.status !== 'resolved' && s.status !== 'closed');
    if (openSnags.length > 0) {
      throw new Error(`Cannot complete handover: Work project still has ${openSnags.length} open/unresolved snag items.`);
    }

    h.customer_signoff_by = customerSignoffBy;
    h.customer_signoff_date = new Date().toISOString().split('T')[0];
    h.contractor_signoff_by = contractorSignoffBy;
    h.contractor_signoff_date = new Date().toISOString().split('T')[0];
    h.all_snags_resolved = true;
    h.material_reconciliation_closed = true;
    h.tools_returned_verified = true;
    h.status = 'signed_and_completed';
    h.updated_at = new Date().toISOString();

    worksService.updateWorkProgress(h.work_id, 100, 'completed');

    saveCache('erp_handover_certificates', this.handovers);
    this.notify();

    safeUpdate('handover_certificates', handoverId, {
      customer_signoff_by: h.customer_signoff_by,
      customer_signoff_date: h.customer_signoff_date,
      contractor_signoff_by: h.contractor_signoff_by,
      contractor_signoff_date: h.contractor_signoff_date,
      all_snags_resolved: h.all_snags_resolved,
      material_reconciliation_closed: h.material_reconciliation_closed,
      tools_returned_verified: h.tools_returned_verified,
      status: h.status,
      updated_at: h.updated_at,
    });

    return h;
  }
}

export const measurementsService = new MeasurementsService();
