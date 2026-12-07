import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  PackageX,
  ShoppingCart,
  FilePlus2,
  BookOpen,
  Eye,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Input';
import { inventoryService } from '../../services/inventoryService';
import { vendorService } from '../../services/vendorService';
import { LowStockAlertRow } from '../../types/inventory';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';
import { StockNavTabs } from './components/StockNavTabs';
import {
  CATEGORY_LABELS,
  STOCK_STATUS_BADGES,
  formatINR,
  formatQty,
} from './components/inventoryConstants';

interface LowOutStockViewProps {
  mode: 'low' | 'out';
}

export const LowOutStockView: React.FC<LowOutStockViewProps> = ({ mode }) => {
  const navigate = useNavigate();
  const { branchId, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [, setTick] = useState(0);
  const [selectedAlert, setSelectedAlert] = useState<LowStockAlertRow | null>(null);
  const [actionType, setActionType] = useState<'pr' | 'po' | null>(null);
  const [orderQty, setOrderQty] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [destLocationId, setDestLocationId] = useState('');
  const [unitRate, setUnitRate] = useState('');
  const [requiredDate, setRequiredDate] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    return inventoryService.subscribe(() => setTick(t => t + 1));
  }, []);

  const allAlerts = inventoryService.getEnterpriseLowStockAlerts();
  const alerts =
    mode === 'out'
      ? allAlerts.filter(a => a.severity === 'out_of_stock')
      : allAlerts.filter(a => a.severity === 'low_stock' || a.severity === 'critical_stock');

  const vendors = vendorService.getVendors();
  const locations = inventoryService.getLocations();

  const activeBranchId = isSuperAdmin
    ? (branchId && branchId !== 'ALL' ? branchId : undefined)
    : (profile?.branch_id || branchId);

  const openActionModal = (alertRow: LowStockAlertRow, type: 'pr' | 'po') => {
    setSelectedAlert(alertRow);
    setActionType(type);
    setOrderQty(String(alertRow.reorderQuantity || ''));
    setVendorId(alertRow.preferredVendorId || '');
    setDestLocationId(alertRow.locationId || locations.find(l => l.location_type === 'main_godown')?.id || '');
    setUnitRate(String(alertRow.purchaseRate || ''));
    setRequiredDate('');
    setErrorMsg(null);
  };

  const handleSubmitReorder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlert || !actionType) return;
    setErrorMsg(null);

    const qty = Number(orderQty);
    const rate = Number(unitRate || selectedAlert.purchaseRate || 0);
    if (!qty || qty <= 0) {
      setErrorMsg('Enter a valid positive reorder quantity.');
      return;
    }

    try {
      if (actionType === 'pr') {
        const pr = inventoryService.createPurchaseRequisition(
          {
            branch_id: activeBranchId,
            pr_number: `PR-${Date.now().toString().slice(-6)}`,
            requisition_date: new Date().toISOString().split('T')[0],
            required_by_date: requiredDate || undefined,
            location_id: destLocationId || undefined,
            priority: selectedAlert.severity === 'low_stock' ? 'normal' : 'critical',
            source: 'low_stock_alert',
            requested_by: profile?.full_name || 'Storekeeper',
            notes: `Auto-reorder for ${selectedAlert.item.item_code} (${STOCK_STATUS_BADGES[selectedAlert.severity].label})`,
          },
          [
            {
              item_id: selectedAlert.item.id,
              preferred_vendor_id: vendorId || selectedAlert.preferredVendorId,
              requested_qty: qty,
              estimated_rate: rate,
            },
          ]
        );
        setSuccessMsg(`Created Purchase Requisition ${pr.pr_number} for ${selectedAlert.item.name}.`);
      } else {
        if (!vendorId || !destLocationId) {
          setErrorMsg('Please select Vendor and Destination Stock Location.');
          return;
        }
        const po = inventoryService.createPurchaseOrder(
          {
            branch_id: activeBranchId,
            po_number: `PO-${Date.now().toString().slice(-6)}`,
            vendor_id: vendorId,
            destination_location_id: destLocationId,
            order_date: new Date().toISOString().split('T')[0],
            expected_delivery_date: requiredDate || undefined,
            delivery_charges: 0,
            created_by: profile?.full_name || 'Inventory Manager',
            notes: `Replenishment PO for ${selectedAlert.item.item_code}`,
          },
          [
            {
              item_id: selectedAlert.item.id,
              ordered_qty: qty,
              unit_rate: rate,
              gst_pct: selectedAlert.item.gst_rate_pct ?? 18,
            },
          ]
        );
        setSuccessMsg(`Created Purchase Order ${po.po_number} awaiting approval.`);
      }
      setActionType(null);
      setSelectedAlert(null);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create reorder document.');
    }
  };

  const totalEstReorderCost = alerts.reduce((s, a) => s + a.estimatedReorderCost, 0);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-xl border ${
              mode === 'out'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {mode === 'out' ? <PackageX className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {mode === 'out' ? 'Out of Stock Items Monitor' : 'Low & Critical Stock Replenishment'}
            </h1>
            <p className="text-xs text-slate-500">
              Evaluated against item & location configured reorder thresholds with open-PR/PO deduplication
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <div className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="text-slate-400">Alert Count</div>
            <div className="font-bold text-slate-900">{alerts.length} alerts</div>
          </div>
          <div className="px-3.5 py-2 bg-amber-50 border border-amber-200 rounded-xl">
            <div className="text-amber-700">Est. Reorder Cost</div>
            <div className="font-bold text-amber-900">{formatINR(totalEstReorderCost)}</div>
          </div>
        </div>
      </div>

      <StockNavTabs />

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Item Code</th>
                <th className="px-4 py-3">Item Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Stock Location</th>
                <th className="px-4 py-3 text-right">Current Qty</th>
                <th className="px-4 py-3 text-right">Min Qty</th>
                <th className="px-4 py-3 text-right">Reorder Qty</th>
                <th className="px-4 py-3">Preferred Supplier</th>
                <th className="px-4 py-3 text-right">Purchase Rate</th>
                <th className="px-4 py-3 text-right">Est. Reorder Cost</th>
                <th className="px-4 py-3 text-center">Alert Severity</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {alerts.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-6 py-10 text-center text-slate-400">
                    {mode === 'out'
                      ? 'Great news: zero out-of-stock SKUs across active inventory.'
                      : 'No low or critical stock alerts currently active.'}
                  </td>
                </tr>
              ) : (
                alerts.map((row, idx) => {
                  const badge = STOCK_STATUS_BADGES[row.severity];
                  return (
                    <tr key={`${row.item.id}-${row.locationId || idx}`} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        {row.item.item_code}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {row.item.name}
                        {row.hasOpenRequisitionOrOrder && (
                          <div className="text-[11px] font-medium text-blue-700 mt-0.5">
                            Open Order: {row.openRefNumber}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral" size="sm">
                          {CATEGORY_LABELS[row.item.category] || row.item.category}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{row.locationName}</td>
                      <td className="px-4 py-3 text-right font-bold text-rose-700">
                        {formatQty(row.availableQty)} {row.item.uom}
                      </td>
                      <td className="px-4 py-3 text-right">{formatQty(row.minQuantity)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatQty(row.reorderQuantity)}
                      </td>
                      <td className="px-4 py-3">{row.preferredSupplierName}</td>
                      <td className="px-4 py-3 text-right">{formatINR(row.purchaseRate)}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {formatINR(row.estimatedReorderCost)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={badge.variant} size="sm" dot>
                          {badge.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={row.hasOpenRequisitionOrOrder}
                            onClick={() => openActionModal(row, 'pr')}
                            title={
                              row.hasOpenRequisitionOrOrder
                                ? `Blocked: Active ${row.openRefNumber} already covers this item`
                                : 'Create Purchase Requisition'
                            }
                            icon={<FilePlus2 className="w-3.5 h-3.5" />}
                          >
                            PR
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={row.hasOpenRequisitionOrOrder}
                            onClick={() => openActionModal(row, 'po')}
                            title={
                              row.hasOpenRequisitionOrOrder
                                ? `Blocked: Active ${row.openRefNumber} already covers this item`
                                : 'Create Purchase Order'
                            }
                            icon={<ShoppingCart className="w-3.5 h-3.5" />}
                          >
                            PO
                          </Button>
                          <button
                            type="button"
                            onClick={() => navigate('/inventory/items')}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                            title="View Item Master"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/inventory/ledger?itemId=${row.item.id}`)}
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                            title="View Stock Ledger"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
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

      {/* Reorder Modal (PR or PO) */}
      <Modal
        isOpen={Boolean(actionType && selectedAlert)}
        onClose={() => {
          setActionType(null);
          setSelectedAlert(null);
        }}
        title={
          actionType === 'pr'
            ? `Create Purchase Requisition: ${selectedAlert?.item.item_code || ''}`
            : `Create Purchase Order: ${selectedAlert?.item.item_code || ''}`
        }
        description={selectedAlert?.item.name}
        maxWidth="lg"
      >
        <form onSubmit={handleSubmitReorder} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Input
              label="Order Quantity"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={orderQty}
              onChange={e => setOrderQty(e.target.value)}
            />
            <Input
              label="Unit Purchase Rate (â‚¹)"
              type="number"
              step="0.01"
              min="0"
              required
              value={unitRate}
              onChange={e => setUnitRate(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Select
              label={actionType === 'po' ? 'Supplier / Vendor' : 'Preferred Supplier (Optional)'}
              required={actionType === 'po'}
              value={vendorId}
              onChange={e => setVendorId(e.target.value)}
            >
              <option value="">Select Supplier...</option>
              {vendors.map(v => (
                <option key={v.id} value={v.id}>
                  {v.company_name || v.name}
                </option>
              ))}
            </Select>
            <Select
              label="Destination Location"
              required={actionType === 'po'}
              value={destLocationId}
              onChange={e => setDestLocationId(e.target.value)}
            >
              <option value="">Select Destination...</option>
              {locations.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </div>

          <Input
            label={actionType === 'po' ? 'Expected Delivery Date' : 'Required By Date'}
            type="date"
            value={requiredDate}
            onChange={e => setRequiredDate(e.target.value)}
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setActionType(null);
                setSelectedAlert(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {actionType === 'pr' ? 'Submit Purchase Requisition' : 'Create Purchase Order'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
