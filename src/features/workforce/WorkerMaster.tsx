import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Users,
  Search,
  Plus,
  Phone,
  CreditCard,
  History,
  TrendingUp,
  HardHat,
  Eye,
  CheckCircle,
  Building,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { workforceService } from '../../services/workforceService';
import { Worker, WorkerTrade, SkillLevel, PayMode, WorkerWageRate } from '../../types/workforce';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';

export const WorkerMaster: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { branchId, branchName, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [workers, setWorkers] = useState<Worker[]>([]);
  const [search, setSearch] = useState('');
  const [tradeFilter, setTradeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('action') === 'register_worker' ||
      params.get('action') === 'new_worker' ||
      params.get('new') === 'true'
    );
  });

  // Auto-open modal when triggered via Sidebar action or URL param
  useEffect(() => {
    const action = searchParams.get('action') || (location.state as any)?.action;
    const shouldOpen =
      Boolean((location.state as any)?.openNew) ||
      action === 'register_worker' ||
      action === 'new_worker' ||
      searchParams.get('new') === 'true';

    if (shouldOpen) {
      setIsAddModalOpen(true);
    }
  }, [location.state, location.search, searchParams]);

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    if (searchParams.get('action') || (location.state as any)?.openNew) {
      navigate('/workforce/workers', { replace: true, state: {} });
    }
  };
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [wageHistory, setWageHistory] = useState<WorkerWageRate[]>([]);
  const [isWageUpdateModalOpen, setIsWageUpdateModalOpen] = useState(false);
  const [newWageAmount, setNewWageAmount] = useState('');
  const [wageChangeReason, setWageChangeReason] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const getInitialWorkerForm = () => ({
    worker_code: '',
    full_name: '',
    phone: '',
    emergency_contact: '',
    address: '',
    trade: 'construction' as WorkerTrade,
    skill_level: 'skilled' as SkillLevel,
    pay_mode: 'daily' as PayMode,
    base_daily_wage: '',
    overtime_hourly_rate: '',
    customer_billing_rate: '',
    bank_account_holder: '',
    bank_account_number: '',
    bank_name: '',
    bank_ifsc: '',
    upi_id: '',
    notes: '',
  });

  // New worker form state
  const [formData, setFormData] = useState(() => getInitialWorkerForm());

  const loadData = () => {
    const list = workforceService.getWorkers();
    setWorkers(list);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredWorkers = workers.filter(w => {
    const matchesSearch =
      w.full_name.toLowerCase().includes(search.toLowerCase()) ||
      w.worker_code.toLowerCase().includes(search.toLowerCase()) ||
      w.phone.includes(search);
    const matchesTrade = tradeFilter === 'all' || w.trade === tradeFilter;
    const matchesStatus = statusFilter === 'all' || w.status === statusFilter;
    return matchesSearch && matchesTrade && matchesStatus;
  });

  // KPI calculations
  const totalActive = workers.filter(w => w.status === 'active').length;
  const avgDailyWage =
    workers.length > 0
      ? Math.round(
          workers.reduce((acc, w) => acc + (w.base_daily_wage || 0), 0) / workers.length
        )
      : 0;
  const skilledCount = workers.filter(w => w.skill_level === 'skilled' || w.skill_level === 'master').length;

  const handleOpenDetail = (worker: Worker) => {
    setSelectedWorker(worker);
    const history = workforceService.getWageRateHistory(worker.id);
    setWageHistory(history);
    setIsDetailModalOpen(true);
  };

  const handleOpenWageUpdate = (worker: Worker) => {
    setSelectedWorker(worker);
    setNewWageAmount(worker.base_daily_wage.toString());
    setWageChangeReason('');
    setIsWageUpdateModalOpen(true);
  };

  const handleSaveWageUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorker) return;
    const amount = parseFloat(newWageAmount);
    if (isNaN(amount) || amount <= 0) return;

    workforceService.updateWorker(
      selectedWorker.id,
      {
        base_daily_wage: amount,
        overtime_hourly_rate: Math.round((amount / 8) * 1.5),
      },
      wageChangeReason || 'Rate update'
    );

    setFeedbackMsg(`Wage rate for ${selectedWorker.full_name} updated to ₹${amount}/day`);
    setTimeout(() => setFeedbackMsg(null), 3000);
    setIsWageUpdateModalOpen(false);
    loadData();
  };

  const handleCreateWorker = (e: React.FormEvent) => {
    e.preventDefault();
    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);

    const newWorker = workforceService.createWorker({
      branch_id: activeBranchId,
      worker_code: formData.worker_code || `WKR-${Date.now().toString().slice(-4)}`,
      full_name: formData.full_name,
      phone: formData.phone,
      emergency_contact: formData.emergency_contact,
      address: formData.address,
      trade: formData.trade,
      skill_level: formData.skill_level,
      pay_mode: formData.pay_mode,
      base_daily_wage: parseFloat(formData.base_daily_wage) || 0,
      base_hourly_rate: Math.round(((parseFloat(formData.base_daily_wage) || 0) / 8) * 100) / 100,
      overtime_hourly_rate: parseFloat(formData.overtime_hourly_rate) || 0,
      standard_shift_hours: 8,
      customer_billing_rate: parseFloat(formData.customer_billing_rate) || 0,
      bank_account_holder: formData.bank_account_holder,
      bank_account_number: formData.bank_account_number,
      bank_name: formData.bank_name,
      bank_ifsc: formData.bank_ifsc,
      upi_id: formData.upi_id,
      joining_date: new Date().toISOString().split('T')[0],
      status: 'active',
      notes: formData.notes,
    });

    setFeedbackMsg(`Worker ${newWorker.full_name} (${newWorker.worker_code}) created successfully!`);
    setTimeout(() => setFeedbackMsg(null), 3000);
    setFormData(getInitialWorkerForm());
    handleCloseModal();
    loadData();
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Workforce Master Directory
            </h1>
            <Badge variant="purple">Phase 1 Core</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Central repository of employees, verified trades, daily wage cards, KYC & bank accounts.
          </p>
        </div>

        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setFormData(getInitialWorkerForm());
            setIsAddModalOpen(true);
          }}
        >
          Add New Worker
        </Button>
      </div>

      {feedbackMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shadow-2xs">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Workers"
          value={totalActive}
          icon={<Users className="w-5 h-5 text-brand-600" />}
          subtitle="All trades combined"
          trend={{ value: '100%', isPositive: true, label: 'operational' }}
        />
        <StatCard
          title="Avg Daily Wage"
          value={`₹${avgDailyWage}`}
          icon={<TrendingUp className="w-5 h-5 text-blue-600" />}
          subtitle="Standard 8-hr shift"
        />
        <StatCard
          title="Skilled & Masters"
          value={skilledCount}
          icon={<HardHat className="w-5 h-5 text-amber-600" />}
          subtitle="Certified technicians"
        />
        <StatCard
          title="Payment Mode"
          value="Daily Wage"
          icon={<CreditCard className="w-5 h-5 text-emerald-600" />}
          subtitle="Primary pay mechanism"
        />
      </div>

      {/* Main Table Card */}
      <Card>
        <CardHeader className="flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CardTitle>Registered Personnel ({filteredWorkers.length})</CardTitle>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search */}
            <div className="relative w-48 sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search name, code, phone..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-navy-700"
              />
            </div>

            {/* Trade Filter */}
            <select
              value={tradeFilter}
              onChange={e => setTradeFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
            >
              <option value="all">All Trades</option>
              <option value="plumbing">Plumbing</option>
              <option value="electrical">Electrical</option>
              <option value="carpentry">Carpentry</option>
              <option value="painting">Painting</option>
              <option value="construction">Construction</option>
              <option value="general_helper">General Helper</option>
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="on_leave">On Leave</option>
              <option value="suspended">Suspended</option>
              <option value="exited">Exited</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Worker Code & Name</th>
                  <th className="py-3 px-4">Trade & Skill</th>
                  <th className="py-3 px-4">Contact & KYC</th>
                  <th className="py-3 px-4 text-right">Base Daily Wage</th>
                  <th className="py-3 px-4 text-right">Customer Bill Rate</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredWorkers.map(w => (
                  <tr key={w.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{w.full_name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{w.worker_code}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="capitalize font-medium text-slate-800">
                        {w.trade.replace('_', ' ')}
                      </div>
                      <div className="text-[11px] text-slate-500 capitalize">
                        {w.skill_level.replace('_', ' ')}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{w.phone}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {w.upi_id || w.bank_name || 'No Bank linked'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-semibold text-slate-900">
                      ₹{w.base_daily_wage.toFixed(2)}
                      <span className="text-[10px] text-slate-400 font-normal block">
                        +₹{w.overtime_hourly_rate}/hr OT
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-medium text-emerald-700">
                      ₹{w.customer_billing_rate.toFixed(2)}
                      <span className="text-[10px] text-slate-400 block font-normal">
                        Margin: ₹{(w.customer_billing_rate - w.base_daily_wage).toFixed(0)}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Badge
                        variant={w.status === 'active' ? 'success' : 'neutral'}
                        dot
                      >
                        {w.status}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-right space-x-1 whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleOpenDetail(w)}
                        title="View Full Profile & KYC"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenWageUpdate(w)}
                        title="Revise Wage Rate"
                      >
                        <History className="w-3.5 h-3.5 text-slate-600" />
                      </Button>
                    </td>
                  </tr>
                ))}

                {filteredWorkers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                      No workers found matching your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* MODAL: ADD NEW WORKER */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={handleCloseModal}
        title="Register New Worker Master"
        description="Add a verified personnel record with trade qualifications, wage rates and bank details."
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateWorker} className="space-y-4">
          <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <span className="text-slate-600 font-medium flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-amber-600" />
              Operating Branch Assignment:
            </span>
            <span className="font-semibold text-amber-700 bg-white px-2 py-0.5 rounded border border-slate-200">
              {branchName} {!isSuperAdmin && <span className="text-[10px] text-slate-400 font-normal">(Manager Locked)</span>}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              required
              placeholder="e.g. Ramesh Chandran"
              value={formData.full_name}
              onChange={e => setFormData({ ...formData, full_name: e.target.value })}
            />
            <Input
              label="Worker Code (Optional)"
              placeholder="Auto-generated if empty"
              value={formData.worker_code}
              onChange={e => setFormData({ ...formData, worker_code: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone Number"
              required
              placeholder="+91 98765 43210"
              value={formData.phone}
              onChange={e => setFormData({ ...formData, phone: e.target.value })}
            />
            <Input
              label="Emergency Contact"
              placeholder="+91 98765 00000"
              value={formData.emergency_contact}
              onChange={e => setFormData({ ...formData, emergency_contact: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Trade Specialization"
              value={formData.trade}
              onChange={e => setFormData({ ...formData, trade: e.target.value as WorkerTrade })}
              options={[
                { value: 'construction', label: 'Construction / Masonry' },
                { value: 'plumbing', label: 'Plumbing & Sanitary' },
                { value: 'electrical', label: 'Electrical & Wiring' },
                { value: 'carpentry', label: 'Carpentry & Joinery' },
                { value: 'painting', label: 'Painting & Polishing' },
                { value: 'flooring_tiling', label: 'Flooring & Tiling' },
                { value: 'fabrication', label: 'Fabrication & Welding' },
                { value: 'jewellery', label: 'Custom Jewellery' },
                { value: 'tailoring', label: 'Tailoring & Stitching' },
                { value: 'printing', label: 'Printing & Flex' },
                { value: 'general_helper', label: 'General Helper' },
              ]}
            />

            <Select
              label="Skill Classification"
              value={formData.skill_level}
              onChange={e => setFormData({ ...formData, skill_level: e.target.value as SkillLevel })}
              options={[
                { value: 'unskilled', label: 'Unskilled (Helper)' },
                { value: 'semi_skilled', label: 'Semi-Skilled' },
                { value: 'skilled', label: 'Skilled Technician' },
                { value: 'master', label: 'Master / Foreman' },
              ]}
            />

            <Select
              label="Pay Mode"
              value={formData.pay_mode}
              onChange={e => setFormData({ ...formData, pay_mode: e.target.value as PayMode })}
              options={[
                { value: 'daily', label: 'Daily Wage' },
                { value: 'monthly', label: 'Monthly Salary' },
                { value: 'hourly', label: 'Hourly Wage' },
                { value: 'contract', label: 'Contract Labour' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Base Daily Wage (₹)"
              type="number"
              min="0"
              placeholder="Enter daily wage"
              required
              value={formData.base_daily_wage}
              onChange={e => setFormData({ ...formData, base_daily_wage: e.target.value })}
            />
            <Input
              label="Overtime Rate (₹/hr)"
              type="number"
              min="0"
              placeholder="Enter OT rate"
              value={formData.overtime_hourly_rate}
              onChange={e => setFormData({ ...formData, overtime_hourly_rate: e.target.value })}
            />
            <Input
              label="Customer Bill Rate (₹)"
              type="number"
              min="0"
              placeholder="Enter billing rate"
              value={formData.customer_billing_rate}
              onChange={e => setFormData({ ...formData, customer_billing_rate: e.target.value })}
            />
          </div>

          {/* Bank & UPI Details */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Banking & UPI KYC Details
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Bank Name"
                placeholder="e.g. State Bank of India"
                value={formData.bank_name}
                onChange={e => setFormData({ ...formData, bank_name: e.target.value })}
              />
              <Input
                label="Account Number"
                placeholder="Account number"
                value={formData.bank_account_number}
                onChange={e => setFormData({ ...formData, bank_account_number: e.target.value })}
              />
              <Input
                label="IFSC Code"
                placeholder="e.g. SBIN0001234"
                value={formData.bank_ifsc}
                onChange={e => setFormData({ ...formData, bank_ifsc: e.target.value })}
              />
              <Input
                label="UPI ID (VPA)"
                placeholder="e.g. name@upi"
                value={formData.upi_id}
                onChange={e => setFormData({ ...formData, upi_id: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Worker Record
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: VIEW WORKER DETAILS & WAGE HISTORY */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title={selectedWorker ? `${selectedWorker.full_name} (${selectedWorker.worker_code})` : 'Worker Profile'}
        description="Comprehensive employee record, KYC documents, and historical wage audit log."
        maxWidth="2xl"
      >
        {selectedWorker && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs">
              <div>
                <span className="text-slate-400 block font-semibold uppercase text-[10px]">Trade</span>
                <span className="font-semibold text-slate-800 capitalize">{selectedWorker.trade}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-semibold uppercase text-[10px]">Skill</span>
                <span className="font-semibold text-slate-800 capitalize">{selectedWorker.skill_level}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-semibold uppercase text-[10px]">Daily Wage</span>
                <span className="font-semibold text-slate-800">₹{selectedWorker.base_daily_wage}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-semibold uppercase text-[10px]">Billing Rate</span>
                <span className="font-semibold text-emerald-700">₹{selectedWorker.customer_billing_rate}</span>
              </div>
            </div>

            {/* Bank details */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <h4 className="font-semibold text-slate-800 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-brand-600" />
                Payment & Banking Credentials
              </h4>
              <div className="grid grid-cols-2 gap-2 text-slate-600">
                <div>Account: <span className="font-mono text-slate-900">{selectedWorker.bank_account_number || 'N/A'}</span></div>
                <div>Bank: <span className="text-slate-900">{selectedWorker.bank_name || 'N/A'}</span></div>
                <div>IFSC: <span className="font-mono text-slate-900">{selectedWorker.bank_ifsc || 'N/A'}</span></div>
                <div>UPI VPA: <span className="font-mono text-slate-900">{selectedWorker.upi_id || 'N/A'}</span></div>
              </div>
            </div>

            {/* Historical Wage Rate progression */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-slate-500" />
                Historical Wage Progression Log
              </h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold text-[11px]">
                    <tr>
                      <th className="py-2 px-3">Effective Date</th>
                      <th className="py-2 px-3">Daily Wage</th>
                      <th className="py-2 px-3">OT Rate</th>
                      <th className="py-2 px-3">Billing Rate</th>
                      <th className="py-2 px-3">Revision Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {wageHistory.map(h => (
                      <tr key={h.id}>
                        <td className="py-2 px-3 font-mono text-slate-700">{h.effective_from}</td>
                        <td className="py-2 px-3 font-semibold text-slate-900">₹{h.daily_wage}</td>
                        <td className="py-2 px-3 text-slate-600">₹{h.overtime_rate}/hr</td>
                        <td className="py-2 px-3 text-emerald-700">₹{h.customer_billing_rate}</td>
                        <td className="py-2 px-3 text-slate-500 italic">{h.reason || 'Routine review'}</td>
                      </tr>
                    ))}
                    {wageHistory.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-400">
                          Initial joining rate active. No revisions logged.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <Button variant="secondary" onClick={() => setIsDetailModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: REVISE WAGE RATE */}
      <Modal
        isOpen={isWageUpdateModalOpen}
        onClose={() => setIsWageUpdateModalOpen(false)}
        title="Revise Wage Rate"
        description="Every wage revision is strictly recorded in the audit log for financial integrity."
        maxWidth="md"
      >
        <form onSubmit={handleSaveWageUpdate} className="space-y-4">
          <Input
            label="New Base Daily Wage (₹)"
            type="number"
            required
            value={newWageAmount}
            onChange={e => setNewWageAmount(e.target.value)}
          />
          <Input
            label="Revision Reason / Justification"
            required
            placeholder="e.g. Annual skill progression / inflation adjustment"
            value={wageChangeReason}
            onChange={e => setWageChangeReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIsWageUpdateModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Confirm Revision
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
