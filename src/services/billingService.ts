import { 
  Quotation, 
  QuotationItem, 
  Contract, 
  Invoice, 
  RetentionRecord 
} from '../types/billing';
import { generateUUID } from '../utils/uuid';
import { worksService } from './worksService';
import { adminService } from './adminService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
} from './persistenceHelper';

class BillingStore extends BaseStore {
  private quotations: Quotation[] = [];
  private quotationItems: QuotationItem[] = [];
  private contracts: Contract[] = [];
  private invoices: Invoice[] = [];
  private retentions: RetentionRecord[] = [];

  constructor() {
    super();
    this.quotations = loadCache<Quotation[]>('erp_quotations', []);
    this.quotationItems = loadCache<QuotationItem[]>('erp_quotation_items', []);
    this.contracts = loadCache<Contract[]>('erp_contracts', []);
    this.invoices = loadCache<Invoice[]>('erp_invoices', []);
    this.retentions = loadCache<RetentionRecord[]>('erp_retentions', []);

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [
      remoteQuotations,
      remoteQuotationItems,
      remoteContracts,
      remoteInvoices,
      remoteRetentions,
    ] = await Promise.all([
      safeFetch<Quotation>('quotations'),
      safeFetch<QuotationItem>('quotation_items'),
      safeFetch<Contract>('contracts'),
      safeFetch<Invoice>('invoices'),
      safeFetch<RetentionRecord>('retention_records'),
    ]);

    let changed = false;
    if (remoteQuotations) {
      this.quotations = remoteQuotations;
      saveCache('erp_quotations', this.quotations);
      changed = true;
    }
    if (remoteQuotationItems) {
      this.quotationItems = remoteQuotationItems;
      saveCache('erp_quotation_items', this.quotationItems);
      changed = true;
    }
    if (remoteContracts) {
      this.contracts = remoteContracts;
      saveCache('erp_contracts', this.contracts);
      changed = true;
    }
    if (remoteInvoices) {
      this.invoices = remoteInvoices;
      saveCache('erp_invoices', this.invoices);
      changed = true;
    }
    if (remoteRetentions) {
      this.retentions = remoteRetentions;
      saveCache('erp_retentions', this.retentions);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // --- QUOTATIONS ---
  public getQuotations(): Quotation[] {
    return this.quotations.map(q => {
      const customer = worksService.getCustomerById(q.customer_id);
      const work = q.work_id ? worksService.getWorkById(q.work_id) : undefined;
      const items = this.quotationItems.filter(i => i.quotation_id === q.id);
      return {
        ...q,
        customer,
        work_title: work?.title,
        items,
      };
    });
  }

  public getQuotationById(id: string): Quotation | undefined {
    const q = this.quotations.find(quote => quote.id === id);
    if (!q) return undefined;
    const customer = worksService.getCustomerById(q.customer_id);
    const work = q.work_id ? worksService.getWorkById(q.work_id) : undefined;
    const items = this.quotationItems.filter(i => i.quotation_id === q.id);
    return {
      ...q,
      customer,
      work_title: work?.title,
      items,
    };
  }

  public createQuotation(
    data: Omit<Quotation, 'id' | 'created_at' | 'updated_at'>,
    items: Omit<QuotationItem, 'id' | 'quotation_id'>[]
  ): Quotation {
    const newQuoteId = generateUUID();
    
    // Evaluate discount gating
    let approvalStatus: Quotation['discount_approval_status'] = 'not_required';
    if (data.discount_pct > 15.0) {
      approvalStatus = 'pending_approval';
    } else if (data.discount_pct > 5.0) {
      approvalStatus = 'pending_approval';
    }

    const newQuote: Quotation = {
      ...data,
      id: newQuoteId,
      discount_approval_status: approvalStatus,
      status: approvalStatus === 'pending_approval' ? 'pending_approval' : 'draft',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.quotations.unshift(newQuote);
    saveCache('erp_quotations', this.quotations);

    // Save line items
    const newItems: QuotationItem[] = [];
    for (const item of items) {
      const lineItem: QuotationItem = {
        ...item,
        id: generateUUID(),
        quotation_id: newQuoteId,
      };
      this.quotationItems.push(lineItem);
      newItems.push(lineItem);
      safeInsert('quotation_items', lineItem);
    }
    saveCache('erp_quotation_items', this.quotationItems);

    this.notify();

    safeInsert('quotations', newQuote);

    return {
      ...newQuote,
      items: newItems,
    };
  }

  public approveQuotation(id: string, approverName: string = 'Manager'): Quotation {
    const quote = this.quotations.find(q => q.id === id);
    if (!quote) throw new Error('Quotation not found');
    quote.discount_approval_status = 'approved';
    quote.discount_approved_by = approverName;
    quote.status = 'approved';
    quote.updated_at = new Date().toISOString();

    saveCache('erp_quotations', this.quotations);
    this.notify();

    safeUpdate('quotations', id, {
      discount_approval_status: quote.discount_approval_status,
      discount_approved_by: quote.discount_approved_by,
      status: quote.status,
      updated_at: quote.updated_at,
    });

    return quote;
  }

  public convertQuotationToContract(quotationId: string): Contract {
    const quote = this.quotations.find(q => q.id === quotationId);
    if (!quote) throw new Error('Quotation not found');

    if (quote.status === 'converted_to_contract') {
      throw new Error('This quotation has already been converted to a legal contract to prevent duplicate financial commitments.');
    }

    const contractNum = `CNT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const contractId = generateUUID();

    const newContract: Contract = {
      id: contractId,
      contract_number: contractNum,
      quotation_id: quote.id,
      work_id: quote.work_id || 'b0000000-0000-0000-0000-000000000001',
      customer_id: quote.customer_id,
      title: quote.title,
      scope_of_work: quote.scope_summary,
      contract_value: quote.grand_total,
      approved_variations_value: 0.0,
      total_contract_value: quote.grand_total,
      advance_required_pct: 20.0,
      advance_amount_required: Math.round(quote.grand_total * 0.20),
      advance_collected: 0.0,
      retention_pct: 5.0,
      retention_total_withheld: 0.0,
      retention_released: 0.0,
      retention_release_date: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
      warranty_period_months: 12,
      start_date: new Date().toISOString().split('T')[0],
      target_completion_date: quote.valid_until,
      status: 'active',
      schedules: [
        {
          id: generateUUID(),
          contract_id: contractId,
          milestone_name: 'Mobilization Advance (20%)',
          milestone_pct: 20.0,
          milestone_value: Math.round(quote.grand_total * 0.20),
          is_billed: false,
        },
        {
          id: generateUUID(),
          contract_id: contractId,
          milestone_name: 'Work In Progress Milestones (70%)',
          milestone_pct: 70.0,
          milestone_value: Math.round(quote.grand_total * 0.70),
          is_billed: false,
        },
        {
          id: generateUUID(),
          contract_id: contractId,
          milestone_name: 'Final Commissioning & Handover (10%)',
          milestone_pct: 10.0,
          milestone_value: Math.round(quote.grand_total * 0.10),
          is_billed: false,
        },
      ],
      created_at: new Date().toISOString(),
    };

    this.contracts.unshift(newContract);
    quote.status = 'converted_to_contract';
    quote.updated_at = new Date().toISOString();

    saveCache('erp_contracts', this.contracts);
    saveCache('erp_quotations', this.quotations);
    this.notify();

    safeInsert('contracts', newContract);
    safeUpdate('quotations', quote.id, {
      status: quote.status,
      updated_at: quote.updated_at,
    });

    return newContract;
  }

  // --- CONTRACTS ---
  public getContracts(): Contract[] {
    return this.contracts.map(c => {
      const customer = worksService.getCustomerById(c.customer_id);
      const work = worksService.getWorkById(c.work_id);
      return {
        ...c,
        customer,
        work_title: work?.title,
      };
    });
  }

  public getContractById(id: string): Contract | undefined {
    const c = this.contracts.find(con => con.id === id);
    if (!c) return undefined;
    const customer = worksService.getCustomerById(c.customer_id);
    const work = worksService.getWorkById(c.work_id);
    return {
      ...c,
      customer,
      work_title: work?.title,
    };
  }

  // --- INVOICES & RA BILLS ---
  public getInvoices(): Invoice[] {
    return this.invoices.map(inv => {
      const customer = worksService.getCustomerById(inv.customer_id);
      const work = worksService.getWorkById(inv.work_id);
      const contract = inv.contract_id ? this.contracts.find(c => c.id === inv.contract_id) : undefined;
      return {
        ...inv,
        customer,
        work_title: work?.title,
        contract_number: contract?.contract_number,
      };
    });
  }

  public createRABill(data: {
    work_id: string;
    contract_id: string;
    bill_date: string;
    current_work_done_value: number;
    advance_recovery_pct?: number;
    retention_pct?: number;
    notes?: string;
  }): Invoice {
    const contract = this.contracts.find(c => c.id === data.contract_id);
    if (!contract) throw new Error('Contract not found');

    const work = worksService.getWorkById(data.work_id);
    if (!work) throw new Error('Work record not found');

    const branchId = contract.branch_id || (work ? work.branch_id : undefined);
    const lockCheck = adminService.isDateInLockedPeriod(data.bill_date, branchId);
    if (lockCheck.isLocked) {
      throw new Error(
        `Financial Period Lock Violation (PDF Section 10.1): Bill date ${data.bill_date} falls within locked period "${lockCheck.periodName}". Only Owner/Superadmin may transact in closed periods.`
      );
    }

    const previousRABills = this.invoices.filter(
      inv => inv.contract_id === data.contract_id && inv.invoice_type === 'running_account_bill' && inv.status !== 'cancelled'
    );
    const prevCumulative = previousRABills.reduce((sum, inv) => sum + inv.current_work_done_value, 0);
    const newCumulative = prevCumulative + data.current_work_done_value;

    const maxBillable = contract.contract_value + contract.approved_variations_value;
    if (newCumulative > maxBillable) {
      throw new Error(
        `Billing Safety Violation: Attempted cumulative billed work done (₹${newCumulative.toLocaleString()}) exceeds approved contract limit of ₹${maxBillable.toLocaleString()}. Approved variation scope must be added to contract before billing.`
      );
    }

    const advRecoveryPct = data.advance_recovery_pct !== undefined ? data.advance_recovery_pct : contract.advance_required_pct || 20.0;
    const advanceAdjusted = Math.round((data.current_work_done_value * (advRecoveryPct / 100.0)) * 100) / 100;

    const retPct = data.retention_pct !== undefined ? data.retention_pct : contract.retention_pct || 5.0;
    const retentionDeducted = Math.round((data.current_work_done_value * (retPct / 100.0)) * 100) / 100;

    const taxableAmount = Math.round((data.current_work_done_value - advanceAdjusted - retentionDeducted) * 100) / 100;
    const cgst = Math.round(taxableAmount * 0.09 * 100) / 100;
    const sgst = Math.round(taxableAmount * 0.09 * 100) / 100;
    const netPayable = Math.round((taxableAmount + cgst + sgst) * 100) / 100;

    const raBillNum = `RA-${new Date().getFullYear()}-00${previousRABills.length + 1}`;
    const newInvoice: Invoice = {
      id: generateUUID(),
      invoice_number: raBillNum,
      invoice_type: 'running_account_bill',
      work_id: data.work_id,
      work_title: work.title,
      contract_id: data.contract_id,
      contract_number: contract.contract_number,
      customer_id: contract.customer_id,
      bill_date: data.bill_date,
      due_date: new Date(new Date(data.bill_date).getTime() + 15 * 86400000).toISOString().split('T')[0],
      previous_cumulative_billed: prevCumulative,
      current_work_done_value: data.current_work_done_value,
      cumulative_work_done_value: newCumulative,
      advance_adjusted: advanceAdjusted,
      retention_deducted: retentionDeducted,
      other_deductions: 0.0,
      taxable_amount: taxableAmount,
      cgst_rate_pct: 9.0,
      cgst_amount: cgst,
      sgst_rate_pct: 9.0,
      sgst_amount: sgst,
      igst_rate_pct: 0.0,
      igst_amount: 0.0,
      net_payable: netPayable,
      amount_paid: 0.0,
      balance_due: netPayable,
      status: 'approved',
      notes: data.notes || `Progress RA bill against confirmed site measurements`,
      created_at: new Date().toISOString(),
    };

    this.invoices.unshift(newInvoice);
    saveCache('erp_invoices', this.invoices);

    // Record Retention
    if (retentionDeducted > 0) {
      const newRetention: RetentionRecord = {
        id: generateUUID(),
        work_id: data.work_id,
        work_title: work.title,
        contract_id: data.contract_id,
        contract_number: contract.contract_number,
        invoice_id: newInvoice.id,
        invoice_number: newInvoice.invoice_number,
        customer_id: contract.customer_id,
        customer_name: contract.customer?.name,
        withheld_date: data.bill_date,
        retention_amount: retentionDeducted,
        due_release_date: contract.retention_release_date || new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
        status: 'withheld',
      };
      this.retentions.unshift(newRetention);
      contract.retention_total_withheld += retentionDeducted;
      saveCache('erp_retentions', this.retentions);
      saveCache('erp_contracts', this.contracts);
      safeInsert('retention_records', newRetention);
      safeUpdate('contracts', contract.id, {
        retention_total_withheld: contract.retention_total_withheld,
      });
    }

    this.notify();

    safeInsert('invoices', newInvoice);

    return newInvoice;
  }

  // --- RETENTION LEDGER ---
  public getRetentions(): RetentionRecord[] {
    return [...this.retentions];
  }

  public updateContractVariations(workId: string, approvedVariationsValue: number): void {
    const contract = this.contracts.find(c => c.work_id === workId);
    if (contract) {
      contract.approved_variations_value = approvedVariationsValue;
      contract.total_contract_value = contract.contract_value + approvedVariationsValue;
      saveCache('erp_contracts', this.contracts);
      this.notify();
      safeUpdate('contracts', contract.id, {
        approved_variations_value: approvedVariationsValue,
        total_contract_value: contract.total_contract_value,
      });
    }
  }
}

export const billingService = new BillingStore();
