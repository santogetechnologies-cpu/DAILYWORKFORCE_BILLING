import React, { useState, useEffect } from 'react';
import {
  ArrowDownToLine,
  Plus,
  CheckCircle2,
  FileCheck,
  ShoppingCart,
  ClipboardList,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { inventoryService } from '../../services/inventoryService';
import { vendorService } from '../../services/vendorService';
import { worksService } from '../../services/worksService';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';
import { StockNavTabs } from './components/StockNavTabs';
import { formatINR, formatQty } from './components/inventoryConstants';
import { PurchaseOrder, PurchaseRequisition } from '../../types/inventory';

type SubSection = 'grn' | 'po' | 'pr';

interface GrnDraftLine {
  item_id: string;
  po_item_id?: string;
  received_qty: string;
  accepted_qty: string;
  rejected_qty: string;
  unit_cost: string;
  gst_pct: string;
  batch_number: string;
  expiry_date: string;
}

interface PoDraftLine {
  item_id: string;
  ordered_qty: string;
  unit_rate: string;
  gst_pct: string;
}

export const StockInwardAndPurchaseView: React.FC = () => {
  const { branchId, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [section, setSection] = useState<SubSection>('grn');
  const [, setTick] = useState(0);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modals
  const [isGrnModalOpen, setIsGrnModalOpen] = useState(false);
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [isPrModalOpen, setIsPrModalOpen] = useState(false);

  // GRN Form State (empty defaults)
  const [grnType, setGrnType] = useState<'purchase_receipt' | 'opening_stock' | 'direct_inward' | ''>('');
  const [grnDate, setGrnDate] = useState('');
  const [grnPoId, setGrnPoId] = useState('');
  const [grnVendorId, setGrnVendorId] = useState('');
  const [grnLocationId, setGrnLocationId] = useState('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [supplierInvoiceDate, setSupplierInvoiceDate] = useState('');
  const [supportingDocRef, setSupportingDocRef] = useState('');
  const [grnRemarks, setGrnRemarks] = useState('');
  const [grnLines, setGrnLines] = useState<GrnDraftLine[]>([
    { item_id: '', received_qty: '', accepted_qty: '', rejected_qty: '', unit_cost: '', gst_pct: '', batch_number: '', expiry_date: '' },
  ]);

  // PO Form State (empty defaults)
  const [poPrId, setPoPrId] = useState('');
  const [poVendorId, setPoVendorId] = useState('');
  const [poLocationId, setPoLocationId] = useState('');
  const [poWorkId, setPoWorkId] = useState('');
  const [poDate, setPoDate] = useState('');
  const [poExpectedDate, setPoExpectedDate] = useState('');
  const [poDeliveryCharges, setPoDeliveryCharges] = useState('');
  const [poPaymentTerms, setPoPaymentTerms] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [poLines, setPoLines] = useState<PoDraftLine[]>([
    { item_id: '', ordered_qty: '', unit_rate: '', gst_pct: '' },
  ]);

  // PR Form State (empty defaults)
  const [prLocationId, setPrLocationId] = useState('');
  const [prWorkId, setPrWorkId] = useState('');
  const [prRequiredBy, setPrRequiredBy] = useState('');
  const [prPriority, setPrPriority] = useState<'normal' | 'urgent' | 'critical' | ''>('');
  const [prItemId, setPrItemId] = useState('');
  const [prQty, setPrQty] = useState('');
  const [prRate, setPrRate] = useState('');
  const [prNotes, setPrNotes] = useState('');

  useEffect(() => {
    return inventoryService.subscribe(() => setTick(t => t + 1));
  }, []);

  const items = inventoryService.getItems(false);
  const locations = inventoryService.getLocations();
  const vendors = vendorService.getVendors();
  const works = worksService.getWorks();
  const grns = inventoryService.getGoodsReceipts();
  const pos = inventoryService.getPurchaseOrders();
  const prs = inventoryService.getPurchaseRequisitions();

  const activeBranchId = isSuperAdmin
    ? (branchId && branchId !== 'ALL' ? branchId : undefined)
    : (profile?.branch_id || branchId);
  const userName = profile?.full_name || 'Inventory Manager';

  const notifyOk = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const resetGrnForm = () => {
    setGrnType('');
    setGrnDate('');
    setGrnPoId('');
    setGrnVendorId('');
    setGrnLocationId('');
    setSupplierInvoiceNo('');
    setSupplierInvoiceDate('');
    setSupportingDocRef('');
    setGrnRemarks('');
    setGrnLines([
      { item_id: '', received_qty: '', accepted_qty: '', rejected_qty: '', unit_cost: '', gst_pct: '', batch_number: '', expiry_date: '' },
    ]);
    setErrorMsg(null);
  };

  const openGrnFromPo = (po: PurchaseOrder) => {
    resetGrnForm();
    setGrnType('purchase_receipt');
    setGrnDate(new Date().toISOString().split('T')[0]);
    setGrnPoId(po.id);
    setGrnVendorId(po.vendor_id);
    setGrnLocationId(po.destination_location_id);
    const pendingLines: GrnDraftLine[] = (po.items || [])
      .filter(pi => pi.ordered_qty - pi.received_qty > 0)
      .map(pi => {
        const rem = pi.ordered_qty - pi.received_qty;
        return {
          item_id: pi.item_id,
          po_item_id: pi.id,
          received_qty: String(rem),
          accepted_qty: String(rem),
          rejected_qty: '0',
          unit_cost: String(pi.unit_rate),
          gst_pct: String(pi.gst_pct),
          batch_number: '',
          expiry_date: '',
        };
      });
    if (pendingLines.length > 0) {
      setGrnLines(pendingLines);
    }
    setSection('grn');
    setIsGrnModalOpen(true);
  };

  const handleSelectPoInGrn = (selectedPoId: string) => {
    setGrnPoId(selectedPoId);
    const po = pos.find(p => p.id === selectedPoId);
    if (!po) return;
    setGrnVendorId(po.vendor_id);
    setGrnLocationId(po.destination_location_id);
    const pendingLines = (po.items || [])
      .filter(pi => pi.ordered_qty - pi.received_qty > 0)
      .map(pi => {
        const rem = pi.ordered_qty - pi.received_qty;
        return {
          item_id: pi.item_id,
          po_item_id: pi.id,
          received_qty: String(rem),
          accepted_qty: String(rem),
          rejected_qty: '0',
          unit_cost: String(pi.unit_rate),
          gst_pct: String(pi.gst_pct),
          batch_number: '',
          expiry_date: '',
        };
      });
    if (pendingLines.length > 0) {
      setGrnLines(pendingLines);
    }
  };

  const handleSubmitGrn = async (e: React.FormEvent, approveImmediately: boolean) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!grnType || !grnDate || !grnLocationId) {
      setErrorMsg('Receipt Type, Received Date, and Destination Location are required.');
      return;
    }

    const validLines = grnLines.filter(l => l.item_id && Number(l.received_qty) > 0);
    if (validLines.length === 0) {
      setErrorMsg('Enter at least one valid item line with Received Quantity > 0.');
      return;
    }

    try {
      const payloadLines = validLines.map(l => {
        const rec = Number(l.received_qty);
        const acc = l.accepted_qty === '' ? rec : Number(l.accepted_qty);
        const rej = l.rejected_qty === '' ? Math.max(0, rec - acc) : Number(l.rejected_qty);
        if (acc + rej > rec + 0.001) {
          throw new Error('Accepted + Rejected quantity cannot exceed Received quantity.');
        }
        return {
          item_id: l.item_id,
          po_item_id: l.po_item_id,
          received_qty: rec,
          accepted_qty: acc,
          rejected_qty: rej,
          unit_cost: Number(l.unit_cost || 0),
          gst_pct: l.gst_pct === '' ? 18 : Number(l.gst_pct),
          batch_number: l.batch_number.trim() || undefined,
          expiry_date: l.expiry_date || undefined,
        };
      });

      const created = await inventoryService.createGoodsReceipt(
        {
          branch_id: activeBranchId,
          grn_number: `GRN-${Date.now().toString().slice(-6)}`,
          receipt_type: grnType,
          received_date: grnDate,
          po_id: grnPoId || undefined,
          vendor_id: grnVendorId || undefined,
          destination_location_id: grnLocationId,
          supplier_invoice_number: supplierInvoiceNo.trim() || undefined,
          supplier_invoice_date: supplierInvoiceDate || undefined,
          supporting_document_ref: supportingDocRef.trim() || undefined,
          received_by: userName,
          remarks: grnRemarks.trim() || undefined,
        },
        payloadLines,
        approveImmediately,
        userName
      );

      setIsGrnModalOpen(false);
      resetGrnForm();
      notifyOk(
        approveImmediately
          ? `Posted Goods Receipt ${created.grn_number} and updated stock balances & ledger.`
          : `Saved Goods Receipt ${created.grn_number} pending approval.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save Goods Receipt.');
    }
  };

  const handlePostGrn = async (grnId: string) => {
    try {
      const posted = await inventoryService.postGoodsReceipt(grnId, userName);
      notifyOk(`GRN ${posted.grn_number} approved & posted atomically to destination stock.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to post GRN.');
    }
  };

  const openPoFromPr = (pr: PurchaseRequisition) => {
    setPoPrId(pr.id);
    setPoLocationId(pr.location_id || '');
    setPoWorkId(pr.work_id || '');
    setPoDate(new Date().toISOString().split('T')[0]);
    setPoExpectedDate(pr.required_by_date || '');
    setPoVendorId(pr.items?.[0]?.preferred_vendor_id || '');
    setPoDeliveryCharges('');
    setPoPaymentTerms('');
    setPoNotes(`Converted from ${pr.pr_number}`);
    setPoLines(
      (pr.items || []).map(pi => ({
        item_id: pi.item_id,
        ordered_qty: String(pi.approved_qty || pi.requested_qty),
        unit_rate: String(pi.estimated_rate || ''),
        gst_pct: String(inventoryService.getItemById(pi.item_id)?.gst_rate_pct ?? 18),
      }))
    );
    setSection('po');
    setIsPoModalOpen(true);
  };

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!poVendorId || !poLocationId || !poDate) {
      setErrorMsg('Vendor, Destination Location, and Order Date are required.');
      return;
    }
    const valid = poLines.filter(l => l.item_id && Number(l.ordered_qty) > 0);
    if (valid.length === 0) {
      setErrorMsg('Add at least one valid PO item line.');
      return;
    }

    try {
      const po = inventoryService.createPurchaseOrder(
        {
          branch_id: activeBranchId,
          po_number: `PO-${Date.now().toString().slice(-6)}`,
          pr_id: poPrId || undefined,
          vendor_id: poVendorId,
          destination_location_id: poLocationId,
          work_id: poWorkId || undefined,
          order_date: poDate,
          expected_delivery_date: poExpectedDate || undefined,
          delivery_charges: Number(poDeliveryCharges || 0),
          payment_terms: poPaymentTerms.trim() || undefined,
          notes: poNotes.trim() || undefined,
          created_by: userName,
        },
        valid.map(l => ({
          item_id: l.item_id,
          ordered_qty: Number(l.ordered_qty),
          unit_rate: Number(l.unit_rate || 0),
          gst_pct: l.gst_pct === '' ? 18 : Number(l.gst_pct),
        }))
      );
      setIsPoModalOpen(false);
      setPoPrId('');
      setPoVendorId('');
      setPoLocationId('');
      setPoWorkId('');
      setPoDate('');
      setPoExpectedDate('');
      setPoDeliveryCharges('');
      setPoPaymentTerms('');
      setPoNotes('');
      setPoLines([{ item_id: '', ordered_qty: '', unit_rate: '', gst_pct: '' }]);
      notifyOk(`Created Purchase Order ${po.po_number}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create Purchase Order.');
    }
  };

  const handleCreatePr = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!prItemId || !prQty || !prPriority) {
      setErrorMsg('Item, Requested Quantity, and Priority are required.');
      return;
    }
    try {
      const item = inventoryService.getItemById(prItemId);
      const pr = inventoryService.createPurchaseRequisition(
        {
          branch_id: activeBranchId,
          pr_number: `PR-${Date.now().toString().slice(-6)}`,
          requisition_date: new Date().toISOString().split('T')[0],
          required_by_date: prRequiredBy || undefined,
          location_id: prLocationId || undefined,
          work_id: prWorkId || undefined,
          priority: prPriority,
          source: 'manual',
          requested_by: userName,
          notes: prNotes.trim() || undefined,
        },
        [
          {
            item_id: prItemId,
            preferred_vendor_id: item?.preferred_vendor_id,
            requested_qty: Number(prQty),
            estimated_rate: prRate === '' ? Number(item?.purchase_rate || 0) : Number(prRate),
          },
        ]
      );
      setIsPrModalOpen(false);
      setPrItemId('');
      setPrQty('');
      setPrRate('');
      setPrLocationId('');
      setPrWorkId('');
      setPrRequiredBy('');
      setPrPriority('');
      setPrNotes('');
      notifyOk(`Submitted Purchase Requisition ${pr.pr_number}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create Purchase Requisition.');
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200/70">
            <ArrowDownToLine className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Stock Inward, GRN & Procurement</h1>
            <p className="text-xs text-slate-500">
              Purchase Requisitions â†’ Purchase Orders â†’ Partial/Full Goods Receipts (GRN) â†’ Stock & Valuation Update
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            icon={<ClipboardList className="w-3.5 h-3.5" />}
            onClick={() => setIsPrModalOpen(true)}
          >
            New PR
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<ShoppingCart className="w-3.5 h-3.5" />}
            onClick={() => setIsPoModalOpen(true)}
          >
            New PO
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              resetGrnForm();
              setIsGrnModalOpen(true);
            }}
          >
            Record Inward / GRN
          </Button>
        </div>
      </div>

      <StockNavTabs />

      {/* Sub-navigation switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSection('grn')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
            section === 'grn'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Goods Receipts & Opening Stock ({grns.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('po')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
            section === 'po'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Purchase Orders ({pos.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('pr')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
            section === 'pr'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Purchase Requisitions ({prs.length})
        </button>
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

      {/* SECTION 1: GOODS RECEIPTS (GRN) */}
      {section === 'grn' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">GRN Number</th>
                  <th className="px-4 py-3">Type / Date</th>
                  <th className="px-4 py-3">PO / Supplier Invoice</th>
                  <th className="px-4 py-3">Destination Location</th>
                  <th className="px-4 py-3">Items Accepted</th>
                  <th className="px-4 py-3 text-right">Total Value</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {grns.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                      No Goods Receipts or Opening Stock postings recorded yet.
                    </td>
                  </tr>
                ) : (
                  grns.map(grn => (
                    <tr key={grn.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">{grn.grn_number}</td>
                      <td className="px-4 py-3">
                        <div className="capitalize font-medium text-slate-800">
                          {grn.receipt_type.replace('_', ' ')}
                        </div>
                        <div className="text-[11px] text-slate-400">{grn.received_date}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{grn.vendor_name || 'Direct / Opening'}</div>
                        <div className="text-[11px] text-slate-400">
                          {grn.po_number ? `PO: ${grn.po_number}` : ''}
                          {grn.supplier_invoice_number ? ` Â· Inv: ${grn.supplier_invoice_number}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{grn.location_name || grn.destination_location_id}</td>
                      <td className="px-4 py-3">
                        {(grn.items || []).map(it => (
                          <div key={it.id} className="text-[11px]">
                            {it.item_name || it.item_id}: <strong>+{formatQty(it.accepted_qty)}</strong> {it.uom}
                            {it.rejected_qty > 0 && (
                              <span className="text-rose-600 ml-1">(Rej: {formatQty(it.rejected_qty)})</span>
                            )}
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">{formatINR(grn.total_amount)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge
                          variant={
                            grn.status === 'posted' ? 'success' : grn.status === 'rejected' ? 'danger' : 'warning'
                          }
                          size="sm"
                          dot
                        >
                          {grn.status === 'posted' ? 'Posted to Stock' : 'Pending Approval'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {grn.status === 'pending_approval' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<FileCheck className="w-3.5 h-3.5" />}
                            onClick={() => handlePostGrn(grn.id)}
                          >
                            Approve & Post
                          </Button>
                        ) : (
                          <span className="text-[11px] text-slate-400">By {grn.approved_by}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* SECTION 2: PURCHASE ORDERS */}
      {section === 'po' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">PO Number</th>
                  <th className="px-4 py-3">Date / Delivery</th>
                  <th className="px-4 py-3">Vendor</th>
                  <th className="px-4 py-3">Destination</th>
                  <th className="px-4 py-3">Order Fulfillment</th>
                  <th className="px-4 py-3 text-right">PO Total (incl. GST)</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {pos.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                      No Purchase Orders created yet.
                    </td>
                  </tr>
                ) : (
                  pos.map(po => (
                    <tr key={po.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">{po.po_number}</td>
                      <td className="px-4 py-3">
                        <div>{po.order_date}</div>
                        <div className="text-[11px] text-slate-400">ETA: {po.expected_delivery_date || 'N/A'}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{po.vendor_name}</td>
                      <td className="px-4 py-3">{po.location_name}</td>
                      <td className="px-4 py-3">
                        {(po.items || []).map(pi => (
                          <div key={pi.id} className="text-[11px]">
                            {pi.item_name}: {formatQty(pi.received_qty)} / {formatQty(pi.ordered_qty)} {pi.uom}
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">{formatINR(po.total_amount)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge
                          variant={
                            po.status === 'received'
                              ? 'success'
                              : po.status === 'partially_received'
                                ? 'info'
                                : po.status === 'approved'
                                  ? 'purple'
                                  : 'warning'
                          }
                          size="sm"
                        >
                          {po.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {po.status === 'pending_approval' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                inventoryService.approvePurchaseOrder(po.id, userName);
                                notifyOk(`Approved Purchase Order ${po.po_number}.`);
                              }}
                            >
                              Approve PO
                            </Button>
                          )}
                          {(po.status === 'approved' || po.status === 'partially_received') && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => openGrnFromPo(po)}
                            >
                              Receive GRN
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* SECTION 3: PURCHASE REQUISITIONS */}
      {section === 'pr' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">PR Number</th>
                  <th className="px-4 py-3">Date / Source</th>
                  <th className="px-4 py-3">Items Requested</th>
                  <th className="px-4 py-3 text-right">Est. Total</th>
                  <th className="px-4 py-3 text-center">Priority / Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {prs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                      No Purchase Requisitions raised yet.
                    </td>
                  </tr>
                ) : (
                  prs.map(pr => (
                    <tr key={pr.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">{pr.pr_number}</td>
                      <td className="px-4 py-3">
                        <div>{pr.requisition_date}</div>
                        <div className="text-[11px] text-slate-400 capitalize">{pr.source.replace('_', ' ')}</div>
                      </td>
                      <td className="px-4 py-3">
                        {(pr.items || []).map(pi => (
                          <div key={pi.id} className="text-[11px]">
                            {pi.item_name}: <strong>{formatQty(pi.requested_qty)}</strong> {pi.uom}
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-3 text-right font-bold">{formatINR(pr.estimated_total)}</td>
                      <td className="px-4 py-3 text-center space-x-1">
                        <Badge variant={pr.priority === 'critical' ? 'danger' : pr.priority === 'urgent' ? 'warning' : 'neutral'} size="sm">
                          {pr.priority}
                        </Badge>
                        <Badge variant={pr.status === 'converted_to_po' || pr.status === 'approved' ? 'success' : 'warning'} size="sm">
                          {pr.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {pr.status === 'pending_approval' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                inventoryService.approvePurchaseRequisition(pr.id, userName);
                                notifyOk(`Approved PR ${pr.pr_number}.`);
                              }}
                            >
                              Approve PR
                            </Button>
                          )}
                          {pr.status === 'approved' && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => openPoFromPr(pr)}
                            >
                              Convert to PO
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* MODAL: RECORD GOODS RECEIPT / OPENING STOCK */}
      <Modal
        isOpen={isGrnModalOpen}
        onClose={() => setIsGrnModalOpen(false)}
        title="Stock Inward & Goods Receipt Note (GRN)"
        description="Post Opening Stock, PO Goods Receipt (full or partial), or Direct Purchase Receipt."
        maxWidth="3xl"
      >
        <form onSubmit={e => handleSubmitGrn(e, true)} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Select label="Receipt Type" required value={grnType} onChange={e => setGrnType(e.target.value as any)}>
              <option value="">Select Receipt Type...</option>
              <option value="purchase_receipt">Purchase Order Receipt (GRN)</option>
              <option value="opening_stock">Opening Stock Entry</option>
              <option value="direct_inward">Direct Purchase Inward</option>
            </Select>
            <Input
              label="Received Date"
              type="date"
              required
              value={grnDate}
              onChange={e => setGrnDate(e.target.value)}
            />
            <Select
              label="Destination Location"
              required
              value={grnLocationId}
              onChange={e => setGrnLocationId(e.target.value)}
            >
              <option value="">Select Location...</option>
              {locations.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.location_code})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Select
              label="Purchase Order Ref (Optional)"
              value={grnPoId}
              onChange={e => handleSelectPoInGrn(e.target.value)}
            >
              <option value="">No PO Linked</option>
              {pos
                .filter(p => p.status === 'approved' || p.status === 'partially_received')
                .map(p => (
                  <option key={p.id} value={p.id}>
                    {p.po_number} ({p.vendor_name})
                  </option>
                ))}
            </Select>
            <Select label="Supplier / Vendor" value={grnVendorId} onChange={e => setGrnVendorId(e.target.value)}>
              <option value="">Select Supplier...</option>
              {vendors.map(v => (
                <option key={v.id} value={v.id}>
                  {v.company_name || v.name}
                </option>
              ))}
            </Select>
            <Input
              label="Supplier Invoice No."
              value={supplierInvoiceNo}
              onChange={e => setSupplierInvoiceNo(e.target.value)}
              placeholder="e.g. INV-SUP-4091"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Input
              label="Supplier Invoice Date"
              type="date"
              value={supplierInvoiceDate}
              onChange={e => setSupplierInvoiceDate(e.target.value)}
            />
            <Input
              label="Supporting Document / LR / Waybill Ref"
              value={supportingDocRef}
              onChange={e => setSupportingDocRef(e.target.value)}
              placeholder="Delivery challan or e-Way bill reference"
            />
          </div>

          {/* Item Lines */}
          <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">Received Item Lines</span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setGrnLines(prev => [
                    ...prev,
                    { item_id: '', received_qty: '', accepted_qty: '', rejected_qty: '', unit_cost: '', gst_pct: '', batch_number: '', expiry_date: '' },
                  ])
                }
              >
                + Add Line
              </Button>
            </div>
            {grnLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end bg-white p-2.5 rounded-lg border border-slate-200">
                <div className="md:col-span-3">
                  <Select
                    label="Item"
                    required
                    value={line.item_id}
                    onChange={e => {
                      const itemId = e.target.value;
                      const found = items.find(it => it.id === itemId);
                      setGrnLines(prev =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                item_id: itemId,
                                unit_cost: found ? String(found.purchase_rate) : row.unit_cost,
                                gst_pct: found ? String(found.gst_rate_pct) : row.gst_pct,
                              }
                            : row
                        )
                      );
                    }}
                  >
                    <option value="">Select SKU...</option>
                    {items.map(it => (
                      <option key={it.id} value={it.id}>
                        {it.item_code} - {it.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="Received Qty"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={line.received_qty}
                    onChange={e => {
                      const val = e.target.value;
                      setGrnLines(prev =>
                        prev.map((row, i) => (i === idx ? { ...row, received_qty: val, accepted_qty: val, rejected_qty: '0' } : row))
                      );
                    }}
                    placeholder="Qty"
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="Accepted Qty"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={line.accepted_qty}
                    onChange={e =>
                      setGrnLines(prev =>
                        prev.map((row, i) => (i === idx ? { ...row, accepted_qty: e.target.value } : row))
                      )
                    }
                    placeholder="Accepted"
                  />
                </div>
                <div className="md:col-span-1">
                  <Input
                    label="Rejected"
                    type="number"
                    step="0.01"
                    min="0"
                    value={line.rejected_qty}
                    onChange={e =>
                      setGrnLines(prev =>
                        prev.map((row, i) => (i === idx ? { ...row, rejected_qty: e.target.value } : row))
                      )
                    }
                    placeholder="0"
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="Unit Cost (â‚¹)"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={line.unit_cost}
                    onChange={e =>
                      setGrnLines(prev =>
                        prev.map((row, i) => (i === idx ? { ...row, unit_cost: e.target.value } : row))
                      )
                    }
                    placeholder="Rate"
                  />
                </div>
                <div className="md:col-span-1">
                  <Input
                    label="Batch"
                    value={line.batch_number}
                    onChange={e =>
                      setGrnLines(prev =>
                        prev.map((row, i) => (i === idx ? { ...row, batch_number: e.target.value } : row))
                      )
                    }
                    placeholder="Lot"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  {grnLines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setGrnLines(prev => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Textarea
            label="Inspection Remarks"
            rows={2}
            value={grnRemarks}
            onChange={e => setGrnRemarks(e.target.value)}
            placeholder="Quality check observations or shortage/rejection remarks..."
          />

          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={() => setIsGrnModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="secondary" onClick={e => handleSubmitGrn(e as any, false)}>
              Save Pending Approval
            </Button>
            <Button type="submit" variant="primary">
              Approve & Post to Stock
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CREATE PURCHASE ORDER */}
      <Modal
        isOpen={isPoModalOpen}
        onClose={() => setIsPoModalOpen(false)}
        title="Create Purchase Order (PO)"
        description="Issue supplier purchase order with GST and delivery destination."
        maxWidth="2xl"
      >
        <form onSubmit={handleCreatePo} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Select label="Vendor / Supplier" required value={poVendorId} onChange={e => setPoVendorId(e.target.value)}>
              <option value="">Select Supplier...</option>
              {vendors.map(v => (
                <option key={v.id} value={v.id}>
                  {v.company_name || v.name}
                </option>
              ))}
            </Select>
            <Select label="Destination Location" required value={poLocationId} onChange={e => setPoLocationId(e.target.value)}>
              <option value="">Select Location...</option>
              {locations.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
            <Select label="Allocate to Work (Optional)" value={poWorkId} onChange={e => setPoWorkId(e.target.value)}>
              <option value="">General Inventory Stock</option>
              {works.map(w => (
                <option key={w.id} value={w.id}>
                  {w.work_number} - {w.title}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Input label="Order Date" type="date" required value={poDate} onChange={e => setPoDate(e.target.value)} />
            <Input label="Expected Delivery" type="date" value={poExpectedDate} onChange={e => setPoExpectedDate(e.target.value)} />
            <Input
              label="Delivery / Freight Charges (â‚¹)"
              type="number"
              step="0.01"
              min="0"
              value={poDeliveryCharges}
              onChange={e => setPoDeliveryCharges(e.target.value)}
              placeholder="0.00"
            />
          </div>

          <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-800">PO Material Lines</span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setPoLines(prev => [...prev, { item_id: '', ordered_qty: '', unit_rate: '', gst_pct: '' }])}
              >
                + Add Item
              </Button>
            </div>
            {poLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end bg-white p-2.5 rounded-lg border border-slate-200">
                <div className="md:col-span-5">
                  <Select
                    label="Item"
                    required
                    value={line.item_id}
                    onChange={e => {
                      const itemId = e.target.value;
                      const found = items.find(it => it.id === itemId);
                      setPoLines(prev =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                item_id: itemId,
                                unit_rate: found ? String(found.purchase_rate) : row.unit_rate,
                                gst_pct: found ? String(found.gst_rate_pct) : row.gst_pct,
                              }
                            : row
                        )
                      );
                    }}
                  >
                    <option value="">Select Material...</option>
                    {items.map(it => (
                      <option key={it.id} value={it.id}>
                        {it.item_code} - {it.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="Qty"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={line.ordered_qty}
                    onChange={e =>
                      setPoLines(prev => prev.map((r, i) => (i === idx ? { ...r, ordered_qty: e.target.value } : r)))
                    }
                    placeholder="Qty"
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="Unit Rate"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={line.unit_rate}
                    onChange={e =>
                      setPoLines(prev => prev.map((r, i) => (i === idx ? { ...r, unit_rate: e.target.value } : r)))
                    }
                    placeholder="Rate"
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="GST %"
                    type="number"
                    step="0.01"
                    min="0"
                    value={line.gst_pct}
                    onChange={e =>
                      setPoLines(prev => prev.map((r, i) => (i === idx ? { ...r, gst_pct: e.target.value } : r)))
                    }
                    placeholder="18"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  {poLines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPoLines(prev => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Input
            label="Payment Terms & Notes"
            value={poPaymentTerms}
            onChange={e => setPoPaymentTerms(e.target.value)}
            placeholder="e.g. 50% advance, 50% within 15 days of GRN"
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={() => setIsPoModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Purchase Order
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CREATE PURCHASE REQUISITION */}
      <Modal
        isOpen={isPrModalOpen}
        onClose={() => setIsPrModalOpen(false)}
        title="Create Purchase Requisition (PR)"
        description="Raise procurement request before issuing a Purchase Order."
        maxWidth="lg"
      >
        <form onSubmit={handleCreatePr} className="space-y-4">
          <Select label="Material Item" required value={prItemId} onChange={e => setPrItemId(e.target.value)}>
            <option value="">Select Material...</option>
            {items.map(it => (
              <option key={it.id} value={it.id}>
                {it.item_code} - {it.name}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Input label="Requested Qty" type="number" step="0.01" min="0.01" required value={prQty} onChange={e => setPrQty(e.target.value)} placeholder="Qty" />
            <Input label="Est. Unit Rate (â‚¹)" type="number" step="0.01" min="0" value={prRate} onChange={e => setPrRate(e.target.value)} placeholder="Optional" />
            <Select label="Priority" required value={prPriority} onChange={e => setPrPriority(e.target.value as any)}>
              <option value="">Select...</option>
              <option value="normal">Normal</option>
              <option value="urgent">Urgent</option>
              <option value="critical">Critical</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Select label="Required Location" value={prLocationId} onChange={e => setPrLocationId(e.target.value)}>
              <option value="">Select Location...</option>
              {locations.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
            <Select label="Linked Work" value={prWorkId} onChange={e => setPrWorkId(e.target.value)}>
              <option value="">General Stock</option>
              {works.map(w => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </Select>
            <Input label="Required By Date" type="date" value={prRequiredBy} onChange={e => setPrRequiredBy(e.target.value)} />
          </div>

          <Textarea label="Justification / Notes" rows={2} value={prNotes} onChange={e => setPrNotes(e.target.value)} placeholder="Reason for procurement..." />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={() => setIsPrModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Submit PR
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
