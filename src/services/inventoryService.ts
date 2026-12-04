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
} from '../types/inventory';
import { generateUUID } from '../utils/uuid';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
} from './persistenceHelper';

class InventoryService extends BaseStore {
  private locations: StockLocation[] = [];
  private items: InventoryItem[] = [];
  private stockBalances: StockBalance[] = [];
  private requisitions: MaterialRequisition[] = [];
  private transfers: StockTransfer[] = [];
  private reconciliations: SiteMaterialReconciliation[] = [];
  private tools: Tool[] = [];
  private toolAssignments: ToolAssignment[] = [];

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
      remoteTransfers,
      remoteReconciliations,
      remoteTools,
      remoteAssignments,
    ] = await Promise.all([
      safeFetch<StockLocation>('stock_locations'),
      safeFetch<InventoryItem>('inventory_items'),
      safeFetch<StockBalance>('stock_balances'),
      safeFetch<MaterialRequisition>('material_requisitions'),
      safeFetch<StockTransfer>('stock_transfers'),
      safeFetch<SiteMaterialReconciliation>('site_material_reconciliations'),
      safeFetch<Tool>('tools'),
      safeFetch<ToolAssignment>('tool_assignments'),
    ]);

    let changed = false;
    if (remoteLocations) {
      this.locations = remoteLocations;
      saveCache('erp_stock_locations', this.locations);
      changed = true;
    }
    if (remoteItems) {
      this.items = remoteItems;
      saveCache('erp_inventory_items', this.items);
      changed = true;
    }
    if (remoteBalances) {
      this.stockBalances = remoteBalances;
      saveCache('erp_stock_balances', this.stockBalances);
      changed = true;
    }
    if (remoteRequisitions) {
      this.requisitions = remoteRequisitions;
      saveCache('erp_material_requisitions', this.requisitions);
      changed = true;
    }
    if (remoteTransfers) {
      this.transfers = remoteTransfers;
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

    if (changed) {
      this.notify();
    }
  }

  // ============================================================================
  // 1. LOCATIONS & ITEMS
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

  getItems(): InventoryItem[] {
    return [...this.items];
  }

  getItemById(id: string): InventoryItem | undefined {
    return this.items.find(i => i.id === id);
  }

  createItem(item: Omit<InventoryItem, 'id' | 'created_at' | 'updated_at'>): InventoryItem {
    const newItem: InventoryItem = {
      ...item,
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

  // ============================================================================
  // 2. STOCK BALANCES & LOW STOCK ALERTS
  // ============================================================================

  getStockBalances(locationId?: string): StockBalance[] {
    let balances = this.stockBalances;
    if (locationId) {
      balances = balances.filter(b => b.location_id === locationId);
    }
    return balances.map(b => ({
      ...b,
      item: this.getItemById(b.item_id),
      location: this.getLocationById(b.location_id),
    }));
  }

  updateStockBalance(itemId: string, locationId: string, quantity: number, minReorderLevel?: number): StockBalance {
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
        min_reorder_level: minReorderLevel !== undefined ? minReorderLevel : 10,
        updated_at: new Date().toISOString(),
      };
      this.stockBalances.push(bal);
      safeInsert('stock_balances', bal);
    }

    saveCache('erp_stock_balances', this.stockBalances);
    this.notify();

    return {
      ...bal,
      item: this.getItemById(bal.item_id),
      location: this.getLocationById(bal.location_id),
    };
  }

  getLowStockItems(): { balance: StockBalance; item: InventoryItem; location: StockLocation }[] {
    const results: { balance: StockBalance; item: InventoryItem; location: StockLocation }[] = [];
    for (const bal of this.stockBalances) {
      if (bal.quantity_on_hand <= bal.min_reorder_level) {
        const item = this.getItemById(bal.item_id);
        const loc = this.getLocationById(bal.location_id);
        if (item && loc) {
          results.push({ balance: bal, item, location: loc });
        }
      }
    }
    return results;
  }

  getInventoryValuation(): { totalItems: number; totalQuantity: number; totalValuation: number } {
    let totalQuantity = 0;
    let totalValuation = 0;
    for (const bal of this.stockBalances) {
      const item = this.getItemById(bal.item_id);
      if (item) {
        totalQuantity += bal.quantity_on_hand;
        totalValuation += bal.quantity_on_hand * item.purchase_rate;
      }
    }
    return {
      totalItems: this.items.length,
      totalQuantity,
      totalValuation,
    };
  }

  // ============================================================================
  // 3. MATERIAL REQUISITIONS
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
    const newReq: MaterialRequisition = {
      ...req,
      id: reqId,
      status: 'pending',
      created_at: new Date().toISOString(),
      items: items.map((it) => ({
        ...it,
        id: generateUUID(),
        requisition_id: reqId,
      })),
    };
    this.requisitions.unshift(newReq);
    saveCache('erp_material_requisitions', this.requisitions);
    this.notify();

    safeInsert('material_requisitions', newReq);

    return newReq;
  }

  approveRequisition(id: string, approvedBy: string): MaterialRequisition {
    const req = this.requisitions.find(r => r.id === id);
    if (!req) throw new Error('Requisition not found');
    req.status = 'approved';
    req.approved_by = approvedBy;
    req.approved_at = new Date().toISOString();

    saveCache('erp_material_requisitions', this.requisitions);
    this.notify();

    safeUpdate('material_requisitions', id, {
      status: req.status,
      approved_by: req.approved_by,
      approved_at: req.approved_at,
    });

    return req;
  }

  // ============================================================================
  // 4. STOCK TRANSFERS & NEGATIVE STOCK ENFORCEMENT
  // ============================================================================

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
    const mappedItems: TransferItem[] = items.map((it) => ({
      ...it,
      id: generateUUID(),
      transfer_id: txId,
      total_cost: it.quantity * it.unit_cost,
    }));

    const totalValuation = mappedItems.reduce((sum, it) => sum + it.total_cost, 0);

    const newTransfer: StockTransfer = {
      ...transfer,
      id: txId,
      status: 'dispatched',
      created_at: new Date().toISOString(),
      items: mappedItems,
      total_valuation: totalValuation,
    };

    this.transfers.unshift(newTransfer);
    saveCache('erp_stock_transfers', this.transfers);
    this.notify();

    safeInsert('stock_transfers', newTransfer);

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
      const available = srcBal ? srcBal.quantity_on_hand : 0;
      if (available < item.quantity) {
        const itemObj = this.getItemById(item.item_id);
        const locObj = this.getLocationById(tx.source_location_id);
        throw new Error(
          `Negative Stock Protection: Insufficient inventory at [${locObj?.name || tx.source_location_id}] for item "${itemObj?.name || item.item_id}". Available: ${available}, Requested: ${item.quantity}`
        );
      }
    }

    // 2. Adjust Source & Destination Balances
    for (const item of tx.items) {
      const srcBal = this.stockBalances.find(
        b => b.item_id === item.item_id && b.location_id === tx.source_location_id
      )!;
      srcBal.quantity_on_hand -= item.quantity;
      srcBal.updated_at = new Date().toISOString();
      safeUpdate('stock_balances', srcBal.id, {
        quantity_on_hand: srcBal.quantity_on_hand,
        updated_at: srcBal.updated_at,
      });

      let destBal = this.stockBalances.find(
        b => b.item_id === item.item_id && b.location_id === tx.destination_location_id
      );
      if (destBal) {
        destBal.quantity_on_hand += item.quantity;
        destBal.updated_at = new Date().toISOString();
        safeUpdate('stock_balances', destBal.id, {
          quantity_on_hand: destBal.quantity_on_hand,
          updated_at: destBal.updated_at,
        });
      } else {
        destBal = {
          id: generateUUID(),
          item_id: item.item_id,
          location_id: tx.destination_location_id,
          quantity_on_hand: item.quantity,
          min_reorder_level: 10,
          updated_at: new Date().toISOString(),
        };
        this.stockBalances.push(destBal);
        safeInsert('stock_balances', destBal);
      }
    }

    // 3. Mark Transfer as Received
    tx.status = 'received_at_site';
    tx.received_by = receivedBy;
    tx.received_at = new Date().toISOString();

    saveCache('erp_stock_transfers', this.transfers);
    saveCache('erp_stock_balances', this.stockBalances);
    this.notify();

    safeUpdate('stock_transfers', tx.id, {
      status: tx.status,
      received_by: tx.received_by,
      received_at: tx.received_at,
    });

    return tx;
  }

  // ============================================================================
  // 5. SITE MATERIAL RECONCILIATION
  // ============================================================================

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
  // 6. TOOLS & EQUIPMENT REGISTER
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

    // Update tool availability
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

    // Restore Tool status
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
}

export const inventoryService = new InventoryService();
