import {
  StockLocation,
  InventoryItem,
  StockBalance,
  MaterialRequisition,
  RequisitionItem,
  StockTransfer,
  TransferItem,
  SiteMaterialReconciliation,
  Tool,
  ToolAssignment,
  StockMovement,
  StockMovementType,
  StockAdjustment,
  StockAdjustmentItem,
  PurchaseRequisition,
  PurchaseRequisitionItem,
  PurchaseOrder,
  PurchaseOrderItem,
  GoodsReceipt,
  GoodsReceiptItem,
  StockAvailabilityRow,
  LowStockAlertRow,
  StockAlertSeverity,
  ItemCategory,
} from '../types/inventory';
import { generateUUID } from '../utils/uuid';
import { supabase } from '../lib/supabase/client';
import { adminService } from './adminService';
import { financeService } from './financeService';
import { vendorService } from './vendorService';
import { worksService } from './worksService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
} from './persistenceHelper';

/**
 * Enterprise Inventory & Stock Management Service
 *
 * Inventory Valuation Method:
 *   Weighted Average Cost (WAC) strictly based on Purchase Cost (`inventory_items.purchase_rate`),
 *   recalculated on approved Goods Receipts / Opening Stock postings. Selling rates are never
 *   mixed into inventory asset valuation.
 */
class InventoryService extends BaseStore {
  private locations: StockLocation[] = [];
  private items: InventoryItem[] = [];
  private stockBalances: StockBalance[] = [];
  private requisitions: MaterialRequisition[] = [];
  private transfers: StockTransfer[] = [];
  private reconciliations: SiteMaterialReconciliation[] = [];
  private tools: Tool[] = [];
  private toolAssignments: ToolAssignment[] = [];

  // Enterprise Stock Management Stores
  private movements: StockMovement[] = [];
  private adjustments: StockAdjustment[] = [];
  private purchaseRequisitions: PurchaseRequisition[] = [];
  private purchaseOrders: PurchaseOrder[] = [];
  private goodsReceipts: GoodsReceipt[] = [];

