import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Calendar, 
  Ruler, 
  DollarSign, 
  CheckCircle2, 
  Shirt
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { industryService } from '../../services/industryService';
import { worksService } from '../../services/worksService';
import { workforceService } from '../../services/workforceService';
import { TailoringJobOrder, GarmentType, FabricSource } from '../../types/industryVariants';
import { Work } from '../../types/works';
import { Worker } from '../../types/workforce';

export const TailoringJobOrderView: React.FC = () => {
  const [orders, setOrders] = useState<TailoringJobOrder[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [selectedOrderForMeasurements, setSelectedOrderForMeasurements] = useState<TailoringJobOrder | null>(null);

  // Form State
  const [workId, setWorkId] = useState('');
  const [garmentType, setGarmentType] = useState<GarmentType>('suit_2pc');
  const [fabricSource, setFabricSource] = useState<FabricSource>('customer');
  const [fabricName, setFabricName] = useState('');
  const [fabricLength, setFabricLength] = useState('');
  const [shrinkageDone, setShrinkageDone] = useState(false);
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [hip, setHip] = useState('');
  const [shoulder, setShoulder] = useState('');
  const [sleeve, setSleeve] = useState('');
  const [neck, setNeck] = useState('');
  const [inseam, setInseam] = useState('');
  const [fullLength, setFullLength] = useState('');
  const [liningRequired, setLiningRequired] = useState(false);
  const [liningType, setLiningType] = useState('');
  const [stitchingRate, setStitchingRate] = useState('');
  const [embroideryCharge, setEmbroideryCharge] = useState('');
  const [trimsCharge, setTrimsCharge] = useState('');
  const [trialDate, setTrialDate] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [masterTailorId, setMasterTailorId] = useState('');
  const [fitNotes, setFitNotes] = useState('');

  const loadData = () => {
    setOrders(industryService.getTailoringOrders());
    const shopWorks = worksService.getWorks();
    setWorks(shopWorks);
    const allWorkers = workforceService.getWorkers();
    setWorkers(allWorkers);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    industryService.createTailoringJobOrder({
      work_id: workId,
      garment_type: garmentType,
      fabric_source: fabricSource,
      fabric_name: fabricName,
      fabric_length_meters: Number(fabricLength) || 0,
      shrinkage_wash_done: shrinkageDone,
      chest_inches: Number(chest) || 0,
      waist_inches: Number(waist) || 0,
      hip_inches: Number(hip) || 0,
      shoulder_inches: Number(shoulder) || 0,
      sleeve_length_inches: Number(sleeve) || 0,
      neck_inches: Number(neck) || 0,
      inseam_inches: Number(inseam) || 0,
      full_length_inches: Number(fullLength) || 0,
      lining_required: liningRequired,
      lining_fabric_type: liningType,
      stitching_base_rate: Number(stitchingRate) || 0,
      embroidery_handwork_charge: Number(embroideryCharge) || 0,
      trim_accessories_charge: Number(trimsCharge) || 0,
      first_trial_date: trialDate,
      final_delivery_date: deliveryDate,
      master_tailor_worker_id: masterTailorId,
      special_fit_notes: fitNotes,
    });

    setWorkId('');
    setFabricName('');
    setFabricLength('');
    setShrinkageDone(false);
    setChest('');
    setWaist('');
    setHip('');
    setShoulder('');
    setSleeve('');
    setNeck('');
    setInseam('');
    setFullLength('');
    setLiningRequired(false);
    setLiningType('');
    setStitchingRate('');
    setEmbroideryCharge('');
    setTrimsCharge('');
    setTrialDate('');
    setDeliveryDate('');
    setMasterTailorId('');
    setFitNotes('');
    setIsNewModalOpen(false);
    loadData();
  };

  // KPIs
  const totalStitching = orders.reduce((acc, o) => acc + o.total_tailoring_value, 0);
  const activeGarments = orders.length;

  const filteredOrders = orders.filter(o =>
    o.garment_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.fabric_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.work?.work_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Bespoke Tailoring & Apparel Job Orders
            </h1>
            <Badge variant="outline" className="border-indigo-300 text-indigo-800 bg-indigo-50 text-xs">
              Industry Variant
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Pattern drafting, 8-point body measurements, fabric shrinkage control, trials and handcrafted stitching
          </p>
        </div>

        <Button
          onClick={() => setIsNewModalOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-2 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>New Tailoring Order</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Stitching Value</span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            ₹{totalStitching.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Base Stitching + Hand Embroidery + Trims</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Garments in Craft</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <Shirt className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-2">
            {activeGarments} Units
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Active on Master Tailor boards</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Fabric Shrinkage Pre-Treated</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-blue-700 mt-2">
            100%
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Pre-washed & ironed prior to cutting</span>
        </Card>

        <Card className="p-4 bg-white border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Trials Scheduled</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">
            {orders.filter(o => o.first_trial_date).length}
          </p>
          <span className="text-xs text-slate-500 mt-1 block">Trial fitting sessions pending</span>
        </Card>
      </div>

      {/* Orders Table */}
      <Card className="p-4 bg-white border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search garment, fabric or work..."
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
                <th className="py-3 px-3 font-semibold">Garment & Work</th>
                <th className="py-3 px-3 font-semibold">Fabric Details</th>
                <th className="py-3 px-3 font-semibold text-center">Body Measurements</th>
                <th className="py-3 px-3 font-semibold text-right">Base Stitching</th>
                <th className="py-3 px-3 font-semibold text-right">Handwork / Trims</th>
                <th className="py-3 px-3 font-semibold text-right">Total Order Value</th>
                <th className="py-3 px-3 font-semibold">Trial & Delivery</th>
                <th className="py-3 px-3 font-semibold text-center">Master Tailor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map(order => (
                <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-900 capitalize">
                      {order.garment_type.replace('_', ' ')}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {order.work?.work_number}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <div className="font-medium text-slate-800">{order.fabric_name}</div>
                    <div className="text-[11px] text-slate-500">
                      {order.fabric_length_meters}m • Source: {order.fabric_source}
                    </div>
                  </td>

                  <td className="py-3 px-3 text-center">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedOrderForMeasurements(order)}
                      className="h-7 text-xs flex items-center gap-1 mx-auto text-slate-700"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span>{order.chest_inches}" / {order.waist_inches}" View</span>
                    </Button>
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-medium text-slate-900">
                    ₹{order.stitching_base_rate.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-slate-700">
                    ₹{(order.embroidery_handwork_charge + order.trim_accessories_charge).toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 text-sm">
                    ₹{order.total_tailoring_value.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3 px-3">
                    <div className="text-amber-700 font-mono text-[11px]">Trial: {order.first_trial_date}</div>
                    <div className="text-slate-800 font-mono text-[11px] font-medium">Deliver: {order.final_delivery_date}</div>
                  </td>

                  <td className="py-3 px-3 text-center">
                    <div className="font-medium text-slate-800">{order.master_tailor?.full_name || 'Master Cutter'}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{order.master_tailor?.worker_code || 'IN-HOUSE'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: New Tailoring Order */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Create Bespoke Tailoring Job Order"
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
                Garment Type
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={garmentType}
                onChange={e => setGarmentType(e.target.value as GarmentType)}
              >
                <option value="suit_2pc">Men's 2-Piece Suit (Jacket & Trousers)</option>
                <option value="suit_3pc">Men's 3-Piece Suit (With Waistcoat)</option>
                <option value="shirt">Bespoke Formal Shirt</option>
                <option value="trousers">Formal Pleated Trousers</option>
                <option value="sherwani">Traditional Royal Sherwani</option>
                <option value="blouse">Designer Bridal Blouse</option>
                <option value="lehenga">Embroidered Lehenga Set</option>
                <option value="uniform">Corporate / Hospital Uniform Set</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Fabric Source
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={fabricSource}
                onChange={e => setFabricSource(e.target.value as FabricSource)}
              >
                <option value="customer">Customer Supplied Fabric</option>
                <option value="in_house">In-House Premium Fabric Roll</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Fabric Description
              </label>
              <Input
                required
                value={fabricName}
                onChange={e => setFabricName(e.target.value)}
                placeholder="e.g. Raymond Super 120s Navy Blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Fabric Length (Meters)
              </label>
              <Input
                type="number"
                step="0.1"
                min="0.5"
                placeholder="Enter meters"
                value={fabricLength}
                onChange={e => setFabricLength(e.target.value)}
              />
            </div>
          </div>

          {/* 8-Point Measurement Matrix */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              8-Point Anatomical Body Measurements (Inches)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Chest</label>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  placeholder="Chest"
                  value={chest}
                  onChange={e => setChest(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Waist</label>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  placeholder="Waist"
                  value={waist}
                  onChange={e => setWaist(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Hip</label>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  placeholder="Hip"
                  value={hip}
                  onChange={e => setHip(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Shoulder</label>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  placeholder="Shoulder"
                  value={shoulder}
                  onChange={e => setShoulder(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Sleeve</label>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  placeholder="Sleeve"
                  value={sleeve}
                  onChange={e => setSleeve(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Neck</label>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  placeholder="Neck"
                  value={neck}
                  onChange={e => setNeck(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Inseam</label>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  placeholder="Inseam"
                  value={inseam}
                  onChange={e => setInseam(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Full Length</label>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  placeholder="Length"
                  value={fullLength}
                  onChange={e => setFullLength(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Base Stitching (₹)
              </label>
              <Input
                type="number"
                required
                min="0"
                placeholder="Enter rate"
                value={stitchingRate}
                onChange={e => setStitchingRate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Embroidery (₹)
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter charge"
                value={embroideryCharge}
                onChange={e => setEmbroideryCharge(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Trims & Lining (₹)
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Enter charge"
                value={trimsCharge}
                onChange={e => setTrimsCharge(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                1st Trial Fitting Date
              </label>
              <Input
                type="date"
                value={trialDate}
                onChange={e => setTrialDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Final Delivery Date
              </label>
              <Input
                type="date"
                required
                value={deliveryDate}
                onChange={e => setDeliveryDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Master Tailor / Cutter
              </label>
              <select
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-md text-sm"
                value={masterTailorId}
                onChange={e => setMasterTailorId(e.target.value)}
              >
                <option value="">Select master tailor...</option>
                {workers.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.full_name} ({w.worker_code} - {w.trade})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-4 pt-5">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={shrinkageDone}
                  onChange={e => setShrinkageDone(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <span>Pre-Shrinkage Wash Done</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={liningRequired}
                  onChange={e => setLiningRequired(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <span>Lining Required</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Lining Fabric Material
              </label>
              <Input
                value={liningType}
                onChange={e => setLiningType(e.target.value)}
                placeholder="e.g. Satin Jacquard"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Special Fit Directives
              </label>
              <Input
                value={fitNotes}
                onChange={e => setFitNotes(e.target.value)}
                placeholder="e.g. Slim taper cut, low armhole"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white">
              Save Tailoring Order
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: View Anatomical Measurements */}
      {selectedOrderForMeasurements && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedOrderForMeasurements(null)}
          title={`Measurement Sheet: ${selectedOrderForMeasurements.garment_type.toUpperCase()} (${selectedOrderForMeasurements.work?.work_number})`}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-3 p-4 bg-slate-50 rounded-lg text-xs font-mono">
              <div>
                <span className="text-slate-500 block">Chest:</span>
                <strong className="text-base text-slate-900">{selectedOrderForMeasurements.chest_inches}"</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Waist:</span>
                <strong className="text-base text-slate-900">{selectedOrderForMeasurements.waist_inches}"</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Hip:</span>
                <strong className="text-base text-slate-900">{selectedOrderForMeasurements.hip_inches}"</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Shoulder:</span>
                <strong className="text-base text-slate-900">{selectedOrderForMeasurements.shoulder_inches}"</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Sleeve:</span>
                <strong className="text-base text-slate-900">{selectedOrderForMeasurements.sleeve_length_inches}"</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Neck:</span>
                <strong className="text-base text-slate-900">{selectedOrderForMeasurements.neck_inches}"</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Inseam:</span>
                <strong className="text-base text-slate-900">{selectedOrderForMeasurements.inseam_inches}"</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Full Length:</span>
                <strong className="text-base text-slate-900">{selectedOrderForMeasurements.full_length_inches}"</strong>
              </div>
            </div>

            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded text-xs text-indigo-900">
              <strong>Master Tailor Fit Directives:</strong> {selectedOrderForMeasurements.special_fit_notes || 'Standard fit parameters'}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <Button variant="outline" onClick={() => setSelectedOrderForMeasurements(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
