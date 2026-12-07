import React, { useState, useEffect } from 'react';
import { AlertCircle } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { Input, Select, Textarea } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { inventoryService } from '../../../services/inventoryService';
import { vendorService } from '../../../services/vendorService';
import { InventoryItem, ItemCategory } from '../../../types/inventory';
import { CATEGORY_OPTIONS } from './inventoryConstants';

interface ItemFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem?: InventoryItem | null;
  branchId?: string;
  userName?: string;
  onSaved: (message: string) => void;
}

export const ItemFormModal: React.FC<ItemFormModalProps> = ({
  isOpen,
  onClose,
  editingItem,
  branchId,
  userName = 'Inventory Manager',
  onSaved,
}) => {
  const [itemCode, setItemCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ItemCategory | ''>('');
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [uom, setUom] = useState('');
  const [purchaseRate, setPurchaseRate] = useState('');
  const [sellingRate, setSellingRate] = useState('');
  const [gstRatePct, setGstRatePct] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [standardWastagePct, setStandardWastagePct] = useState('');
  const [minStockLevel, setMinStockLevel] = useState('');
  const [reorderQuantity, setReorderQuantity] = useState('');
  const [preferredVendorId, setPreferredVendorId] = useState('');
  const [hasBatchTracking, setHasBatchTracking] = useState(false);
  const [expiryTracking, setExpiryTracking] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [openingLocationId, setOpeningLocationId] = useState('');
  const [openingQty, setOpeningQty] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const vendors = vendorService.getVendors();
  const locations = inventoryService.getLocations();

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingItem) {
      setItemCode(editingItem.item_code || '');
      setName(editingItem.name || '');
      setCategory(editingItem.category || '');
      setSubcategory(editingItem.subcategory || '');
      setDescription(editingItem.description || '');
      setUom(editingItem.uom || '');
      setPurchaseRate(editingItem.purchase_rate !== undefined ? String(editingItem.purchase_rate) : '');
      setSellingRate(editingItem.selling_rate !== undefined ? String(editingItem.selling_rate) : '');
      setGstRatePct(editingItem.gst_rate_pct !== undefined ? String(editingItem.gst_rate_pct) : '');
      setHsnCode(editingItem.hsn_code || '');
      setStandardWastagePct(
        editingItem.standard_wastage_pct !== undefined ? String(editingItem.standard_wastage_pct) : ''
      );
      setMinStockLevel(editingItem.min_stock_level !== undefined ? String(editingItem.min_stock_level) : '');
      setReorderQuantity(editingItem.reorder_quantity !== undefined ? String(editingItem.reorder_quantity) : '');
      setPreferredVendorId(editingItem.preferred_vendor_id || '');
      setHasBatchTracking(Boolean(editingItem.has_batch_tracking));
      setExpiryTracking(Boolean(editingItem.expiry_tracking));
      setIsActive(editingItem.is_active !== false);
      setOpeningLocationId('');
      setOpeningQty('');
    } else {
      setItemCode('');
      setName('');
      setCategory('');
      setSubcategory('');
      setDescription('');
      setUom('');
      setPurchaseRate('');
      setSellingRate('');
      setGstRatePct('');
      setHsnCode('');
      setStandardWastagePct('');
      setMinStockLevel('');
      setReorderQuantity('');
      setPreferredVendorId('');
      setHasBatchTracking(false);
      setExpiryTracking(false);
      setIsActive(true);
      setOpeningLocationId('');
      setOpeningQty('');
    }
  }, [isOpen, editingItem]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!itemCode.trim() || !name.trim() || !category || !uom.trim()) {
      setErrorMsg('Please fill Item Code / SKU, Item Name, Category, and Unit of Measurement.');
      return;
    }

    const pRate = Number(purchaseRate);
    const sRate = Number(sellingRate || 0);
    const gst = gstRatePct === '' ? 0 : Number(gstRatePct);
    const wastage = standardWastagePct === '' ? 0 : Number(standardWastagePct);
    const minLevel = minStockLevel === '' ? 0 : Number(minStockLevel);
    const reorderQty = reorderQuantity === '' ? 0 : Number(reorderQuantity);

    if (Number.isNaN(pRate) || pRate < 0 || sRate < 0 || minLevel < 0 || reorderQty < 0) {
      setErrorMsg('Rates and stock quantities must be valid non-negative numbers.');
      return;
    }

    const vendorObj = vendors.find(v => v.id === preferredVendorId);

    setSubmitting(true);
    try {
      if (editingItem) {
        inventoryService.updateItem(editingItem.id, {
          item_code: itemCode.trim(),
          name: name.trim(),
          category: category as ItemCategory,
          subcategory: subcategory.trim() || undefined,
          description: description.trim() || undefined,
          uom: uom.trim(),
          purchase_rate: pRate,
          selling_rate: sRate,
          gst_rate_pct: gst,
          hsn_code: hsnCode.trim() || undefined,
          standard_wastage_pct: wastage,
          min_stock_level: minLevel,
          reorder_quantity: reorderQty,
          preferred_vendor_id: preferredVendorId || undefined,
          primary_vendor_name: vendorObj ? (vendorObj.company_name || vendorObj.name) : undefined,
          has_batch_tracking: hasBatchTracking,
          expiry_tracking: expiryTracking,
          is_active: isActive,
        });
        onSaved(`Updated item "${name.trim()}" (${itemCode.trim().toUpperCase()}).`);
      } else {
        const created = inventoryService.createItem({
          branch_id: branchId,
          item_code: itemCode.trim(),
          name: name.trim(),
          category: category as ItemCategory,
          subcategory: subcategory.trim() || undefined,
          description: description.trim() || undefined,
          uom: uom.trim(),
          purchase_rate: pRate,
          selling_rate: sRate,
          gst_rate_pct: gst,
          hsn_code: hsnCode.trim() || undefined,
          standard_wastage_pct: wastage,
          min_stock_level: minLevel,
          reorder_quantity: reorderQty,
          preferred_vendor_id: preferredVendorId || undefined,
          primary_vendor_name: vendorObj ? (vendorObj.company_name || vendorObj.name) : undefined,
          has_batch_tracking: hasBatchTracking,
          expiry_tracking: expiryTracking,
          is_billable: true,
          is_active: isActive,
        });

        const openQtyNum = Number(openingQty || 0);
        if (openQtyNum > 0) {
          const targetLocId =
            openingLocationId ||
            locations.find(l => l.location_type === 'main_godown')?.id ||
            locations[0]?.id;
          if (!targetLocId) {
            throw new Error('Item created, but no Stock Location exists to post Opening Stock.');
          }
          await inventoryService.createGoodsReceipt(
            {
              branch_id: branchId,
              grn_number: `OPEN-${created.item_code}-${Date.now().toString().slice(-4)}`,
              receipt_type: 'opening_stock',
              received_date: new Date().toISOString().split('T')[0],
              destination_location_id: targetLocId,
              received_by: userName,
              remarks: `Initial Opening Stock for ${created.item_code}`,
            },
            [
              {
                item_id: created.id,
                received_qty: openQtyNum,
                accepted_qty: openQtyNum,
                rejected_qty: 0,
                unit_cost: pRate,
                gst_pct: gst,
              },
            ],
            true,
            userName
          );
        }
        onSaved(`Created SKU "${created.name}" (${created.item_code}).`);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save inventory item.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingItem ? `Edit Inventory Item: ${editingItem.item_code}` : 'Add New Inventory Master Item'}
      description="Configure SKU, cost & selling rates, tax metadata, reorder thresholds, and tracking flags."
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
          <Input
            label="Item Code / SKU"
            required
            value={itemCode}
            onChange={e => setItemCode(e.target.value)}
            placeholder="e.g. MAT-CEM-050"
          />
          <div className="md:col-span-2">
            <Input
              label="Item Name"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. UltraTech OPC 53 Grade Cement (50kg)"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <Select
            label="Category"
            required
            value={category}
            onChange={e => setCategory(e.target.value as ItemCategory)}
          >
            <option value="">Select Category...</option>
            {CATEGORY_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
          <Input
            label="Subcategory"
            value={subcategory}
            onChange={e => setSubcategory(e.target.value)}
            placeholder="e.g. Structural / PVC / Cables"
          />
          <Input
            label="Unit of Measurement (UOM)"
            required
            value={uom}
            onChange={e => setUom(e.target.value)}
            placeholder="Nos, Bags, Rft, Kg, Ltr"
          />
        </div>

        <Textarea
          label="Description / Technical Specification"
          rows={2}
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Material grade, dimensions, brand, or specification notes..."
        />

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <Input
            label="Purchase Rate (₹)"
            type="number"
            step="0.01"
            min="0"
            required
            value={purchaseRate}
            onChange={e => setPurchaseRate(e.target.value)}
            placeholder="0.00"
          />
          <Input
            label="Selling Rate (₹)"
            type="number"
            step="0.01"
            min="0"
            value={sellingRate}
            onChange={e => setSellingRate(e.target.value)}
            placeholder="0.00"
          />
          <Input
            label="GST (%)"
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={gstRatePct}
            onChange={e => setGstRatePct(e.target.value)}
            placeholder="e.g. 18"
          />
          <Input
            label="HSN Code"
            value={hsnCode}
            onChange={e => setHsnCode(e.target.value)}
            placeholder="e.g. 2523"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
          <Input
            label="Std Wastage (%)"
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={standardWastagePct}
            onChange={e => setStandardWastagePct(e.target.value)}
            placeholder="e.g. 5"
          />
          <Input
            label="Minimum Stock Level"
            type="number"
            step="0.01"
            min="0"
            required
            value={minStockLevel}
            onChange={e => setMinStockLevel(e.target.value)}
            placeholder="Reorder trigger qty"
          />
          <Input
            label="Reorder Quantity"
            type="number"
            step="0.01"
            min="0"
            required
            value={reorderQuantity}
            onChange={e => setReorderQuantity(e.target.value)}
            placeholder="Suggested order qty"
          />
          <Select
            label="Preferred Supplier"
            value={preferredVendorId}
            onChange={e => setPreferredVendorId(e.target.value)}
          >
            <option value="">Select Supplier...</option>
            {vendors.map(v => (
              <option key={v.id} value={v.id}>
                {v.company_name || v.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={hasBatchTracking}
              onChange={e => setHasBatchTracking(e.target.checked)}
              className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            Batch / Lot Tracking Enabled
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={expiryTracking}
              onChange={e => setExpiryTracking(e.target.checked)}
              className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            Expiry Date Tracking Enabled
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={e => setIsActive(e.target.checked)}
              className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            Item Active in Catalog
          </label>
        </div>

        {!editingItem && (
          <div className="p-3.5 bg-emerald-50/50 border border-emerald-200/80 rounded-xl space-y-2">
            <p className="text-xs font-semibold text-emerald-900">
              Optional Opening Stock Entry (Posts immutable ledger entry)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Select
                label="Opening Location"
                value={openingLocationId}
                onChange={e => setOpeningLocationId(e.target.value)}
              >
                <option value="">Select Stock Location...</option>
                {locations.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.location_code})
                  </option>
                ))}
              </Select>
              <Input
                label="Opening Stock Quantity"
                type="number"
                step="0.01"
                min="0"
                value={openingQty}
                onChange={e => setOpeningQty(e.target.value)}
                placeholder="Leave blank if 0 opening stock"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={submitting}>
            {editingItem ? 'Save Changes' : 'Save Item Master'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