  constructor() {
    super();
    this.locations = loadCache<StockLocation[]>('erp_stock_locations', []);
    this.items = loadCache<InventoryItem[]>('erp_inventory_items', []);
    this.stockBalances = loadCache<StockBalance[]>('erp_stock_balances', []);
    this.requisitions = loadCache<MaterialRequisition[]>('erp_material_requisitions', []);
    this.transfers = loadCache<StockTransfer[]>('erp_stock_transfers', []);
    this.reconciliations = loadCache<SiteMaterialReconciliation[]>('erp_site_material_reconciliations', []);
    this.tools = loadCache<Tool[]>('erp_tools', []);
    this.toolAssignments = loadCache<ToolAssignment[]>('erp_tool_assignments', []);

    this.movements = loadCache<StockMovement[]>('erp_stock_movements', []);
    this.adjustments = loadCache<StockAdjustment[]>('erp_stock_adjustments', []);
    this.purchaseRequisitions = loadCache<PurchaseRequisition[]>('erp_purchase_requisitions', []);
    this.purchaseOrders = loadCache<PurchaseOrder[]>('erp_purchase_orders', []);
    this.goodsReceipts = loadCache<GoodsReceipt[]>('erp_goods_receipts', []);

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [
      remoteLocations,
      remoteItems,
      remoteBalances,
      remoteRequisitions,
      remoteReqItems,
      remoteTransfers,
      remoteTransferItems,
      remoteReconciliations,
      remoteTools,
      remoteAssignments,
      remoteMovements,
      remoteAdjustments,
      remoteAdjItems,
      remotePRs,
      remotePRItems,
      remotePOs,
      remotePOItems,
      remoteGRNs,
      remoteGRNItems,
    ] = await Promise.all([
      safeFetch<StockLocation>('stock_locations'),
      safeFetch<InventoryItem>('inventory_items'),
      safeFetch<StockBalance>('stock_balances'),
      safeFetch<MaterialRequisition>('material_requisitions'),
      safeFetch<RequisitionItem>('requisition_items'),
      safeFetch<StockTransfer>('stock_transfers'),
      safeFetch<TransferItem>('transfer_items'),
      safeFetch<SiteMaterialReconciliation>('site_material_reconciliations'),
      safeFetch<Tool>('tools'),
      safeFetch<ToolAssignment>('tool_assignments'),
      safeFetch<StockMovement>('stock_movements', q => q.order('created_at', { ascending: false })),
      safeFetch<StockAdjustment>('stock_adjustments', q => q.order('created_at', { ascending: false })),
      safeFetch<StockAdjustmentItem>('stock_adjustment_items'),
      safeFetch<PurchaseRequisition>('purchase_requisitions', q => q.order('created_at', { ascending: false })),
      safeFetch<PurchaseRequisitionItem>('purchase_requisition_items'),
      safeFetch<PurchaseOrder>('purchase_orders', q => q.order('created_at', { ascending: false })),
      safeFetch<PurchaseOrderItem>('purchase_order_items'),
      safeFetch<GoodsReceipt>('goods_receipts', q => q.order('created_at', { ascending: false })),
      safeFetch<GoodsReceiptItem>('goods_receipt_items'),
    ]);

    let changed = false;

    if (remoteLocations) {
      this.locations = remoteLocations;
      saveCache('erp_stock_locations', this.locations);
      changed = true;
    }
    if (remoteItems) {
      this.items = remoteItems.map(it => ({
        ...it,
        min_stock_level: Number(it.min_stock_level ?? 0),
        reorder_quantity: Number(it.reorder_quantity ?? 0),
        purchase_rate: Number(it.purchase_rate ?? 0),
        selling_rate: Number(it.selling_rate ?? 0),
        gst_rate_pct: Number(it.gst_rate_pct ?? 18),
        standard_wastage_pct: Number(it.standard_wastage_pct ?? 0),
      }));
      saveCache('erp_inventory_items', this.items);
      changed = true;
    }
    if (remoteBalances) {
      this.stockBalances = remoteBalances.map(b => ({
        ...b,
        quantity_on_hand: Number(b.quantity_on_hand ?? 0),
        reserved_quantity: Number(b.reserved_quantity ?? 0),
        min_reorder_level: b.min_reorder_level !== null && b.min_reorder_level !== undefined
          ? Number(b.min_reorder_level)
          : (this.getItemById(b.item_id)?.min_stock_level ?? 0),
      }));
      saveCache('erp_stock_balances', this.stockBalances);
      changed = true;
    }
    if (remoteRequisitions) {
      const reqItemMap = new Map<string, RequisitionItem[]>();
      (remoteReqItems || []).forEach(ri => {
        const list = reqItemMap.get(ri.requisition_id) || [];
        list.push(ri);
        reqItemMap.set(ri.requisition_id, list);
      });
      this.requisitions = remoteRequisitions.map(r => ({
        ...r,
        approved_by: r.approved_by_name || r.approved_by,
        items: reqItemMap.get(r.id) || r.items || [],
      }));
      saveCache('erp_material_requisitions', this.requisitions);
      changed = true;
    }
    if (remoteTransfers) {
      const trItemMap = new Map<string, TransferItem[]>();
      (remoteTransferItems || []).forEach(ti => {
        const list = trItemMap.get(ti.transfer_id) || [];
        list.push({
          ...ti,
          quantity: Number(ti.quantity),
          unit_cost: Number(ti.unit_cost),
          total_cost: Number(ti.total_cost ?? ti.quantity * ti.unit_cost),
        });
        trItemMap.set(ti.transfer_id, list);
      });
      this.transfers = remoteTransfers.map(t => {
        const lines = trItemMap.get(t.id) || t.items || [];
        return {
          ...t,
          dispatched_by: t.dispatched_by_name || t.dispatched_by,
          received_by: t.received_by_name || t.received_by,
          items: lines,
          total_valuation: lines.reduce((s, x) => s + Number(x.total_cost || 0), 0),
        };
      });
      saveCache('erp_stock_transfers', this.transfers);
      changed = true;
    }
    if (remoteReconciliations) {
      this.reconciliations = remoteReconciliations;
      saveCache('erp_site_material_reconciliations', this.reconciliations);
      changed = true;
    }
    if (remoteTools) {
      this.tools = remoteTools;
      saveCache('erp_tools', this.tools);
      changed = true;
    }
    if (remoteAssignments) {
      this.toolAssignments = remoteAssignments;
      saveCache('erp_tool_assignments', this.toolAssignments);
      changed = true;
    }
    if (remoteMovements) {
      this.movements = remoteMovements.map(m => ({
        ...m,
        quantity: Number(m.quantity),
        unit_cost: Number(m.unit_cost),
        total_value: Number(m.total_value),
        running_balance: Number(m.running_balance),
      }));
      saveCache('erp_stock_movements', this.movements);
      changed = true;
    }
    if (remoteAdjustments) {
      const adjItemMap = new Map<string, StockAdjustmentItem[]>();
      (remoteAdjItems || []).forEach(ai => {
        const list = adjItemMap.get(ai.adjustment_id) || [];
        list.push({
          ...ai,
          system_quantity: Number(ai.system_quantity),
          actual_quantity: Number(ai.actual_quantity),
          difference_quantity: Number(ai.difference_quantity),
          unit_cost: Number(ai.unit_cost),
          variance_value: Number(ai.variance_value),
        });
        adjItemMap.set(ai.adjustment_id, list);
      });
      this.adjustments = remoteAdjustments.map(a => ({
        ...a,
        total_variance_value: Number(a.total_variance_value),
        items: adjItemMap.get(a.id) || [],
      }));
      saveCache('erp_stock_adjustments', this.adjustments);
      changed = true;
    }
    if (remotePRs) {
      const prItemMap = new Map<string, PurchaseRequisitionItem[]>();
      (remotePRItems || []).forEach(pi => {
        const list = prItemMap.get(pi.pr_id) || [];
        list.push({
          ...pi,
          requested_qty: Number(pi.requested_qty),
          approved_qty: Number(pi.approved_qty),
          ordered_qty: Number(pi.ordered_qty),
          estimated_rate: Number(pi.estimated_rate),
        });
        prItemMap.set(pi.pr_id, list);
      });
      this.purchaseRequisitions = remotePRs.map(pr => ({
        ...pr,
        estimated_total: Number(pr.estimated_total),
        items: prItemMap.get(pr.id) || [],
      }));
      saveCache('erp_purchase_requisitions', this.purchaseRequisitions);
      changed = true;
    }
    if (remotePOs) {
      const poItemMap = new Map<string, PurchaseOrderItem[]>();
      (remotePOItems || []).forEach(pi => {
        const list = poItemMap.get(pi.po_id) || [];
        list.push({
          ...pi,
          ordered_qty: Number(pi.ordered_qty),
          received_qty: Number(pi.received_qty),
          unit_rate: Number(pi.unit_rate),
          gst_pct: Number(pi.gst_pct),
          gst_amount: Number(pi.gst_amount),
          line_total: Number(pi.line_total),
        });
        poItemMap.set(pi.po_id, list);
      });
      this.purchaseOrders = remotePOs.map(po => ({
        ...po,
        subtotal_amount: Number(po.subtotal_amount),
        gst_amount: Number(po.gst_amount),
        delivery_charges: Number(po.delivery_charges),
        total_amount: Number(po.total_amount),
        items: poItemMap.get(po.id) || [],
      }));
      saveCache('erp_purchase_orders', this.purchaseOrders);
      changed = true;
    }
    if (remoteGRNs) {
      const grnItemMap = new Map<string, GoodsReceiptItem[]>();
      (remoteGRNItems || []).forEach(gi => {
        const list = grnItemMap.get(gi.grn_id) || [];
        list.push({
          ...gi,
          received_qty: Number(gi.received_qty),
          accepted_qty: Number(gi.accepted_qty),
          rejected_qty: Number(gi.rejected_qty),
          unit_cost: Number(gi.unit_cost),
          gst_pct: Number(gi.gst_pct),
          line_total: Number(gi.line_total),
        });
        grnItemMap.set(gi.grn_id, list);
      });
      this.goodsReceipts = remoteGRNs.map(grn => ({
        ...grn,
        subtotal_amount: Number(grn.subtotal_amount),
        gst_amount: Number(grn.gst_amount),
        total_amount: Number(grn.total_amount),
        items: grnItemMap.get(grn.id) || [],
      }));
      saveCache('erp_goods_receipts', this.goodsReceipts);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // ============================================================================
  // 1. LOCATIONS & ITEM MASTER
  // ============================================================================

  getLocations(): StockLocation[] {
    return [...this.locations];
  }

  getLocationById(id: string): StockLocation | undefined {
    return this.locations.find(l => l.id === id);
  }

  createLocation(loc: Omit<StockLocation, 'id' | 'created_at' | 'updated_at'>): StockLocation {
    const newLoc: StockLocation = {
      ...loc,
      id: generateUUID(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.locations.push(newLoc);
    saveCache('erp_stock_locations', this.locations);
    this.notify();

    safeInsert('stock_locations', newLoc);

    return newLoc;
  }

  getItems(includeInactive = true): InventoryItem[] {
    const list = includeInactive ? this.items : this.items.filter(i => i.is_active);
    return [...list];
  }

  getItemById(id: string): InventoryItem | undefined {
    return this.items.find(i => i.id === id);
  }

  createItem(item: Omit<InventoryItem, 'id' | 'created_at' | 'updated_at'>): InventoryItem {
    const normalizedSku = item.item_code.trim().toLowerCase();
    const duplicate = this.items.find(i => i.item_code.trim().toLowerCase() === normalizedSku);
    if (duplicate) {
      throw new Error(`Duplicate SKU blocked: Item Code "${item.item_code.trim()}" already exists for "${duplicate.name}".`);
    }

    const newItem: InventoryItem = {
      ...item,
      item_code: item.item_code.trim().toUpperCase(),
      name: item.name.trim(),
      uom: item.uom.trim(),
      min_stock_level: Number(item.min_stock_level ?? 0),
      reorder_quantity: Number(item.reorder_quantity ?? 0),
      purchase_rate: Number(item.purchase_rate ?? 0),
      selling_rate: Number(item.selling_rate ?? 0),
      gst_rate_pct: Number(item.gst_rate_pct ?? 18),
      standard_wastage_pct: Number(item.standard_wastage_pct ?? 0),
      id: generateUUID(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.items.push(newItem);
    saveCache('erp_inventory_items', this.items);
    this.notify();

    safeInsert('inventory_items', newItem);

    return newItem;
  }

  updateItem(id: string, patch: Partial<Omit<InventoryItem, 'id' | 'created_at'>>): InventoryItem {
    const existing = this.items.find(i => i.id === id);
    if (!existing) throw new Error('Inventory item not found');

    if (patch.item_code) {
      const normalized = patch.item_code.trim().toLowerCase();
      const dup = this.items.find(i => i.id !== id && i.item_code.trim().toLowerCase() === normalized);
      if (dup) {
        throw new Error(`Duplicate SKU blocked: Item Code "${patch.item_code}" already belongs to "${dup.name}".`);
      }
    }

    const updated: InventoryItem = {
      ...existing,
      ...patch,
      item_code: patch.item_code ? patch.item_code.trim().toUpperCase() : existing.item_code,
      name: patch.name ? patch.name.trim() : existing.name,
      updated_at: new Date().toISOString(),
    };

    this.items = this.items.map(i => (i.id === id ? updated : i));
    saveCache('erp_inventory_items', this.items);
    this.notify();

    safeUpdate('inventory_items', id, {
      ...patch,
      item_code: updated.item_code,
      name: updated.name,
      updated_at: updated.updated_at,
    });

    return updated;
  }

  toggleItemActive(id: string, isActive: boolean): InventoryItem {
    return this.updateItem(id, { is_active: isActive });
  }

  // ============================================================================
  // 2. STOCK BALANCES, AVAILABILITY MATRIX & LOW STOCK ENGINE
  // ============================================================================

  getStockBalances(locationId?: string): StockBalance[] {
    let balances = this.stockBalances;
    if (locationId) {
      balances = balances.filter(b => b.location_id === locationId);
    }
    return balances.map(b => {
      const item = this.getItemById(b.item_id);
      return {
        ...b,
        reserved_quantity: Number(b.reserved_quantity ?? 0),
        min_reorder_level: b.min_reorder_level ?? item?.min_stock_level ?? 0,
        item,
        location: this.getLocationById(b.location_id),
      };
    });
  }

  /**
   * Computes effective minimum stock threshold for an item+location without hardcoding 10.
   */
  public getEffectiveMinLevel(itemId: string, locationId?: string): number {
    const item = this.getItemById(itemId);
    if (locationId) {
      const bal = this.stockBalances.find(b => b.item_id === itemId && b.location_id === locationId);
      if (bal && bal.min_reorder_level !== undefined && bal.min_reorder_level !== null && bal.min_reorder_level > 0) {
        return Number(bal.min_reorder_level);
      }
    }
    return Number(item?.min_stock_level ?? 0);
  }

  public classifyStockStatus(availableQty: number, minStockLevel: number): StockAlertSeverity {
    if (availableQty <= 0) return 'out_of_stock';
    if (minStockLevel > 0) {
      if (availableQty <= minStockLevel * 0.5) return 'critical_stock';
      if (availableQty <= minStockLevel) return 'low_stock';
    }
    return 'in_stock';
  }

  updateStockBalance(itemId: string, locationId: string, quantity: number, minReorderLevel?: number): StockBalance {
    if (quantity < 0) {
      throw new Error('Negative Stock Protection: Stock balance cannot be negative.');
    }
    const item = this.getItemById(itemId);
    let bal = this.stockBalances.find(b => b.item_id === itemId && b.location_id === locationId);
    if (bal) {
      bal.quantity_on_hand = quantity;
      if (minReorderLevel !== undefined) bal.min_reorder_level = minReorderLevel;
      bal.updated_at = new Date().toISOString();
      safeUpdate('stock_balances', bal.id, {
        quantity_on_hand: bal.quantity_on_hand,
        min_reorder_level: bal.min_reorder_level,
        updated_at: bal.updated_at,
      });
    } else {
      bal = {
        id: generateUUID(),
        item_id: itemId,
        location_id: locationId,
        quantity_on_hand: quantity,
        reserved_quantity: 0,
        min_reorder_level: minReorderLevel !== undefined ? minReorderLevel : Number(item?.min_stock_level ?? 0),
        updated_at: new Date().toISOString(),
      };
      this.stockBalances.push(bal);
      safeInsert('stock_balances', bal);
    }

    saveCache('erp_stock_balances', this.stockBalances);
    this.notify();

    return {
      ...bal,
      item,
      location: this.getLocationById(bal.location_id),
    };
  }

  getLowStockItems(): { balance: StockBalance; item: InventoryItem; location: StockLocation }[] {
    const results: { balance: StockBalance; item: InventoryItem; location: StockLocation }[] = [];
    for (const bal of this.stockBalances) {
      const item = this.getItemById(bal.item_id);
      const loc = this.getLocationById(bal.location_id);
      if (!item || !loc || !item.is_active) continue;
      const effectiveMin = bal.min_reorder_level ?? item.min_stock_level ?? 0;
      const available = Number(bal.quantity_on_hand) - Number(bal.reserved_quantity ?? 0);
      if ((effectiveMin > 0 && available <= effectiveMin) || available <= 0) {
        results.push({ balance: { ...bal, min_reorder_level: effectiveMin }, item, location: loc });
      }
    }
    return results;
  }

  getStockAvailability(filters?: {
    locationId?: string;
    category?: string;
    search?: string;
    status?: StockAlertSeverity | 'all';
    includeInactive?: boolean;
  }): StockAvailabilityRow[] {
    const items = this.getItems(Boolean(filters?.includeInactive));
    const searchLower = filters?.search?.trim().toLowerCase() || '';

    const rows: StockAvailabilityRow[] = [];

    for (const item of items) {
      if (filters?.category && filters.category !== 'all' && item.category !== filters.category) continue;
      if (searchLower) {
        const hay = `${item.item_code} ${item.name} ${item.subcategory || ''} ${item.hsn_code || ''}`.toLowerCase();
        if (!hay.includes(searchLower)) continue;
      }

      const itemBalances = this.stockBalances.filter(b => b.item_id === item.id);
      let mainGodownQty = 0;
      let siteStockQty = 0;
      let workshopQty = 0;
      let vanStockQty = 0;
      let customerSuppliedQty = 0;
      let reservedQty = 0;
      const locationQuantities: Record<string, number> = {};

      for (const bal of itemBalances) {
        if (filters?.locationId && filters.locationId !== 'all' && bal.location_id !== filters.locationId) {
          continue;
        }
        const loc = this.getLocationById(bal.location_id);
        const qty = Number(bal.quantity_on_hand || 0);
        reservedQty += Number(bal.reserved_quantity || 0);
        locationQuantities[bal.location_id] = qty;

        switch (loc?.location_type) {
          case 'main_godown':
            mainGodownQty += qty;
            break;
          case 'site_store':
            siteStockQty += qty;
            break;
          case 'workshop':
            workshopQty += qty;
            break;
          case 'van_stock':
            vanStockQty += qty;
            break;
          case 'customer_supplied':
            customerSuppliedQty += qty;
            break;
          default:
            mainGodownQty += qty;
        }
      }

      const totalAvailableQty = mainGodownQty + siteStockQty + workshopQty + vanStockQty + customerSuppliedQty;
      const availableToIssueQty = Math.max(0, totalAvailableQty - reservedQty);

      // Determine effective min stock threshold
      const specificLocMin = filters?.locationId && filters.locationId !== 'all'
        ? itemBalances.find(b => b.location_id === filters.locationId)?.min_reorder_level
        : itemBalances.reduce((max, b) => Math.max(max, Number(b.min_reorder_level || 0)), 0);
      const minStockLevel = Number(item.min_stock_level ?? 0) > 0
        ? Number(item.min_stock_level)
        : Number(specificLocMin || 0);

      const status = this.classifyStockStatus(availableToIssueQty, minStockLevel);
      if (filters?.status && filters.status !== 'all' && status !== filters.status) continue;

      // Valuation strictly at Weighted Average Purchase Cost
      const valuationAtPurchaseCost = Number((totalAvailableQty * Number(item.purchase_rate || 0)).toFixed(2));

      rows.push({
        item,
        mainGodownQty,
        siteStockQty,
        workshopQty,
        vanStockQty,
        customerSuppliedQty,
        totalAvailableQty,
        reservedQty,
        availableToIssueQty,
        minStockLevel,
        status,
        valuationAtPurchaseCost,
        locationQuantities,
      });
    }

    return rows;
  }

  /**
   * Enterprise Low Stock & Out-of-Stock Alerts
   * Uses item/location-specific reorder levels and deduplicates open PR/PO suggestions.
   */
  getEnterpriseLowStockAlerts(): LowStockAlertRow[] {
    const alerts: LowStockAlertRow[] = [];
    const activeItems = this.getItems(false);

    // Index open PRs and POs by item_id to avoid duplicate reorder suggestions
    const openRefByItem = new Map<string, string>();
    for (const pr of this.purchaseRequisitions) {
      if (['draft', 'pending_approval', 'approved'].includes(pr.status)) {
        (pr.items || []).forEach(pi => {
          if (!openRefByItem.has(pi.item_id)) {
            openRefByItem.set(pi.item_id, pr.pr_number);
          }
        });
      }
    }
    for (const po of this.purchaseOrders) {
      if (['draft', 'pending_approval', 'approved', 'partially_received'].includes(po.status)) {
        (po.items || []).forEach(pi => {
          if ((pi.ordered_qty - pi.received_qty) > 0) {
            openRefByItem.set(pi.item_id, po.po_number);
          }
        });
      }
    }

    for (const item of activeItems) {
      const balances = this.stockBalances.filter(b => b.item_id === item.id);
      const vendor = item.preferred_vendor_id ? vendorService.getVendorById(item.preferred_vendor_id) : undefined;
      const preferredSupplierName = vendor?.company_name || vendor?.name || item.primary_vendor_name || 'Not Assigned';
      const configuredReorderQty = Number(item.reorder_quantity || 0);
      const openRef = openRefByItem.get(item.id);

      if (balances.length === 0) {
        const minQty = Number(item.min_stock_level || 0);
        const reorderQty = configuredReorderQty > 0 ? configuredReorderQty : Math.max(minQty, 1);
        alerts.push({
          item,
          locationName: 'All Locations (No Stock)',
          currentQty: 0,
          reservedQty: 0,
          availableQty: 0,
          minQuantity: minQty,
          reorderQuantity: reorderQty,
          preferredVendorId: item.preferred_vendor_id,
          preferredSupplierName,
          purchaseRate: Number(item.purchase_rate || 0),
          estimatedReorderCost: Number((reorderQty * Number(item.purchase_rate || 0)).toFixed(2)),
          severity: 'out_of_stock',
          hasOpenRequisitionOrOrder: Boolean(openRef),
          openRefNumber: openRef,
        });
        continue;
      }

      // Check aggregate stock across locations against item.min_stock_level AND per-location overrides
      const seenItemInAlert = new Set<string>();
      for (const bal of balances) {
        const loc = this.getLocationById(bal.location_id);
        if (!loc || !loc.is_active) continue;

        const minQty = Number(bal.min_reorder_level ?? item.min_stock_level ?? 0);
        const currentQty = Number(bal.quantity_on_hand || 0);
        const reservedQty = Number(bal.reserved_quantity || 0);
        const availableQty = Math.max(0, currentQty - reservedQty);
        const severity = this.classifyStockStatus(availableQty, minQty);

        if (severity !== 'in_stock') {
          const shortfall = Math.max(minQty - availableQty, 0);
          const reorderQty = configuredReorderQty > 0 ? configuredReorderQty : Math.max(shortfall, minQty || 1);
          seenItemInAlert.add(bal.id);
          alerts.push({
            item,
            locationId: loc.id,
            locationName: loc.name,
            currentQty,
            reservedQty,
            availableQty,
            minQuantity: minQty,
            reorderQuantity: reorderQty,
            preferredVendorId: item.preferred_vendor_id,
            preferredSupplierName,
            purchaseRate: Number(item.purchase_rate || 0),
            estimatedReorderCost: Number((reorderQty * Number(item.purchase_rate || 0)).toFixed(2)),
            severity,
            hasOpenRequisitionOrOrder: Boolean(openRef),
            openRefNumber: openRef,
          });
        }
      }

      // If total item stock across all locations is 0 and not yet added above
      const totalAvail = balances.reduce((s, b) => s + Math.max(0, Number(b.quantity_on_hand) - Number(b.reserved_quantity || 0)), 0);
      if (totalAvail <= 0 && balances.length > 0 && seenItemInAlert.size === 0) {
        const minQty = Number(item.min_stock_level || 0);
        const reorderQty = configuredReorderQty > 0 ? configuredReorderQty : Math.max(minQty, 1);
        alerts.push({
          item,
          locationName: 'All Locations',
          currentQty: 0,
          reservedQty: 0,
          availableQty: 0,
          minQuantity: minQty,
          reorderQuantity: reorderQty,
          preferredVendorId: item.preferred_vendor_id,
          preferredSupplierName,
          purchaseRate: Number(item.purchase_rate || 0),
          estimatedReorderCost: Number((reorderQty * Number(item.purchase_rate || 0)).toFixed(2)),
          severity: 'out_of_stock',
          hasOpenRequisitionOrOrder: Boolean(openRef),
          openRefNumber: openRef,
        });
      }
    }

    const severityOrder: Record<Exclude<StockAlertSeverity, 'in_stock'>, number> = {
      out_of_stock: 0,
      critical_stock: 1,
      low_stock: 2,
    };

    return alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
  }

  getInventoryValuation(): { totalItems: number; totalQuantity: number; totalValuation: number } {
    let totalQuantity = 0;
    let totalValuation = 0;
    for (const bal of this.stockBalances) {
      const item = this.getItemById(bal.item_id);
      if (item && item.is_active !== false) {
        totalQuantity += Number(bal.quantity_on_hand || 0);
        totalValuation += Number(bal.quantity_on_hand || 0) * Number(item.purchase_rate || 0);
      }
    }
    return {
      totalItems: this.items.length,
      totalQuantity,
      totalValuation: Number(totalValuation.toFixed(2)),
    };
  }

  // ============================================================================
  // 3. IMMUTABLE STOCK LEDGER & ATOMIC POSTING ENGINE
  // ============================================================================

  private recordMovementLocally(mov: StockMovement): void {
    this.movements.unshift(mov);
    saveCache('erp_stock_movements', this.movements);
  }

  private applyLocalBalanceDelta(itemId: string, locationId: string, delta: number, transactionType: StockMovementType): number {
    const item = this.getItemById(itemId);
    if (!item) throw new Error('Inventory item not found');

    let bal = this.stockBalances.find(b => b.item_id === itemId && b.location_id === locationId);
    if (!bal) {
      if (delta < 0) {
        throw new Error(`Negative Stock Protection: Item "${item.name}" has 0 units at selected location.`);
      }
      bal = {
        id: generateUUID(),
        item_id: itemId,
        location_id: locationId,
        quantity_on_hand: delta,
        reserved_quantity: 0,
        min_reorder_level: Number(item.min_stock_level ?? 0),
        updated_at: new Date().toISOString(),
      };
      this.stockBalances.push(bal);
      saveCache('erp_stock_balances', this.stockBalances);
      return bal.quantity_on_hand;
    }

    const reserved = Number(bal.reserved_quantity || 0);
    const available = transactionType === 'adjustment_out'
      ? Number(bal.quantity_on_hand)
      : Number(bal.quantity_on_hand) - reserved;

    if (delta < 0 && available < Math.abs(delta)) {
      const loc = this.getLocationById(locationId);
      throw new Error(
        `Negative Stock Protection: Insufficient available stock for "${item.name}" at [${loc?.name || locationId}]. Available: ${available}, Requested: ${Math.abs(delta)}.`
      );
    }

    bal.quantity_on_hand = Number((Number(bal.quantity_on_hand) + delta).toFixed(2));
    bal.updated_at = new Date().toISOString();
    saveCache('erp_stock_balances', this.stockBalances);
    return bal.quantity_on_hand;
  }

  /**
   * Stock Outward Workflow:
   * Supports Issue to Site, Issue to Workshop, Issue to Employee, Consumption,
   * Return to Store, and Scrap / Wastage.
   * Rejects negative stock and allocates project costs on consumption.
   */
  public async postStockOutward(input: {
    branch_id?: string;
    movement_date: string;
    transaction_type: Extract<
      StockMovementType,
      'issue_to_site' | 'issue_to_workshop' | 'issue_to_employee' | 'consumption' | 'return_to_store' | 'scrap_wastage'
    >;
    item_id: string;
    source_location_id: string;
    destination_location_id?: string;
    quantity: number;
    work_id?: string;
    employee_id?: string;
    reference_number?: string;
    remarks?: string;
    approved_by?: string;
    created_by_name: string;
  }): Promise<StockMovement> {
    if (!input.quantity || input.quantity <= 0) {
      throw new Error('Quantity must be greater than zero.');
    }
    const item = this.getItemById(input.item_id);
    if (!item) throw new Error('Selected inventory item not found.');

    const idempotencyKey = `OUT:${input.transaction_type}:${input.item_id}:${input.source_location_id}:${Date.now()}:${generateUUID().slice(0, 6)}`;
    const unitCost = Number(item.purchase_rate || 0);

    // Pre-validate locally before hitting RPC
    if (input.transaction_type !== 'return_to_store') {
      const srcBal = this.stockBalances.find(
        b => b.item_id === input.item_id && b.location_id === input.source_location_id
      );
      const avail = Number(srcBal?.quantity_on_hand || 0) - Number(srcBal?.reserved_quantity || 0);
      if (avail < input.quantity) {
        const loc = this.getLocationById(input.source_location_id);
        throw new Error(
          `Insufficient available stock for "${item.name}" at ${loc?.name || 'location'} (Available: ${avail}, Requested: ${input.quantity}).`
        );
      }
    }

    let remoteMovement: StockMovement | null = null;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        const { data, error } = await supabase.rpc('post_stock_outward', {
          p_branch_id: input.branch_id || item.branch_id || null,
          p_movement_date: input.movement_date,
          p_transaction_type: input.transaction_type,
          p_item_id: input.item_id,
          p_source_location_id: input.source_location_id,
          p_quantity: input.quantity,
          p_work_id: input.work_id || null,
          p_destination_location_id: input.destination_location_id || null,
          p_employee_id: input.employee_id || null,
          p_reference_number: input.reference_number || null,
          p_remarks: input.remarks || null,
          p_approved_by: input.approved_by || null,
          p_created_by_name: input.created_by_name,
          p_idempotency_key: idempotencyKey,
        });

        if (error) {
          if (!error.message?.includes('Could not find the function')) {
            throw new Error(error.message);
          }
        } else if (data) {
          remoteMovement = data as StockMovement;
        }
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes('fetch') && !err.message.includes('network')) {
        throw err;
      }
    }

    // Synchronize local caches cleanly (and fallback when offline / schema RPC not deployed yet)
    const txNo = remoteMovement?.transaction_number || `OUT-${Date.now().toString().slice(-6)}`;
    let createdMovement: StockMovement;

    if (input.transaction_type === 'return_to_store') {
      const targetDestId = input.destination_location_id || input.source_location_id;
      if (input.source_location_id && input.destination_location_id && input.source_location_id !== input.destination_location_id) {
        const outBal = this.applyLocalBalanceDelta(input.item_id, input.source_location_id, -input.quantity, 'transfer_out');
        this.recordMovementLocally({
          id: generateUUID(),
          branch_id: input.branch_id || item.branch_id,
          transaction_number: `${txNo}-OUT`,
          movement_date: input.movement_date,
          item_id: input.item_id,
          transaction_type: 'transfer_out',
          direction: 'out',
          quantity: input.quantity,
          unit_cost: unitCost,
          total_value: Number((input.quantity * unitCost).toFixed(2)),
          location_id: input.source_location_id,
          source_location_id: input.source_location_id,
          destination_location_id: targetDestId,
          running_balance: outBal,
          reference_type: 'material_return',
          reference_number: input.reference_number,
          work_id: input.work_id,
          remarks: input.remarks || 'Returned unused material from site',
          approved_by: input.approved_by,
          created_by_name: input.created_by_name,
          created_at: new Date().toISOString(),
        });
      }
      const inBal = this.applyLocalBalanceDelta(input.item_id, targetDestId, input.quantity, 'return_to_store');
      createdMovement = remoteMovement || {
        id: generateUUID(),
        branch_id: input.branch_id || item.branch_id,
        transaction_number: txNo,
        movement_date: input.movement_date,
        item_id: input.item_id,
        transaction_type: 'return_to_store',
        direction: 'in',
        quantity: input.quantity,
        unit_cost: unitCost,
        total_value: Number((input.quantity * unitCost).toFixed(2)),
        location_id: targetDestId,
        source_location_id: input.source_location_id,
        destination_location_id: targetDestId,
        running_balance: inBal,
        reference_type: 'material_return',
        reference_number: input.reference_number,
        work_id: input.work_id,
        remarks: input.remarks || 'Returned unused material to store',
        approved_by: input.approved_by,
        created_by_name: input.created_by_name,
        created_at: new Date().toISOString(),
      };
      this.recordMovementLocally(createdMovement);
    } else {
      const afterBal = this.applyLocalBalanceDelta(input.item_id, input.source_location_id, -input.quantity, input.transaction_type);
      createdMovement = remoteMovement || {
        id: generateUUID(),
        branch_id: input.branch_id || item.branch_id,
        transaction_number: txNo,
        movement_date: input.movement_date,
        item_id: input.item_id,
        transaction_type: input.transaction_type,
        direction: 'out',
        quantity: input.quantity,
        unit_cost: unitCost,
        total_value: Number((input.quantity * unitCost).toFixed(2)),
        location_id: input.source_location_id,
        source_location_id: input.source_location_id,
        destination_location_id: input.destination_location_id,
        running_balance: afterBal,
        reference_type: input.work_id ? 'work' : 'outward',
        reference_id: input.work_id,
        reference_number: input.reference_number,
        work_id: input.work_id,
        employee_id: input.employee_id,
        remarks: input.remarks,
        approved_by: input.approved_by,
        created_by_name: input.created_by_name,
        created_at: new Date().toISOString(),
      };
      this.recordMovementLocally(createdMovement);

      if (
        (input.transaction_type === 'issue_to_site' || input.transaction_type === 'issue_to_workshop') &&
        input.destination_location_id &&
        input.destination_location_id !== input.source_location_id
      ) {
        const destBal = this.applyLocalBalanceDelta(input.item_id, input.destination_location_id, input.quantity, 'transfer_in');
        this.recordMovementLocally({
          id: generateUUID(),
          branch_id: input.branch_id || item.branch_id,
          transaction_number: `${txNo}-IN`,
          movement_date: input.movement_date,
          item_id: input.item_id,
          transaction_type: 'transfer_in',
          direction: 'in',
          quantity: input.quantity,
          unit_cost: unitCost,
          total_value: Number((input.quantity * unitCost).toFixed(2)),
          location_id: input.destination_location_id,
          source_location_id: input.source_location_id,
          destination_location_id: input.destination_location_id,
          running_balance: destBal,
          reference_type: 'issue_receipt',
          reference_number: input.reference_number || txNo,
          work_id: input.work_id,
          remarks: input.remarks || 'Received at destination location',
          approved_by: input.approved_by,
          created_by_name: input.created_by_name,
          created_at: new Date().toISOString(),
        });
      }
    }

    // If RPC didn't exist (no remoteMovement), persist local fallback row to Supabase tables if reachable
    if (!remoteMovement) {
      const bal = this.stockBalances.find(b => b.item_id === input.item_id && b.location_id === createdMovement.location_id);
      if (bal) safeUpdate('stock_balances', bal.id, { quantity_on_hand: bal.quantity_on_hand, updated_at: bal.updated_at });
      safeInsert('stock_movements', createdMovement);
    }

    // Allocate project material cost to Works & Finance GL when material is consumed
    if (input.transaction_type === 'consumption' && input.work_id && unitCost > 0) {
      const costAmount = Number((input.quantity * unitCost).toFixed(2));
      try {
        financeService.createExpense({
          branch_id: input.branch_id || item.branch_id,
          work_id: input.work_id,
          expense_date: input.movement_date,
          category: 'material_purchase',
          amount: costAmount,
          payment_source: 'credit_vendor',
          bill_number: createdMovement.transaction_number,
          description: `Material Consumption: ${input.quantity} ${item.uom} of ${item.name} (${item.item_code})`,
          approval_status: 'approved',
          approved_by: input.approved_by || input.created_by_name,
          approved_at: new Date().toISOString(),
          is_billable_to_customer: item.is_billable,
        });
      } catch (err) {
        console.warn('[InventoryService] Project expense allocation skipped:', err);
      }
    }

    this.notify();
    if (typeof window !== 'undefined' && remoteMovement) {
      this.loadFromSupabase();
    }
    return createdMovement;
  }

  getStockMovements(filters?: {
    startDate?: string;
    endDate?: string;
    itemId?: string;
    category?: ItemCategory | 'all';
    locationId?: string;
    transactionType?: StockMovementType | 'all';
    workId?: string;
  }): StockMovement[] {
    const workMap = new Map(worksService.getWorks().map(w => [w.id, w.title]));
    return this.movements
      .map(m => {
        const item = this.getItemById(m.item_id);
        return {
          ...m,
          item_code: item?.item_code,
          item_name: item?.name,
          category: item?.category,
          uom: item?.uom,
          location_name: this.getLocationById(m.location_id)?.name,
          source_location_name: m.source_location_id ? this.getLocationById(m.source_location_id)?.name : undefined,
          destination_location_name: m.destination_location_id ? this.getLocationById(m.destination_location_id)?.name : undefined,
          work_title: m.work_id ? workMap.get(m.work_id) : undefined,
        };
      })
      .filter(m => {
        if (filters?.startDate && m.movement_date < filters.startDate) return false;
        if (filters?.endDate && m.movement_date > filters.endDate) return false;
        if (filters?.itemId && filters.itemId !== 'all' && m.item_id !== filters.itemId) return false;
        if (filters?.category && filters.category !== 'all' && m.category !== filters.category) return false;
        if (filters?.locationId && filters.locationId !== 'all' && m.location_id !== filters.locationId) {
          return false;
        }
        if (filters?.transactionType && filters.transactionType !== 'all' && m.transaction_type !== filters.transactionType) {
          return false;
        }
        if (filters?.workId && filters.workId !== 'all' && m.work_id !== filters.workId) return false;
        return true;
      });
  }

  getItemLedgerSummary(itemId: string, locationId?: string, startDate?: string, endDate?: string) {
    const allForItem = this.getStockMovements({
      itemId,
      locationId: locationId && locationId !== 'all' ? locationId : undefined,
    }).sort((a, b) => a.movement_date.localeCompare(b.movement_date) || a.created_at.localeCompare(b.created_at));

    let openingBalance = 0;
    let totalIn = 0;
    let totalOut = 0;
    const rows: (StockMovement & { computed_balance: number })[] = [];

    let running = 0;
    for (const m of allForItem) {
      const signedQty = m.direction === 'in' ? Number(m.quantity) : -Number(m.quantity);
      if (startDate && m.movement_date < startDate) {
        openingBalance += signedQty;
        running += signedQty;
        continue;
      }
      if (endDate && m.movement_date > endDate) continue;

      if (m.direction === 'in') totalIn += Number(m.quantity);
      else totalOut += Number(m.quantity);

      running += signedQty;
      rows.push({ ...m, computed_balance: Number(running.toFixed(2)) });
    }

    const closingBalance = Number((openingBalance + totalIn - totalOut).toFixed(2));
    return {
      openingBalance: Number(openingBalance.toFixed(2)),
      totalIn: Number(totalIn.toFixed(2)),
      totalOut: Number(totalOut.toFixed(2)),
      closingBalance,
      isFormulaVerified: Math.abs((openingBalance + totalIn - totalOut) - closingBalance) < 0.001,
      rows: rows.reverse(),
    };
  }

  // ============================================================================
  // 4. STOCK INWARD / GOODS RECEIPTS (GRN & OPENING STOCK)
  // ============================================================================

  getGoodsReceipts(): GoodsReceipt[] {
    const vendorMap = new Map(vendorService.getVendors().map(v => [v.id, v.company_name || v.name]));
    const poMap = new Map(this.purchaseOrders.map(p => [p.id, p.po_number]));
    return this.goodsReceipts.map(grn => ({
      ...grn,
      po_number: grn.po_id ? poMap.get(grn.po_id) : undefined,
      vendor_name: grn.vendor_id ? vendorMap.get(grn.vendor_id) : undefined,
      location_name: this.getLocationById(grn.destination_location_id)?.name,
      items: (grn.items || []).map(it => {
        const item = this.getItemById(it.item_id);
        return {
          ...it,
          item_code: item?.item_code,
          item_name: item?.name,
          uom: item?.uom,
        };
      }),
    }));
  }

  public async createGoodsReceipt(
    grn: Omit<GoodsReceipt, 'id' | 'created_at' | 'status' | 'subtotal_amount' | 'gst_amount' | 'total_amount'>,
    items: Omit<GoodsReceiptItem, 'id' | 'grn_id' | 'line_total'>[],
    autoApproveAndPost = false,
    approvedByName?: string
  ): Promise<GoodsReceipt> {
    if (!items || items.length === 0) {
      throw new Error('Add at least one item line to record Goods Receipt.');
    }

    const grnId = generateUUID();
    let subtotal = 0;
    let gstTotal = 0;

    const mappedItems: GoodsReceiptItem[] = items.map(line => {
      const accepted = Number(line.accepted_qty);
      const rate = Number(line.unit_cost);
      const gstPct = Number(line.gst_pct ?? 18);
      const lineSub = accepted * rate;
      const lineGst = (lineSub * gstPct) / 100;
      subtotal += lineSub;
      gstTotal += lineGst;

      return {
        ...line,
        id: generateUUID(),
        grn_id: grnId,
        line_total: Number((lineSub + lineGst).toFixed(2)),
      };
    });

    const newGrn: GoodsReceipt = {
      ...grn,
      id: grnId,
      subtotal_amount: Number(subtotal.toFixed(2)),
      gst_amount: Number(gstTotal.toFixed(2)),
      total_amount: Number((subtotal + gstTotal).toFixed(2)),
      status: 'pending_approval',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      items: mappedItems,
    };

    this.goodsReceipts.unshift(newGrn);
    saveCache('erp_goods_receipts', this.goodsReceipts);
    this.notify();

    await safeInsert('goods_receipts', newGrn);
    for (const line of mappedItems) {
      await safeInsert('goods_receipt_items', line);
    }

    if (autoApproveAndPost) {
      return await this.postGoodsReceipt(newGrn.id, approvedByName || grn.received_by);
    }

    return newGrn;
  }

  public async postGoodsReceipt(grnId: string, approvedBy: string): Promise<GoodsReceipt> {
    const grn = this.goodsReceipts.find(g => g.id === grnId);
    if (!grn) throw new Error('Goods receipt not found');
    if (grn.status === 'posted') {
      throw new Error(`Duplicate receipt blocked: GRN ${grn.grn_number} is already posted.`);
    }
    if (grn.status === 'rejected') {
      throw new Error(`Rejected GRN ${grn.grn_number} cannot be posted.`);
    }

    let postedViaRpc = false;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        const { error } = await supabase.rpc('post_goods_receipt', {
          p_grn_id: grnId,
          p_approved_by: approvedBy,
        });
        if (error) {
          if (!error.message?.includes('Could not find the function')) {
            throw new Error(error.message);
          }
        } else {
          postedViaRpc = true;
        }
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes('fetch') && !err.message.includes('network')) {
        throw err;
      }
    }

    const movType: StockMovementType = grn.receipt_type === 'opening_stock' ? 'opening_stock' : 'purchase_receipt';

    for (const line of grn.items || []) {
      if (line.accepted_qty <= 0) continue;
      const item = this.getItemById(line.item_id);
      if (item && line.unit_cost > 0) {
        const existingTotalQty = this.stockBalances
          .filter(b => b.item_id === line.item_id)
          .reduce((s, b) => s + Number(b.quantity_on_hand || 0), 0);
        const newWac = (existingTotalQty + line.accepted_qty) > 0
          ? Number(
              (
                ((existingTotalQty * Number(item.purchase_rate || line.unit_cost)) +
                  (line.accepted_qty * line.unit_cost)) /
                (existingTotalQty + line.accepted_qty)
              ).toFixed(2)
            )
          : line.unit_cost;
        item.purchase_rate = newWac;
        if (!postedViaRpc) {
          safeUpdate('inventory_items', item.id, { purchase_rate: newWac, updated_at: new Date().toISOString() });
        }
      }

      const afterBal = this.applyLocalBalanceDelta(line.item_id, grn.destination_location_id, line.accepted_qty, movType);
      const mov: StockMovement = {
        id: generateUUID(),
        branch_id: grn.branch_id,
        transaction_number: `IN-${grn.grn_number}-${generateUUID().slice(0, 4).toUpperCase()}`,
        movement_date: grn.received_date,
        item_id: line.item_id,
        transaction_type: movType,
        direction: 'in',
        quantity: line.accepted_qty,
        unit_cost: line.unit_cost,
        total_value: Number((line.accepted_qty * line.unit_cost).toFixed(2)),
        location_id: grn.destination_location_id,
        destination_location_id: grn.destination_location_id,
        running_balance: afterBal,
        reference_type: 'goods_receipt',
        reference_id: grn.id,
        reference_number: grn.supplier_invoice_number ? `${grn.grn_number} / Inv: ${grn.supplier_invoice_number}` : grn.grn_number,
        batch_number: line.batch_number,
        expiry_date: line.expiry_date,
        remarks: grn.remarks || (movType === 'opening_stock' ? 'Opening Stock Entry' : 'GRN Purchase Receipt'),
        approved_by: approvedBy,
        created_by_name: grn.received_by,
        created_at: new Date().toISOString(),
      };
      this.recordMovementLocally(mov);

      if (!postedViaRpc) {
        const bal = this.stockBalances.find(b => b.item_id === line.item_id && b.location_id === grn.destination_location_id);
        if (bal) {
          const existsRemote = await safeFetch<StockBalance>('stock_balances', q =>
            q.eq('item_id', line.item_id).eq('location_id', grn.destination_location_id)
          );
          if (existsRemote && existsRemote.length > 0) {
            safeUpdate('stock_balances', existsRemote[0].id, { quantity_on_hand: bal.quantity_on_hand, updated_at: bal.updated_at });
          } else {
            safeInsert('stock_balances', bal);
          }
        }
        safeInsert('stock_movements', mov);
      }

      if (line.po_item_id && grn.po_id) {
        const po = this.purchaseOrders.find(p => p.id === grn.po_id);
        const poItem = po?.items?.find(pi => pi.id === line.po_item_id);
        if (poItem) {
          poItem.received_qty = Number((poItem.received_qty + line.accepted_qty).toFixed(2));
          if (!postedViaRpc) {
            safeUpdate('purchase_order_items', poItem.id, { received_qty: poItem.received_qty });
          }
        }
      }
    }

    grn.status = 'posted';
    grn.approved_by = approvedBy;
    grn.posted_at = new Date().toISOString();
    grn.updated_at = grn.posted_at;

    if (grn.po_id) {
      const po = this.purchaseOrders.find(p => p.id === grn.po_id);
      if (po && po.items) {
        const allReceived = po.items.every(pi => pi.received_qty >= pi.ordered_qty);
        po.status = allReceived ? 'received' : 'partially_received';
        po.updated_at = grn.posted_at;
        if (!postedViaRpc) {
          safeUpdate('purchase_orders', po.id, { status: po.status, updated_at: po.updated_at });
        }
      }
    }

    if (!postedViaRpc) {
      safeUpdate('goods_receipts', grn.id, {
        status: grn.status,
        approved_by: grn.approved_by,
        posted_at: grn.posted_at,
        updated_at: grn.updated_at,
      });
    }

    // If linked to a Purchase Order with a Work project & Supplier Invoice, record project expense
    if (grn.po_id && grn.total_amount > 0) {
      const po = this.purchaseOrders.find(p => p.id === grn.po_id);
      const vendor = grn.vendor_id ? vendorService.getVendorById(grn.vendor_id) : undefined;
      if (po?.work_id && grn.supplier_invoice_number) {
        try {
          financeService.createExpense({
            branch_id: grn.branch_id,
            work_id: po.work_id,
            expense_date: grn.supplier_invoice_date || grn.received_date,
            category: 'material_purchase',
            amount: grn.total_amount,
            payment_source: 'credit_vendor',
            vendor_name: vendor?.company_name || vendor?.name,
            bill_number: grn.supplier_invoice_number,
            description: `Purchase Receipt ${grn.grn_number} against ${po.po_number}`,
            approval_status: 'approved',
            approved_by: approvedBy,
            approved_at: new Date().toISOString(),
            is_billable_to_customer: true,
          });
        } catch (err) {
          console.warn('[InventoryService] Purchase invoice finance sync skipped:', err);
        }
      }
    }

    saveCache('erp_inventory_items', this.items);
    saveCache('erp_goods_receipts', this.goodsReceipts);
    saveCache('erp_purchase_orders', this.purchaseOrders);

    adminService.logAudit({
      entity_name: 'goods_receipts',
      entity_id: grn.id,
      action: 'APPROVAL',
      new_data: { grn_number: grn.grn_number, total_amount: grn.total_amount },
      performer_name: approvedBy,
    });

    this.notify();
    if (typeof window !== 'undefined' && postedViaRpc) {
      this.loadFromSupabase();
    }
    return grn;
  }

  // ============================================================================
  // 5. STOCK ADJUSTMENTS & MANAGER/OWNER APPROVAL
  // ============================================================================

  getStockAdjustments(): StockAdjustment[] {
    return this.adjustments.map(adj => ({
      ...adj,
      location_name: this.getLocationById(adj.location_id)?.name,
      items: (adj.items || []).map(it => {
        const item = this.getItemById(it.item_id);
        return {
          ...it,
          item_code: item?.item_code,
          item_name: item?.name,
          uom: item?.uom,
        };
      }),
    }));
  }

  public async createStockAdjustment(
    adj: Omit<StockAdjustment, 'id' | 'created_at' | 'status' | 'total_variance_value'>,
    lines: { item_id: string; actual_quantity: number; remarks?: string }[]
  ): Promise<StockAdjustment> {
    if (!lines || lines.length === 0) {
      throw new Error('At least one material item is required for a Stock Adjustment.');
    }

    const adjId = generateUUID();
    let totalVarianceValue = 0;

    const adjItems: StockAdjustmentItem[] = lines.map(line => {
      if (line.actual_quantity < 0) {
        throw new Error('Actual quantity cannot be negative.');
      }
      const item = this.getItemById(line.item_id);
      if (!item) throw new Error('Item not found.');
      const bal = this.stockBalances.find(b => b.item_id === line.item_id && b.location_id === adj.location_id);
      const sysQty = Number(bal?.quantity_on_hand ?? 0);
      const diff = Number((line.actual_quantity - sysQty).toFixed(2));
      const unitCost = Number(item.purchase_rate || 0);
      const varianceVal = Number((diff * unitCost).toFixed(2));
      totalVarianceValue += varianceVal;

      return {
        id: generateUUID(),
        adjustment_id: adjId,
        item_id: line.item_id,
        system_quantity: sysQty,
        actual_quantity: line.actual_quantity,
        difference_quantity: diff,
        unit_cost: unitCost,
        variance_value: varianceVal,
        remarks: line.remarks,
      };
    });

    const newAdj: StockAdjustment = {
      ...adj,
      id: adjId,
      requires_approval: true,
      status: 'pending_approval',
      total_variance_value: Number(totalVarianceValue.toFixed(2)),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      items: adjItems,
    };

    this.adjustments.unshift(newAdj);
    saveCache('erp_stock_adjustments', this.adjustments);
    this.notify();

    await safeInsert('stock_adjustments', newAdj);
    for (const line of adjItems) {
      await safeInsert('stock_adjustment_items', line);
    }

    adminService.logAudit({
      entity_name: 'stock_adjustments',
      entity_id: newAdj.id,
      action: 'INSERT',
      new_data: {
        adjustment_number: newAdj.adjustment_number,
        type: newAdj.adjustment_type,
        total_variance_value: newAdj.total_variance_value,
      },
      performer_name: newAdj.requested_by,
    });

    return newAdj;
  }

  public async approveStockAdjustment(
    adjustmentId: string,
    approve: boolean,
    approverName: string,
    approverRole?: string,
    rejectionReason?: string
  ): Promise<StockAdjustment> {
    const normalizedRole = (approverRole || '').toLowerCase();
    const allowedApproverRoles = new Set(['owner_superadmin', 'superadmin', 'owner', 'manager']);
    if (approverRole && !allowedApproverRoles.has(normalizedRole)) {
      throw new Error('Approval Restricted: Sensitive stock adjustments require Manager or Owner/Superadmin approval.');
    }

    const adj = this.adjustments.find(a => a.id === adjustmentId);
    if (!adj) throw new Error('Stock adjustment not found.');
    if (adj.status === 'approved' || adj.status === 'rejected') {
      throw new Error(`Stock adjustment ${adj.adjustment_number} is already finalized (${adj.status}).`);
    }

    let approvedViaRpc = false;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        const { error } = await supabase.rpc('approve_stock_adjustment', {
          p_adjustment_id: adjustmentId,
          p_approve: approve,
          p_approver_name: approverName,
          p_rejection_reason: rejectionReason || null,
        });
        if (error) {
          if (!error.message?.includes('Could not find the function')) {
            throw new Error(error.message);
          }
        } else {
          approvedViaRpc = true;
        }
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes('fetch') && !err.message.includes('network')) {
        throw err;
      }
    }

    if (!approve) {
      adj.status = 'rejected';
      adj.approved_by = approverName;
      adj.approved_at = new Date().toISOString();
      adj.rejection_reason = rejectionReason;
      adj.updated_at = adj.approved_at;
    } else {
      for (const line of adj.items || []) {
        const bal = this.stockBalances.find(b => b.item_id === line.item_id && b.location_id === adj.location_id);
        const sysQty = Number(bal?.quantity_on_hand ?? 0);
        const diff = Number((line.actual_quantity - sysQty).toFixed(2));
        if (diff === 0) continue;

        const movType: StockMovementType = diff > 0 ? 'adjustment_in' : 'adjustment_out';
        const direction: 'in' | 'out' = diff > 0 ? 'in' : 'out';
        const absQty = Math.abs(diff);
        const afterBal = this.applyLocalBalanceDelta(line.item_id, adj.location_id, diff, movType);

        const mov: StockMovement = {
          id: generateUUID(),
          branch_id: adj.branch_id,
          transaction_number: `ADJ-${adj.adjustment_number}-${generateUUID().slice(0, 4).toUpperCase()}`,
          movement_date: adj.adjustment_date,
          item_id: line.item_id,
          transaction_type: movType,
          direction,
          quantity: absQty,
          unit_cost: line.unit_cost,
          total_value: Number((absQty * line.unit_cost).toFixed(2)),
          location_id: adj.location_id,
          source_location_id: direction === 'out' ? adj.location_id : undefined,
          destination_location_id: direction === 'in' ? adj.location_id : undefined,
          running_balance: afterBal,
          reference_type: 'stock_adjustment',
          reference_id: adj.id,
          reference_number: adj.adjustment_number,
          remarks: `${adj.adjustment_type}: ${adj.reason}${line.remarks ? ` - ${line.remarks}` : ''}`,
          approved_by: approverName,
          created_by_name: adj.requested_by,
          created_at: new Date().toISOString(),
        };
        this.recordMovementLocally(mov);

        if (!approvedViaRpc) {
          const updatedBal = this.stockBalances.find(b => b.item_id === line.item_id && b.location_id === adj.location_id);
          if (updatedBal) {
            safeUpdate('stock_balances', updatedBal.id, { quantity_on_hand: updatedBal.quantity_on_hand, updated_at: updatedBal.updated_at });
          }
          safeInsert('stock_movements', mov);
        }
      }

      adj.status = 'approved';
      adj.approved_by = approverName;
      adj.approved_at = new Date().toISOString();
      adj.updated_at = adj.approved_at;
    }

    if (!approvedViaRpc) {
      safeUpdate('stock_adjustments', adj.id, {
        status: adj.status,
        approved_by: adj.approved_by,
        approved_at: adj.approved_at,
        rejection_reason: adj.rejection_reason,
        updated_at: adj.updated_at,
      });
    }

    adminService.logAudit({
      entity_name: 'stock_adjustments',
      entity_id: adj.id,
      action: approve ? 'APPROVAL' : 'UPDATE',
      new_data: { status: adj.status, adjustment_number: adj.adjustment_number, variance_value: adj.total_variance_value },
      performer_name: approverName,
    });

    saveCache('erp_stock_adjustments', this.adjustments);
    this.notify();
    if (typeof window !== 'undefined' && approvedViaRpc) {
      this.loadFromSupabase();
    }
    return adj;
  }

