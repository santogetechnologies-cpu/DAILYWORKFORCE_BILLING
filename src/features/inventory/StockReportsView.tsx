import React, { useState, useEffect } from 'react';
import { BarChart3, Download, Info } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { inventoryService } from '../../services/inventoryService';
import { StockNavTabs } from './components/StockNavTabs';
import {
  CATEGORY_LABELS,
  MOVEMENT_TYPE_LABELS,
  STOCK_STATUS_BADGES,
  formatINR,
  formatQty,
} from './components/inventoryConstants';

type ReportKey =
  | 'current_stock_summary'
  | 'stock_ledger'
  | 'low_stock'
  | 'out_of_stock'
  | 'stock_valuation'
  | 'stock_movement'
  | 'purchase_history'
  | 'material_consumption'
  | 'location_stock'
  | 'physical_variance'
  | 'wastage_scrap'
  | 'fast_slow_moving';

const REPORT_DEFS: { key: ReportKey; label: string; desc: string }[] = [
  { key: 'current_stock_summary', label: 'Current Stock Summary', desc: 'All active SKUs with available, reserved & net stock' },
  { key: 'stock_ledger', label: 'Stock Ledger Report', desc: 'Chronological stock-in, stock-out & running balance log' },
  { key: 'low_stock', label: 'Low Stock Report', desc: 'Items below configured item/location reorder minimum' },
  { key: 'out_of_stock', label: 'Out of Stock Report', desc: 'Zero-stock SKUs requiring urgent procurement' },
  { key: 'stock_valuation', label: 'Stock Valuation Report', desc: 'Asset value at Weighted Avg Purchase Cost (no selling price mixing)' },
  { key: 'stock_movement', label: 'Stock Movement Report', desc: 'Inward vs outward movement summary across dates' },
  { key: 'purchase_history', label: 'Purchase History', desc: 'Goods receipts & supplier invoice inward history' },
  { key: 'material_consumption', label: 'Material Consumption Report', desc: 'Project-wise consumption quantities & allocated material cost' },
  { key: 'location_stock', label: 'Location-wise Stock Report', desc: 'Stock units and asset value per Godown, Site Store & Workshop' },
  { key: 'physical_variance', label: 'Physical Stock Variance Report', desc: 'Approved & pending count variances and financial impact' },
  { key: 'wastage_scrap', label: 'Wastage & Scrap Report', desc: 'Site reconciliation wastage excesses & scrap write-offs' },
  { key: 'fast_slow_moving', label: 'Fast / Slow Moving Stock Report', desc: '30-day consumption & issue velocity per SKU' },
];

