// Universal Work, Site & Workforce ERP - Inventory, Stock Transfers & Tool Types

export type LocationType = 
  | 'main_godown'
  | 'site_store'
  | 'workshop'
  | 'van_stock'
  | 'customer_supplied';

export type ItemCategory = 
  | 'pipes_fittings'
  | 'electrical_wiring'
  | 'lumber_wood'
  | 'paints_chemicals'
  | 'sanitary_fixtures'
  | 'tiles_flooring'
  | 'hardware_fasteners'
  | 'precious_metals'
  | 'fabrics_trims'
  | 'safety_ppe'
  | 'consumables';

export type TransferStatus = 
  | 'draft'
  | 'dispatched'
  | 'received_at_site'
  | 'cancelled';

export type ToolCondition = 
  | 'brand_new'
  | 'good'
  | 'fair'
  | 'needs_repair'
  | 'damaged'
  | 'lost';

export interface StockLocation {
  id: string;
  branch_id?: string;
  location_code: string;
  name: string;
  location_type: LocationType;
  work_id?: string; // Linked project if type === 'site_store'
  address?: string;
  contact_person?: string;
  contact_phone?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryItem {
  id: string;
  branch_id?: string;
  item_code: string;
  name: string;
  category: ItemCategory;
  subcategory?: string;
  description?: string;
  uom: string; // 'Nos' | 'Rft' | 'SqFt' | 'Ltr' | 'Kg' | 'Bags' | 'CuM' | 'Grams'
  purchase_rate: number;
  selling_rate: number;
  gst_rate_pct: number;
  hsn_code?: string;
  standard_wastage_pct: number;
  min_stock_level?: number;
  reorder_quantity?: number;
  preferred_vendor_id?: string;
  is_billable: boolean;
  has_batch_tracking?: boolean;
  expiry_tracking?: boolean;
  primary_vendor_name?: string;
  notes?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StockBalance {
  id: string;
  item_id: string;
  location_id: string;
  quantity_on_hand: number;
  reserved_quantity?: number;
  min_reorder_level: number;
  last_counted_at?: string;
  updated_at: string;
  // Joins
  item?: InventoryItem;
  location?: StockLocation;
}

export interface MaterialRequisition {
  id: string;
  branch_id?: string;
  requisition_number: string;
  work_id: string;
  stage_id?: string;
  request_date: string;
  required_by_date: string;
  urgency: 'low' | 'normal' | 'urgent';
  supervisor_id?: string;
  target_location_id?: string;
  status: 'pending' | 'approved' | 'dispatched' | 'fulfilled' | 'rejected';
  notes?: string;
  approved_by?: string;
  approved_by_name?: string;
  approved_at?: string;
  created_at: string;
  // Joins
  work_name?: string;
  customer_name?: string;
  items?: RequisitionItem[];
}

export interface RequisitionItem {
  id: string;
  requisition_id: string;
  item_id: string;
  quantity_requested: number;
  quantity_approved: number;
  quantity_dispatched: number;
  notes?: string;
  // Joins
  item_name?: string;
  item_code?: string;
  uom?: string;
}

export interface StockTransfer {
  id: string;
  branch_id?: string;
  transfer_number: string;
  source_location_id: string;
  destination_location_id: string;
  work_id?: string;
  requisition_id?: string;
  transfer_date: string;
  transfer_type: 'store_to_site' | 'site_to_site' | 'site_to_store_return';
  vehicle_or_van?: string;
  driver_name?: string;
  status: TransferStatus;
  dispatched_by?: string;
  dispatched_by_name?: string;
  received_by?: string;
  received_by_name?: string;
  received_at?: string;
  notes?: string;
  created_at: string;
  // Joins
  source_location_name?: string;
  destination_location_name?: string;
  work_title?: string;
  items?: TransferItem[];
  total_valuation?: number;
}

export interface TransferItem {
  id: string;
  transfer_id: string;
  item_id: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  // Joins
  item_name?: string;
  item_code?: string;
  uom?: string;
}

export interface SiteMaterialReconciliation {
  id: string;
  work_id: string;
  item_id: string;
  reconciliation_date: string;
  quantity_received: number;
  quantity_consumed: number;
  quantity_returned: number;
  quantity_wastage: number;
  quantity_on_site: number;
  is_balanced: boolean; // quantity_received === quantity_consumed + quantity_returned + quantity_wastage + quantity_on_site
  excess_usage_detected: boolean;
  supervisor_notes?: string;
  created_at: string;
  // Joins
  work_title?: string;
  item_name?: string;
  item_code?: string;
  uom?: string;
}

export interface Tool {
  id: string;
  branch_id?: string;
  tool_code: string;
  name: string;
  category: string;
  serial_number?: string;
  purchase_date?: string;
  purchase_value: number;
  daily_rental_rate: number;
  current_condition: ToolCondition;
  current_location_id?: string;
  assigned_to_worker_id?: string;
  assigned_to_work_id?: string;
  is_available: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
  // Joins
  location_name?: string;
  assigned_worker_name?: string;
  assigned_work_title?: string;
}

export interface ToolAssignment {
  id: string;
  tool_id: string;
  worker_id?: string;
  work_id?: string;
  issued_date: string;
  expected_return_date: string;
  actual_return_date?: string;
  condition_at_issue: ToolCondition;
  condition_at_return?: ToolCondition;
  damage_fee_charged: number;
  rental_cost_charged: number;
  issued_by?: string;
  inspected_by?: string;
  status: 'active' | 'returned' | 'overdue' | 'lost';
  notes?: string;
  created_at: string;
  // Joins
  tool_name?: string;
  tool_code?: string;
  worker_name?: string;
  work_title?: string;
}

// ============================================================================
// ENTERPRISE STOCK MANAGEMENT TYPES
// ============================================================================

export type StockMovementType =
  | 'opening_stock'
  | 'purchase_receipt'
  | 'transfer_out'
  | 'transfer_in'
  | 'issue_to_site'
  | 'issue_to_workshop'
  | 'issue_to_employee'
  | 'consumption'
  | 'return_to_store'
  | 'scrap_wastage'
  | 'adjustment_in'
  | 'adjustment_out';

export type StockAlertSeverity = 'in_stock' | 'low_stock' | 'critical_stock' | 'out_of_stock';

export interface StockMovement {
  id: string;
  branch_id?: string;
  transaction_number: string;
  movement_date: string;
  item_id: string;
  transaction_type: StockMovementType;
  direction: 'in' | 'out';
  quantity: number;
  unit_cost: number;
  total_value: number;
  location_id: string;
  source_location_id?: string;
  destination_location_id?: string;
  running_balance: number;
  reference_type?: string;
  reference_id?: string;
  reference_number?: string;
  work_id?: string;
  employee_id?: string;
  batch_number?: string;
  expiry_date?: string;
  remarks?: string;
  approved_by?: string;
  created_by?: string;
  created_by_name: string;
  idempotency_key?: string;
  created_at: string;
  // Joins
  item_code?: string;
  item_name?: string;
  category?: ItemCategory;
  uom?: string;
  location_name?: string;
  source_location_name?: string;
  destination_location_name?: string;
  work_title?: string;
}

export type StockAdjustmentType =
  | 'physical_count'
  | 'excess'
  | 'shortage'
  | 'damaged'
  | 'expired'
  | 'missing'
  | 'correction';

export type StockAdjustmentStatus = 'draft' | 'pending_approval' | 'approved' | 'rejected';

export interface StockAdjustmentItem {
  id: string;
  adjustment_id: string;
  item_id: string;
  system_quantity: number;
  actual_quantity: number;
  difference_quantity: number;
  unit_cost: number;
  variance_value: number;
  remarks?: string;
  // Joins
  item_code?: string;
  item_name?: string;
  uom?: string;
}

export interface StockAdjustment {
  id: string;
  branch_id?: string;
  adjustment_number: string;
  adjustment_date: string;
  location_id: string;
  adjustment_type: StockAdjustmentType;
  reason: string;
  supporting_evidence?: string;
  requires_approval: boolean;
  status: StockAdjustmentStatus;
  total_variance_value: number;
  requested_by: string;
  requested_by_id?: string;
  approved_by?: string;
  approved_by_id?: string;
  approved_at?: string;
  rejection_reason?: string;
  created_at: string;
  updated_at?: string;
  // Joins
  location_name?: string;
  items?: StockAdjustmentItem[];
}

export interface PurchaseRequisitionItem {
  id: string;
  pr_id: string;
  item_id: string;
  preferred_vendor_id?: string;
  requested_qty: number;
  approved_qty: number;
  ordered_qty: number;
  estimated_rate: number;
  notes?: string;
  // Joins
  item_code?: string;
  item_name?: string;
  uom?: string;
  vendor_name?: string;
}

export interface PurchaseRequisition {
  id: string;
  branch_id?: string;
  pr_number: string;
  requisition_date: string;
  required_by_date?: string;
  location_id?: string;
  work_id?: string;
  priority: 'normal' | 'urgent' | 'critical';
  source: 'manual' | 'low_stock_alert' | 'site_requisition';
  status: 'draft' | 'pending_approval' | 'approved' | 'converted_to_po' | 'rejected' | 'cancelled';
  estimated_total: number;
  requested_by: string;
  approved_by?: string;
  approved_at?: string;
  notes?: string;
  created_at: string;
  updated_at?: string;
  // Joins
  location_name?: string;
  work_title?: string;
  items?: PurchaseRequisitionItem[];
}

export interface PurchaseOrderItem {
  id: string;
  po_id: string;
  item_id: string;
  ordered_qty: number;
  received_qty: number;
  unit_rate: number;
  gst_pct: number;
  gst_amount: number;
  line_total: number;
  // Joins
  item_code?: string;
  item_name?: string;
  uom?: string;
}

export interface PurchaseOrder {
  id: string;
  branch_id?: string;
  po_number: string;
  pr_id?: string;
  vendor_id: string;
  destination_location_id: string;
  work_id?: string;
  order_date: string;
  expected_delivery_date?: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'partially_received' | 'received' | 'cancelled';
  subtotal_amount: number;
  gst_amount: number;
  delivery_charges: number;
  total_amount: number;
  payment_terms?: string;
  notes?: string;
  created_by: string;
  approved_by?: string;
  approved_at?: string;
  created_at: string;
  updated_at?: string;
  // Joins
  vendor_name?: string;
  location_name?: string;
  work_title?: string;
  items?: PurchaseOrderItem[];
}

export interface GoodsReceiptItem {
  id: string;
  grn_id: string;
  po_item_id?: string;
  item_id: string;
  received_qty: number;
  accepted_qty: number;
  rejected_qty: number;
  unit_cost: number;
  gst_pct: number;
  batch_number?: string;
  expiry_date?: string;
  line_total: number;
  // Joins
  item_code?: string;
  item_name?: string;
  uom?: string;
}

export interface GoodsReceipt {
  id: string;
  branch_id?: string;
  grn_number: string;
  receipt_type: 'opening_stock' | 'purchase_receipt' | 'direct_inward';
  received_date: string;
  po_id?: string;
  vendor_id?: string;
  destination_location_id: string;
  supplier_invoice_number?: string;
  supplier_invoice_date?: string;
  supporting_document_ref?: string;
  subtotal_amount: number;
  gst_amount: number;
  total_amount: number;
  status: 'draft' | 'pending_approval' | 'posted' | 'rejected';
  received_by: string;
  approved_by?: string;
  posted_at?: string;
  remarks?: string;
  created_at: string;
  updated_at?: string;
  // Joins
  po_number?: string;
  vendor_name?: string;
  location_name?: string;
  items?: GoodsReceiptItem[];
}

export interface StockAvailabilityRow {
  item: InventoryItem;
  mainGodownQty: number;
  siteStockQty: number;
  workshopQty: number;
  vanStockQty: number;
  customerSuppliedQty: number;
  totalAvailableQty: number;
  reservedQty: number;
  availableToIssueQty: number;
  minStockLevel: number;
  status: StockAlertSeverity;
  valuationAtPurchaseCost: number;
  locationQuantities: Record<string, number>;
}

export interface LowStockAlertRow {
  item: InventoryItem;
  locationId?: string;
  locationName: string;
  currentQty: number;
  reservedQty: number;
  availableQty: number;
  minQuantity: number;
  reorderQuantity: number;
  preferredVendorId?: string;
  preferredSupplierName: string;
  purchaseRate: number;
  estimatedReorderCost: number;
  severity: Exclude<StockAlertSeverity, 'in_stock'>;
  hasOpenRequisitionOrOrder: boolean;
  openRefNumber?: string;
}