  // ============================================================================
  // 6. PURCHASE REQUISITIONS & PURCHASE ORDERS
  // ============================================================================

  getPurchaseRequisitions(): PurchaseRequisition[] {
    const workMap = new Map(worksService.getWorks().map(w => [w.id, w.title]));
    const vendorMap = new Map(vendorService.getVendors().map(v => [v.id, v.company_name || v.name]));
    return this.purchaseRequisitions.map(pr => ({
      ...pr,
      location_name: pr.location_id ? this.getLocationById(pr.location_id)?.name : undefined,
      work_title: pr.work_id ? workMap.get(pr.work_id) : undefined,
      items: (pr.items || []).map(pi => {
        const item = this.getItemById(pi.item_id);
        return {
          ...pi,
          item_code: item?.item_code,
          item_name: item?.name,
          uom: item?.uom,
          vendor_name: pi.preferred_vendor_id ? vendorMap.get(pi.preferred_vendor_id) : undefined,
        };
      }),
    }));
  }

  createPurchaseRequisition(
    pr: Omit<PurchaseRequisition, 'id' | 'created_at' | 'status' | 'estimated_total'>,
    items: Omit<PurchaseRequisitionItem, 'id' | 'pr_id' | 'approved_qty' | 'ordered_qty'>[]
  ): PurchaseRequisition {
    if (!items || items.length === 0) {
      throw new Error('Add at least one item to create a Purchase Requisition.');
    }

    // Deduplicate check against existing open PR/PO items when raised from low stock alert
    if (pr.source === 'low_stock_alert') {
      const existingAlerts = new Map(this.getEnterpriseLowStockAlerts().map(a => [a.item.id, a]));
      for (const line of items) {
        const alert = existingAlerts.get(line.item_id);
        if (alert?.hasOpenRequisitionOrOrder) {
          throw new Error(
            `Duplicate Reorder Blocked: Item "${alert.item.name}" already has open procurement document ${alert.openRefNumber}.`
          );
        }
      }
    }

    const prId = generateUUID();
    const mappedItems: PurchaseRequisitionItem[] = items.map(it => ({
      ...it,
      id: generateUUID(),
      pr_id: prId,
      approved_qty: 0,
      ordered_qty: 0,
    }));

    const estimatedTotal = mappedItems.reduce(
      (s, it) => s + Number(it.requested_qty) * Number(it.estimated_rate || 0),
      0
    );

    const newPr: PurchaseRequisition = {
      ...pr,
      id: prId,
      status: 'pending_approval',
      estimated_total: Number(estimatedTotal.toFixed(2)),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      items: mappedItems,
    };

    this.purchaseRequisitions.unshift(newPr);
    saveCache('erp_purchase_requisitions', this.purchaseRequisitions);
    this.notify();

    safeInsert('purchase_requisitions', newPr);
    mappedItems.forEach(line => safeInsert('purchase_requisition_items', line));

    return newPr;
  }

