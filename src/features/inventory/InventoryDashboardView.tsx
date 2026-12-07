import React, { useState, useEffect } from 'react';
import { 
  Package, 
  Warehouse, 
  AlertTriangle, 
  Wrench, 
  Plus, 
  Search,
  CheckCircle2,
  MapPin
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { inventoryService } from '../../services/inventoryService';
import { InventoryItem, StockLocation, StockBalance, ItemCategory, LocationType } from '../../types/inventory';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';

export const InventoryDashboardView: React.FC = () => {
  const { branchId, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [balances, setBalances] = useState<StockBalance[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isNewItemModalOpen, setIsNewItemModalOpen] = useState(false);
  const [isNewLocationModalOpen, setIsNewLocationModalOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Item Form State
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('pipes_fittings');
  const [uom, setUom] = useState('');
  const [purchaseRate, setPurchaseRate] = useState('');
  const [sellingRate, setSellingRate] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [standardWastage, setStandardWastage] = useState('');
  const [initialLocationId, setInitialLocationId] = useState('');
  const [initialQty, setInitialQty] = useState('');

  // Location Form State
  const [locCode, setLocCode] = useState('');
  const [locName, setLocName] = useState('');
  const [locType, setLocType] = useState<LocationType>('main_godown');
  const [locAddress, setLocAddress] = useState('');

  const loadData = () => {
    setItems(inventoryService.getItems());
    setLocations(inventoryService.getLocations());
    setBalances(inventoryService.getStockBalances());
  };

  useEffect(() => {
    loadData();
    const unsubscribe = inventoryService.subscribe(loadData);
    return () => unsubscribe();
  }, []);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const valuation = inventoryService.getInventoryValuation();
  const lowStockList = inventoryService.getLowStockItems();
  const tools = inventoryService.getTools();
  const activeToolDeployments = tools.filter(t => !t.is_available).length;

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);

    const createdItem = inventoryService.createItem({
      branch_id: activeBranchId,
      item_code: itemCode.trim() || `ITM-${Date.now().toString().slice(-4)}`,
      name: itemName.trim(),
      category,
      uom: uom.trim(),
      purchase_rate: Number(purchaseRate) || 0,
      selling_rate: Number(sellingRate) || 0,
      gst_rate_pct: 18,
      hsn_code: hsnCode.trim(),
      standard_wastage_pct: Number(standardWastage) || 0,
      is_billable: true,
      is_active: true
    });

    const targetLocId = initialLocationId || locations.find(l => l.location_type === 'main_godown')?.id || '';
    const qtyNum = Number(initialQty) || 0;
    if (targetLocId && qtyNum > 0) {
      inventoryService.updateStockBalance(createdItem.id, targetLocId, qtyNum, 10);
    }

    loadData();
    setIsNewItemModalOpen(false);
    setItemCode('');
    setItemName('');
    setUom('');
    setPurchaseRate('');
    setSellingRate('');
    setHsnCode('');
    setStandardWastage('');
    setInitialLocationId('');
    setInitialQty('');
    showSuccess(`Material item "${createdItem.name}" (${createdItem.item_code}) created successfully.`);
  };

  const handleCreateLocation = (e: React.FormEvent) => {
    e.preventDefault();
    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);

    const createdLoc = inventoryService.createLocation({
      branch_id: activeBranchId,
      location_code: locCode.trim() || `LOC-${Date.now().toString().slice(-4)}`,
      name: locName.trim(),
      location_type: locType,
      address: locAddress.trim() || undefined,
      is_active: true,
    });

    loadData();
    setIsNewLocationModalOpen(false);
    setLocCode('');
    setLocName('');
    setLocType('main_godown');
    setLocAddress('');
    showSuccess(`Stock location "${createdLoc.name}" created successfully.`);
  };

  const matchesItemFilters = (item: InventoryItem) => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      item.name.toLowerCase().includes(q) ||
      item.item_code.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  };

  type DisplayRow = {
    rowKey: string;
    item: InventoryItem;
    balance?: StockBalance;
  };

  const displayRows: DisplayRow[] = (() => {
    if (selectedLocationId !== 'all') {
      return balances
        .filter(b => b.location_id === selectedLocationId && b.item && matchesItemFilters(b.item))
        .map(b => ({ rowKey: b.id, item: b.item!, balance: b }));
    }

    const rows: DisplayRow[] = [];
    const itemIdsWithBalance = new Set<string>();

    for (const bal of balances) {
      if (bal.item && matchesItemFilters(bal.item)) {
        rows.push({ rowKey: bal.id, item: bal.item, balance: bal });
        itemIdsWithBalance.add(bal.item.id);
      }
    }

    for (const item of items) {
      if (!itemIdsWithBalance.has(item.id) && matchesItemFilters(item)) {
        rows.push({ rowKey: `item-${item.id}`, item });
      }
    }

    return rows;
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-navy-50 text-navy-700 rounded-lg">
              <Package className="w-6 h-6 text-navy-800" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Multi-Location Inventory & Materials</h1>
              <p className="text-sm text-slate-500">Central godown, site storage, van stock, reorder levels & live valuation</p>
            </div>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <Button
            variant="outline"
            icon={<MapPin className="w-4 h-4" />}
            onClick={() => setIsNewLocationModalOpen(true)}
          >
            Add Location
          </Button>
          <Button 
            variant="primary" 
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setIsNewItemModalOpen(true)}
          >
            New Material Item
          </Button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 border-l-4 border-l-navy-800">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Stock Valuation</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">₹{valuation.totalValuation.toLocaleString('en-IN')}</h3>
              <p className="text-xs text-slate-500 mt-1">{valuation.totalQuantity.toLocaleString()} physical units on hand</p>
            </div>
            <div className="p-2 bg-navy-50 text-navy-700 rounded-lg">
              <Warehouse className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-teal-600">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active SKU Catalog</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{items.length} Items</h3>
              <p className="text-xs text-teal-600 font-medium mt-1">Across 11 Material Categories</p>
            </div>
            <div className="p-2 bg-teal-50 text-teal-600 rounded-lg">
              <Package className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Low Stock Warnings</p>
              <h3 className="text-2xl font-bold text-amber-600 mt-1">{lowStockList.length} SKUs</h3>
              <p className="text-xs text-slate-500 mt-1">Below minimum reorder threshold</p>
            </div>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-indigo-600">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tool Deployments</p>
              <h3 className="text-2xl font-bold text-indigo-700 mt-1">{activeToolDeployments} / {tools.length}</h3>
              <p className="text-xs text-slate-500 mt-1">Actively deployed on sites</p>
            </div>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Wrench className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Filter and Tab Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-2">Location:</span>
          <button
            onClick={() => setSelectedLocationId('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              selectedLocationId === 'all'
                ? 'bg-navy-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Locations ({items.length})
          </button>
          {locations.map(loc => (
            <button
              key={loc.id}
              onClick={() => setSelectedLocationId(loc.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                selectedLocationId === loc.id
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {loc.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search SKU or name..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="text-xs border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
          >
            <option value="all">All Categories</option>
            <option value="pipes_fittings">Pipes & Fittings</option>
            <option value="electrical_wiring">Electrical Wiring</option>
            <option value="lumber_wood">Lumber & Wood</option>
            <option value="paints_chemicals">Paints & Chemicals</option>
            <option value="sanitary_fixtures">Sanitary Fixtures</option>
            <option value="tiles_flooring">Tiles & Flooring</option>
            <option value="hardware_fasteners">Hardware Fasteners</option>
            <option value="precious_metals">Precious Metals</option>
            <option value="fabrics_trims">Fabrics & Trims</option>
            <option value="safety_ppe">Safety PPE</option>
            <option value="consumables">Consumables</option>
          </select>
        </div>
      </div>

      {/* Inventory Stock Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Item / SKU</th>
                <th className="px-6 py-3">Category</th>
                <th className="px-6 py-3">Stock Location</th>
                <th className="px-6 py-3 text-right">Unit Rate</th>
                <th className="px-6 py-3 text-right">Available Qty</th>
                <th className="px-6 py-3 text-right">Inventory Valuation</th>
                <th className="px-6 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {displayRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                    No material items match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                displayRows.map(({ rowKey, item, balance }) => {
                  const qtyOnHand = balance ? balance.quantity_on_hand : 0;
                  const minReorder = balance ? balance.min_reorder_level : 0;
                  const isUnstocked = !balance;
                  const isLow = !isUnstocked && qtyOnHand <= minReorder;
                  const totalVal = qtyOnHand * item.purchase_rate;

                  return (
                    <tr key={rowKey} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-400 font-mono">{item.item_code} | HSN: {item.hsn_code || 'N/A'}</div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="outline" className="capitalize text-xs">
                          {item.category.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        {balance ? (
                          <>
                            <div className="font-medium text-slate-800">{balance.location?.name || 'Unknown Location'}</div>
                            <div className="text-xs text-slate-400 capitalize">{balance.location?.location_type.replace('_', ' ')}</div>
                          </>
                        ) : (
                          <>
                            <div className="font-medium text-slate-500">Unassigned</div>
                            <div className="text-xs text-slate-400">Catalog Item (0 stock)</div>
                          </>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="font-semibold text-slate-900">₹{item.purchase_rate.toLocaleString('en-IN')}</div>
                        <div className="text-xs text-slate-400">per {item.uom} · Sell ₹{item.selling_rate.toLocaleString('en-IN')}</div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className={`font-bold ${isUnstocked ? 'text-slate-500' : isLow ? 'text-amber-600' : 'text-slate-900'}`}>
                          {qtyOnHand} {item.uom}
                        </div>
                        <div className="text-xs text-slate-400">
                          {balance ? `Min: ${minReorder} ${item.uom}` : `Wastage: ${item.standard_wastage_pct}%`}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-slate-900">
                        ₹{totalVal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-6 py-4 text-center">
                        {isUnstocked ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            Catalog Only
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                            Reorder Alert
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                            Optimal
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: New Item */}
      <Modal
        isOpen={isNewItemModalOpen}
        onClose={() => setIsNewItemModalOpen(false)}
        title="Add New Inventory Master Item"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateItem} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <Input
              label="Item Code (SKU)"
              value={itemCode}
              onChange={e => setItemCode(e.target.value)}
              placeholder="e.g. MAT-PLY-019"
              required
            />
            <Select
              label="Category"
              value={category}
              onChange={e => setCategory(e.target.value as ItemCategory)}
              options={[
                { value: 'pipes_fittings', label: 'Pipes & Fittings' },
                { value: 'electrical_wiring', label: 'Electrical Wiring' },
                { value: 'lumber_wood', label: 'Lumber & Wood' },
                { value: 'paints_chemicals', label: 'Paints & Chemicals' },
                { value: 'sanitary_fixtures', label: 'Sanitary Fixtures' },
                { value: 'tiles_flooring', label: 'Tiles & Flooring' },
                { value: 'hardware_fasteners', label: 'Hardware Fasteners' },
                { value: 'precious_metals', label: 'Precious Metals' },
                { value: 'fabrics_trims', label: 'Fabrics & Trims' },
                { value: 'safety_ppe', label: 'Safety PPE' },
                { value: 'consumables', label: 'Consumables' },
              ]}
            />
          </div>

          <Input
            label="Item Description"
            value={itemName}
            onChange={e => setItemName(e.target.value)}
            placeholder="e.g. 19mm Marine Grade Waterproof Plywood 8x4"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <Input
              label="Unit (UOM)"
              value={uom}
              onChange={e => setUom(e.target.value)}
              placeholder="Nos, Rft, SqFt, Bags"
              required
            />
            <Input
              label="Purchase Rate (₹)"
              type="number"
              min="0"
              step="any"
              placeholder="Enter rate"
              value={purchaseRate}
              onChange={e => setPurchaseRate(e.target.value)}
              required
            />
            <Input
              label="Selling Rate (₹)"
              type="number"
              min="0"
              step="any"
              placeholder="Enter rate"
              value={sellingRate}
              onChange={e => setSellingRate(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <Input
              label="HSN Code"
              value={hsnCode}
              onChange={e => setHsnCode(e.target.value)}
              placeholder="e.g. 4412"
            />
            <Input
              label="Standard Wastage Allowance (%)"
              type="number"
              min="0"
              step="any"
              placeholder="Enter wastage %"
              value={standardWastage}
              onChange={e => setStandardWastage(e.target.value)}
              required
            />
          </div>

          {locations.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <Select
                label="Opening Stock Location (Optional)"
                value={initialLocationId}
                onChange={e => setInitialLocationId(e.target.value)}
                options={[
                  { value: '', label: 'Select stock location...' },
                  ...locations.map(l => ({
                    value: l.id,
                    label: `${l.name} (${l.location_type.replace('_', ' ')})`,
                  })),
                ]}
              />
              <Input
                label="Opening Stock Quantity (Optional)"
                type="number"
                min="0"
                step="any"
                placeholder="Enter opening qty"
                value={initialQty}
                onChange={e => setInitialQty(e.target.value)}
              />
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4 border-t border-[var(--erp-border)]">
            <Button type="button" variant="secondary" onClick={() => setIsNewItemModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Item Master
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: New Stock Location */}
      <Modal
        isOpen={isNewLocationModalOpen}
        onClose={() => setIsNewLocationModalOpen(false)}
        title="Add Stock Location"
        maxWidth="xl"
      >
        <form onSubmit={handleCreateLocation} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <Input
              label="Location Code"
              value={locCode}
              onChange={e => setLocCode(e.target.value)}
              placeholder="e.g. LOC-GODOWN-01"
              required
            />
            <Select
              label="Location Type"
              value={locType}
              onChange={e => setLocType(e.target.value as LocationType)}
              options={[
                { value: 'main_godown', label: 'Main Godown / Central Warehouse' },
                { value: 'site_store', label: 'Project Site Store' },
                { value: 'workshop', label: 'Workshop / Factory' },
                { value: 'van_stock', label: 'Mobile Van Stock' },
                { value: 'customer_supplied', label: 'Customer Supplied Store' },
              ]}
            />
          </div>

          <Input
            label="Location Name"
            value={locName}
            onChange={e => setLocName(e.target.value)}
            placeholder="e.g. Central Godown Chennai"
            required
          />

          <Input
            label="Address (Optional)"
            value={locAddress}
            onChange={e => setLocAddress(e.target.value)}
            placeholder="Warehouse or site address"
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-[var(--erp-border)]">
            <Button type="button" variant="secondary" onClick={() => setIsNewLocationModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Location
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
