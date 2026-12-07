import { ItemCategory, LocationType, StockAlertSeverity, StockMovementType, StockAdjustmentType } from '../../../types/inventory';

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  pipes_fittings: 'Pipes & Fittings',
  electrical_wiring: 'Electrical & Wiring',
  lumber_wood: 'Lumber & Wood',
  paints_chemicals: 'Paints & Chemicals',
  sanitary_fixtures: 'Sanitary & Fixtures',
  tiles_flooring: 'Tiles & Flooring',
  hardware_fasteners: 'Hardware & Fasteners',
  precious_metals: 'Precious Metals',
  fabrics_trims: 'Fabrics & Trims',
  safety_ppe: 'Safety & PPE',
  consumables: 'Consumables',
};

export const CATEGORY_OPTIONS: { value: ItemCategory; label: string }[] = Object.entries(CATEGORY_LABELS).map(
  ([value, label]) => ({ value: value as ItemCategory, label })
);

export const LOCATION_TYPE_LABELS: Record<LocationType, string> = {
  main_godown: 'Main Godown',
  site_store: 'Site Store',
  workshop: 'Workshop',
  van_stock: 'Van Stock',
  customer_supplied: 'Customer Supplied',
};

export const LOCATION_TYPE_OPTIONS: { value: LocationType; label: string }[] = Object.entries(
  LOCATION_TYPE_LABELS
).map(([value, label]) => ({ value: value as LocationType, label }));

export const STOCK_STATUS_BADGES: Record<
  StockAlertSeverity,
  { label: string; variant: 'success' | 'warning' | 'danger' }
> = {
  in_stock: { label: 'In Stock', variant: 'success' },
  low_stock: { label: 'Low Stock', variant: 'warning' },
  critical_stock: { label: 'Critical Stock', variant: 'danger' },
  out_of_stock: { label: 'Out of Stock', variant: 'danger' },
};

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  opening_stock: 'Opening Stock',
  purchase_receipt: 'Purchase Receipt (GRN)',
  transfer_out: 'Transfer Out',
  transfer_in: 'Transfer In',
  issue_to_site: 'Issue to Site',
  issue_to_workshop: 'Issue to Workshop',
  issue_to_employee: 'Issue to Employee',
  consumption: 'Material Consumption',
  return_to_store: 'Return to Store',
  scrap_wastage: 'Scrap / Wastage',
  adjustment_in: 'Adjustment (+)',
  adjustment_out: 'Adjustment (-)',
};

export const ADJUSTMENT_TYPE_LABELS: Record<StockAdjustmentType, string> = {
  physical_count: 'Physical Stock Count',
  excess: 'Excess Stock',
  shortage: 'Shortage Stock',
  damaged: 'Damaged Stock',
  expired: 'Expired Stock',
  missing: 'Missing Stock',
  correction: 'Correction Entry',
};

export const ADJUSTMENT_TYPE_OPTIONS: { value: StockAdjustmentType; label: string }[] = Object.entries(
  ADJUSTMENT_TYPE_LABELS
).map(([value, label]) => ({ value: value as StockAdjustmentType, label }));

export const formatINR = (amount: number): string =>
  `₹${Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatQty = (qty: number): string =>
  Number(qty || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