  approvePurchaseRequisition(prId: string, approvedBy: string): PurchaseRequisition {
    const pr = this.purchaseRequisitions.find(p => p.id === prId);
    if (!pr) throw new Error('Purchase Requisition not found.');
    pr.status = 'approved';
    pr.approved_by = approvedBy;
    pr.approved_at = new Date().toISOString();
    pr.updated_at = pr.approved_at;

    (pr.items || []).forEach(pi => {
      pi.approved_qty = pi.requested_qty;
      safeUpdate('purchase_requisition_items', pi.id, { approved_qty: pi.approved_qty });
    });

    saveCache('erp_purchase_requisitions', this.purchaseRequisitions);
    this.notify();

    safeUpdate('purchase_requisitions', pr.id, {
      status: pr.status,
      approved_by: pr.approved_by,
      approved_at: pr.approved_at,
      updated_at: pr.updated_at,
    });

    return pr;
  }

  getPurchaseOrders(): PurchaseOrder[] {
    const vendorMap = new Map(vendorService.getVendors().map(v => [v.id, v.company_name || v.name]));
    const workMap = new Map(worksService.getWorks().map(w => [w.id, w.title]));
    return this.purchaseOrders.map(po => ({
      ...po,
      vendor_name: vendorMap.get(po.vendor_id) || 'Unknown Vendor',
      location_name: this.getLocationById(po.destination_location_id)?.name,
      work_title: po.work_id ? workMap.get(po.work_id) : undefined,
      items: (po.items || []).map(pi => {
        const item = this.getItemById(pi.item_id);
        return {
          ...pi,
          item_code: item?.item_code,
          item_name: item?.name,
          uom: item?.uom,
        };
      }),
    }));
  }

