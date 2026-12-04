import React, { useState } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  ShieldAlert,
  Calculator,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/Input';
import { billingService } from '../../services/billingService';
import { worksService } from '../../services/worksService';
import { QuotationItem } from '../../types/billing';

export const QuotationBuilderView: React.FC = () => {
  const navigate = useNavigate();
  const customers = worksService.getCustomers();
  const works = worksService.getWorks();

  const [headerData, setHeaderData] = useState({
    title: '',
    customer_id: customers[0]?.id || '',
    work_id: works[0]?.id || '',
    pricing_type: 'trade_wise' as 'room_wise' | 'area_wise' | 'trade_wise' | 'material_labour',
    target_profit_margin_pct: '25',
    wastage_allowance_pct: '5',
    contingency_pct: '3',
    discount_pct: '0',
    valid_days: '30',
    scope_summary: '',
  });

  const [items, setItems] = useState<Omit<QuotationItem, 'id'>[]>([
    {
      item_type: 'material',
      description: 'Concealed CPVC pipes & fitting elbows',
      area_or_room: 'Bathroom Risers',
      trade: 'plumbing',
      quantity: 50,
      uom: 'Nos',
      unit_cost: 400.0,
      wastage_pct: 5.0,
      unit_price: 600.0,
      total_price: 30000.0,
      gst_rate_pct: 18.0,
      gst_amount: 5400.0,
      is_optional: false,
    },
    {
      item_type: 'labour',
      description: 'Plumbing technician site installation charges',
      area_or_room: 'All bathrooms',
      trade: 'plumbing',
      quantity: 15,
      uom: 'Days',
      unit_cost: 1100.0,
      wastage_pct: 0.0,
      unit_price: 1800.0,
      total_price: 27000.0,
      gst_rate_pct: 18.0,
      gst_amount: 4860.0,
      is_optional: false,
    },
  ]);

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        item_type: 'material',
        description: 'New item specification',
        area_or_room: 'Main Area',
        trade: 'general',
        quantity: 10,
        uom: 'Nos',
        unit_cost: 500.0,
        wastage_pct: 5.0,
        unit_price: 750.0,
        total_price: 7500.0,
        gst_rate_pct: 18.0,
        gst_amount: 1350.0,
        is_optional: false,
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const updated = [...items];
    const item = { ...updated[index], [field]: value };

    // Auto-recalculate line total
    const qty = parseFloat(item.quantity as any) || 0;
    const cost = parseFloat(item.unit_cost as any) || 0;
    const marginFrac = (parseFloat(headerData.target_profit_margin_pct) || 25) / 100.0;
    const wastageFrac = (parseFloat(item.wastage_pct as any) || 0) / 100.0;
    
    // Selling price per unit
    const effectiveCost = cost * (1 + wastageFrac);
    const unitPrice = marginFrac < 1 ? Math.round(effectiveCost / (1 - marginFrac)) : effectiveCost * 1.3;
    const totalPrice = Math.round(qty * unitPrice);
    const gst = Math.round(totalPrice * (item.gst_rate_pct / 100.0));

    item.unit_price = unitPrice;
    item.total_price = totalPrice;
    item.gst_amount = gst;

    updated[index] = item;
    setItems(updated);
  };

  // Calculations
  const directCostSubtotal = items.reduce(
    (sum, i) => sum + (parseFloat(i.quantity as any) || 0) * (parseFloat(i.unit_cost as any) || 0),
    0
  );
  const wastagePct = parseFloat(headerData.wastage_allowance_pct) || 0;
  const wastageAmount = Math.round(directCostSubtotal * (wastagePct / 100.0));

  const contingencyPct = parseFloat(headerData.contingency_pct) || 0;
  const contingencyAmount = Math.round(directCostSubtotal * (contingencyPct / 100.0));

  const targetMarginPct = parseFloat(headerData.target_profit_margin_pct) || 25;
  const totalCostBasis = directCostSubtotal + wastageAmount + contingencyAmount;
  const baseSellingPrice =
    targetMarginPct < 100
      ? Math.round(totalCostBasis / (1 - targetMarginPct / 100.0))
      : totalCostBasis * 1.3;

  const discountPct = parseFloat(headerData.discount_pct) || 0;
  const discountAmount = Math.round(baseSellingPrice * (discountPct / 100.0));
  const taxableAmount = baseSellingPrice - discountAmount;
  const gstAmount = Math.round(taxableAmount * 0.18);
  const grandTotal = taxableAmount + gstAmount;

  // Role-based approval evaluation
  const isOwnerDiscount = discountPct > 15.0;
  const isManagerDiscount = discountPct > 5.0 && discountPct <= 15.0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const quoteNum = `QT-${new Date().getFullYear()}-00${Math.floor(100 + Math.random() * 900)}`;

    billingService.createQuotation(
      {
        quotation_number: quoteNum,
        customer_id: headerData.customer_id,
        work_id: headerData.work_id,
        version_number: 1,
        title: headerData.title || `Quotation ${quoteNum}`,
        scope_summary: headerData.scope_summary || 'Detailed trade quotation',
        pricing_type: headerData.pricing_type,
        direct_cost_subtotal: directCostSubtotal,
        wastage_allowance_pct: wastagePct,
        wastage_amount: wastageAmount,
        contingency_pct: contingencyPct,
        contingency_amount: contingencyAmount,
        target_profit_margin_pct: targetMarginPct,
        base_selling_price: baseSellingPrice,
        discount_pct: discountPct,
        discount_amount: discountAmount,
        discount_approval_status: discountPct > 5.0 ? 'pending_approval' : 'not_required',
        taxable_amount: taxableAmount,
        gst_rate_pct: 18.0,
        cgst_amount: Math.round(gstAmount / 2),
        sgst_amount: Math.round(gstAmount / 2),
        igst_amount: 0.0,
        grand_total: grandTotal,
        valid_until: new Date(Date.now() + parseInt(headerData.valid_days) * 86400000)
          .toISOString()
          .split('T')[0],
        status: discountPct > 5.0 ? 'pending_approval' : 'draft',
      },
      items
    );

    navigate('/quotations');
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <NavLink
          to="/quotations"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Quotations
        </NavLink>
        <Badge variant="purple">Multi-Pricing Estimation</Badge>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Quotation Information */}
        <Card className="p-5 space-y-4">
          <h3 className="font-semibold text-slate-900 text-sm border-b border-slate-100 pb-2">
            1. Quotation Parameters & Customer Scope
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Quotation Subject / Title"
              required
              placeholder="e.g. Turnkey Electrical & Conduit Supply"
              value={headerData.title}
              onChange={e => setHeaderData({ ...headerData, title: e.target.value })}
            />
            <Select
              label="Customer"
              required
              value={headerData.customer_id}
              onChange={e => setHeaderData({ ...headerData, customer_id: e.target.value })}
              options={customers.map(c => ({
                value: c.id,
                label: `${c.company_name || c.name} (${c.customer_code})`,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Associated Work Order"
              value={headerData.work_id}
              onChange={e => setHeaderData({ ...headerData, work_id: e.target.value })}
              options={works.map(w => ({
                value: w.id,
                label: `${w.work_number} - ${w.title}`,
              }))}
            />

            <Select
              label="Pricing Structure"
              value={headerData.pricing_type}
              onChange={e =>
                setHeaderData({ ...headerData, pricing_type: e.target.value as any })
              }
              options={[
                { value: 'trade_wise', label: 'Trade-Wise (Plumbing, Electrical, etc.)' },
                { value: 'room_wise', label: 'Room-Wise / Zone-Wise' },
                { value: 'area_wise', label: 'Area-Wise (SqFt / Rft Measurement)' },
                { value: 'material_labour', label: 'Material + Labour Separation' },
              ]}
            />

            <Input
              label="Target Profit Margin %"
              type="number"
              value={headerData.target_profit_margin_pct}
              onChange={e =>
                setHeaderData({ ...headerData, target_profit_margin_pct: e.target.value })
              }
            />
          </div>
        </Card>

        {/* Step 2: Line Items */}
        <Card className="p-5 space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <h3 className="font-semibold text-slate-900 text-sm">
              2. Cost Estimation Line Items ({items.length})
            </h3>
            <Button
              type="button"
              size="sm"
              variant="outline"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={handleAddItem}
            >
              Add Item
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Description & Area</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-3 text-center">UOM</th>
                  <th className="py-2.5 px-3 text-right">Unit Cost (₹)</th>
                  <th className="py-2.5 px-3 text-right">Unit Price (₹)</th>
                  <th className="py-2.5 px-3 text-right">Line Total (₹)</th>
                  <th className="py-2.5 px-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 px-3">
                      <select
                        value={item.item_type}
                        onChange={e => handleItemChange(idx, 'item_type', e.target.value)}
                        className="text-xs bg-slate-50 border border-slate-200 rounded px-1.5 py-1 capitalize"
                      >
                        <option value="material">Material</option>
                        <option value="labour">Labour</option>
                        <option value="subcontract">Subcontract</option>
                        <option value="service">Service</option>
                      </select>
                    </td>

                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        value={item.description}
                        onChange={e => handleItemChange(idx, 'description', e.target.value)}
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1"
                        placeholder="Description..."
                      />
                    </td>

                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={e => handleItemChange(idx, 'quantity', e.target.value)}
                        className="w-16 text-center text-xs bg-slate-50 border border-slate-200 rounded px-1 py-1"
                      />
                    </td>

                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="text"
                        value={item.uom}
                        onChange={e => handleItemChange(idx, 'uom', e.target.value)}
                        className="w-14 text-center text-xs bg-slate-50 border border-slate-200 rounded px-1 py-1"
                      />
                    </td>

                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        value={item.unit_cost}
                        onChange={e => handleItemChange(idx, 'unit_cost', e.target.value)}
                        className="w-20 text-right text-xs bg-slate-50 border border-slate-200 rounded px-1 py-1"
                      />
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">
                      ₹{item.unit_price}
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      ₹{item.total_price.toLocaleString('en-IN')}
                    </td>

                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-red-500 hover:text-red-700 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Step 3: Margin, Contingency, Role-Based Discounts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Allowances & Discount Gating */}
          <Card className="p-5 space-y-4">
            <h3 className="font-semibold text-slate-900 text-sm">
              3. Wastage, Contingency & Role-Based Discount Controls
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Material Wastage Allowance %"
                type="number"
                value={headerData.wastage_allowance_pct}
                onChange={e =>
                  setHeaderData({ ...headerData, wastage_allowance_pct: e.target.value })
                }
              />
              <Input
                label="Unforeseen Contingency %"
                type="number"
                value={headerData.contingency_pct}
                onChange={e =>
                  setHeaderData({ ...headerData, contingency_pct: e.target.value })
                }
              />
            </div>

            <Input
              label="Commercial Discount %"
              type="number"
              placeholder="e.g. 8"
              value={headerData.discount_pct}
              onChange={e => setHeaderData({ ...headerData, discount_pct: e.target.value })}
            />

            {/* Role-Based Approval Threshold Alert */}
            {isOwnerDiscount && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-semibold">
                    Superadmin / Owner Approval Required
                  </strong>
                  <span>
                    Discount exceeds 15%. This quotation will be placed in approval hold before it can be sent to customer.
                  </span>
                </div>
              </div>
            )}

            {isManagerDiscount && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-semibold">
                    Branch Manager Approval Required
                  </strong>
                  <span>
                    Discount exceeds standard 5% limit. Manager sign-off is logged in audit trail.
                  </span>
                </div>
              </div>
            )}

            {!isOwnerDiscount && !isManagerDiscount && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Within standard auto-approved discount limits.</span>
              </div>
            )}
          </Card>

          {/* Quotation Financial Summary */}
          <Card className="p-5 space-y-3 bg-slate-50/50">
            <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
              <Calculator className="w-4 h-4 text-brand-600" />
              Quotation Financial Summary
            </h3>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-600">Direct Cost Subtotal</span>
                <span className="font-mono font-semibold text-slate-900">
                  ₹{directCostSubtotal.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-600">Wastage Allowance ({wastagePct}%)</span>
                <span className="font-mono text-slate-700">
                  +₹{wastageAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-600">Contingency ({contingencyPct}%)</span>
                <span className="font-mono text-slate-700">
                  +₹{contingencyAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-600">Target Profit Margin ({targetMarginPct}%)</span>
                <span className="font-mono font-semibold text-emerald-700">
                  +₹{(baseSellingPrice - totalCostBasis).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-600">Base Selling Price</span>
                <span className="font-mono font-semibold text-slate-900">
                  ₹{baseSellingPrice.toLocaleString('en-IN')}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between py-1 border-b border-slate-200/80 text-red-600 font-semibold">
                  <span>Discount ({discountPct}%)</span>
                  <span className="font-mono">-₹{discountAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-800 font-semibold">Net Taxable Amount</span>
                <span className="font-mono font-bold text-slate-900">
                  ₹{taxableAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-600">GST (18% CGST + SGST)</span>
                <span className="font-mono text-slate-700">
                  +₹{gstAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-2.5 bg-slate-900 text-white px-3 rounded-xl font-bold text-sm">
                <span>Grand Total (Inc. Taxes)</span>
                <span className="font-mono">₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </Card>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
          <Button type="button" variant="secondary" onClick={() => navigate('/quotations')}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save & Generate Quotation
          </Button>
        </div>
      </form>
    </div>
  );
};
