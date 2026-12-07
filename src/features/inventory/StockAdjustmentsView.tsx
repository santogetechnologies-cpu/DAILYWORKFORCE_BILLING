import React, { useState, useEffect } from 'react';
import {
  SlidersHorizontal,
  Plus,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { inventoryService } from '../../services/inventoryService';
import { StockAdjustmentType } from '../../types/inventory';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin, normalizeUserRole } from '../../types/auth';
import { StockNavTabs } from './components/StockNavTabs';
import {
  ADJUSTMENT_TYPE_LABELS,
  ADJUSTMENT_TYPE_OPTIONS,
  formatINR,
  formatQty,
} from './components/inventoryConstants';

export const StockAdjustmentsView: React.FC = () => {
  const { branchId, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);
  const normRole = normalizeUserRole(role);
  const canApproveAdjustments = isSuperAdmin || normRole === 'manager';

  const [, setTick] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Empty Form State for manual entry
  const [adjustmentDate, setAdjustmentDate] = useState('');
  const [locationId, setLocationId] = useState('');
  const [adjustmentType, setAdjustmentType] = useState<StockAdjustmentType | ''>('');
  const [itemId, setItemId] = useState('');
  const [actualQuantity, setActualQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [supportingEvidence, setSupportingEvidence] = useState('');
  const [lineRemarks, setLineRemarks] = useState('');

  useEffect(() => {
    return inventoryService.subscribe(() => setTick(t => t + 1));
  }, []);

  const adjustments = inventoryService.getStockAdjustments();
  const locations = inventoryService.getLocations();
  const items = inventoryService.getItems(false);
  const balances = inventoryService.getStockBalances();

  const activeBranchId = isSuperAdmin
    ? (branchId && branchId !== 'ALL' ? branchId : undefined)
    : (profile?.branch_id || branchId);

  const selectedBal =
    itemId && locationId
      ? balances.find(b => b.item_id === itemId && b.location_id === locationId)
      : undefined;
  const systemQty = Number(selectedBal?.quantity_on_hand ?? 0);
  const actualNum = actualQuantity === '' ? null : Number(actualQuantity);
  const diffQty = actualNum !== null && !Number.isNaN(actualNum) ? Number((actualNum - systemQty).toFixed(2)) : null;

  const resetForm = () => {
    setAdjustmentDate('');
    setLocationId('');
    setAdjustmentType('');
    setItemId('');
    setActualQuantity('');
    setReason('');
    setSupportingEvidence('');
    setLineRemarks('');
    setErrorMsg(null);
  };

  const handleSubmitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!adjustmentDate || !locationId || !adjustmentType || !itemId || actualQuantity === '' || !reason.trim()) {
      setErrorMsg('Date, Location, Adjustment Type, Item, Actual Counted Quantity, and Reason are required.');
      return;
    }

    const actual = Number(actualQuantity);
    if (Number.isNaN(actual) || actual < 0) {
      setErrorMsg('Actual physical quantity cannot be negative.');
      return;
    }

    try {
      const created = await inventoryService.createStockAdjustment(
        {
          branch_id: activeBranchId,
          adjustment_number: `ADJ-${Date.now().toString().slice(-6)}`,
          adjustment_date: adjustmentDate,
          location_id: locationId,
          adjustment_type: adjustmentType,
          reason: reason.trim(),
          supporting_evidence: supportingEvidence.trim() || undefined,
          requires_approval: true,
          requested_by: profile?.full_name || 'Storekeeper',
          requested_by_id: profile?.id,
        },
        [
          {
            item_id: itemId,
            actual_quantity: actual,
            remarks: lineRemarks.trim() || undefined,
          },
        ]
      );
      setIsModalOpen(false);
      resetForm();
      setSuccessMsg(`Created Stock Adjustment ${created.adjustment_number} pending Manager/Owner approval.`);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create stock adjustment.');
    }
  };

  const handleApproval = async (adjId: string, approve: boolean) => {
    try {
      const res = await inventoryService.approveStockAdjustment(
        adjId,
        approve,
        profile?.full_name || 'Manager / Owner',
        role,
        approve ? undefined : 'Rejected during verification review'
      );
      setSuccessMsg(
        approve
          ? `Approved Stock Adjustment ${res.adjustment_number} and posted immutable variance ledger entry.`
          : `Rejected Stock Adjustment ${res.adjustment_number}.`
      );
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Approval action failed.');
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-purple-50 text-purple-700 rounded-xl border border-purple-200/70">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Stock Adjustments & Physical Variance</h1>
            <p className="text-xs text-slate-500">
              Physical Count, Excess/Shortage, Damaged, Expired & Missing Write-offs with Manager/Owner Approval
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
        >
          Record Stock Adjustment
        </Button>
      </div>

      <StockNavTabs />

      <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>
          Governance Rule: All physical stock adjustments require <strong>Manager or Owner/Superadmin approval</strong> before updating stock balances and audit logs.
        </span>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs flex items-center gap-2 font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Adjustment No</th>
                <th className="px-4 py-3">Date / Type</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Item Variance (Sys â†’ Actual = Diff)</th>
                <th className="px-4 py-3 text-right">Variance Value</th>
                <th className="px-4 py-3">Reason & Evidence</th>
                <th className="px-4 py-3 text-center">Approval Status</th>
                <th className="px-4 py-3 text-right">Manager Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {adjustments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                    No stock adjustment requests submitted yet.
                  </td>
                </tr>
              ) : (
                adjustments.map(adj => (
                  <tr key={adj.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">{adj.adjustment_number}</td>
                    <td className="px-4 py-3">
                      <div>{adj.adjustment_date}</div>
                      <Badge variant="purple" size="sm">
                        {ADJUSTMENT_TYPE_LABELS[adj.adjustment_type]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{adj.location_name || adj.location_id}</td>
                    <td className="px-4 py-3">
                      {(adj.items || []).map(it => (
                        <div key={it.id} className="text-[11px]">
                          <strong>{it.item_name}</strong>: {formatQty(it.system_quantity)} â†’ {formatQty(it.actual_quantity)}{' '}
                          <span
                            className={`font-bold ${
                              it.difference_quantity >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            ({it.difference_quantity >= 0 ? `+${it.difference_quantity}` : it.difference_quantity}{' '}
                            {it.uom})
                          </span>
                        </div>
                      ))}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold ${
                        adj.total_variance_value >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatINR(adj.total_variance_value)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800">{adj.reason}</div>
                      {adj.supporting_evidence && (
                        <div className="text-[11px] text-slate-400">Ref: {adj.supporting_evidence}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        variant={
                          adj.status === 'approved'
                            ? 'success'
                            : adj.status === 'rejected'
                              ? 'danger'
                              : 'warning'
                        }
                        size="sm"
                        dot
                      >
                        {adj.status === 'approved'
                          ? 'Approved'
                          : adj.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending Approval'}
                      </Badge>
                      {adj.approved_by && (
                        <div className="text-[11px] text-slate-400 mt-0.5">By {adj.approved_by}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {adj.status === 'pending_approval' ? (
                        canApproveAdjustments ? (
                          <div className="inline-flex gap-1">
                            <Button
                              size="sm"
                              variant="primary"
                              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() => handleApproval(adj.id, true)}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<XCircle className="w-3.5 h-3.5 text-rose-600" />}
                              onClick={() => handleApproval(adj.id, false)}
                            >
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-amber-700 font-medium">Awaiting Manager/Owner</span>
                        )
                      ) : (
                        <span className="text-[11px] text-slate-400">Finalized</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: Record Adjustment */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Record Physical Stock Adjustment"
        description="System quantity is compared automatically against physical count."
        maxWidth="xl"
      >
        <form onSubmit={handleSubmitAdjustment} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Input
              label="Adjustment Date"
              type="date"
              required
              value={adjustmentDate}
              onChange={e => setAdjustmentDate(e.target.value)}
            />
            <Select label="Stock Location" required value={locationId} onChange={e => setLocationId(e.target.value)}>
              <option value="">Select Location...</option>
              {locations.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
            <Select
              label="Adjustment Type"
              required
              value={adjustmentType}
              onChange={e => setAdjustmentType(e.target.value as any)}
            >
              <option value="">Select Type...</option>
              {ADJUSTMENT_TYPE_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Select label="Inventory Item" required value={itemId} onChange={e => setItemId(e.target.value)}>
              <option value="">Select SKU...</option>
              {items.map(it => (
                <option key={it.id} value={it.id}>
                  {it.item_code} - {it.name} ({it.uom})
                </option>
              ))}
            </Select>
            <Input
              label="Actual Counted Quantity"
              type="number"
              step="0.01"
              min="0"
              required
              value={actualQuantity}
              onChange={e => setActualQuantity(e.target.value)}
              placeholder="Enter physical count"
            />
          </div>

          {itemId && locationId && (
            <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <div>
                <div className="text-slate-400">System Quantity</div>
                <div className="font-bold text-slate-900 mt-0.5">{formatQty(systemQty)}</div>
              </div>
              <div>
                <div className="text-slate-400">Actual Quantity</div>
                <div className="font-bold text-slate-900 mt-0.5">{actualNum !== null ? formatQty(actualNum) : 'â€”'}</div>
              </div>
              <div>
                <div className="text-slate-400">Difference Variance</div>
                <div
                  className={`font-bold mt-0.5 ${
                    diffQty === null ? 'text-slate-400' : diffQty >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {diffQty !== null ? (diffQty >= 0 ? `+${diffQty}` : diffQty) : 'â€”'}
                </div>
              </div>
            </div>
          )}

          <Textarea
            label="Adjustment Reason"
            required
            rows={2}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Explain cause of excess, shortage, damage, or expiry..."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Input
              label="Supporting Evidence Ref"
              value={supportingEvidence}
              onChange={e => setSupportingEvidence(e.target.value)}
              placeholder="Audit sheet no. / Photo / Sign-off reference"
            />
            <Input
              label="Line Remarks (Optional)"
              value={lineRemarks}
              onChange={e => setLineRemarks(e.target.value)}
              placeholder="Additional verification details"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Submit for Approval
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