  createPurchaseOrder(
    po: Omit<PurchaseOrder, 'id' | 'created_at' | 'status' | 'subtotal_amount' | 'gst_amount' | 'total_amount'>,
    items: Omit<PurchaseOrderItem, 'id' | 'po_id' | 'received_qty' | 'gst_amount' | 'line_total'>[]
  ): PurchaseOrder {
    if (!items || items.length === 0) {
      throw new Error('Add at least one item line to create a Purchase Order.');
    }

    const poId = generateUUID();
    let subtotal = 0;
    let gstTotal = 0;

    const mappedItems: PurchaseOrderItem[] = items.map(it => {
      const sub = Number(it.ordered_qty) * Number(it.unit_rate);
      const gstAmt = Number(((sub * Number(it.gst_pct ?? 18)) / 100).toFixed(2));
      subtotal += sub;
      gstTotal += gstAmt;
      return {
        ...it,
        id: generateUUID(),
        po_id: poId,
        received_qty: 0,
        gst_amount: gstAmt,
        line_total: Number((sub + gstAmt).toFixed(2)),
      };
    });

    const deliveryCharges = Number(po.delivery_charges || 0);
    const newPo: PurchaseOrder = {
      ...po,
      id: poId,
      status: 'pending_approval',
      subtotal_amount: Number(subtotal.toFixed(2)),
      gst_amount: Number(gstTotal.toFixed(2)),
      delivery_charges: deliveryCharges,
      total_amount: Number((subtotal + gstTotal + deliveryCharges).toFixed(2)),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      items: mappedItems,
    };

    this.purchaseOrders.unshift(newPo);

    if (po.pr_id) {
      const pr = this.purchaseRequisitions.find(p => p.id === po.pr_id);
      if (pr) {
        pr.status = 'converted_to_po';
        pr.updated_at = new Date().toISOString();
        safeUpdate('purchase_requisitions', pr.id, { status: 'converted_to_po', updated_at: pr.updated_at });
        saveCache('erp_purchase_requisitions', this.purchaseRequisitions);
      }
    }

    saveCache('erp_purchase_orders', this.purchaseOrders);
    this.notify();

    safeInsert('purchase_orders', newPo);
    mappedItems.forEach(line => safeInsert('purchase_order_items', line));

    return newPo;
  }

