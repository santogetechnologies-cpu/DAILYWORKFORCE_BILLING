import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Plus, 
  Search, 
  DollarSign, 
  Scale, 
  Coins
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { industryService } from '../../services/industryService';
import { worksService } from '../../services/worksService';
import { workforceService } from '../../services/workforceService';
import { JewelleryJobOrder, MetalType, MakingChargeType } from '../../types/industryVariants';
import { Work } from '../../types/works';
import { Worker } from '../../types/workforce';

export const JewelleryJobOrderView: React.FC = () => {
  const [orders, setOrders] = useState<JewelleryJobOrder[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  // Form State
  const [workId, setWorkId] = useState('');
  const [metalType, setMetalType] = useState<MetalType>('gold_22k');
  const [itemCategory, setItemCategory] = useState('');
  const [dailyRate, setDailyRate] = useState('');
  const [grossWeight, setGrossWeight] = useState('');
  const [stoneWeight, setStoneWeight] = useState('');
  const [stoneCost, setStoneCost] = useState('');
  const [stoneDescription, setStoneDescription] = useState('');
  const [wastagePercent, setWastagePercent] = useState('');
  const [makingChargeType, setMakingChargeType] = useState<MakingChargeType>('per_gram');
  const [makingChargeRate, setMakingChargeRate] = useState('');
  const [oldGoldGrams, setOldGoldGrams] = useState('');
  const [oldGoldPurity, setOldGoldPurity] = useState('');
  const [karigarId, setKarigarId] = useState('');

  const loadData = () => {
    setOrders(industryService.getJewelleryOrders());
    const shopWorks = worksService.getWorks();
    setWorks(shopWorks);
    const allWorkers = workforceService.getWorkers();
    setWorkers(allWorkers);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Live calculation preview
  const liveCalc = industryService.calculateJewelleryEstimate({
    gross_weight_grams: Number(grossWeight) || 0,
    stone_weight_carats: Number(stoneWeight) || 0,
    stone_cost: Number(stoneCost) || 0,
    daily_metal_rate_per_gram: Number(dailyRate) || 0,
    wastage_percentage: Number(wastagePercent) || 0,
    making_charge_type: makingChargeType,
    making_charge_rate: Number(makingChargeRate) || 0,
    old_gold_exchange_grams: Number(oldGoldGrams) || 0,
    old_gold_purity_percent: Number(oldGoldPurity) || 0,
  });

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    industryService.createJewelleryJobOrder({
      work_id: workId,
      metal_type: metalType,
      item_category: itemCategory,
      daily_metal_rate_per_gram: Number(dailyRate) || 0,
      gross_weight_grams: Number(grossWeight) || 0,
      stone_weight_carats: Number(stoneWeight) || 0,
      stone_cost: Number(stoneCost) || 0,
      stone_description: stoneDescription,
      wastage_percentage: Number(wastagePercent) || 0,
      making_charge_type: makingChargeType,
      making_charge_rate: Number(makingChargeRate) || 0,
      old_gold_exchange_grams: Number(oldGoldGrams) || 0,
      old_gold_purity_percent: Number(oldGoldPurity) || 0,
      karigar_worker_id: karigarId,
    });

    setWorkId('');
    setItemCategory('');
    setDailyRate('');
    setGrossWeight('');
    setStoneWeight('');
    setStoneCost('');
    setStoneDescription('');
    setWastagePercent('');
    setMakingChargeRate('');
    setOldGoldGrams('');
    setOldGoldPurity('');
    setKarigarId('');
    setIsNewModalOpen(false);
    loadData();
  };

  // KPIs
  const totalValue = orders.reduce((acc, o) => acc + o.gross_job_value, 0);
  const totalGoldGrams = orders.reduce((acc, o) => acc + o.net_metal_weight_grams, 0);
  const totalMaking = orders.reduce((acc, o) => acc + o.total_making_charges, 0);
  const totalOldGold = orders.reduce((acc, o) => acc + o.old_gold_melt_value, 0);

  const filteredOrders = orders.filter(o =>
    o.item_category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.metal_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.work?.work_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Jewellery Job Orders & Karigar Workshop
            </h1>
            <Badge variant="outline" className="border-amber-300 text-amber-800 bg-amber-50 text-xs">
              Industry Variant
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Gold, Silver & Platinum job orders with daily metal rates, KDM wastage, gemstone carats & old gold melting
          </p>
        </div>

        <Button
          onClick={() => setIsNewModalOpen(true)}
          className="bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-2 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>New Jewellery Order</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Jewellery Value</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            ₹{totalValue.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Metal + Gemstones + Making Charges</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Net Metal in Fabrication</span>
            <div className="p-2 bg-yellow-50 text-yellow-600 rounded-lg">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-yellow-700 mt-2">
            {totalGoldGrams.toFixed(3)} g
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Fine gold/silver active with Karigars</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Making Charges Invoiced</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-2">
            ₹{totalMaking.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Gross craftsmanship revenue</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Old Gold Melt Value</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-blue-700 mt-2">
            ₹{totalOldGold.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Customer scrap bullion offset</span>
        </Card>
      </div>

      {/* Orders Table */}
      <Card className="p-4 bg-white border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search jewellery item, metal type or work..."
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
                <th className="py-3 px-3 font-semibold">Item & Work</th>
                <th className="py-3 px-3 font-semibold">Metal & Daily Rate</th>
                <th className="py-3 px-3 font-semibold text-right">Gross / Net Weight</th>
                <th className="py-3 px-3 font-semibold text-right">Stones / Gems</th>
                <th className="py-3 px-3 font-semibold text-right">Metal Cost</th>
                <th className="py-3 px-3 font-semibold text-right">Making Charges</th>
                <th className="py-3 px-3 font-semibold text-right">Old Gold Melt</th>
                <th className="py-3 px-3 font-semibold text-right">Net Customer Payable</th>
                <th className="py-3 px-3 font-semibold text-center">Karigar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map(order => (
                <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-900">{order.item_category}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {order.work?.work_number} • {order.purity_hallmark}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <Badge variant="outline" className="text-amber-800 bg-amber-50 uppercase text-[10px]">
                      {order.metal_type.replace('_', ' ')}
                    </Badge>
                    <div className="text-[11px] text-slate-600 font-mono mt-0.5">
                      ₹{order.daily_metal_rate_per_gram}/g (+{order.wastage_percentage}% Wastage)
                    </div>
                  </td>

                  <td className="py-3 px-3 text-right font-mono">
                    <div className="font-bold text-slate-900">{order.net_metal_weight_grams}g Net</div>
                    <div className="text-[11px] text-slate-500">{order.gross_weight_grams}g Gross</div>
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-purple-700">
                    {order.stone_weight_carats > 0 ? (
                      <div>
                        <div>{order.stone_weight_carats} cts</div>
                        <div className="text-[10px] text-slate-500">₹{order.stone_cost.toLocaleString('en-IN')}</div>
                      </div>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-medium text-slate-900">
                    ₹{order.total_metal_cost.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-medium text-emerald-700">
                    ₹{order.total_making_charges.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-red-600">
                    {order.old_gold_melt_value > 0 ? (
                      <div>-₹{order.old_gold_melt_value.toLocaleString('en-IN')}</div>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-black text-slate-900 text-sm">
                    ₹{order.net_customer_payable.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-center">
                    <div className="text-xs text-slate-800 font-medium">{order.karigar?.full_name || 'Master Goldsmith'}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{order.karigar?.worker_code || 'IN-HOUSE'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: New Jewellery Order */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Create Specialized Jewellery Job Order"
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
                Metal Type
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm"
                value={metalType}
                onChange={e => setMetalType(e.target.value as MetalType)}
              >
                <option value="gold_22k">Gold 22 Karat (916 Hallmarked)</option>
                <option value="gold_24k">Gold 24 Karat (999 Pure)</option>
                <option value="gold_18k">Gold 18 Karat (Diamond Jewellery)</option>
                <option value="silver_925">Silver 925 Sterling</option>
                <option value="platinum_950">Platinum 950</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Today's Metal Rate (₹ / Gram)
              </label>
              <Input
                type="number"
                required
                min="10"
                placeholder="Enter rate per gram"
                value={dailyRate}
                onChange={e => setDailyRate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Jewellery Item Description
            </label>
            <Input
              required
              value={itemCategory}
              onChange={e => setItemCategory(e.target.value)}
              placeholder="e.g. Traditional Antique Temple Haram Necklace"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Gross Weight (g)
              </label>
              <Input
                type="number"
                required
                step="0.001"
                min="0.1"
                placeholder="Enter gross weight"
                value={grossWeight}
                onChange={e => setGrossWeight(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Stone Carats
              </label>
              <Input
                type="number"
                step="0.001"
                min="0"
                placeholder="Enter carats"
                value={stoneWeight}
                onChange={e => setStoneWeight(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Stone Value (₹)
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter stone value"
                value={stoneCost}
                onChange={e => setStoneCost(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Gemstone / Pearl Details
              </label>
              <Input
                value={stoneDescription}
                onChange={e => setStoneDescription(e.target.value)}
                placeholder="e.g. South Sea Pearls & Rubies"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Assigned Karigar / Goldsmith
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm"
                value={karigarId}
                onChange={e => setKarigarId(e.target.value)}
              >
                <option value="">Select karigar / goldsmith...</option>
                {workers.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.full_name} ({w.worker_code} - {w.trade})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Wastage (KDM %)
              </label>
              <Input
                type="number"
                step="0.1"
                min="0"
                placeholder="Enter %"
                value={wastagePercent}
                onChange={e => setWastagePercent(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Making Charge Mode
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={makingChargeType}
                onChange={e => setMakingChargeType(e.target.value as MakingChargeType)}
              >
                <option value="per_gram">Per Gram (₹/g)</option>
                <option value="flat">Flat Lumpsum (₹)</option>
                <option value="percentage">% of Gold Value</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Making Rate
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter making rate"
                value={makingChargeRate}
                onChange={e => setMakingChargeRate(e.target.value)}
              />
            </div>
          </div>

          {/* Old Gold Scrap Trade-in */}
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg space-y-2">
            <span className="text-xs font-bold text-amber-900 uppercase tracking-wider">
              Old Gold Melt Exchange (Trade-In)
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-amber-800 font-semibold mb-0.5">
                  Scrap Gold Weight (g)
                </label>
                <Input
                  type="number"
                  step="0.001"
                  min="0"
                  placeholder="Enter scrap weight"
                  value={oldGoldGrams}
                  onChange={e => setOldGoldGrams(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-amber-800 font-semibold mb-0.5">
                  Assayed Purity (%)
                </label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  placeholder="Enter purity %"
                  value={oldGoldPurity}
                  onChange={e => setOldGoldPurity(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Live Quotation Summary */}
          <div className="p-3 bg-slate-900 text-white rounded-lg text-xs space-y-1 font-mono">
            <div className="flex justify-between">
              <span className="text-slate-400">Net Metal:</span>
              <span>{liveCalc.net_metal_weight_grams} g</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Pure Metal Cost:</span>
              <span>₹{liveCalc.total_metal_cost.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Making Craftsmanship:</span>
              <span>₹{liveCalc.total_making_charges.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-amber-400">
              <span>Old Gold Melt Credit:</span>
              <span>-₹{liveCalc.old_gold_melt_value.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-slate-700 text-emerald-400 font-bold text-sm">
              <span>Net Customer Payable:</span>
              <span>₹{liveCalc.net_customer_payable.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white">
              Save Jewellery Order
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
