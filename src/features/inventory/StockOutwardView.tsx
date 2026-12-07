import React, { useState, useEffect } from 'react';
import {
  ArrowUpFromLine,
  Plus,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Flame,
  Hammer,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { inventoryService } from '../../services/inventoryService';
import { worksService } from '../../services/worksService';
import { workforceService } from '../../services/workforceService';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';
import { StockNavTabs } from './components/StockNavTabs';
import { MOVEMENT_TYPE_LABELS, formatINR, formatQty } from './components/inventoryConstants';
import { StockMovementType } from '../../types/inventory';

type OutwardMode = Extract<
  StockMovementType,
  'issue_to_site' | 'issue_to_workshop' | 'issue_to_employee' | 'consumption' | 'return_to_store' | 'scrap_wastage'
>;

export const StockOutwardView: React.FC = () => {
  const { branchId, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [, setTick] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Empty initial form state for manual entry
  const [txType, setTxType] = useState<OutwardMode | ''>('');
  const [movementDate, setMovementDate] = useState('');
  const [itemId, setItemId] = useState('');
  const [sourceLocationId, setSourceLocationId] = useState('');
  const [destinationLocationId, setDestinationLocationId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [workId, setWorkId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [approvedBy, setApprovedBy] = useState('');
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    return inventoryService.subscribe(() => setTick(t => t + 1));
  }, []);

  const items = inventoryService.getItems(false);
  const locations = inventoryService.getLocations();
  const works = worksService.getWorks();
  const workers = workforceService.getWorkers();
  const balances = inventoryService.getStockBalances();

  const outwardTypes = new Set<StockMovementType>([
    'issue_to_site',
    'issue_to_workshop',
    'issue_to_employee',
    'consumption',
    'return_to_store',
    'scrap_wastage',
  ]);
  const outwardMovements = inventoryService
    .getStockMovements()
    .filter(m => outwardTypes.has(m.transaction_type));

  const activeBranchId = isSuperAdmin
    ? (branchId && branchId !== 'ALL' ? branchId : undefined)
    : (profile?.branch_id || branchId);

  const selectedBalance =
    itemId && sourceLocationId
      ? balances.find(b => b.item_id === itemId && b.location_id === sourceLocationId)
      : undefined;
  const availableAtSource = selectedBalance
    ? Math.max(0, Number(selectedBalance.quantity_on_hand) - Number(selectedBalance.reserved_quantity || 0))
    : 0;

  const resetForm = () => {
    setTxType('');
    setMovementDate('');
    setItemId('');
    setSourceLocationId('');
    setDestinationLocationId('');
    setQuantity('');
    setWorkId('');
    setEmployeeId('');
    setReferenceNumber('');
    setApprovedBy('');
    setRemarks('');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!txType || !movementDate || !itemId || !sourceLocationId || !quantity) {
      setErrorMsg('Transaction Type, Date, Item, Source Location, and Quantity are required.');
      return;
    }

    const qtyNum = Number(quantity);
    if (!qtyNum || qtyNum <= 0) {
      setErrorMsg('Quantity must be greater than zero.');
      return;
    }

    if (txType === 'consumption' && !workId) {
      setErrorMsg('Select the Target Work / Project to allocate material consumption cost.');
      return;
    }

    if (txType === 'return_to_store' && !destinationLocationId) {
      setErrorMsg('Select the Receiving Store Location to restore returned material.');
      return;
    }

    setSubmitting(true);
    try {
      const mov = await inventoryService.postStockOutward({
        branch_id: activeBranchId,
        movement_date: movementDate,
        transaction_type: txType,
        item_id: itemId,
        source_location_id: sourceLocationId,
        destination_location_id: destinationLocationId || undefined,
        quantity: qtyNum,
        work_id: workId || undefined,
        employee_id: employeeId || undefined,
        reference_number: referenceNumber.trim() || undefined,
        approved_by: approvedBy.trim() || profile?.full_name || 'Supervisor',
        remarks: remarks.trim() || undefined,
        created_by_name: profile?.full_name || 'Storekeeper',
      });
      setIsModalOpen(false);
      resetForm();
      setSuccessMsg(
        `Posted ${MOVEMENT_TYPE_LABELS[mov.transaction_type]} (${mov.transaction_number}) Â· Running balance: ${formatQty(mov.running_balance)}.`
      );
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to record stock outward transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-50 text-amber-700 rounded-xl border border-amber-200/70">
            <ArrowUpFromLine className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Stock Outward, Issues, Consumption & Returns</h1>
            <p className="text-xs text-slate-500">
              Material Issues to Site/Workshop/Employee Â· Consumption Cost Allocation Â· Returns & Scrap with Negative Stock Protection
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
          New Outward / Return
        </Button>
      </div>

      <StockNavTabs />

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Outward Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">Issues & Transfers Out</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {outwardMovements.filter(m => m.transaction_type.startsWith('issue_')).length} txns
            </div>
          </div>
          <Hammer className="w-5 h-5 text-blue-600" />
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">Material Consumption Cost</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {formatINR(
                outwardMovements
                  .filter(m => m.transaction_type === 'consumption')
                  .reduce((s, m) => s + m.total_value, 0)
              )}
            </div>
          </div>
          <Flame className="w-5 h-5 text-amber-600" />
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">Materials Returned to Store</div>
            <div className="text-xl font-bold text-emerald-700 mt-0.5">
              {outwardMovements.filter(m => m.transaction_type === 'return_to_store').length} returns
            </div>
          </div>
          <RotateCcw className="w-5 h-5 text-emerald-600" />
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Transaction No</th>
                <th className="px-4 py-3">Date / Type</th>
                <th className="px-4 py-3">Material Item</th>
                <th className="px-4 py-3">Source â†’ Destination / Work</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3 text-right">Value (Purchase Cost)</th>
                <th className="px-4 py-3">Issued / Approved By</th>
                <th className="px-4 py-3">Reference / Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {outwardMovements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                    No material outward, consumption, or return entries recorded yet.
                  </td>
                </tr>
              ) : (
                outwardMovements.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{m.transaction_number}</td>
                    <td className="px-4 py-3">
                      <div>{m.movement_date}</div>
                      <Badge
                        variant={
                          m.transaction_type === 'return_to_store'
                            ? 'success'
                            : m.transaction_type === 'scrap_wastage'
                              ? 'danger'
                              : 'warning'
                        }
                        size="sm"
                      >
                        {MOVEMENT_TYPE_LABELS[m.transaction_type]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{m.item_name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{m.item_code}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {m.source_location_name || m.location_name || 'â€”'}
                        {m.destination_location_name ? ` â†’ ${m.destination_location_name}` : ''}
                      </div>
                      {m.work_title && <div className="text-[11px] text-emerald-700">Work: {m.work_title}</div>}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {m.direction === 'in' ? '+' : '-'}
                      {formatQty(m.quantity)} {m.uom}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-800">{formatINR(m.total_value)}</td>
                    <td className="px-4 py-3">
                      <div>By: {m.created_by_name}</div>
                      {m.approved_by && <div className="text-[11px] text-slate-400">Appr: {m.approved_by}</div>}
                    </td>
                    <td className="px-4 py-3">
                      {m.reference_number && <div className="font-mono text-[11px] text-slate-700">{m.reference_number}</div>}
                      <div className="text-[11px] text-slate-500 truncate max-w-[180px]">{m.remarks || 'â€”'}</div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Outward Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Record Stock Outward / Consumption / Return"
        description="Atomic inventory issue & consumption posting with live negative stock validation."
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Select label="Transaction Type" required value={txType} onChange={e => setTxType(e.target.value as any)}>
              <option value="">Select Outward Action...</option>
              <option value="issue_to_site">Material Issue to Site</option>
              <option value="issue_to_workshop">Material Issue to Workshop</option>
              <option value="issue_to_employee">Material Issue to Employee</option>
              <option value="consumption">Material Consumption (Allocates Project Cost)</option>
              <option value="return_to_store">Material Return to Store (Restores Stock)</option>
              <option value="scrap_wastage">Scrap / Wastage Write-Off</option>
            </Select>
            <Input
              label="Transaction Date"
              type="date"
              required
              value={movementDate}
              onChange={e => setMovementDate(e.target.value)}
            />
            <Input
              label="Reference / Issue Slip No."
              value={referenceNumber}
              onChange={e => setReferenceNumber(e.target.value)}
              placeholder="e.g. ISS-2026-019"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Select label="Material Item" required value={itemId} onChange={e => setItemId(e.target.value)}>
              <option value="">Select SKU...</option>
              {items.map(it => (
                <option key={it.id} value={it.id}>
                  {it.item_code} - {it.name} ({it.uom})
                </option>
              ))}
            </Select>
            <Select
              label={txType === 'return_to_store' ? 'Returning From (Site / Source Location)' : 'Source Stock Location'}
              required
              value={sourceLocationId}
              onChange={e => setSourceLocationId(e.target.value)}
            >
              <option value="">Select Source Location...</option>
              {locations.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.location_code})
                </option>
              ))}
            </Select>
          </div>

          {itemId && sourceLocationId && (
            <div className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs flex items-center justify-between">
              <span className="text-slate-600">Available to Issue at Selected Source Location:</span>
              <span className={`font-bold ${availableAtSource > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                {formatQty(availableAtSource)} {items.find(i => i.id === itemId)?.uom}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Input
              label="Quantity"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={quantity}
              onChange={e => setQuantity(e.target.value)}
              placeholder="Enter qty"
            />
            {(txType === 'issue_to_site' || txType === 'issue_to_workshop' || txType === 'return_to_store') && (
              <Select
                label={txType === 'return_to_store' ? 'Restore Into Store Location' : 'Destination Tracked Location'}
                required={txType === 'return_to_store'}
                value={destinationLocationId}
                onChange={e => setDestinationLocationId(e.target.value)}
              >
                <option value="">Select Location...</option>
                {locations.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            )}
            {txType === 'issue_to_employee' && (
              <Select label="Receiving Employee / Worker" value={employeeId} onChange={e => setEmployeeId(e.target.value)}>
                <option value="">Select Worker...</option>
                {workers.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.worker_code} - {w.full_name}
                  </option>
                ))}
              </Select>
            )}
            <Select
              label={txType === 'consumption' ? 'Work / Project (Required for Cost Allocation)' : 'Work / Project (Optional)'}
              required={txType === 'consumption'}
              value={workId}
              onChange={e => setWorkId(e.target.value)}
            >
              <option value="">Select Project...</option>
              {works.map(w => (
                <option key={w.id} value={w.id}>
                  {w.work_number} - {w.title}
                </option>
              ))}
            </Select>
          </div>

          <Input
            label="Approved By"
            value={approvedBy}
            onChange={e => setApprovedBy(e.target.value)}
            placeholder="Manager / Site Supervisor name"
          />

          <Textarea
            label="Remarks / Usage Purpose"
            rows={2}
            value={remarks}
            onChange={e => setRemarks(e.target.value)}
            placeholder="Describe work section, floor, or return condition..."
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              Post Transaction
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
