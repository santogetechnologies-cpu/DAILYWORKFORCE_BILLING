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
  uom: string; // 'Nos' | 'Rft' | 'SqFt' | 'Ltr' | 'Kg' | 'Bags' | 'CuM' | 'Grams'
  purchase_rate: number;
  selling_rate: number;
  gst_rate_pct: number;
  hsn_code?: string;
  standard_wastage_pct: number;
  is_billable: boolean;
  has_batch_tracking?: boolean;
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
  status: 'pending' | 'approved' | 'dispatched' | 'fulfilled' | 'rejected';
  notes?: string;
  approved_by?: string;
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
  transfer_date: string;
  transfer_type: 'store_to_site' | 'site_to_site' | 'site_to_store_return';
  vehicle_or_van?: string;
  driver_name?: string;
  status: TransferStatus;
  dispatched_by?: string;
  received_by?: string;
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