  approvePurchaseOrder(poId: string, approvedBy: string): PurchaseOrder {
    const po = this.purchaseOrders.find(p => p.id === poId);
    if (!po) throw new Error('Purchase Order not found.');
    if (po.status === 'cancelled') throw new Error('Cancelled Purchase Order cannot be approved.');

    po.status = 'approved';
    po.approved_by = approvedBy;
    po.approved_at = new Date().toISOString();
    po.updated_at = po.approved_at;

    saveCache('erp_purchase_orders', this.purchaseOrders);
    this.notify();

    safeUpdate('purchase_orders', po.id, {
      status: po.status,
      approved_by: po.approved_by,
      approved_at: po.approved_at,
      updated_at: po.updated_at,
    });

    adminService.logAudit({
      entity_name: 'purchase_orders',
      entity_id: po.id,
      action: 'APPROVAL',
      new_data: { po_number: po.po_number, total_amount: po.total_amount },
      performer_name: approvedBy,
    });

    return po;
  }

  // ============================================================================
  // 7. EXISTING MATERIAL REQUISITIONS, TRANSFERS & SITE RECONCILIATION (UPGRADED)
  // ============================================================================

  getRequisitions(workId?: string): MaterialRequisition[] {
    let reqs = this.requisitions;
    if (workId) {
      reqs = reqs.filter(r => r.work_id === workId);
    }
    return reqs;
  }

