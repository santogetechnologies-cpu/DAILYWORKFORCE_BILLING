import { 
  Vendor, 
  VendorRateCard, 
  SubcontractOrder, 
  SubcontractBill, 
  VendorPayment 
} from '../types/vendors';
import { generateUUID } from '../utils/uuid';
import { worksService } from './worksService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
} from './persistenceHelper';

class VendorService extends BaseStore {
  private vendors: Vendor[] = [];
  private orders: SubcontractOrder[] = [];
  private bills: SubcontractBill[] = [];
  private payments: VendorPayment[] = [];

  constructor() {
    super();
    this.vendors = loadCache<Vendor[]>('erp_vendors', []);
    this.orders = loadCache<SubcontractOrder[]>('erp_subcontract_orders', []);
    this.bills = loadCache<SubcontractBill[]>('erp_subcontract_bills', []);
    this.payments = loadCache<VendorPayment[]>('erp_vendor_payments', []);

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [remoteVendors, remoteOrders, remoteBills, remotePayments] = await Promise.all([
      safeFetch<Vendor>('vendors'),
      safeFetch<SubcontractOrder>('subcontract_orders'),
      safeFetch<SubcontractBill>('subcontract_bills'),
      safeFetch<VendorPayment>('vendor_payments'),
    ]);

    let changed = false;
    if (remoteVendors) {
      this.vendors = remoteVendors;
      saveCache('erp_vendors', this.vendors);
      changed = true;
    }
    if (remoteOrders) {
      this.orders = remoteOrders;
      saveCache('erp_subcontract_orders', this.orders);
      changed = true;
    }
    if (remoteBills) {
      this.bills = remoteBills;
      saveCache('erp_subcontract_bills', this.bills);
      changed = true;
    }
    if (remotePayments) {
      this.payments = remotePayments;
      saveCache('erp_vendor_payments', this.payments);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // ============================================================================
  // 1. VENDORS & SUPPLIERS
  // ============================================================================

  getVendors(): Vendor[] {
    return [...this.vendors];
  }

  getVendorById(id: string): Vendor | undefined {
    return this.vendors.find(v => v.id === id);
  }

  createVendor(data: Omit<Vendor, 'id' | 'created_at' | 'updated_at' | 'outstanding_payable'>): Vendor {
    const newVendor: Vendor = {
      ...data,
      id: generateUUID(),
      outstanding_payable: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.vendors.unshift(newVendor);
    saveCache('erp_vendors', this.vendors);
    this.notify();

    safeInsert('vendors', newVendor);

    return newVendor;
  }

  addRateCard(data: Omit<VendorRateCard, 'id' | 'created_at'>): VendorRateCard {
    const card: VendorRateCard = {
      ...data,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    const vendor = this.getVendorById(data.vendor_id);
    if (vendor) {
      if (!vendor.rate_cards) vendor.rate_cards = [];
      vendor.rate_cards.push(card);
      saveCache('erp_vendors', this.vendors);
      this.notify();
    }

    safeInsert('vendor_rate_cards', card);

    return card;
  }

  // ============================================================================
  // 2. SUBCONTRACT WORK ORDERS
  // ============================================================================

  getSubcontractOrders(workId?: string): SubcontractOrder[] {
    let list = this.orders;
    if (workId) {
      list = list.filter(o => o.work_id === workId);
    }
    return list.map(o => {
      const work = worksService.getWorkById(o.work_id);
      const vendor = this.getVendorById(o.vendor_id);
      return {
        ...o,
        work_title: work?.title,
        vendor_name: vendor?.name,
        vendor_phone: vendor?.phone,
      };
    });
  }

  createSubcontractOrder(
    data: Omit<SubcontractOrder, 'id' | 'created_at' | 'updated_at' | 'status' | 'advance_paid' | 'retention_withheld'>
  ): SubcontractOrder {
    const newOrder: SubcontractOrder = {
      ...data,
      id: generateUUID(),
      advance_paid: 0,
      retention_withheld: 0,
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.orders.unshift(newOrder);
    saveCache('erp_subcontract_orders', this.orders);
    this.notify();

    safeInsert('subcontract_orders', newOrder);

    return newOrder;
  }

  // ============================================================================
  // 3. SUBCONTRACT BILLS & TDS WITHHOLDING ENGINE
  // ============================================================================

  getSubcontractBills(workId?: string): SubcontractBill[] {
    let list = this.bills;
    if (workId) {
      list = list.filter(b => b.work_id === workId);
    }
    return list.map(b => {
      const work = worksService.getWorkById(b.work_id);
      const vendor = this.getVendorById(b.vendor_id);
      const order = this.orders.find(o => o.id === b.order_id);
      return {
        ...b,
        work_title: work?.title,
        vendor_name: vendor?.name,
        order_number: order?.order_number,
      };
    });
  }

  createSubcontractBill(data: {
    bill_number: string;
    order_id: string;
    work_id: string;
    vendor_id: string;
    bill_date: string;
    due_date: string;
    gross_amount: number;
    advance_deduction?: number;
    retention_pct?: number;
    penalty_deduction?: number;
    gst_rate_pct?: number;
    notes?: string;
  }): SubcontractBill {
    const order = this.orders.find(o => o.id === data.order_id);
    if (!order) throw new Error('Subcontract order not found');

    const vendor = this.getVendorById(data.vendor_id);
    if (!vendor) throw new Error('Vendor not found');

    const advDeduction = data.advance_deduction || 0;
    const retPct = data.retention_pct !== undefined ? data.retention_pct : (order.retention_pct || 5.0);
    const retDeduction = Number(((data.gross_amount * retPct) / 100).toFixed(2));
    const penaltyDeduction = data.penalty_deduction || 0;

    const taxableAmount = Number(
      Math.max(0, data.gross_amount - advDeduction - retDeduction - penaltyDeduction).toFixed(2)
    );

    const gstRate = data.gst_rate_pct !== undefined ? data.gst_rate_pct : 18.0;
    const gstAmount = Number(((taxableAmount * gstRate) / 100).toFixed(2));

    const tdsRate = vendor.tds_rate_pct || 2.0;
    const tdsDeduction = Number(((taxableAmount * tdsRate) / 100).toFixed(2));

    const netPayable = Number((taxableAmount + gstAmount - tdsDeduction).toFixed(2));

    const newBill: SubcontractBill = {
      id: generateUUID(),
      bill_number: data.bill_number,
      order_id: data.order_id,
      work_id: data.work_id,
      vendor_id: data.vendor_id,
      bill_date: data.bill_date,
      due_date: data.due_date,
      gross_amount: data.gross_amount,
      advance_deduction: advDeduction,
      retention_deduction: retDeduction,
      tds_deduction: tdsDeduction,
      penalty_deduction: penaltyDeduction,
      taxable_amount: taxableAmount,
      gst_rate_pct: gstRate,
      gst_amount: gstAmount,
      net_payable: netPayable,
      amount_paid: 0,
      balance_due: netPayable,
      supervisor_verified: false,
      manager_approved: false,
      status: 'submitted',
      notes: data.notes,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.bills.unshift(newBill);
    saveCache('erp_subcontract_bills', this.bills);
    this.notify();

    safeInsert('subcontract_bills', newBill);

    return newBill;
  }

  verifyBillBySupervisor(billId: string, supervisorName: string): SubcontractBill {
    const bill = this.bills.find(b => b.id === billId);
    if (!bill) throw new Error('Bill not found');
    bill.supervisor_verified = true;
    bill.supervisor_verified_by = supervisorName;
    bill.supervisor_verified_at = new Date().toISOString();
    bill.status = 'supervisor_verified';
    bill.updated_at = new Date().toISOString();

    saveCache('erp_subcontract_bills', this.bills);
    this.notify();

    safeUpdate('subcontract_bills', billId, {
      supervisor_verified: bill.supervisor_verified,
      supervisor_verified_by: bill.supervisor_verified_by,
      supervisor_verified_at: bill.supervisor_verified_at,
      status: bill.status,
      updated_at: bill.updated_at,
    });

    return bill;
  }

  approveBillByManager(billId: string, managerName: string): SubcontractBill {
    const bill = this.bills.find(b => b.id === billId);
    if (!bill) throw new Error('Bill not found');
    if (!bill.supervisor_verified) {
      throw new Error('Supervisor physical measurement verification required before manager approval.');
    }

    bill.manager_approved = true;
    bill.manager_approved_by = managerName;
    bill.manager_approved_at = new Date().toISOString();
    bill.status = 'approved';
    bill.updated_at = new Date().toISOString();

    const vendor = this.getVendorById(bill.vendor_id);
    if (vendor) {
      vendor.outstanding_payable += bill.net_payable;
      vendor.updated_at = new Date().toISOString();
      safeUpdate('vendors', vendor.id, {
        outstanding_payable: vendor.outstanding_payable,
        updated_at: vendor.updated_at,
      });
    }

    const order = this.orders.find(o => o.id === bill.order_id);
    if (order) {
      order.retention_withheld += bill.retention_deduction;
      order.updated_at = new Date().toISOString();
      safeUpdate('subcontract_orders', order.id, {
        retention_withheld: order.retention_withheld,
        updated_at: order.updated_at,
      });
    }

    saveCache('erp_subcontract_bills', this.bills);
    saveCache('erp_vendors', this.vendors);
    saveCache('erp_subcontract_orders', this.orders);
    this.notify();

    safeUpdate('subcontract_bills', billId, {
      manager_approved: bill.manager_approved,
      manager_approved_by: bill.manager_approved_by,
      manager_approved_at: bill.manager_approved_at,
      status: bill.status,
      updated_at: bill.updated_at,
    });

    return bill;
  }

  // ============================================================================
  // 4. VENDOR PAYMENT DISBURSEMENTS
  // ============================================================================

  getPayments(vendorId?: string): VendorPayment[] {
    let list = this.payments;
    if (vendorId) {
      list = list.filter(p => p.vendor_id === vendorId);
    }
    return list.map(p => {
      const vendor = this.getVendorById(p.vendor_id);
      const bill = this.bills.find(b => b.id === p.bill_id);
      return {
        ...p,
        vendor_name: vendor?.name,
        bill_number: bill?.bill_number,
      };
    });
  }

  executeVendorPayment(data: {
    bill_id: string;
    amount: number;
    payment_mode: 'bank_transfer' | 'cheque' | 'upi' | 'cash';
    reference_or_utr?: string;
    bank_account_debited?: string;
    notes?: string;
  }): VendorPayment {
    const bill = this.bills.find(b => b.id === data.bill_id);
    if (!bill) throw new Error('Vendor bill not found');

    if (bill.status !== 'approved' && bill.status !== 'partially_paid') {
      throw new Error(`Cannot disburse payment: Bill status is "${bill.status}". Final manager approval required.`);
    }

    if (data.amount > bill.balance_due) {
      throw new Error(
        `Overpayment Violation: Payment amount ₹${data.amount.toLocaleString()} exceeds bill balance due of ₹${bill.balance_due.toLocaleString()}.`
      );
    }

    bill.amount_paid += data.amount;
    bill.balance_due = Number((bill.net_payable - bill.amount_paid).toFixed(2));
    bill.status = bill.balance_due <= 0 ? 'paid' : 'partially_paid';
    bill.updated_at = new Date().toISOString();

    const vendor = this.getVendorById(bill.vendor_id);
    if (vendor) {
      vendor.outstanding_payable = Math.max(0, Number((vendor.outstanding_payable - data.amount).toFixed(2)));
      vendor.updated_at = new Date().toISOString();
      safeUpdate('vendors', vendor.id, {
        outstanding_payable: vendor.outstanding_payable,
        updated_at: vendor.updated_at,
      });
    }

    const nextPaymentNum = `PAY-2026-${(this.payments.length + 1).toString().padStart(3, '0')}`;
    const payment: VendorPayment = {
      id: generateUUID(),
      payment_number: nextPaymentNum,
      vendor_id: bill.vendor_id,
      bill_id: bill.id,
      payment_date: new Date().toISOString().split('T')[0],
      amount: data.amount,
      payment_mode: data.payment_mode,
      reference_or_utr: data.reference_or_utr,
      bank_account_debited: data.bank_account_debited || 'HDFC Current A/c - 502000889911',
      notes: data.notes,
      created_at: new Date().toISOString(),
    };

    this.payments.unshift(payment);

    saveCache('erp_vendor_payments', this.payments);
    saveCache('erp_subcontract_bills', this.bills);
    saveCache('erp_vendors', this.vendors);
    this.notify();

    safeInsert('vendor_payments', payment);
    safeUpdate('subcontract_bills', bill.id, {
      amount_paid: bill.amount_paid,
      balance_due: bill.balance_due,
      status: bill.status,
      updated_at: bill.updated_at,
    });

    return payment;
  }
}

export const vendorService = new VendorService();
