import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, Lock } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { inventoryService } from '../../services/inventoryService';
import { ItemCategory, StockMovementType } from '../../types/inventory';
import { StockNavTabs } from './components/StockNavTabs';
import {
  CATEGORY_OPTIONS,
  MOVEMENT_TYPE_LABELS,
  formatINR,
  formatQty,
} from './components/inventoryConstants';

export const StockLedgerView: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialItem = searchParams.get('itemId') || 'all';

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [itemId, setItemId] = useState(initialItem);
  const [category, setCategory] = useState<ItemCategory | 'all'>('all');
  const [locationId, setLocationId] = useState('all');
  const [transactionType, setTransactionType] = useState<StockMovementType | 'all'>('all');
  const [, setTick] = useState(0);

  useEffect(() => {
    return inventoryService.subscribe(() => setTick(t => t + 1));
  }, []);

  const items = inventoryService.getItems(true);
  const locations = inventoryService.getLocations();

  const itemSummary =
    itemId !== 'all'
      ? inventoryService.getItemLedgerSummary(itemId, locationId, startDate || undefined, endDate || undefined)
      : null;

  const filteredMovements = inventoryService.getStockMovements({
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    itemId,
    category,
    locationId,
    transactionType,
  });

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-slate-900 text-white rounded-xl">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Immutable Item-Wise Stock Ledger</h1>
            <p className="text-xs text-slate-500">
              Audit-grade stock movement log Â· Opening + Stock In âˆ’ Stock Out = Closing Balance
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
          <Lock className="w-3.5 h-3.5 text-emerald-700" />
          Append-Only Ledger (No Silent Overwrites)
        </div>
      </div>

      <StockNavTabs />

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Item / SKU</label>
            <select
              value={itemId}
              onChange={e => setItemId(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
            >
              <option value="all">All Items</option>
              {items.map(it => (
                <option key={it.id} value={it.id}>
                  {it.item_code} - {it.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Category</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value as any)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
            >
              <option value="all">All Categories</option>
              {CATEGORY_OPTIONS.map(c => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Location</label>
            <select
              value={locationId}
              onChange={e => setLocationId(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
            >
              <option value="all">All Locations</option>
              {locations.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Transaction Type</label>
            <select
              value={transactionType}
              onChange={e => setTransactionType(e.target.value as any)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
            >
              <option value="all">All Types</option>
              {Object.entries(MOVEMENT_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Item Running Balance Reconciliation Strip */}
      {itemSummary && (
        <Card className="p-4 bg-slate-900 text-white border-none">
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="font-semibold">
                {items.find(i => i.id === itemId)?.item_code} Ledger Balance Equation
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-5 font-mono">
              <div>
                <span className="text-slate-400">Opening:</span>{' '}
                <strong>{formatQty(itemSummary.openingBalance)}</strong>
              </div>
              <div className="text-emerald-300">
                <span className="text-slate-400">+ In:</span>{' '}
                <strong>{formatQty(itemSummary.totalIn)}</strong>
              </div>
              <div className="text-amber-300">
                <span className="text-slate-400">- Out:</span>{' '}
                <strong>{formatQty(itemSummary.totalOut)}</strong>
              </div>
              <div className="text-white text-sm">
                <span className="text-slate-400 text-xs">= Closing:</span>{' '}
                <strong>{formatQty(itemSummary.closingBalance)}</strong>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Ledger Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-3.5 py-3">Date</th>
                <th className="px-3.5 py-3">Transaction No</th>
                <th className="px-3.5 py-3">Type</th>
                <th className="px-3.5 py-3">Item / Reference</th>
                <th className="px-3.5 py-3">Source Location</th>
                <th className="px-3.5 py-3">Destination Location</th>
                <th className="px-3.5 py-3 text-right">Stock In</th>
                <th className="px-3.5 py-3 text-right">Stock Out</th>
                <th className="px-3.5 py-3 text-right">Running Bal</th>
                <th className="px-3.5 py-3 text-right">Unit Cost</th>
                <th className="px-3.5 py-3 text-right">Value</th>
                <th className="px-3.5 py-3">Created By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-6 py-10 text-center text-slate-400">
                    No stock ledger movements match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredMovements.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-3 whitespace-nowrap">{m.movement_date}</td>
                    <td className="px-3.5 py-3 font-mono font-semibold text-slate-900">{m.transaction_number}</td>
                    <td className="px-3.5 py-3">
                      <Badge variant={m.direction === 'in' ? 'success' : 'warning'} size="sm">
                        {MOVEMENT_TYPE_LABELS[m.transaction_type]}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-slate-900">
                        {m.item_code} Â· {m.item_name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {m.reference_number || m.work_title || m.remarks || 'â€”'}
                      </div>
                    </td>
                    <td className="px-3.5 py-3">{m.source_location_name || (m.direction === 'out' ? m.location_name : 'â€”')}</td>
                    <td className="px-3.5 py-3">{m.destination_location_name || (m.direction === 'in' ? m.location_name : 'â€”')}</td>
                    <td className="px-3.5 py-3 text-right font-bold text-emerald-700">
                      {m.direction === 'in' ? `+${formatQty(m.quantity)}` : 'â€”'}
                    </td>
                    <td className="px-3.5 py-3 text-right font-bold text-rose-700">
                      {m.direction === 'out' ? `-${formatQty(m.quantity)}` : 'â€”'}
                    </td>
                    <td className="px-3.5 py-3 text-right font-bold text-slate-900">
                      {formatQty(m.running_balance)} {m.uom}
                    </td>
                    <td className="px-3.5 py-3 text-right">{formatINR(m.unit_cost)}</td>
                    <td className="px-3.5 py-3 text-right font-semibold text-slate-900">{formatINR(m.total_value)}</td>
                    <td className="px-3.5 py-3">{m.created_by_name}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