export const StockReportsView: React.FC = () => {
  const [activeReport, setActiveReport] = useState<ReportKey>('current_stock_summary');
  const [, setTick] = useState(0);

  useEffect(() => {
    return inventoryService.subscribe(() => setTick(t => t + 1));
  }, []);

  const availability = inventoryService.getStockAvailability({ includeInactive: false });
  const alerts = inventoryService.getEnterpriseLowStockAlerts();
  const movements = inventoryService.getStockMovements();
  const grns = inventoryService.getGoodsReceipts();
  const adjustments = inventoryService.getStockAdjustments();
  const reconciliations = inventoryService.getReconciliations();
  const analytics = inventoryService.getDashboardAnalytics();

  const buildTableData = (): { headers: string[]; rows: (string | number)[][] } => {
    switch (activeReport) {
      case 'current_stock_summary':
        return {
          headers: ['SKU', 'Item Name', 'Category', 'UOM', 'On Hand', 'Reserved', 'Avail. to Issue', 'Status'],
          rows: availability.map(r => [
            r.item.item_code,
            r.item.name,
            CATEGORY_LABELS[r.item.category] || r.item.category,
            r.item.uom,
            r.totalAvailableQty,
            r.reservedQty,
            r.availableToIssueQty,
            STOCK_STATUS_BADGES[r.status].label,
          ]),
        };

      case 'stock_ledger':
      case 'stock_movement':
        return {
          headers: ['Date', 'Txn No', 'Type', 'Item', 'Location', 'In Qty', 'Out Qty', 'Running Bal', 'Value (â‚¹)'],
          rows: movements.map(m => [
            m.movement_date,
            m.transaction_number,
            MOVEMENT_TYPE_LABELS[m.transaction_type],
            `${m.item_code} - ${m.item_name}`,
            m.location_name || m.location_id,
            m.direction === 'in' ? m.quantity : 0,
            m.direction === 'out' ? m.quantity : 0,
            m.running_balance,
            m.total_value,
          ]),
        };

      case 'low_stock':
        return {
          headers: ['SKU', 'Item Name', 'Location', 'Current Qty', 'Min Qty', 'Reorder Qty', 'Est. Reorder Cost (â‚¹)', 'Severity'],
          rows: alerts
            .filter(a => a.severity === 'low_stock' || a.severity === 'critical_stock')
            .map(a => [
              a.item.item_code,
              a.item.name,
              a.locationName,
              a.availableQty,
              a.minQuantity,
              a.reorderQuantity,
              a.estimatedReorderCost,
              STOCK_STATUS_BADGES[a.severity].label,
            ]),
        };

      case 'out_of_stock':
        return {
          headers: ['SKU', 'Item Name', 'Location', 'Min Level', 'Reorder Qty', 'Preferred Supplier', 'Est. Cost (â‚¹)'],
          rows: alerts
            .filter(a => a.severity === 'out_of_stock')
            .map(a => [
              a.item.item_code,
              a.item.name,
              a.locationName,
              a.minQuantity,
              a.reorderQuantity,
              a.preferredSupplierName,
              a.estimatedReorderCost,
            ]),
        };

      case 'stock_valuation':
        return {
          headers: ['SKU', 'Item Name', 'Category', 'On Hand Qty', 'Weighted Avg Purchase Cost (â‚¹)', 'Asset Valuation (â‚¹)'],
          rows: availability.map(r => [
            r.item.item_code,
            r.item.name,
            CATEGORY_LABELS[r.item.category] || r.item.category,
            `${r.totalAvailableQty} ${r.item.uom}`,
            r.item.purchase_rate,
            r.valuationAtPurchaseCost,
          ]),
        };

      case 'purchase_history':
        return {
          headers: ['GRN No', 'Date', 'Type', 'Supplier', 'Invoice Ref', 'Location', 'Total Value (â‚¹)', 'Status'],
          rows: grns.map(g => [
            g.grn_number,
            g.received_date,
            g.receipt_type,
            g.vendor_name || 'Direct / Opening',
            g.supplier_invoice_number || 'â€”',
            g.location_name || g.destination_location_id,
            g.total_amount,
            g.status,
          ]),
        };

      case 'material_consumption':
        return {
          headers: ['Date', 'Txn No', 'Project / Work', 'SKU', 'Item Name', 'Consumed Qty', 'Unit Cost (â‚¹)', 'Allocated Cost (â‚¹)'],
          rows: movements
            .filter(m => m.transaction_type === 'consumption')
            .map(m => [
              m.movement_date,
              m.transaction_number,
              m.work_title || m.work_id || 'General',
              m.item_code || '',
              m.item_name || '',
              `${m.quantity} ${m.uom || ''}`,
              m.unit_cost,
              m.total_value,
            ]),
        };

      case 'location_stock':
        return {
          headers: ['Location Name', 'Location Type', 'Total Physical Units', 'Total Asset Value (â‚¹)'],
          rows: analytics.stockDistributionByLocation.map(l => [
            l.locationName,
            l.locationType.replace('_', ' '),
            l.qty,
            l.value,
          ]),
        };

      case 'physical_variance':
        return {
          headers: ['Adj No', 'Date', 'Type', 'Location', 'Reason', 'Variance Value (â‚¹)', 'Status'],
          rows: adjustments.map(a => [
            a.adjustment_number,
            a.adjustment_date,
            a.adjustment_type,
            a.location_name || a.location_id,
            a.reason,
            a.total_variance_value,
            a.status,
          ]),
        };

      case 'wastage_scrap': {
        const scrapMoves = movements.filter(m => m.transaction_type === 'scrap_wastage');
        return {
          headers: ['Date', 'Source / Ref', 'Item', 'Wastage / Scrap Qty', 'Est. Loss Value (â‚¹)', 'Notes'],
          rows: [
            ...scrapMoves.map(m => [
              m.movement_date,
              m.transaction_number,
              `${m.item_code} - ${m.item_name}`,
              `${m.quantity} ${m.uom || ''}`,
              m.total_value,
              m.remarks || 'Scrap write-off',
            ]),
            ...reconciliations
              .filter(r => r.quantity_wastage > 0)
              .map(r => [
                r.reconciliation_date,
                'Site Reconciliation',
                `${r.item_code || ''} - ${r.item_name || ''}`,
                `${r.quantity_wastage} ${r.uom || ''}`,
                0,
                r.excess_usage_detected ? 'Excess Wastage Flagged' : 'Within Allowance',
              ]),
          ],
        };
      }

      case 'fast_slow_moving': {
        const combined = [...analytics.fastMovingItems, ...analytics.slowMovingItems];
        const unique = Array.from(new Map(combined.map(x => [x.item.id, x])).values());
        return {
          headers: ['SKU', 'Item Name', '30-Day Outbound Qty', 'Outbound Txns', 'Value Moved (â‚¹)', 'Velocity Class'],
          rows: unique.map(x => [
            x.item.item_code,
            x.item.name,
            `${x.qtyMoved} ${x.item.uom}`,
            x.txCount,
            x.valueMoved,
            x.qtyMoved > 0 ? 'Moving' : 'Slow / Non-Moving',
          ]),
        };
      }
    }
  };

  const tableData = buildTableData();
  const activeDef = REPORT_DEFS.find(d => d.key === activeReport)!;

  const handleExportCsv = () => {
    const csvLines = [
      tableData.headers.join(','),
      ...tableData.rows.map(r =>
        r.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeReport}_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200/70">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Stock Valuation & Analytical Reports</h1>
            <p className="text-xs text-slate-500">
              12 live database reports covering Valuation, Ledger, Velocity, Variance, Consumption & Procurement
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          icon={<Download className="w-4 h-4" />}
          onClick={handleExportCsv}
        >
          Export CSV
        </Button>
      </div>

      <StockNavTabs />

      {/* Valuation Standard Note */}
      <div className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-900">
        <Info className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>
          <strong>Documented Valuation Policy:</strong> All stock values use <strong>Weighted Average Purchase Cost</strong> (`inventory_items.purchase_rate`), recalculated on approved Goods Receipts. Selling prices are strictly excluded from asset valuation.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Report Selector Sidebar */}
        <Card className="lg:col-span-3 p-3 space-y-1 h-fit">
          <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            12 Enterprise Stock Reports
          </div>
          {REPORT_DEFS.map(def => (
            <button
              key={def.key}
              type="button"
              onClick={() => setActiveReport(def.key)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-all ${
                activeReport === def.key
                  ? 'bg-emerald-700 text-white font-semibold'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {def.label}
            </button>
          ))}
        </Card>

        {/* Active Report View */}
        <Card className="lg:col-span-9 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/60">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{activeDef.label}</h2>
              <p className="text-xs text-slate-500">{activeDef.desc}</p>
            </div>
            <Badge variant="neutral">{tableData.rows.length} rows</Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 uppercase font-semibold text-slate-500 border-b border-slate-200">
                <tr>
                  {tableData.headers.map(h => (
                    <th key={h} className="px-4 py-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {tableData.rows.length === 0 ? (
                  <tr>
                    <td colSpan={tableData.headers.length} className="px-6 py-10 text-center text-slate-400">
                      No database records available for {activeDef.label} yet.
                    </td>
                  </tr>
                ) : (
                  tableData.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      {row.map((cell, cIdx) => {
                        const header = tableData.headers[cIdx] || '';
                        const isCurrency = header.includes('â‚¹');
                        return (
                          <td key={cIdx} className="px-4 py-3 font-medium text-slate-800">
                            {isCurrency && typeof cell === 'number'
                              ? formatINR(cell)
                              : typeof cell === 'number'
                                ? formatQty(cell)
                                : cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};
