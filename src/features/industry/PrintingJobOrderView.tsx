import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Layers, 
  DollarSign, 
  BookOpen,
  Boxes
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { industryService } from '../../services/industryService';
import { worksService } from '../../services/worksService';
import { PrintingJobOrder, PrintMethod, LaminationType, BindingType } from '../../types/industryVariants';
import { Work } from '../../types/works';

export const PrintingJobOrderView: React.FC = () => {
  const [orders, setOrders] = useState<PrintingJobOrder[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  // Form State
  const [workId, setWorkId] = useState('');
  const [productCategory, setProductCategory] = useState('');
  const [printMethod, setPrintMethod] = useState<PrintMethod>('offset');
  const [quantityCopies, setQuantityCopies] = useState('');
  const [paperType, setPaperType] = useState('art_paper');
  const [paperGsm, setPaperGsm] = useState('');
  const [finishedSize, setFinishedSize] = useState('');
  const [openFlatSize, setOpenFlatSize] = useState('');
  const [pagesCount, setPagesCount] = useState('');
  const [upsPerSheet, setUpsPerSheet] = useState('');
  const [paperRatePerSheet, setPaperRatePerSheet] = useState('');
  const [ctpPlates, setCtpPlates] = useState('');
  const [impressionRate, setImpressionRate] = useState('');
  const [laminationType, setLaminationType] = useState<LaminationType>('thermal_matte');
  const [specialFinishes, setSpecialFinishes] = useState('');
  const [finishingCost, setFinishingCost] = useState('');
  const [bindingType, setBindingType] = useState<BindingType>('saddle_stitch');
  const [packingMode, setPackingMode] = useState('');

  const loadData = () => {
    setOrders(industryService.getPrintingOrders());
    const shopWorks = worksService.getWorks();
    setWorks(shopWorks);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Live calculation preview
  const liveCalc = industryService.calculatePrintingEstimate({
    quantity_copies: Number(quantityCopies) || 0,
    pages_count: Number(pagesCount) || 1,
    ups_per_sheet: Number(upsPerSheet) || 1,
    paper_rate_per_sheet: Number(paperRatePerSheet) || 0,
    ctp_plates_count: Number(ctpPlates) || 0,
    impression_rate_per_thousand: Number(impressionRate) || 0,
    lamination_type: laminationType,
    finishing_cost: Number(finishingCost) || 0,
    binding_type: bindingType,
  });

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    industryService.createPrintingJobOrder({
      work_id: workId,
      product_category: productCategory,
      print_method: printMethod,
      quantity_copies: Number(quantityCopies) || 0,
      paper_type: paperType,
      paper_gsm: Number(paperGsm) || 0,
      finished_size_inches: finishedSize,
      open_flat_size_inches: openFlatSize,
      pages_count: Number(pagesCount) || 1,
      ups_per_sheet: Number(upsPerSheet) || 1,
      paper_rate_per_sheet: Number(paperRatePerSheet) || 0,
      ctp_plates_count: Number(ctpPlates) || 0,
      impression_rate_per_thousand: Number(impressionRate) || 0,
      lamination_type: laminationType,
      special_finishes: specialFinishes,
      finishing_cost: Number(finishingCost) || 0,
      binding_type: bindingType,
      delivery_packing_mode: packingMode,
    });

    setWorkId('');
    setProductCategory('');
    setQuantityCopies('');
    setPaperGsm('');
    setFinishedSize('');
    setOpenFlatSize('');
    setPagesCount('');
    setUpsPerSheet('');
    setPaperRatePerSheet('');
    setCtpPlates('');
    setImpressionRate('');
    setSpecialFinishes('');
    setFinishingCost('');
    setPackingMode('');
    setIsNewModalOpen(false);
    loadData();
  };

  // KPIs
  const totalPrintValue = orders.reduce((acc, o) => acc + o.total_print_job_cost, 0);
  const totalCopies = orders.reduce((acc, o) => acc + o.quantity_copies, 0);
  const totalSheets = orders.reduce((acc, o) => acc + o.total_sheets_required, 0);
  const totalPlates = orders.reduce((acc, o) => acc + o.ctp_plates_count, 0);

  const filteredOrders = orders.filter(o =>
    o.product_category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.paper_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.work?.work_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Commercial Printing & Packaging Estimator
            </h1>
            <Badge variant="outline" className="border-cyan-300 text-cyan-800 bg-cyan-50 text-xs">
              Industry Variant
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Paper GSM, sheet imposition, CTP plate charges, offset machine runs, thermal lamination & bindery
          </p>
        </div>

        <Button
          onClick={() => setIsNewModalOpen(true)}
          className="bg-cyan-700 hover:bg-cyan-800 text-white flex items-center gap-2 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>New Printing Job</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Invoiced Print Value</span>
            <div className="p-2 bg-cyan-50 text-cyan-600 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            ₹{totalPrintValue.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Paper + Plates + Press + Bindery</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Print Run Volume</span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-indigo-700 mt-2">
            {totalCopies.toLocaleString('en-IN')} Copies
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Catalogues, brochures & boxes</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Paper Stock Required</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-2">
            {totalSheets.toLocaleString('en-IN')} Sheets
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Includes 5% makeready register allowance</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">CTP Plates Burned</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">
            {totalPlates} Plates
          </p>
          <span className="text-xs text-slate-500 mt-1 block">CMYK 4-Color separation</span>
        </Card>
      </div>

      {/* Orders Table */}
      <Card className="p-4 bg-white border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search product category, paper or work..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9 bg-slate-50 border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 font-semibold">Product & Work</th>
                <th className="py-3 px-3 font-semibold">Print Method & Paper</th>
                <th className="py-3 px-3 font-semibold text-right">Copies / Sheets</th>
                <th className="py-3 px-3 font-semibold text-right">Paper Cost</th>
                <th className="py-3 px-3 font-semibold text-right">Plates & Press</th>
                <th className="py-3 px-3 font-semibold text-right">Finishing & Bindery</th>
                <th className="py-3 px-3 font-semibold text-right">Total Job Cost</th>
                <th className="py-3 px-3 font-semibold text-center">Packaging Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map(order => (
                <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-900">{order.product_category}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {order.work?.work_number} • {order.finished_size_inches}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <Badge variant="outline" className="text-cyan-800 bg-cyan-50 uppercase text-[10px]">
                      {order.print_method}
                    </Badge>
                    <div className="text-[11px] text-slate-600 font-medium mt-0.5">
                      {order.paper_gsm} GSM {order.paper_type.replace('_', ' ')}
                    </div>
                  </td>

                  <td className="py-3 px-3 text-right font-mono">
                    <div className="font-bold text-slate-900">{order.quantity_copies.toLocaleString('en-IN')} Copies</div>
                    <div className="text-[11px] text-slate-500">{order.total_sheets_required.toLocaleString('en-IN')} Sheets ({order.ups_per_sheet}-up)</div>
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-medium text-slate-900">
                    ₹{order.paper_cost.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-slate-700">
                    <div>₹{(order.plate_cost + order.press_impression_cost).toLocaleString('en-IN')}</div>
                    <div className="text-[10px] text-slate-400 font-mono">({order.ctp_plates_count} Plates)</div>
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-slate-700">
                    <div>₹{(order.lamination_cost + order.finishing_cost + order.binding_cost).toLocaleString('en-IN')}</div>
                    <div className="text-[10px] text-indigo-600 font-mono capitalize">{order.lamination_type} • {order.binding_type}</div>
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-black text-emerald-700 text-sm">
                    ₹{order.total_print_job_cost.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-center text-slate-600 text-[11px] font-mono">
                    {order.delivery_packing_mode}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: New Printing Order */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Create Commercial Printing & Packaging Job"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Select Central Work Order
            </label>
            <select
              className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm"
              value={workId}
              onChange={e => setWorkId(e.target.value)}
              required
            >
              <option value="">Select work order...</option>
              {works.map(w => (
                <option key={w.id} value={w.id}>
                  {w.work_number} - {w.title} ({w.customer?.name || 'Customer'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Product Title / Category
              </label>
              <Input
                required
                value={productCategory}
                onChange={e => setProductCategory(e.target.value)}
                placeholder="e.g. 16-Page Corporate Annual Report"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Print Method
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={printMethod}
                onChange={e => setPrintMethod(e.target.value as PrintMethod)}
              >
                <option value="offset">Sheetfed Offset Press (High Volume)</option>
                <option value="digital">Digital Indigo Press (Short Run)</option>
                <option value="screen">Screen Printing (Specialty Spot)</option>
                <option value="flexo">Flexographic (Labels & Packaging)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Trimmed Cut Size (Inches)
              </label>
              <Input
                value={finishedSize}
                onChange={e => setFinishedSize(e.target.value)}
                placeholder="e.g. 8.27 x 11.69"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Open Flat Sheet Spread (Inches)
              </label>
              <Input
                value={openFlatSize}
                onChange={e => setOpenFlatSize(e.target.value)}
                placeholder="e.g. 16.54 x 11.69"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Quantity (Copies)
              </label>
              <Input
                type="number"
                required
                min="10"
                placeholder="Enter copies"
                value={quantityCopies}
                onChange={e => setQuantityCopies(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Pages Count
              </label>
              <Input
                type="number"
                min="1"
                placeholder="Enter pages"
                value={pagesCount}
                onChange={e => setPagesCount(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Ups per Sheet
              </label>
              <Input
                type="number"
                min="1"
                placeholder="Enter ups"
                value={upsPerSheet}
                onChange={e => setUpsPerSheet(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Paper Substrate
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={paperType}
                onChange={e => setPaperType(e.target.value)}
              >
                <option value="art_paper">Gloss Art Paper</option>
                <option value="art_card">Matt Art Card</option>
                <option value="chromocell">Chromocell Duplex Board</option>
                <option value="maplitho">Super Natural Maplitho</option>
                <option value="kraft">Virgin Kraft Board</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Paper GSM
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter GSM"
                value={paperGsm}
                onChange={e => setPaperGsm(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Paper Rate / Sheet (₹)
              </label>
              <Input
                type="number"
                min="0"
                step="0.1"
                placeholder="Enter rate"
                value={paperRatePerSheet}
                onChange={e => setPaperRatePerSheet(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                CTP Plates Count
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter plates"
                value={ctpPlates}
                onChange={e => setCtpPlates(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Lamination
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={laminationType}
                onChange={e => setLaminationType(e.target.value as LaminationType)}
              >
                <option value="none">No Lamination</option>
                <option value="thermal_matte">Thermal Matt Lamination</option>
                <option value="gloss">Gloss Lamination</option>
                <option value="velvet">Velvet Feather Touch</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Binding Method
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={bindingType}
                onChange={e => setBindingType(e.target.value as BindingType)}
              >
                <option value="saddle_stitch">Center Wire Saddle Stitch</option>
                <option value="perfect_bound">Hot Melt Perfect Bound</option>
                <option value="wiro">Double Wiro Loop</option>
                <option value="hard_case">Hardcase Section Sewn</option>
                <option value="none">No Binding (Loose / Folded)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Impression Rate / 1k (₹)
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter rate"
                value={impressionRate}
                onChange={e => setImpressionRate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Special Effects / Finishes
              </label>
              <Input
                value={specialFinishes}
                onChange={e => setSpecialFinishes(e.target.value)}
                placeholder="e.g. Spot UV on logo, Gold Foil"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Finishing / Die-Punch Cost (₹)
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter cost"
                value={finishingCost}
                onChange={e => setFinishingCost(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Packaging & Dispatch Mode
              </label>
              <Input
                value={packingMode}
                onChange={e => setPackingMode(e.target.value)}
                placeholder="e.g. Kraft wrapped bundles of 50"
              />
            </div>
          </div>

          {/* Live Calculation Preview */}
          <div className="p-3 bg-slate-900 text-white rounded-lg text-xs space-y-1 font-mono">
            <div className="flex justify-between">
              <span className="text-slate-400">Total Paper Sheets (incl. 5% Spoilage):</span>
              <span>{liveCalc.total_sheets_required.toLocaleString('en-IN')} Sheets</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Paper Substrate Cost:</span>
              <span>₹{liveCalc.paper_cost.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">CTP Plates Cost:</span>
              <span>₹{liveCalc.plate_cost.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Offset Machine Impressions:</span>
              <span>₹{liveCalc.press_impression_cost.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Lamination + Bindery:</span>
              <span>₹{(liveCalc.lamination_cost + liveCalc.binding_cost).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-slate-700 text-emerald-400 font-bold text-sm">
              <span>Total Estimated Print Job Cost:</span>
              <span>₹{liveCalc.total_print_job_cost.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-cyan-700 hover:bg-cyan-800 text-white">
              Save Printing Job
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
