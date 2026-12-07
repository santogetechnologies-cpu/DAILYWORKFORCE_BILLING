import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Warehouse,
  AlertTriangle,
  PackageX,
  ShoppingCart,
  ClipboardList,
  Activity,
  IndianRupee,
  Plus,
  MapPin,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  ArrowDownToLine,
  ArrowUpFromLine,
  Layers,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { inventoryService } from '../../services/inventoryService';
import { LocationType } from '../../types/inventory';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';
import { StockNavTabs } from './components/StockNavTabs';
import { ItemFormModal } from './components/ItemFormModal';
import {
  CATEGORY_LABELS,
  LOCATION_TYPE_OPTIONS,
  MOVEMENT_TYPE_LABELS,
  STOCK_STATUS_BADGES,
  formatINR,
  formatQty,
} from './components/inventoryConstants';

export const InventoryDashboardView: React.FC = () => {
  const { branchId, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [, setTick] = useState(0);
  const [isNewItemModalOpen, setIsNewItemModalOpen] = useState(false);
  const [isNewLocationModalOpen, setIsNewLocationModalOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add Location Form State (empty defaults)
  const [locCode, setLocCode] = useState('');
  const [locName, setLocName] = useState('');
  const [locType, setLocType] = useState<LocationType | ''>('');
  const [locAddress, setLocAddress] = useState('');

  useEffect(() => {
    return inventoryService.subscribe(() => setTick(t => t + 1));
  }, []);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const activeBranchId = isSuperAdmin
    ? (branchId && branchId !== 'ALL' ? branchId : undefined)
    : (profile?.branch_id || branchId);

  const analytics = inventoryService.getDashboardAnalytics();
  const { kpis } = analytics;

  const maxCatVal = Math.max(...analytics.stockValueByCategory.map(c => c.value), 1);
  const maxLocVal = Math.max(...analytics.stockDistributionByLocation.map(l => l.value), 1);

  const handleCreateLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!locName.trim() || !locType) return;

    const created = inventoryService.createLocation({
      branch_id: activeBranchId,
      location_code: locCode.trim() || `LOC-${Date.now().toString().slice(-4)}`,
      name: locName.trim(),
      location_type: locType,
      address: locAddress.trim() || undefined,
      is_active: true,
    });
    setIsNewLocationModalOpen(false);
    setLocCode('');
    setLocName('');
    setLocType('');
    setLocAddress('');
    showSuccess(`Created Stock Location "${created.name}".`);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Warehouse className="w-5 h-5 text-emerald-700" />
            <span>Enterprise Stock & Inventory Overview</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time multi-location stock valuation, reorder alerts, goods receipts & material velocity
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/inventory/inward">
            <Button size="sm" variant="secondary" icon={<ArrowDownToLine className="w-3.5 h-3.5" />}>
              Stock Inward
            </Button>
          </Link>
          <Link to="/inventory/outward">
            <Button size="sm" variant="secondary" icon={<ArrowUpFromLine className="w-3.5 h-3.5" />}>
              Stock Outward
            </Button>
          </Link>
          <Button
            size="sm"
            variant="secondary"
            icon={<MapPin className="w-3.5 h-3.5" />}
            onClick={() => setIsNewLocationModalOpen(true)}
          >
            Add Location
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setIsNewItemModalOpen(true)}
          >
            New Inventory Item
          </Button>
        </div>
      </div>

      <StockNavTabs />

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 8 ENTERPRISE KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 flex items-start justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              1. Total Stock Value
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{formatINR(kpis.totalStockValue)}</div>
            <div className="text-[11px] text-slate-400 mt-1">Weighted Avg Purchase Cost</div>
          </div>
          <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100">
            <IndianRupee className="w-4 h-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-start justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              2. Total Inventory Items
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{kpis.totalInventoryItems} SKUs</div>
            <div className="text-[11px] text-slate-400 mt-1">Active items in Item Master</div>
          </div>
          <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl border border-blue-100">
            <Package className="w-4 h-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-start justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              3. Total Available Stock
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{formatQty(kpis.totalAvailableStock)} Units</div>
            <div className="text-[11px] text-slate-400 mt-1">Net unreserved qty to issue</div>
          </div>
          <div className="p-2.5 bg-slate-100 text-slate-700 rounded-xl border border-slate-200">
            <Layers className="w-4 h-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-start justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              4. Low Stock Items
            </div>
            <div className="text-2xl font-bold text-amber-600 mt-1">{kpis.lowStockCount} Alerts</div>
            <div className="text-[11px] text-slate-400 mt-1">Below configured min level</div>
          </div>
          <div className="p-2.5 bg-amber-50 text-amber-700 rounded-xl border border-amber-100">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-start justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              5. Out of Stock Items
            </div>
            <div className="text-2xl font-bold text-rose-600 mt-1">{kpis.outOfStockCount} SKUs</div>
            <div className="text-[11px] text-slate-400 mt-1">Zero available balance</div>
          </div>
          <div className="p-2.5 bg-rose-50 text-rose-700 rounded-xl border border-rose-100">
            <PackageX className="w-4 h-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-start justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              6. Pending Purchase Orders
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{kpis.pendingPurchaseOrders} Orders</div>
            <div className="text-[11px] text-slate-400 mt-1">Awaiting approval or delivery</div>
          </div>
          <div className="p-2.5 bg-purple-50 text-purple-700 rounded-xl border border-purple-100">
            <ShoppingCart className="w-4 h-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-start justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              7. Pending Material Requests
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{kpis.pendingMaterialRequests} Requisitions</div>
            <div className="text-[11px] text-slate-400 mt-1">Site indents pending fulfillment</div>
          </div>
          <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-xl border border-indigo-100">
            <ClipboardList className="w-4 h-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-start justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              8. Stock Movements Today
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{kpis.stockMovementsToday} Entries</div>
            <div className="text-[11px] text-slate-400 mt-1">Posted to immutable ledger today</div>
          </div>
          <div className="p-2.5 bg-teal-50 text-teal-700 rounded-xl border border-teal-100">
            <Activity className="w-4 h-4" />
          </div>
        </Card>
      </div>

      {/* SECTION ROW 1: LOW STOCK ALERTS & OUT OF STOCK ITEMS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Low & Critical Stock Alerts
            </h2>
            <Link to="/inventory/low-stock" className="text-xs font-semibold text-emerald-700 hover:underline">
              Manage All →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {analytics.lowStockAlerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No low stock warnings active.</div>
            ) : (
              analytics.lowStockAlerts.map((a, idx) => (
                <div key={`${a.item.id}-${idx}`} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {a.item.item_code} · {a.item.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {a.locationName} · Min: {formatQty(a.minQuantity)} {a.item.uom}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-amber-700">
                      {formatQty(a.availableQty)} {a.item.uom}
                    </div>
                    <Badge variant={STOCK_STATUS_BADGES[a.severity].variant} size="sm">
                      {STOCK_STATUS_BADGES[a.severity].label}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <PackageX className="w-4 h-4 text-rose-600" />
              Out of Stock Items
            </h2>
            <Link to="/inventory/out-of-stock" className="text-xs font-semibold text-emerald-700 hover:underline">
              Reorder Queue →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {analytics.outOfStockAlerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">Zero SKUs out of stock.</div>
            ) : (
              analytics.outOfStockAlerts.map((a, idx) => (
                <div key={`${a.item.id}-${idx}`} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {a.item.item_code} · {a.item.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {a.locationName} · Supplier: {a.preferredSupplierName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-rose-700">0 {a.item.uom}</div>
                    <div className="text-[11px] text-slate-500">ROQ: {formatQty(a.reorderQuantity)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* SECTION ROW 2: STOCK VALUE BY CATEGORY & STOCK DISTRIBUTION BY LOCATION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Stock Value by Category
            </h2>
            <span className="text-[11px] text-slate-400">Purchase Cost Basis</span>
          </div>
          {analytics.stockValueByCategory.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">No stocked category values recorded yet.</div>
          ) : (
            <div className="space-y-2.5">
              {analytics.stockValueByCategory.map(cat => {
                const pct = Math.max(4, Math.round((cat.value / maxCatVal) * 100));
                return (
                  <div key={cat.category} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-800">
                        {CATEGORY_LABELS[cat.category as keyof typeof CATEGORY_LABELS] || cat.category}
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatINR(cat.value)} ({formatQty(cat.qty)} units)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Stock Distribution by Location
            </h2>
            <Link to="/inventory/availability" className="text-xs font-semibold text-emerald-700 hover:underline">
              Matrix View →
            </Link>
          </div>
          {analytics.stockDistributionByLocation.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">No active stock locations configured yet.</div>
          ) : (
            <div className="space-y-2.5">
              {analytics.stockDistributionByLocation.map(loc => {
                const pct = Math.max(4, Math.round((loc.value / maxLocVal) * 100));
                return (
                  <div key={loc.locationId} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-800">
                        {loc.locationName}{' '}
                        <span className="text-[11px] text-slate-400 capitalize">({loc.locationType.replace('_', ' ')})</span>
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatINR(loc.value)} · {formatQty(loc.qty)} units
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* SECTION ROW 3: FAST MOVING & SLOW MOVING ITEMS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              Fast Moving Items (Last 30 Days)
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {analytics.fastMovingItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No outbound consumption/issue movements recorded in the last 30 days.
              </div>
            ) : (
              analytics.fastMovingItems.map(f => (
                <div key={f.item.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{f.item.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {f.item.item_code} · {f.txCount} outbound txns
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-emerald-700">
                      {formatQty(f.qtyMoved)} {f.item.uom}
                    </div>
                    <div className="text-[11px] text-slate-500">{formatINR(f.valueMoved)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-slate-500" />
              Slow / Non-Moving Items (Last 30 Days)
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {analytics.slowMovingItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No active items to evaluate.</div>
            ) : (
              analytics.slowMovingItems.map(s => (
                <div key={s.item.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{s.item.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{s.item.item_code}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-700">
                      {formatQty(s.qtyMoved)} {s.item.uom} moved
                    </div>
                    <div className="text-[11px] text-slate-400">Rate: {formatINR(s.item.purchase_rate)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* SECTION ROW 4: RECENT STOCK MOVEMENTS & RECENT GOODS RECEIPTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Recent Stock Movements
            </h2>
            <Link to="/inventory/ledger" className="text-xs font-semibold text-emerald-700 hover:underline">
              Full Ledger →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {analytics.recentMovements.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No stock movements posted yet.</div>
            ) : (
              analytics.recentMovements.map(m => (
                <div key={m.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {m.item_code} · {m.item_name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {m.movement_date} · {MOVEMENT_TYPE_LABELS[m.transaction_type]} · {m.location_name}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-bold ${m.direction === 'in' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {m.direction === 'in' ? '+' : '-'}
                      {formatQty(m.quantity)} {m.uom}
                    </div>
                    <div className="text-[11px] text-slate-500">Bal: {formatQty(m.running_balance)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Recent Goods Receipts (GRN)
            </h2>
            <Link to="/inventory/inward" className="text-xs font-semibold text-emerald-700 hover:underline">
              Inward & PO →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {analytics.recentGoodsReceipts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No Goods Receipts posted yet.</div>
            ) : (
              analytics.recentGoodsReceipts.map(g => (
                <div key={g.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {g.grn_number} · {g.vendor_name || g.receipt_type.replace('_', ' ')}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {g.received_date} · {g.location_name}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900">{formatINR(g.total_amount)}</div>
                    <Badge variant={g.status === 'posted' ? 'success' : 'warning'} size="sm">
                      {g.status === 'posted' ? 'Posted' : 'Pending'}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Add Inventory Item Modal (Shared full Item Master Form) */}
      <ItemFormModal
        isOpen={isNewItemModalOpen}
        onClose={() => setIsNewItemModalOpen(false)}
        branchId={activeBranchId}
        userName={profile?.full_name || 'Inventory Manager'}
        onSaved={showSuccess}
      />

      {/* Add Stock Location Modal */}
      <Modal
        isOpen={isNewLocationModalOpen}
        onClose={() => setIsNewLocationModalOpen(false)}
        title="Add New Stock Location / Site Store"
        description="Configure a Main Godown, Site Store, Workshop, or Van Stock unit."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateLocation} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Input
              label="Location Code"
              required
              value={locCode}
              onChange={e => setLocCode(e.target.value)}
              placeholder="e.g. GDN-01 or SITE-A"
            />
            <Select
              label="Location Type"
              required
              value={locType}
              onChange={e => setLocType(e.target.value as LocationType)}
            >
              <option value="">Select Location Type...</option>
              {LOCATION_TYPE_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
          <Input
            label="Location Name"
            required
            value={locName}
            onChange={e => setLocName(e.target.value)}
            placeholder="e.g. Central Godown (Nagercoil)"
          />
          <Input
            label="Physical Address"
            value={locAddress}
            onChange={e => setLocAddress(e.target.value)}
            placeholder="Warehouse or site street address"
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={() => setIsNewLocationModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Location
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