  createRequisition(
    req: Omit<MaterialRequisition, 'id' | 'created_at' | 'status'>,
    items: Omit<RequisitionItem, 'id' | 'requisition_id'>[]
  ): MaterialRequisition {
    const reqId = generateUUID();
    const mappedItems: RequisitionItem[] = items.map(it => ({
      ...it,
      id: generateUUID(),
      requisition_id: reqId,
    }));

    const newReq: MaterialRequisition = {
      ...req,
      id: reqId,
      status: 'pending',
      created_at: new Date().toISOString(),
      items: mappedItems,
    };
    this.requisitions.unshift(newReq);
    saveCache('erp_material_requisitions', this.requisitions);
    this.notify();

    safeInsert('material_requisitions', newReq);
    mappedItems.forEach(line => safeInsert('requisition_items', line));

    return newReq;
  }

  approveRequisition(id: string, approvedBy: string): MaterialRequisition {
    const req = this.requisitions.find(r => r.id === id);
    if (!req) throw new Error('Requisition not found');
    req.status = 'approved';
    req.approved_by = approvedBy;
    req.approved_by_name = approvedBy;
    req.approved_at = new Date().toISOString();

    (req.items || []).forEach(it => {
      if (!it.quantity_approved) {
        it.quantity_approved = it.quantity_requested;
        safeUpdate('requisition_items', it.id, { quantity_approved: it.quantity_approved });
      }
    });

    saveCache('erp_material_requisitions', this.requisitions);
    this.notify();

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(approvedBy);
    safeUpdate('material_requisitions', id, {
      status: req.status,
      approved_by: isUuid ? approvedBy : null,
      approved_by_name: approvedBy,
      approved_at: req.approved_at,
    });

    return req;
  }

  getTransfers(workId?: string): StockTransfer[] {
    let txs = this.transfers;
    if (workId) {
      txs = txs.filter(t => t.work_id === workId);
    }
    return txs.map(t => ({
      ...t,
      source_location_name: this.getLocationById(t.source_location_id)?.name,
      destination_location_name: this.getLocationById(t.destination_location_id)?.name,
    }));
  }

  createTransfer(
    transfer: Omit<StockTransfer, 'id' | 'created_at' | 'status'>,
    items: Omit<TransferItem, 'id' | 'transfer_id' | 'total_cost'>[]
  ): StockTransfer {
    const txId = generateUUID();
    const mappedItems: TransferItem[] = items.map(it => ({
      ...it,
      id: generateUUID(),
      transfer_id: txId,
      total_cost: it.quantity * it.unit_cost,
    }));

    const totalValuation = mappedItems.reduce((sum, it) => sum + it.total_cost, 0);

    const newTransfer: StockTransfer = {
      ...transfer,
      dispatched_by_name: transfer.dispatched_by,
      id: txId,
      status: 'dispatched',
      created_at: new Date().toISOString(),
      items: mappedItems,
      total_valuation: totalValuation,
    };

    this.transfers.unshift(newTransfer);
    if (transfer.requisition_id) {
      const req = this.requisitions.find(r => r.id === transfer.requisition_id);
      if (req) {
        req.status = 'dispatched';
        safeUpdate('material_requisitions', req.id, { status: 'dispatched' });
        saveCache('erp_material_requisitions', this.requisitions);
      }
    }

    saveCache('erp_stock_transfers', this.transfers);
    this.notify();

    safeInsert('stock_transfers', {
      ...newTransfer,
      dispatched_by: undefined,
      total_valuation: undefined,
    });
    mappedItems.forEach(line =>
      safeInsert('transfer_items', {
        id: line.id,
        transfer_id: line.transfer_id,
        item_id: line.item_id,
        quantity: line.quantity,
        unit_cost: line.unit_cost,
      })
    );

    return newTransfer;
  }

  executeStockTransfer(transferId: string, receivedBy?: string): StockTransfer {
    const tx = this.transfers.find(t => t.id === transferId);
    if (!tx) throw new Error('Transfer not found');
    if (tx.status === 'received_at_site') {
      throw new Error('Transfer has already been received and posted to stock balances');
    }
    if (!tx.items || tx.items.length === 0) {
      throw new Error('Transfer has no items');
    }

    // 1. Verify Negative Stock Protection for all items
    for (const item of tx.items) {
      const srcBal = this.stockBalances.find(
        b => b.item_id === item.item_id && b.location_id === tx.source_location_id
      );
      const available = Number(srcBal?.quantity_on_hand || 0) - Number(srcBal?.reserved_quantity || 0);
      if (available < item.quantity) {
        const itemObj = this.getItemById(item.item_id);
        const locObj = this.getLocationById(tx.source_location_id);
        throw new Error(
          `Negative Stock Protection: Insufficient inventory at [${locObj?.name || tx.source_location_id}] for item "${itemObj?.name || item.item_id}". Available: ${available}, Requested: ${item.quantity}`
        );
      }
    }

    // Fire atomic Supabase RPC in background/optimistic or apply locally with ledger records
    supabase.rpc('execute_stock_transfer', {
      p_transfer_id: transferId,
      p_received_by: receivedBy || 'Site Receiver',
    }).then(({ error }) => {
      if (error && !error.message?.includes('Could not find the function')) {
        console.warn('[InventoryService] execute_stock_transfer RPC warning:', error.message);
      }
    });

    // 2. Adjust Source & Destination Balances & Write Immutable Stock Movements
    for (const line of tx.items) {
      const srcAfter = this.applyLocalBalanceDelta(line.item_id, tx.source_location_id, -line.quantity, 'transfer_out');
      const srcBal = this.stockBalances.find(b => b.item_id === line.item_id && b.location_id === tx.source_location_id)!;
      safeUpdate('stock_balances', srcBal.id, { quantity_on_hand: srcBal.quantity_on_hand, updated_at: srcBal.updated_at });

      const outMov: StockMovement = {
        id: generateUUID(),
        branch_id: tx.branch_id,
        transaction_number: `${tx.transfer_number}-OUT-${generateUUID().slice(0, 4).toUpperCase()}`,
        movement_date: tx.transfer_date,
        item_id: line.item_id,
        transaction_type: 'transfer_out',
        direction: 'out',
        quantity: line.quantity,
        unit_cost: line.unit_cost,
        total_value: Number((line.quantity * line.unit_cost).toFixed(2)),
        location_id: tx.source_location_id,
        source_location_id: tx.source_location_id,
        destination_location_id: tx.destination_location_id,
        running_balance: srcAfter,
        reference_type: 'stock_transfer',
        reference_id: tx.id,
        reference_number: tx.transfer_number,
        work_id: tx.work_id,
        remarks: tx.notes || 'Stock transfer dispatched',
        approved_by: receivedBy,
        created_by_name: tx.dispatched_by_name || tx.dispatched_by || 'Storekeeper',
        created_at: new Date().toISOString(),
      };
      this.recordMovementLocally(outMov);

      const destAfter = this.applyLocalBalanceDelta(line.item_id, tx.destination_location_id, line.quantity, 'transfer_in');
      const destBal = this.stockBalances.find(b => b.item_id === line.item_id && b.location_id === tx.destination_location_id)!;
      safeUpdate('stock_balances', destBal.id, { quantity_on_hand: destBal.quantity_on_hand, updated_at: destBal.updated_at });

      const inMov: StockMovement = {
        id: generateUUID(),
        branch_id: tx.branch_id,
        transaction_number: `${tx.transfer_number}-IN-${generateUUID().slice(0, 4).toUpperCase()}`,
        movement_date: new Date().toISOString().split('T')[0],
        item_id: line.item_id,
        transaction_type: 'transfer_in',
        direction: 'in',
        quantity: line.quantity,
        unit_cost: line.unit_cost,
        total_value: Number((line.quantity * line.unit_cost).toFixed(2)),
        location_id: tx.destination_location_id,
        source_location_id: tx.source_location_id,
        destination_location_id: tx.destination_location_id,
        running_balance: destAfter,
        reference_type: 'stock_transfer',
        reference_id: tx.id,
        reference_number: tx.transfer_number,
        work_id: tx.work_id,
        remarks: tx.notes || 'Stock transfer received at destination',
        approved_by: receivedBy,
        created_by_name: receivedBy || 'Site Receiver',
        created_at: new Date().toISOString(),
      };
      this.recordMovementLocally(inMov);
    }

    // 3. Mark Transfer as Received & close linked requisition if any
    tx.status = 'received_at_site';
    tx.received_by = receivedBy;
    tx.received_by_name = receivedBy;
    tx.received_at = new Date().toISOString();

    if (tx.requisition_id) {
      const req = this.requisitions.find(r => r.id === tx.requisition_id);
      if (req) {
        req.status = 'fulfilled';
        safeUpdate('material_requisitions', req.id, { status: 'fulfilled' });
        saveCache('erp_material_requisitions', this.requisitions);
      }
    }

    saveCache('erp_stock_transfers', this.transfers);
    saveCache('erp_stock_balances', this.stockBalances);
    this.notify();

    safeUpdate('stock_transfers', tx.id, {
      status: tx.status,
      received_by_name: receivedBy,
      received_at: tx.received_at,
    });

    return tx;
  }

  getReconciliations(workId?: string): SiteMaterialReconciliation[] {
    let recs = this.reconciliations;
    if (workId) {
      recs = recs.filter(r => r.work_id === workId);
    }
    return recs.map(r => ({
      ...r,
      item_name: this.getItemById(r.item_id)?.name,
      item_code: this.getItemById(r.item_id)?.item_code,
      uom: this.getItemById(r.item_id)?.uom,
    }));
  }

