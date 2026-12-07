import React, { useState, useEffect } from 'react';
import { 
  Package, 
  Warehouse, 
  AlertTriangle, 
  Wrench, 
  Plus, 
  Search
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { inventoryService } from '../../services/inventoryService';
import { InventoryItem, StockLocation, StockBalance, ItemCategory } from '../../types/inventory';

export const InventoryDashboardView: React.FC = () => {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [balances, setBalances] = useState<StockBalance[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isNewItemModalOpen, setIsNewItemModalOpen] = useState(false);

  // Form State
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('pipes_fittings');
  const [uom, setUom] = useState('');
  const [purchaseRate, setPurchaseRate] = useState('');
  const [sellingRate, setSellingRate] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [standardWastage, setStandardWastage] = useState('');
  const [initialQty, setInitialQty] = useState('');

  const loadData = () => {
    setItems(inventoryService.getItems());
    setLocations(inventoryService.getLocations());
    setBalances(inventoryService.getStockBalances());
  };

  useEffect(() => {
    loadData();
  }, []);

  const valuation = inventoryService.getInventoryValuation();
  const lowStockList = inventoryService.getLowStockItems();
  const tools = inventoryService.getTools();
  const activeToolDeployments = tools.filter(t => !t.is_available).length;

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    const createdItem = inventoryService.createItem({
      item_code: itemCode.trim() || `ITM-${Date.now().toString().slice(-4)}`,
      name: itemName,
      category,
      uom,
      purchase_rate: Number(purchaseRate) || 0,
      selling_rate: Number(sellingRate) || 0,
      gst_rate_pct: 18,
      hsn_code: hsnCode,
      standard_wastage_pct: Number(standardWastage) || 0,
      is_billable: true,
      is_active: true
    });

    // Seed initial balance in main godown
    const mainGodown = locations.find(l => l.location_type === 'main_godown');
    const qtyNum = Number(initialQty) || 0;
    if (mainGodown && qtyNum > 0) {
      inventoryService.updateStockBalance(createdItem.id, mainGodown.id, qtyNum, 10);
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
    setInitialQty('');
  };

  const filteredBalances = balances.filter(b => {
    const matchesLoc = selectedLocationId === 'all' || b.location_id === selectedLocationId;
    const item = b.item;
    if (!item) return false;
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          item.item_code.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesLoc && matchesCategory && matchesSearch;
  });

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
            variant="primary" 
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setIsNewItemModalOpen(true)}
          >
            New Material Item
          </Button>
        </div>
      </div>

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
            All Locations ({balances.length})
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
            <option value="safety_ppe">Safety PPE</option>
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
              {filteredBalances.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                    No material items match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                filteredBalances.map((bal) => {
                  const item = bal.item!;
                  const isLow = bal.quantity_on_hand <= bal.min_reorder_level;
                  const totalVal = bal.quantity_on_hand * item.purchase_rate;

                  return (
                    <tr key={bal.id} className="hover:bg-slate-50/80 transition-colors">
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
                        <div className="font-medium text-slate-800">{bal.location?.name}</div>
                        <div className="text-xs text-slate-400 capitalize">{bal.location?.location_type.replace('_', ' ')}</div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="font-semibold text-slate-900">₹{item.purchase_rate.toLocaleString('en-IN')}</div>
                        <div className="text-xs text-slate-400">per {item.uom}</div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className={`font-bold ${isLow ? 'text-amber-600' : 'text-slate-900'}`}>
                          {bal.quantity_on_hand} {item.uom}
                        </div>
                        <div className="text-xs text-slate-400">Min: {bal.min_reorder_level} {item.uom}</div>
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-slate-900">
                        ₹{totalVal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-6 py-4 text-center">
                        {isLow ? (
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
      >
        <form onSubmit={handleCreateItem} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Item Code (SKU)"
              value={itemCode}
              onChange={e => setItemCode(e.target.value)}
              placeholder="MAT-PLY-019"
              required
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as ItemCategory)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white"
              >
                <option value="pipes_fittings">Pipes & Fittings</option>
                <option value="electrical_wiring">Electrical Wiring</option>
                <option value="lumber_wood">Lumber & Wood</option>
                <option value="paints_chemicals">Paints & Chemicals</option>
                <option value="sanitary_fixtures">Sanitary Fixtures</option>
                <option value="tiles_flooring">Tiles & Flooring</option>
                <option value="hardware_fasteners">Hardware Fasteners</option>
                <option value="safety_ppe">Safety PPE</option>
              </select>
            </div>
          </div>

          <Input
            label="Item Description"
            value={itemName}
            onChange={e => setItemName(e.target.value)}
            placeholder="19mm Marine Grade Waterproof Plywood 8x4"
            required
          />

          <div className="grid grid-cols-3 gap-4">
            <Input
              label="Unit of Measurement (UOM)"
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
              placeholder="Enter purchase rate"
              value={purchaseRate}
              onChange={e => setPurchaseRate(e.target.value)}
              required
            />
            <Input
              label="Selling Rate (₹)"
              type="number"
              min="0"
              step="any"
              placeholder="Enter selling rate"
              value={sellingRate}
              onChange={e => setSellingRate(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="HSN Code"
              value={hsnCode}
              onChange={e => setHsnCode(e.target.value)}
              placeholder="4412"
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

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setIsNewItemModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Item Master
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
