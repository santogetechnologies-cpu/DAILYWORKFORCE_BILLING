import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Plus,
  Search,
  Building,
  Store,
  Wrench,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { worksService } from '../../services/worksService';
import { WorkRecord, WorkMode } from '../../types/works';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';

export const WorksListView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { branchId, branchName, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [works, setWorks] = useState<WorkRecord[]>([]);
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('action') === 'initialize_work' ||
      params.get('action') === 'new_work' ||
      params.get('new') === 'true'
    );
  });
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Auto-open modal when triggered via Sidebar action or URL param
  useEffect(() => {
    const action = searchParams.get('action') || (location.state as any)?.action;
    const shouldOpen =
      Boolean((location.state as any)?.openNew) ||
      action === 'initialize_work' ||
      action === 'new_work' ||
      searchParams.get('new') === 'true';

    if (shouldOpen) {
      setIsAddModalOpen(true);
    }
  }, [location.state, location.search, searchParams]);

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    if (searchParams.get('action') || (location.state as any)?.openNew) {
      navigate('/works', { replace: true, state: {} });
    }
  };

  const [formData, setFormData] = useState({
    title: '',
    work_number: '',
    customer_id: '',
    work_mode: 'site_project' as WorkMode,
    industry_type: 'Construction',
    contract_value: '500000',
    estimated_value: '450000',
    start_date: new Date().toISOString().split('T')[0],
    target_completion_date: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    scope_description: '',
    priority: 'medium' as WorkRecord['priority'],
    billing_method: 'milestone' as WorkRecord['billing_method'],
  });

  const loadData = () => {
    const list = worksService.getWorks();
    setWorks(list);
  };

  useEffect(() => {
    loadData();
  }, []);

  const customers = worksService.getCustomers();

  const filteredWorks = works.filter(w => {
    const matchesSearch =
      w.title.toLowerCase().includes(search.toLowerCase()) ||
      w.work_number.toLowerCase().includes(search.toLowerCase()) ||
      w.customer?.name.toLowerCase().includes(search.toLowerCase()) ||
      w.industry_type.toLowerCase().includes(search.toLowerCase());
    const matchesMode = modeFilter === 'all' || w.work_mode === modeFilter;
    const matchesStatus = statusFilter === 'all' || w.status === statusFilter;
    return matchesSearch && matchesMode && matchesStatus;
  });

  // KPIs
  const totalContractValue = works.reduce(
    (sum, w) => sum + (w.contract_value + w.approved_variations_value),
    0
  );
  const activeCount = works.filter(w => w.status === 'in_progress').length;
  const siteProjectsCount = works.filter(w => w.work_mode === 'site_project').length;
  const shopOrdersCount = works.filter(w => w.work_mode === 'shop_job_order').length;

  const handleCreateWork = (e: React.FormEvent) => {
    e.preventDefault();
    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);

    const newWork = worksService.createWork({
      branch_id: activeBranchId,
      work_number: formData.work_number || `WO-2026-00${works.length + 1}`,
      title: formData.title,
      customer_id: formData.customer_id || customers[0]?.id,
      work_mode: formData.work_mode,
      industry_type: formData.industry_type,
      contract_value: parseFloat(formData.contract_value) || 0,
      estimated_value: parseFloat(formData.estimated_value) || 0,
      approved_variations_value: 0,
      start_date: formData.start_date,
      target_completion_date: formData.target_completion_date,
      scope_description: formData.scope_description,
      priority: formData.priority,
      billing_method: formData.billing_method,
      progress_percentage: 0,
      status: 'in_progress',
    });

    setSuccessMsg(`Work Order ${newWork.work_number} registered successfully!`);
    setTimeout(() => setSuccessMsg(null), 3000);
    handleCloseModal();
    loadData();
  };

  const getModeBadge = (mode: WorkMode) => {
    switch (mode) {
      case 'site_project':
        return (
          <Badge variant="info" className="flex items-center gap-1">
            <Building className="w-3 h-3" /> Site Project
          </Badge>
        );
      case 'shop_job_order':
        return (
          <Badge variant="warning" className="flex items-center gap-1">
            <Store className="w-3 h-3" /> Shop Job Order
          </Badge>
        );
      case 'service_consultation':
        return (
          <Badge variant="purple" className="flex items-center gap-1">
            <Wrench className="w-3 h-3" /> Service & AMC
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Works & Projects Command Center
            </h1>
            <Badge variant="success">Phase 2 Central Core</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Central operational entity uniting Shop Job Orders, Customer Site Projects and Service Contracts.
          </p>
        </div>

        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setFormData({
              title: '',
              work_number: `WO-2026-00${works.length + 1}`,
              customer_id: customers[0]?.id || '',
              work_mode: 'site_project',
              industry_type: 'Plumbing',
              contract_value: '500000',
              estimated_value: '450000',
              start_date: new Date().toISOString().split('T')[0],
              target_completion_date: new Date(Date.now() + 30 * 86400000)
                .toISOString()
                .split('T')[0],
              scope_description: '',
              priority: 'medium',
              billing_method: 'milestone',
            });
            setIsAddModalOpen(true);
          }}
        >
          Create New Work
        </Button>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Works"
          value={activeCount}
          subtitle="Currently under execution"
          icon={<Briefcase className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Total Contract Portfolio"
          value={`₹${(totalContractValue / 100000).toFixed(2)}L`}
          subtitle="Approved contract commitments"
          icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Customer Site Projects"
          value={siteProjectsCount}
          subtitle="Field construction / installations"
          icon={<Building className="w-5 h-5 text-blue-600" />}
        />
        <StatCard
          title="Shop Job Orders"
          value={shopOrdersCount}
          subtitle="In-house workshop manufacturing"
          icon={<Store className="w-5 h-5 text-amber-600" />}
        />
      </div>

      {/* Main Works Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <CardTitle>Active Contracts & Job Orders ({filteredWorks.length})</CardTitle>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-48 sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search work, customer, trade..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
              />
            </div>

            <select
              value={modeFilter}
              onChange={e => setModeFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
            >
              <option value="all">All Modes</option>
              <option value="site_project">Site Project</option>
              <option value="shop_job_order">Shop Job Order</option>
              <option value="service_consultation">Service & AMC</option>
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="in_progress">In Progress</option>
              <option value="approved">Approved</option>
              <option value="completed">Completed</option>
              <option value="on_hold">On Hold</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Work Order & Project</th>
                  <th className="py-3 px-4">Customer & Site</th>
                  <th className="py-3 px-4 text-center">Work Mode</th>
                  <th className="py-3 px-4 text-right">Contract Value</th>
                  <th className="py-3 px-4 text-center">Progress %</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredWorks.map(w => (
                  <tr key={w.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <NavLink
                        to={`/works/${w.id}`}
                        className="font-semibold text-slate-900 hover:text-brand-600 transition-colors block"
                      >
                        {w.title}
                      </NavLink>
                      <div className="text-[11px] text-slate-400 font-mono flex items-center gap-2">
                        <span>{w.work_number}</span>
                        <span>•</span>
                        <span className="capitalize">{w.industry_type}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {w.customer?.company_name || w.customer?.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-xs">
                        {w.site_location}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {getModeBadge(w.work_mode)}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      ₹{(w.contract_value + w.approved_variations_value).toLocaleString('en-IN')}
                      {w.approved_variations_value > 0 && (
                        <span className="block text-[10px] text-emerald-600 font-normal">
                          +₹{w.approved_variations_value.toLocaleString()} extra
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand-600 rounded-full"
                            style={{ width: `${w.progress_percentage}%` }}
                          />
                        </div>
                        <span className="font-semibold text-slate-800 font-mono text-[11px]">
                          {w.progress_percentage}%
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Badge
                        variant={w.status === 'in_progress' ? 'success' : 'neutral'}
                        dot
                      >
                        {w.status.replace('_', ' ')}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <NavLink to={`/works/${w.id}`}>
                        <Button size="sm" variant="outline" icon={<ArrowRight className="w-3.5 h-3.5" />}>
                          Manage
                        </Button>
                      </NavLink>
                    </td>
                  </tr>
                ))}

                {filteredWorks.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400 text-xs">
                      No works found matching your filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* CREATE NEW WORK MODAL */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={handleCloseModal}
        title="Initialize Central Work Record"
        description="Every operational activity, worker allotment, material issue, expense and bill links to this Work ID."
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateWork} className="space-y-4">
          <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <span className="text-slate-600 font-medium flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-brand-600" />
              Operating Branch Assignment:
            </span>
            <span className="font-semibold text-brand-700 bg-white px-2 py-0.5 rounded border border-slate-200">
              {branchName} {!isSuperAdmin && <span className="text-[10px] text-slate-400 font-normal">(Manager Locked)</span>}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Work Title / Project Name"
              required
              placeholder="e.g. Tower B Concealed Plumbing & Sanitary"
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
            />
            <Input
              label="Work Order Number"
              required
              value={formData.work_number}
              onChange={e => setFormData({ ...formData, work_number: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Customer"
              required
              value={formData.customer_id}
              onChange={e => setFormData({ ...formData, customer_id: e.target.value })}
              options={customers.map(c => ({
                value: c.id,
                label: `${c.company_name || c.name} (${c.customer_code})`,
              }))}
            />

            <Select
              label="Work Mode"
              value={formData.work_mode}
              onChange={e =>
                setFormData({ ...formData, work_mode: e.target.value as WorkMode })
              }
              options={[
                { value: 'site_project', label: 'Site Project (Field Execution)' },
                { value: 'shop_job_order', label: 'Shop Job Order (Workshop)' },
                { value: 'service_consultation', label: 'Service & Consultation' },
              ]}
            />

            <Select
              label="Industry Classification"
              value={formData.industry_type}
              onChange={e => setFormData({ ...formData, industry_type: e.target.value })}
              options={[
                { value: 'Construction', label: 'Construction' },
                { value: 'Plumbing', label: 'Plumbing' },
                { value: 'Electrical', label: 'Electrical' },
                { value: 'Carpentry', label: 'Carpentry' },
                { value: 'Painting', label: 'Painting' },
                { value: 'Jewellery', label: 'Custom Jewellery' },
                { value: 'Tailoring', label: 'Tailoring' },
                { value: 'Printing', label: 'Printing' },
                { value: 'Consultation', label: 'Consultation' },
                { value: 'AMC Services', label: 'AMC Services' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Agreed Contract Value (₹)"
              type="number"
              required
              value={formData.contract_value}
              onChange={e => setFormData({ ...formData, contract_value: e.target.value })}
            />
            <Input
              label="Estimated Direct Budget (₹)"
              type="number"
              value={formData.estimated_value}
              onChange={e => setFormData({ ...formData, estimated_value: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Planned Start Date"
              type="date"
              required
              value={formData.start_date}
              onChange={e => setFormData({ ...formData, start_date: e.target.value })}
            />
            <Input
              label="Target Completion Date"
              type="date"
              required
              value={formData.target_completion_date}
              onChange={e => setFormData({ ...formData, target_completion_date: e.target.value })}
            />
          </div>

          <Input
            label="Scope of Work Description"
            placeholder="Detailed scope, materials required and customer instructions..."
            value={formData.scope_description}
            onChange={e => setFormData({ ...formData, scope_description: e.target.value })}
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Register Work Record
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