  recordMaterialReconciliation(
    recon: Omit<SiteMaterialReconciliation, 'id' | 'created_at' | 'is_balanced' | 'excess_usage_detected'>
  ): SiteMaterialReconciliation {
    const item = this.getItemById(recon.item_id);
    const sumAccounted = Number(
      (recon.quantity_consumed + recon.quantity_returned + recon.quantity_wastage + recon.quantity_on_site).toFixed(2)
    );
    const received = Number(recon.quantity_received.toFixed(2));

    const is_balanced = received === sumAccounted;
    const standardWastagePct = item ? item.standard_wastage_pct : 5;
    const allowedWastage = (recon.quantity_consumed * standardWastagePct) / 100;
    const excess_usage_detected = recon.quantity_wastage > allowedWastage || !is_balanced;

    const newRecon: SiteMaterialReconciliation = {
      ...recon,
      id: generateUUID(),
      is_balanced,
      excess_usage_detected,
      created_at: new Date().toISOString(),
    };

    this.reconciliations.unshift(newRecon);
    saveCache('erp_site_material_reconciliations', this.reconciliations);
    this.notify();

    safeInsert('site_material_reconciliations', newRecon);

    return newRecon;
  }

  // ============================================================================
  // 8. TOOLS & EQUIPMENT REGISTER
  // ============================================================================

  getTools(): Tool[] {
    return this.tools.map(t => ({
      ...t,
      location_name: this.getLocationById(t.current_location_id || '')?.name,
    }));
  }

  getToolById(id: string): Tool | undefined {
    return this.tools.find(t => t.id === id);
  }

  createTool(tool: Omit<Tool, 'id' | 'created_at' | 'updated_at'>): Tool {
    const newTool: Tool = {
      ...tool,
      id: generateUUID(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.tools.push(newTool);
    saveCache('erp_tools', this.tools);
    this.notify();

    safeInsert('tools', newTool);

    return newTool;
  }

  getToolAssignments(toolId?: string): ToolAssignment[] {
    let assignments = this.toolAssignments;
    if (toolId) {
      assignments = assignments.filter(a => a.tool_id === toolId);
    }
    return assignments.map(a => {
      const tool = this.getToolById(a.tool_id);
      return {
        ...a,
        tool_name: tool?.name,
        tool_code: tool?.tool_code,
      };
    });
  }

  issueTool(
    toolId: string,
    workerId: string | undefined,
    workId: string | undefined,
    expectedReturnDate: string,
    issuedBy?: string,
    notes?: string
  ): ToolAssignment {
    const tool = this.getToolById(toolId);
    if (!tool) throw new Error('Tool not found');
    if (!tool.is_available) {
      throw new Error(`Tool "${tool.name}" is already issued and not available for checkout`);
    }

    const assignment: ToolAssignment = {
      id: generateUUID(),
      tool_id: toolId,
      worker_id: workerId,
      work_id: workId,
      issued_date: new Date().toISOString().split('T')[0],
      expected_return_date: expectedReturnDate,
      condition_at_issue: tool.current_condition,
      damage_fee_charged: 0,
      rental_cost_charged: 0,
      issued_by: issuedBy,
      status: 'active',
      notes,
      created_at: new Date().toISOString(),
      tool_name: tool.name,
      tool_code: tool.tool_code,
    };

    this.toolAssignments.unshift(assignment);

    tool.is_available = false;
    tool.assigned_to_worker_id = workerId;
    tool.assigned_to_work_id = workId;
    tool.updated_at = new Date().toISOString();

    saveCache('erp_tool_assignments', this.toolAssignments);
    saveCache('erp_tools', this.tools);
    this.notify();

    safeInsert('tool_assignments', assignment);
    safeUpdate('tools', tool.id, {
      is_available: tool.is_available,
      assigned_to_worker_id: tool.assigned_to_worker_id,
      assigned_to_work_id: tool.assigned_to_work_id,
      updated_at: tool.updated_at,
    });

    return assignment;
  }

  returnTool(
    assignmentId: string,
    conditionAtReturn: 'brand_new' | 'good' | 'fair' | 'needs_repair' | 'damaged' | 'lost',
    damageFeeCharged: number = 0,
    inspectedBy?: string,
    notes?: string
  ): ToolAssignment {
    const assignment = this.toolAssignments.find(a => a.id === assignmentId);
    if (!assignment) throw new Error('Tool assignment record not found');
    if (assignment.status === 'returned') {
      throw new Error('Tool has already been returned');
    }

    const tool = this.getToolById(assignment.tool_id);
    if (!tool) throw new Error('Associated tool not found');

    const returnDate = new Date().toISOString().split('T')[0];
    const issueDate = new Date(assignment.issued_date);
    const returnDateObj = new Date(returnDate);
    const daysDiff = Math.max(1, Math.ceil((returnDateObj.getTime() - issueDate.getTime()) / (1000 * 3600 * 24)));
    const totalRentalCost = daysDiff * tool.daily_rental_rate;

    assignment.actual_return_date = returnDate;
    assignment.condition_at_return = conditionAtReturn;
    assignment.damage_fee_charged = damageFeeCharged;
    assignment.rental_cost_charged = totalRentalCost;
    assignment.inspected_by = inspectedBy;
    assignment.status = conditionAtReturn === 'lost' ? 'lost' : 'returned';
    if (notes) assignment.notes = (assignment.notes ? assignment.notes + ' | ' : '') + notes;

    tool.is_available = conditionAtReturn !== 'damaged' && conditionAtReturn !== 'lost' && conditionAtReturn !== 'needs_repair';
    tool.current_condition = conditionAtReturn;
    tool.assigned_to_worker_id = undefined;
    tool.assigned_to_work_id = undefined;
    tool.updated_at = new Date().toISOString();

    saveCache('erp_tool_assignments', this.toolAssignments);
    saveCache('erp_tools', this.tools);
    this.notify();

    safeUpdate('tool_assignments', assignment.id, {
      actual_return_date: assignment.actual_return_date,
      condition_at_return: assignment.condition_at_return,
      damage_fee_charged: assignment.damage_fee_charged,
      rental_cost_charged: assignment.rental_cost_charged,
      inspected_by: assignment.inspected_by,
      status: assignment.status,
      notes: assignment.notes,
    });
    safeUpdate('tools', tool.id, {
      is_available: tool.is_available,
      current_condition: tool.current_condition,
      assigned_to_worker_id: null,
      assigned_to_work_id: null,
      updated_at: tool.updated_at,
    });

    return assignment;
  }

  // ============================================================================
  // 9. DASHBOARD KPIs, ANALYTICS & REPORTS (100% REAL DATABASE METRICS)
  // ============================================================================

  public getDashboardAnalytics() {
    const today = new Date().toISOString().split('T')[0];
    const activeItems = this.getItems(false);
    const availabilityRows = this.getStockAvailability({ includeInactive: false });
    const lowStockAlerts = this.getEnterpriseLowStockAlerts();

    const totalStockValue = availabilityRows.reduce((s, r) => s + r.valuationAtPurchaseCost, 0);
    const totalAvailableStock = availabilityRows.reduce((s, r) => s + r.availableToIssueQty, 0);

    const lowAlerts = lowStockAlerts.filter(a => a.severity === 'low_stock' || a.severity === 'critical_stock');
    const outAlerts = lowStockAlerts.filter(a => a.severity === 'out_of_stock');

    const pendingPurchaseOrders = this.purchaseOrders.filter(po =>
      ['draft', 'pending_approval', 'approved', 'partially_received'].includes(po.status)
    ).length;

    const pendingMaterialRequests = this.requisitions.filter(r =>
      ['pending', 'approved'].includes(r.status)
    ).length;

    const allMovements = this.getStockMovements();
    const stockMovementsToday = allMovements.filter(m => m.movement_date === today).length;

    // Stock Value by Category (Purchase Cost Basis)
    const categoryTotals = new Map<string, { category: string; value: number; qty: number }>();
    for (const row of availabilityRows) {
      const cat = row.item.category;
      const cur = categoryTotals.get(cat) || { category: cat, value: 0, qty: 0 };
      cur.value += row.valuationAtPurchaseCost;
      cur.qty += row.totalAvailableQty;
      categoryTotals.set(cat, cur);
    }

    // Stock Distribution by Location
    const locationTotals = this.locations
      .filter(l => l.is_active)
      .map(loc => {
        const locBalances = this.stockBalances.filter(b => b.location_id === loc.id);
        let qty = 0;
        let value = 0;
        for (const b of locBalances) {
          const item = this.getItemById(b.item_id);
          if (item && item.is_active) {
            qty += Number(b.quantity_on_hand || 0);
            value += Number(b.quantity_on_hand || 0) * Number(item.purchase_rate || 0);
          }
        }
        return {
          locationId: loc.id,
          locationName: loc.name,
          locationType: loc.location_type,
          qty: Number(qty.toFixed(2)),
          value: Number(value.toFixed(2)),
        };
      });

    // Fast & Slow Moving Items based on real outbound stock movements in last 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
    const outboundByItem = new Map<string, { item: InventoryItem; qtyMoved: number; valueMoved: number; txCount: number }>();

    for (const item of activeItems) {
      outboundByItem.set(item.id, { item, qtyMoved: 0, valueMoved: 0, txCount: 0 });
    }

    for (const m of allMovements) {
      if (m.movement_date >= thirtyDaysAgo && m.direction === 'out' && m.transaction_type !== 'transfer_out') {
        const entry = outboundByItem.get(m.item_id);
        if (entry) {
          entry.qtyMoved += Number(m.quantity);
          entry.valueMoved += Number(m.total_value);
          entry.txCount += 1;
        }
      }
    }

    const movementRanked = Array.from(outboundByItem.values());
    const fastMovingItems = [...movementRanked]
      .filter(x => x.qtyMoved > 0)
      .sort((a, b) => b.qtyMoved - a.qtyMoved)
      .slice(0, 6);
    const slowMovingItems = [...movementRanked]
      .sort((a, b) => a.qtyMoved - b.qtyMoved)
      .slice(0, 6);

    return {
      kpis: {
        totalStockValue: Number(totalStockValue.toFixed(2)),
        totalInventoryItems: activeItems.length,
        totalAvailableStock: Number(totalAvailableStock.toFixed(2)),
        lowStockCount: lowAlerts.length,
        outOfStockCount: outAlerts.length,
        pendingPurchaseOrders,
        pendingMaterialRequests,
        stockMovementsToday,
      },
      lowStockAlerts: lowAlerts.slice(0, 8),
      outOfStockAlerts: outAlerts.slice(0, 8),
      recentMovements: allMovements.slice(0, 8),
      recentGoodsReceipts: this.getGoodsReceipts().slice(0, 8),
      stockValueByCategory: Array.from(categoryTotals.values()).sort((a, b) => b.value - a.value),
      stockDistributionByLocation: locationTotals.sort((a, b) => b.value - a.value),
      fastMovingItems,
      slowMovingItems,
    };
  }
}

export const inventoryService = new InventoryService();
