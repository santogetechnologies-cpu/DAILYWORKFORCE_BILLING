import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Plus,
  Copy,
  Trash2,
  AlertCircle,
  Building,
  Store,
  Truck,
  Briefcase,
  Coffee,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Select, Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { workforceService } from '../../services/workforceService';
import {
  WorkforceAllotment,
  Worker,
  WorkStub,
  AllotmentDestination,
  ShiftDuration,
} from '../../types/workforce';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';

export const WorkforceAllotmentView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { branchId, branchName, role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [allotments, setAllotments] = useState<WorkforceAllotment[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [works, setWorks] = useState<WorkStub[]>([]);

  // Modal & form
  const [isAddModalOpen, setIsAddModalOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('action') === 'assign_worker' ||
      params.get('action') === 'new_allotment' ||
      params.get('new') === 'true'
    );
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Auto-open modal when triggered via Sidebar action or URL param
  useEffect(() => {
    const action = searchParams.get('action') || (location.state as any)?.action;
    const shouldOpen =
      Boolean((location.state as any)?.openNew) ||
      action === 'assign_worker' ||
      action === 'new_allotment' ||
      searchParams.get('new') === 'true';

    if (shouldOpen) {
      setIsAddModalOpen(true);
    }
  }, [location.state, location.search, searchParams]);

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    if (searchParams.get('action') || (location.state as any)?.openNew) {
      navigate('/workforce/allotment', { replace: true, state: {} });
    }
  };

  const getInitialAllotmentForm = () => ({
    worker_id: '',
    destination: 'site' as AllotmentDestination,
    work_id: '',
    duration: 'full_day' as ShiftDuration,
    planned_hours: '',
    vehicle_or_van: '',
    allotment_notes: '',
  });

  const [formData, setFormData] = useState(() => getInitialAllotmentForm());

  const loadData = () => {
    const allWorkers = workforceService.getWorkers();
    const allWorks = workforceService.getWorks();
    const dayAllotments = workforceService.getAllotments(selectedDate);
    setWorkers(allWorkers);
    setWorks(allWorks);
    setAllotments(dayAllotments);
  };

  useEffect(() => {
    loadData();
  }, [selectedDate]);

  // KPIs
  const totalAllocated = allotments.length;
  const uniqueWorkersAllocated = new Set(allotments.map(a => a.worker_id)).size;
  const idleCount = Math.max(0, workers.length - uniqueWorkersAllocated);
  const siteAssignedCount = allotments.filter(a => a.destination === 'site').length;
  const shopAssignedCount = allotments.filter(a => a.destination === 'shop' || a.destination === 'office').length;

  const handleCopyPreviousDay = () => {
    const yesterday = new Date(new Date(selectedDate).setDate(new Date(selectedDate).getDate() - 1))
      .toISOString()
      .split('T')[0];
    const copied = workforceService.copyPreviousDayAllotments(selectedDate, yesterday);
    if (copied > 0) {
      setSuccessMsg(`Copied ${copied} worker assignments from ${yesterday} successfully!`);
    } else {
      setSuccessMsg(`No new assignments to copy or all workers already assigned.`);
    }
    setTimeout(() => setSuccessMsg(null), 3500);
    loadData();
  };

  const handleRemove = (id: string) => {
    workforceService.removeAllotment(id);
    loadData();
  };

  const handleCreateAllotment = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const activeBranchId = isSuperAdmin
      ? (branchId && branchId !== 'ALL' ? branchId : undefined)
      : (profile?.branch_id || branchId);

    try {
      workforceService.createAllotment({
        branch_id: activeBranchId,
        allotment_date: selectedDate,
        worker_id: formData.worker_id,
        destination: formData.destination,
        work_id: formData.work_id || undefined,
        duration: formData.duration,
        planned_hours: parseFloat(formData.planned_hours) || 8,
        vehicle_or_van: formData.vehicle_or_van || undefined,
        allotment_notes: formData.allotment_notes,
        is_confirmed: true,
      });

      setSuccessMsg('Workforce allotment assigned and confirmed!');
      setTimeout(() => setSuccessMsg(null), 3000);
      setFormData(getInitialAllotmentForm());
      handleCloseModal();
      loadData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating allotment');
    }
  };

  const getDestinationIcon = (dest: AllotmentDestination) => {
    switch (dest) {
      case 'site':
        return <Building className="w-3.5 h-3.5 text-blue-600" />;
      case 'shop':
        return <Store className="w-3.5 h-3.5 text-amber-600" />;
      case 'van':
        return <Truck className="w-3.5 h-3.5 text-purple-600" />;
      case 'office':
        return <Briefcase className="w-3.5 h-3.5 text-slate-600" />;
      case 'leave':
        return <Coffee className="w-3.5 h-3.5 text-red-600" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Daily Workforce Allotment
            </h1>
            <Badge variant="info">Module 05.2</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Assign workers to site projects, workshop orders, vans or leave with split-day shift tracking.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Date Picker Control */}
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-2xs">
            <Calendar className="w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="text-xs font-semibold text-slate-800 bg-transparent focus:outline-none"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            icon={<Copy className="w-3.5 h-3.5 text-slate-600" />}
            onClick={handleCopyPreviousDay}
            title="Duplicate yesterday's team allotment"
          >
            Copy Previous Day
          </Button>

          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setErrorMsg(null);
              setFormData(getInitialAllotmentForm());
              setIsAddModalOpen(true);
            }}
          >
            Allot Worker
          </Button>
        </div>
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
          title="Assigned Workers"
          value={uniqueWorkersAllocated}
          subtitle={`Out of ${workers.length} active roster`}
          icon={<Users className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Site Project Deployments"
          value={siteAssignedCount}
          subtitle="Customer site locations"
          icon={<Building className="w-5 h-5 text-blue-600" />}
        />
        <StatCard
          title="Shop & Workshop Jobs"
          value={shopAssignedCount}
          subtitle="In-house custom work"
          icon={<Store className="w-5 h-5 text-amber-600" />}
        />
        <StatCard
          title="Idle / Unallotted"
          value={idleCount}
          subtitle="Available for emergency jobs"
          icon={<AlertCircle className={`w-5 h-5 ${idleCount > 0 ? 'text-amber-500' : 'text-slate-400'}`} />}
        />
      </div>

      {/* Allotment Board Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Assignments for {new Date(selectedDate).toLocaleDateString('en-IN', { dateStyle: 'full' })}
          </CardTitle>
          <div className="text-xs text-slate-500">
            Total Shifts: <span className="font-semibold text-slate-900">{totalAllocated}</span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Worker</th>
                  <th className="py-3 px-4">Destination & Project</th>
                  <th className="py-3 px-4 text-center">Duration</th>
                  <th className="py-3 px-4 text-center">Planned Hours</th>
                  <th className="py-3 px-4">Transport / Van</th>
                  <th className="py-3 px-4">Supervisor Notes</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {allotments.map(allot => (
                  <tr key={allot.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {allot.worker?.full_name || 'Unknown Worker'}
                      </div>
                      <div className="text-[11px] text-slate-400 capitalize">
                        {allot.worker?.trade} • {allot.worker?.skill_level}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 font-medium text-slate-800">
                        {getDestinationIcon(allot.destination)}
                        <span className="capitalize">{allot.destination}:</span>
                        <span>{allot.work_title || allot.site_location_name || 'Central Facility'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Badge
                        variant={
                          allot.duration === 'split_day'
                            ? 'purple'
                            : allot.duration === 'half_day'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {allot.duration.replace('_', ' ')}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-semibold text-slate-900">
                      {allot.planned_hours} hrs
                    </td>

                    <td className="py-3.5 px-4 text-slate-600">
                      {allot.vehicle_or_van || <span className="text-slate-400">Direct Travel</span>}
                    </td>

                    <td className="py-3.5 px-4 text-slate-500 italic max-w-xs truncate">
                      {allot.allotment_notes || '—'}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemove(allot.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        title="Remove allotment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}

                {allotments.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400 text-xs">
                      No worker allotments created for this date. Click "Allot Worker" or "Copy Previous Day".
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ALLOT WORKER MODAL */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={handleCloseModal}
        title="Assign Worker to Site / Shop"
        description="Select personnel, deployment destination and shift duration. Duplicate full-day shifts are blocked."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateAllotment} className="space-y-4">
          <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <span className="text-slate-600 font-medium flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-emerald-600" />
              Operating Branch Assignment:
            </span>
            <span className="font-semibold text-emerald-700 bg-white px-2 py-0.5 rounded border border-slate-200">
              {branchName} {!isSuperAdmin && <span className="text-[10px] text-slate-400 font-normal">(Manager Locked)</span>}
            </span>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <Select
            label="Select Worker"
            required
            value={formData.worker_id}
            onChange={e => setFormData({ ...formData, worker_id: e.target.value })}
            options={[
              { value: '', label: 'Select worker...' },
              ...workers.map(w => ({
                value: w.id,
                label: `${w.full_name} (${w.worker_code} - ${w.trade})`,
              })),
            ]}
          />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Destination Category"
              value={formData.destination}
              onChange={e =>
                setFormData({ ...formData, destination: e.target.value as AllotmentDestination })
              }
              options={[
                { value: 'site', label: 'Site Project (Customer Location)' },
                { value: 'shop', label: 'Shop / Factory Floor' },
                { value: 'office', label: 'Office / Administration' },
                { value: 'van', label: 'Mobile Van / Delivery' },
                { value: 'leave', label: 'Scheduled Leave' },
              ]}
            />

            <Select
              label="Shift Duration"
              value={formData.duration}
              onChange={e =>
                setFormData({
                  ...formData,
                  duration: e.target.value as ShiftDuration,
                  planned_hours: e.target.value === 'half_day' ? '4' : e.target.value === 'split_day' ? '4' : '8',
                })
              }
              options={[
                { value: 'full_day', label: 'Full Day (8 hrs)' },
                { value: 'half_day', label: 'Half Day (4 hrs)' },
                { value: 'split_day', label: 'Split-Day Site Allocation' },
              ]}
            />
          </div>

          {formData.destination === 'site' && (
            <Select
              label="Associated Work / Site Project"
              required
              value={formData.work_id}
              onChange={e => setFormData({ ...formData, work_id: e.target.value })}
              options={[
                { value: '', label: 'Select work / site project...' },
                ...works.map(wk => ({
                  value: wk.id,
                  label: `${wk.work_number} - ${wk.title} (${wk.customer_name})`,
                })),
              ]}
            />
          )}

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Planned Shift Hours"
              type="number"
              min="0"
              step="0.5"
              placeholder="Enter shift hours"
              required
              value={formData.planned_hours}
              onChange={e => setFormData({ ...formData, planned_hours: e.target.value })}
            />
            <Input
              label="Vehicle / Van ID"
              placeholder="e.g. Van-01"
              value={formData.vehicle_or_van}
              onChange={e => setFormData({ ...formData, vehicle_or_van: e.target.value })}
            />
          </div>

          <Input
            label="Assignment Tasks & Supervisor Notes"
            placeholder="e.g. Riser installation, bring pipe threading die"
            value={formData.allotment_notes}
            onChange={e => setFormData({ ...formData, allotment_notes: e.target.value })}
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Confirm Assignment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
