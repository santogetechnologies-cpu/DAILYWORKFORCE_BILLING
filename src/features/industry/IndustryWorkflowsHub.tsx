import React, { useState } from 'react';
import { 
  Sparkles, 
  Scissors, 
  Printer, 
  Hammer,
  ShieldCheck
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { JewelleryJobOrderView } from './JewelleryJobOrderView';
import { TailoringJobOrderView } from './TailoringJobOrderView';
import { PrintingJobOrderView } from './PrintingJobOrderView';
import { industryService } from '../../services/industryService';

export const IndustryWorkflowsHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'jewellery' | 'tailoring' | 'printing' | 'custom_mfg'>('jewellery');
  const customMfgOrders = industryService.getCustomMfgOrders();

  return (
    <div className="space-y-6">
      {/* Industry Switcher Strip */}
      <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-xs flex flex-wrap gap-2">
        <button
          onClick={() => setActiveTab('jewellery')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'jewellery'
              ? 'bg-amber-500 text-white shadow-xs font-semibold'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Jewellery Manufacturing</span>
        </button>

        <button
          onClick={() => setActiveTab('tailoring')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'tailoring'
              ? 'bg-indigo-600 text-white shadow-xs font-semibold'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Scissors className="w-4 h-4" />
          <span>Bespoke Tailoring</span>
        </button>

        <button
          onClick={() => setActiveTab('printing')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'printing'
              ? 'bg-cyan-700 text-white shadow-xs font-semibold'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Printer className="w-4 h-4" />
          <span>Commercial Printing</span>
        </button>

        <button
          onClick={() => setActiveTab('custom_mfg')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'custom_mfg'
              ? 'bg-slate-900 text-white shadow-xs font-semibold'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Hammer className="w-4 h-4" />
          <span>Wood Joinery & Custom Mfg</span>
        </button>
      </div>

      {/* Render Active Industry Domain Component */}
      {activeTab === 'jewellery' && <JewelleryJobOrderView />}
      {activeTab === 'tailoring' && <TailoringJobOrderView />}
      {activeTab === 'printing' && <PrintingJobOrderView />}

      {/* Custom Manufacturing Tab */}
      {activeTab === 'custom_mfg' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Custom Wood Joinery & Modular Manufacturing
                </h1>
                <Badge variant="outline" className="border-slate-400 text-slate-800 bg-slate-50 text-xs">
                  Industry Variant
                </Badge>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                Raw material cut-lists, machine routing hours, high-grade hardware fittings & PU finishes
              </p>
            </div>
          </div>

          <Card className="p-4 bg-white border-slate-200 shadow-xs space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3 font-semibold">Product Description</th>
                    <th className="py-3 px-3 font-semibold">Timber / Core Material</th>
                    <th className="py-3 px-3 font-semibold">Surface Finish</th>
                    <th className="py-3 px-3 font-semibold text-right">Machine Hours</th>
                    <th className="py-3 px-3 font-semibold text-right">Raw Materials</th>
                    <th className="py-3 px-3 font-semibold text-right">Hardware Fittings</th>
                    <th className="py-3 px-3 font-semibold text-right">Assembly & Polish</th>
                    <th className="py-3 px-3 font-semibold text-right">Total Mfg Value</th>
                    <th className="py-3 px-3 font-semibold text-center">QC Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customMfgOrders.map(order => (
                    <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{order.product_type}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {order.work?.work_number}
                        </div>
                      </td>

                      <td className="py-3 px-3 font-medium text-slate-800">
                        {order.primary_material}
                      </td>

                      <td className="py-3 px-3 text-slate-700">
                        {order.finish_surface}
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-slate-900">
                        <div>{order.total_machine_hours} hrs</div>
                        <div className="text-[10px] text-slate-500">₹{order.machining_cost.toLocaleString('en-IN')}</div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-medium text-slate-900">
                        ₹{order.raw_material_cost.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-slate-700">
                        ₹{order.hardware_fittings_cost.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-slate-700">
                        ₹{(order.finishing_polish_cost + order.assembly_labour_cost).toLocaleString('en-IN')}
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 text-sm">
                        ₹{order.total_manufacturing_value.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3 px-3 text-center">
                        <Badge variant="success" className="text-[10px] flex items-center gap-1 mx-auto">
                          <ShieldCheck className="w-3 h-3" />
                          <span>QC PASSED</span>
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
