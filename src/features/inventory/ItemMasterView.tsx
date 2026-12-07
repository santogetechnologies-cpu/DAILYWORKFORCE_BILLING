import React, { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  Search,
  Edit3,
  Eye,
  Power,
  CheckCircle2,
  Warehouse,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { inventoryService } from '../../services/inventoryService';
import { vendorService } from '../../services/vendorService';
import { InventoryItem } from '../../types/inventory';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';
import { StockNavTabs } from './components/StockNavTabs';
import { ItemFormModal } from './components/ItemFormModal';
import { CATEGORY_LABELS, CATEGORY_OPTIONS, formatINR, formatQty } from './components/inventoryConstants';

export const ItemMasterView: React.FC = () => {
  const { branchId, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [viewingItem, setViewingItem] = useState<InventoryItem | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = () => {
    setItems(inventoryService.getItems(true));
  };

  useEffect(() => {
    loadData();
    return inventoryService.subscribe(loadData);
  }, []);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const activeBranchId = isSuperAdmin
    ? (branchId && branchId !== 'ALL' ? branchId : undefined)
    : (profile?.branch_id || branchId);

  const vendors = vendorService.getVendors();
  const vendorMap = new Map(vendors.map(v => [v.id, v.company_name || v.name]));
  const availabilityByItemId = new Map(
    inventoryService.getStockAvailability({ includeInactive: true }).map(r => [r.item.id, r])
  );

  const filteredItems = items.filter(it => {
    if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
    if (statusFilter === 'active' && !it.is_active) return false;
    if (statusFilter === 'inactive' && it.is_active) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${it.item_code} ${it.name} ${it.subcategory || ''} ${it.hsn_code || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleToggleActive = (item: InventoryItem) => {
    const nextState = !item.is_active;
    inventoryService.toggleItemActive(item.id, nextState);
    showSuccess(`Item "${item.name}" marked as ${nextState ? 'Active' : 'Inactive'}.`);
  };

  const viewingBalances = viewingItem
    ? inventoryService.getStockBalances().filter(b => b.item_id === viewingItem.id)
    : [];

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200/70">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Item Master Catalog</h1>
            <p className="text-xs text-slate-500">
              Manage SKUs, GST/HSN tax rates, minimum reorder thresholds, preferred suppliers & tracking
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setEditingItem(null);
            setIsModalOpen(true);
          }}
        >
          Add Inventory Item
        </Button>
      </div>

      <StockNavTabs />

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Search & Filters */}
      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search SKU code, name, subcategory, HSN..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="all">All Categories</option>
              {CATEGORY_OPTIONS.map(c => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Catalog Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">SKU / Item</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Purchase / Selling</th>
                <th className="px-4 py-3 text-center">GST / HSN</th>
                <th className="px-4 py-3 text-right">Min / Reorder</th>
                <th className="px-4 py-3 text-right">Total Stock</th>
                <th className="px-4 py-3">Supplier & Tracking</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-slate-400">
                    No inventory items found matching your filters.
                  </td>
                </tr>
              ) : (
                filteredItems.map(item => {
                  const avail = availabilityByItemId.get(item.id);
                  const supplierName = item.preferred_vendor_id
                    ? vendorMap.get(item.preferred_vendor_id)
                    : item.primary_vendor_name;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {item.item_code} Â· UOM: {item.uom}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral" size="sm">
                          {CATEGORY_LABELS[item.category] || item.category}
                        </Badge>
                        {item.subcategory && (
                          <div className="text-[11px] text-slate-400 mt-0.5">{item.subcategory}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-semibold text-slate-900">{formatINR(item.purchase_rate)}</div>
                        <div className="text-[11px] text-slate-500">Sell: {formatINR(item.selling_rate)}</div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div>{item.gst_rate_pct}% GST</div>
                        <div className="text-[11px] font-mono text-slate-400">{item.hsn_code || 'â€”'}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-medium text-slate-800">Min: {formatQty(item.min_stock_level || 0)}</div>
                        <div className="text-[11px] text-slate-500">ROQ: {formatQty(item.reorder_quantity || 0)}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-bold text-slate-900">
                          {formatQty(avail?.totalAvailableQty || 0)} {item.uom}
                        </div>
                        <div className="text-[11px] text-emerald-700">
                          {formatINR(avail?.valuationAtPurchaseCost || 0)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-800 truncate max-w-[160px]">{supplierName || 'Not set'}</div>
                        <div className="flex gap-1 mt-0.5">
                          {item.has_batch_tracking && <Badge variant="info" size="sm">Batch</Badge>}
                          {item.expiry_tracking && <Badge variant="purple" size="sm">Expiry</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={item.is_active ? 'success' : 'neutral'} dot>
                          {item.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingItem(item)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                            title="View Item & Location Stock"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setIsModalOpen(true);
                            }}
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                            title="Edit Item"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(item)}
                            className={`p-1.5 rounded-lg ${
                              item.is_active
                                ? 'text-slate-500 hover:text-rose-700 hover:bg-rose-50'
                                : 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-50'
                            }`}
                            title={item.is_active ? 'Deactivate Item' : 'Activate Item'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ItemFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingItem={editingItem}
        branchId={activeBranchId}
        userName={profile?.full_name || 'Inventory Manager'}
        onSaved={showSuccess}
      />

      {/* Item Details & Location Breakdown Modal */}
      <Modal
        isOpen={Boolean(viewingItem)}
        onClose={() => setViewingItem(null)}
        title={viewingItem ? `${viewingItem.name} (${viewingItem.item_code})` : 'Item Details'}
        description="Complete SKU profile and live location-wise stock quantities"
        maxWidth="xl"
      >
        {viewingItem && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div>
                <div className="text-slate-400">Category</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {CATEGORY_LABELS[viewingItem.category]} {viewingItem.subcategory ? `(${viewingItem.subcategory})` : ''}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Purchase / Selling Rate</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {formatINR(viewingItem.purchase_rate)} / {formatINR(viewingItem.selling_rate)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Tax & Wastage</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  GST {viewingItem.gst_rate_pct}% Â· HSN {viewingItem.hsn_code || 'N/A'} Â· Wastage {viewingItem.standard_wastage_pct}%
                </div>
              </div>
              <div>
                <div className="text-slate-400">Reorder Rule</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  Min: {formatQty(viewingItem.min_stock_level || 0)} Â· ROQ: {formatQty(viewingItem.reorder_quantity || 0)} {viewingItem.uom}
                </div>
              </div>
            </div>

            {viewingItem.description && (
              <p className="text-slate-600 bg-white p-3 rounded-lg border border-slate-200">
                {viewingItem.description}
              </p>
            )}

            <div>
              <h4 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
                <Warehouse className="w-4 h-4 text-emerald-700" />
                Stock Across All Locations
              </h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">Location</th>
                      <th className="px-3.5 py-2.5 text-right">On Hand</th>
                      <th className="px-3.5 py-2.5 text-right">Reserved</th>
                      <th className="px-3.5 py-2.5 text-right">Available</th>
                      <th className="px-3.5 py-2.5 text-right">Valuation (Purchase Cost)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {viewingBalances.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                          No stock held at any location yet.
                        </td>
                      </tr>
                    ) : (
                      viewingBalances.map(bal => {
                        const availQty = Math.max(0, bal.quantity_on_hand - (bal.reserved_quantity || 0));
                        return (
                          <tr key={bal.id}>
                            <td className="px-3.5 py-2.5 font-medium text-slate-800">
                              {bal.location?.name || bal.location_id}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-semibold">
                              {formatQty(bal.quantity_on_hand)} {viewingItem.uom}
                            </td>
                            <td className="px-3.5 py-2.5 text-right text-amber-700">
                              {formatQty(bal.reserved_quantity || 0)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-bold text-emerald-700">
                              {formatQty(availQty)} {viewingItem.uom}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-medium text-slate-900">
                              {formatINR(bal.quantity_on_hand * viewingItem.purchase_rate)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
