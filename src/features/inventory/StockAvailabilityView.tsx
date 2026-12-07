import React, { useState, useEffect } from 'react';
import { Layers, Search, Warehouse, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { inventoryService } from '../../services/inventoryService';
import { StockAlertSeverity } from '../../types/inventory';
import { StockNavTabs } from './components/StockNavTabs';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  STOCK_STATUS_BADGES,
  formatINR,
  formatQty,
} from './components/inventoryConstants';

export const StockAvailabilityView: React.FC = () => {
  const [locationId, setLocationId] = useState('all');
  const [category, setCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StockAlertSeverity | 'all'>('all');
  const [search, setSearch] = useState('');
  const [, setTick] = useState(0);

  useEffect(() => {
    return inventoryService.subscribe(() => setTick(t => t + 1));
  }, []);

  const locations = inventoryService.getLocations();
  const rows = inventoryService.getStockAvailability({
    locationId,
    category,
    search,
    status: statusFilter,
    includeInactive: false,
  });

  const totalUnits = rows.reduce((s, r) => s + r.totalAvailableQty, 0);
  const totalReserved = rows.reduce((s, r) => s + r.reservedQty, 0);
  const totalValue = rows.reduce((s, r) => s + r.valuationAtPurchaseCost, 0);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl border border-blue-200/70">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Stock Availability & Multi-Location Matrix</h1>
            <p className="text-xs text-slate-500">
              Live balances across Main Godown, Site Stores, Workshop & Van Stock Â· Valuation at Weighted Avg Purchase Cost
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <div className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="text-slate-400">Available / Reserved</div>
            <div className="font-bold text-slate-900">
              {formatQty(totalUnits - totalReserved)} / {formatQty(totalReserved)} units
            </div>
          </div>
          <div className="px-3.5 py-2 bg-emerald-50 border border-emerald-200 rounded-xl">
            <div className="text-emerald-700">Total Stock Value</div>
            <div className="font-bold text-emerald-900">{formatINR(totalValue)}</div>
          </div>
        </div>
      </div>

      <StockNavTabs />

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col lg:flex-row gap-3 items-center justify-between">
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Location:
            </span>
            <select
              value={locationId}
              onChange={e => setLocationId(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="all">All Stock Locations ({locations.length})</option>
              {locations.map(loc => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.location_code})
                </option>
              ))}
            </select>

            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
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
              <option value="all">All Stock Statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="critical_stock">Critical Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search SKU code or item name..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>
      </Card>

      {/* Matrix Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-3.5 py-3">Item Code</th>
                <th className="px-3.5 py-3">Item Name</th>
                <th className="px-3.5 py-3">Category</th>
                <th className="px-3 py-3 text-right">Main Godown</th>
                <th className="px-3 py-3 text-right">Site Stock</th>
                <th className="px-3 py-3 text-right">Workshop</th>
                <th className="px-3 py-3 text-right">Van Stock</th>
                <th className="px-3 py-3 text-right">Total On Hand</th>
                <th className="px-3 py-3 text-right">Reserved</th>
                <th className="px-3 py-3 text-right">Avail. to Issue</th>
                <th className="px-3 py-3 text-right">Min Level</th>
                <th className="px-3 py-3 text-center">Stock Status</th>
                <th className="px-3.5 py-3 text-right">Valuation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-6 py-10 text-center text-slate-400">
                    No active inventory items match your filter criteria.
                  </td>
                </tr>
              ) : (
                rows.map(row => {
                  const statusCfg = STOCK_STATUS_BADGES[row.status];
                  return (
                    <tr key={row.item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3.5 py-3 font-mono font-semibold text-slate-800">
                        {row.item.item_code}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-900">{row.item.name}</div>
                        <div className="text-[11px] text-slate-400">
                          UOM: {row.item.uom} Â· Cost: {formatINR(row.item.purchase_rate)}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <Badge variant="neutral" size="sm">
                          {CATEGORY_LABELS[row.item.category] || row.item.category}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800">
                        {formatQty(row.mainGodownQty)}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800">
                        {formatQty(row.siteStockQty)}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800">
                        {formatQty(row.workshopQty)}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-800">
                        {formatQty(row.vanStockQty)}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-slate-900">
                        {formatQty(row.totalAvailableQty)}
                      </td>
                      <td className="px-3 py-3 text-right text-amber-700">
                        {formatQty(row.reservedQty)}
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-emerald-800">
                        {formatQty(row.availableToIssueQty)}
                      </td>
                      <td className="px-3 py-3 text-right text-slate-500">
                        {formatQty(row.minStockLevel)}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Badge variant={statusCfg.variant} size="sm" dot>
                          {statusCfg.label}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-3 text-right font-bold text-slate-900">
                        {formatINR(row.valuationAtPurchaseCost)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <Warehouse className="w-3.5 h-3.5" />
            Showing {rows.length} inventory SKUs across active stock locations
          </span>
          <span className="flex items-center gap-1.5">
            {rows.some(r => r.status !== 'in_stock') ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                {rows.filter(r => r.status !== 'in_stock').length} items require replenishment review
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                All displayed items are above configured minimum stock levels
              </>
            )}
          </span>
        </div>
      </Card>
    </div>
  );
};
