import React, { useState, useEffect } from 'react';
import { useParams, NavLink } from 'react-router-dom';
import {
  ArrowLeft,
  Building,
  CheckCircle2,
  Clock,
  Layers,
  Receipt,
  TrendingUp,
  AlertCircle,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { StatCard } from '../../components/ui/StatCard';
import { worksService } from '../../services/worksService';
import { financeService } from '../../services/financeService';
import { WorkRecord, SnagItem } from '../../types/works';
import { ProjectProfitability, SiteExpense } from '../../types/finance';

export const WorkDetailView: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [work, setWork] = useState<WorkRecord | null>(null);
  const [profitability, setProfitability] = useState<ProjectProfitability | null>(null);
  const [expenses, setExpenses] = useState<SiteExpense[]>([]);
  const [activeTab, setActiveTab] = useState<'milestones' | 'expenses' | 'profitability' | 'snags'>('milestones');

  // Modals
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [isSnagModalOpen, setIsSnagModalOpen] = useState(false);
  const getInitialStageForm = () => ({
    name: '',
    weightage_percentage: '',
    stage_value: '',
    planned_start_date: '',
    planned_end_date: '',
  });

  const getInitialSnagForm = () => ({
    title: '',
    description: '',
    location_details: '',
    priority: 'medium' as SnagItem['priority'],
    rework_cost: '',
  });

  const [stageFormData, setStageFormData] = useState(() => getInitialStageForm());
  const [snagFormData, setSnagFormData] = useState(() => getInitialSnagForm());

  const loadData = () => {
    if (!id) return;
    const w = worksService.getWorkById(id);
    if (w) {
      setWork(w);
      const prof = financeService.getProjectProfitability(id);
      setProfitability(prof);
      const exp = financeService.getExpenses(id);
      setExpenses(exp);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  if (!work) {
    return (
      <div className="py-12 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-base font-semibold text-slate-800">Work Record Not Found</h3>
        <NavLink to="/works">
          <Button variant="outline" size="sm" icon={<ArrowLeft className="w-3.5 h-3.5" />}>
            Back to Works Directory
          </Button>
        </NavLink>
      </div>
    );
  }

  const handleUpdateProgress = (newPct: number) => {
    worksService.updateWorkProgress(work.id, newPct);
    loadData();
  };

  const handleAddStage = (e: React.FormEvent) => {
    e.preventDefault();
    worksService.addWorkStage({
      work_id: work.id,
      stage_number: (work.stages?.length || 0) + 1,
      name: stageFormData.name,
      weightage_percentage: parseFloat(stageFormData.weightage_percentage) || 20,
      stage_value: parseFloat(stageFormData.stage_value) || 0,
      planned_start_date: stageFormData.planned_start_date,
      planned_end_date: stageFormData.planned_end_date,
      progress_percentage: 0,
      is_completed: false,
    });
    setStageFormData(getInitialStageForm());
    setIsStageModalOpen(false);
    loadData();
  };

  const handleAddSnag = (e: React.FormEvent) => {
    e.preventDefault();
    worksService.addSnagItem({
      work_id: work.id,
      title: snagFormData.title,
      description: snagFormData.description,
      location_details: snagFormData.location_details,
      priority: snagFormData.priority,
      status: 'open',
      rework_cost: parseFloat(snagFormData.rework_cost) || 0,
    });
    setSnagFormData(getInitialSnagForm());
    setIsSnagModalOpen(false);
    loadData();
  };

  return (
    <div className="space-y-6">
      {/* Back button & Title Card */}
      <div className="space-y-4">
        <NavLink
          to="/works"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Works Directory
        </NavLink>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-slate-400 bg-slate-100 px-2.5 py-1 rounded">
                {work.work_number}
              </span>
              <Badge variant="purple" className="capitalize">
                {work.industry_type}
              </Badge>
              <Badge variant={work.status === 'in_progress' ? 'success' : 'neutral'} dot>
                {work.status.replace('_', ' ')}
              </Badge>
              <span className="text-xs text-slate-500 font-medium">
                Customer: <strong className="text-slate-900">{work.customer?.company_name || work.customer?.name}</strong>
              </span>
            </div>

            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {work.title}
            </h1>
            <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
              {work.scope_description || 'No detailed scope description entered.'}
            </p>
          </div>

          {/* Quick Progress Control */}
          <div className="bg-slate-50 border border-slate-200/80 p-4 rounded-xl space-y-2 min-w-[240px]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Project Progress</span>
              <span className="font-bold text-brand-600 font-mono text-sm">{work.progress_percentage}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={work.progress_percentage}
              onChange={e => handleUpdateProgress(parseInt(e.target.value))}
              className="w-full accent-brand-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>0% Start</span>
              <span>100% Handover</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Header */}
      <div className="flex border-b border-slate-200 gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('milestones')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'milestones'
              ? 'border-brand-600 text-brand-600 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          Stages & Milestones ({work.stages?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab('profitability')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'profitability'
              ? 'border-brand-600 text-brand-600 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Site P&L & Profitability
        </button>

        <button
          onClick={() => setActiveTab('expenses')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'expenses'
              ? 'border-brand-600 text-brand-600 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Receipt className="w-4 h-4" />
          Direct Expenses ({expenses.length})
        </button>

        <button
          onClick={() => setActiveTab('snags')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'snags'
              ? 'border-brand-600 text-brand-600 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Snag List & Defects ({work.snags?.length || 0})
        </button>
      </div>

      {/* TAB 1: MILESTONES & STAGES */}
      {activeTab === 'milestones' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-slate-900">
              Contract Milestones & Planned Stages
            </h3>
            <Button
              size="sm"
              variant="outline"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setIsStageModalOpen(true)}
            >
              Add Stage
            </Button>
          </div>

          <div className="space-y-3">
            {work.stages?.map(stage => (
              <Card key={stage.id} className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center font-bold text-xs text-slate-700">
                        {stage.stage_number}
                      </span>
                      <h4 className="font-semibold text-slate-900 text-sm">{stage.name}</h4>
                      {stage.is_completed ? (
                        <Badge variant="success" dot>Completed</Badge>
                      ) : (
                        <Badge variant="warning" dot>In Progress</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 pl-8">
                      Weightage: <strong className="text-slate-800">{stage.weightage_percentage}%</strong> | Target Dates: {stage.planned_start_date} to {stage.planned_end_date}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 pl-8 sm:pl-0">
                    <div className="text-right">
                      <span className="text-xs text-slate-400 block font-semibold uppercase">Milestone Value</span>
                      <span className="font-mono font-bold text-slate-900 text-sm">
                        ₹{stage.stage_value.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="w-24 text-right">
                      <span className="text-xs font-mono font-semibold text-slate-700 block">
                        {stage.progress_percentage}% Done
                      </span>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden">
                        <div
                          className="h-full bg-brand-600 rounded-full"
                          style={{ width: `${stage.progress_percentage}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            ))}

            {(!work.stages || work.stages.length === 0) && (
              <p className="py-8 text-center text-slate-400 text-xs">
                No stages created. Click "Add Stage" to structure work milestones.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SITE P&L & PROFITABILITY */}
      {activeTab === 'profitability' && profitability && (
        <div className="space-y-6">
          {/* Revenue Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Contract Value"
              value={`₹${profitability.total_effective_contract.toLocaleString('en-IN')}`}
              subtitle={profitability.approved_variations > 0 ? `+₹${profitability.approved_variations} variations` : 'Original contract'}
              icon={<Building className="w-5 h-5 text-slate-700" />}
            />
            <StatCard
              title="Earned Revenue"
              value={`₹${profitability.earned_revenue.toLocaleString('en-IN')}`}
              subtitle={`${profitability.progress_pct}% completion basis`}
              icon={<TrendingUp className="w-5 h-5 text-brand-600" />}
            />
            <StatCard
              title="Collected Receipts"
              value={`₹${profitability.collected_revenue.toLocaleString('en-IN')}`}
              subtitle="Realized bank & cash inflow"
              icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
            />
            <StatCard
              title="Unbilled WIP Value"
              value={`₹${profitability.unbilled_work_value.toLocaleString('en-IN')}`}
              subtitle="Earned minus Invoiced"
              icon={<Clock className="w-5 h-5 text-amber-600" />}
            />
          </div>

          {/* Cost & Gross Margin Analysis */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-5 space-y-4">
              <h4 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                <Receipt className="w-4 h-4 text-brand-600" />
                Direct Project Cost Breakdown
              </h4>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Direct Labour Wages (Phase 1 Live)</span>
                  <span className="font-mono font-semibold text-slate-900">
                    ₹{profitability.direct_labour_cost.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Direct Material Purchases</span>
                  <span className="font-mono font-semibold text-slate-900">
                    ₹{profitability.direct_materials_cost.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Equipment Rental & Direct Freight</span>
                  <span className="font-mono font-semibold text-slate-900">
                    ₹{profitability.direct_expenses_cost.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between py-2 font-bold text-slate-900 bg-slate-50 px-2 rounded">
                  <span>Total Direct Costs</span>
                  <span className="font-mono">₹{profitability.total_direct_costs.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </Card>

            <Card className="p-5 space-y-4">
              <h4 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                Gross & Net Profit Reconciliation
              </h4>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Earned Revenue Recognized</span>
                  <span className="font-mono font-semibold text-slate-900">
                    ₹{profitability.earned_revenue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Less: Total Direct Costs</span>
                  <span className="font-mono font-semibold text-red-600">
                    -₹{profitability.total_direct_costs.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between py-2 font-bold text-emerald-800 bg-emerald-50 px-2 rounded">
                  <span>Gross Profit (Margin: {profitability.gross_profit_margin_pct}%)</span>
                  <span className="font-mono">₹{profitability.gross_profit.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2 font-bold text-blue-900 bg-blue-50 px-2 rounded">
                  <span>Estimated Net Profit (After 5% Overhead)</span>
                  <span className="font-mono">₹{profitability.net_profit.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: DIRECT SITE EXPENSES */}
      {activeTab === 'expenses' && (
        <Card>
          <CardHeader>
            <CardTitle>Direct Expenses Incurred on this Project</CardTitle>
            <span className="text-xs text-slate-500 font-mono">
              Total: ₹{expenses.reduce((s, e) => s + e.amount, 0).toLocaleString('en-IN')}
            </span>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-4">Payment Source</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-center">Approval</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses.map(e => (
                    <tr key={e.id}>
                      <td className="py-3 px-4 font-mono text-slate-700">{e.expense_date}</td>
                      <td className="py-3 px-4 capitalize font-medium text-slate-800">
                        {e.category.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs">{e.description}</td>
                      <td className="py-3 px-4 capitalize text-slate-600">
                        {e.payment_source.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        ₹{e.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant="success">Approved</Badge>
                      </td>
                    </tr>
                  ))}
                  {expenses.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No direct expenses recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: SNAG LIST */}
      {activeTab === 'snags' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-slate-900">
              Snag & Defect Inspection Log
            </h3>
            <Button
              size="sm"
              variant="outline"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setIsSnagModalOpen(true)}
            >
              Report Snag
            </Button>
          </div>

          <div className="space-y-3">
            {work.snags?.map(snag => (
              <Card key={snag.id} className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-slate-900 text-sm">{snag.title}</h4>
                    <Badge variant={snag.priority === 'high' ? 'danger' : 'warning'}>
                      {snag.priority}
                    </Badge>
                    <Badge variant={snag.status === 'open' ? 'neutral' : 'success'}>
                      {snag.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">{snag.description}</p>
                  <p className="text-[11px] text-slate-400 font-mono">Location: {snag.location_details}</p>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Rework Cost</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">
                    ₹{snag.rework_cost.toLocaleString('en-IN')}
                  </span>
                </div>
              </Card>
            ))}

            {(!work.snags || work.snags.length === 0) && (
              <p className="py-8 text-center text-slate-400 text-xs">
                Zero open defects. Work meets quality specifications.
              </p>
            )}
          </div>
        </div>
      )}

      {/* MODAL: ADD STAGE */}
      <Modal
        isOpen={isStageModalOpen}
        onClose={() => setIsStageModalOpen(false)}
        title="Add Project Stage / Milestone"
        description="Define milestone deliverables, weightage percentage and billable value."
        maxWidth="md"
      >
        <form onSubmit={handleAddStage} className="space-y-4">
          <Input
            label="Stage Name"
            required
            placeholder="e.g. Sanitary Fixture Final Fitting"
            value={stageFormData.name}
            onChange={e => setStageFormData({ ...stageFormData, name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Weightage %"
              type="number"
              min="0"
              max="100"
              placeholder="Enter %"
              required
              value={stageFormData.weightage_percentage}
              onChange={e =>
                setStageFormData({ ...stageFormData, weightage_percentage: e.target.value })
              }
            />
            <Input
              label="Stage Value (₹)"
              type="number"
              min="0"
              placeholder="Enter stage value"
              required
              value={stageFormData.stage_value}
              onChange={e => setStageFormData({ ...stageFormData, stage_value: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIsStageModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Stage
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: ADD SNAG */}
      <Modal
        isOpen={isSnagModalOpen}
        onClose={() => setIsSnagModalOpen(false)}
        title="Report Snag / Quality Defect"
        description="Log snag details for contractor verification before final customer handover."
        maxWidth="md"
      >
        <form onSubmit={handleAddSnag} className="space-y-4">
          <Input
            label="Defect Title"
            required
            placeholder="e.g. Water leak at junction box"
            value={snagFormData.title}
            onChange={e => setSnagFormData({ ...snagFormData, title: e.target.value })}
          />
          <Input
            label="Location Details"
            placeholder="e.g. 2nd floor master bathroom"
            value={snagFormData.location_details}
            onChange={e => setSnagFormData({ ...snagFormData, location_details: e.target.value })}
          />
          <Input
            label="Estimated Rework Cost (₹)"
            type="number"
            min="0"
            placeholder="Enter rework cost"
            value={snagFormData.rework_cost}
            onChange={e => setSnagFormData({ ...snagFormData, rework_cost: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIsSnagModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" type="submit">
              Log Snag Item
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
