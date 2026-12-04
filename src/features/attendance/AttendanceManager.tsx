import React, { useState, useEffect } from 'react';
import {
  Calendar,
  CheckCircle,
  Clock,
  MapPin,
  CheckCircle2,
  Moon,
  UserCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { workforceService } from '../../services/workforceService';
import { SiteAttendance, AttendanceStatus } from '../../types/workforce';

export const AttendanceManager: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [attendanceList, setAttendanceList] = useState<SiteAttendance[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Edit / GPS Modal
  const [selectedAtt, setSelectedAtt] = useState<SiteAttendance | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [hoursWorked, setHoursWorked] = useState('8');
  const [overtimeHours, setOvertimeHours] = useState('0');
  const [isNightShift, setIsNightShift] = useState(false);
  const [editReason, setEditReason] = useState('');

  const loadData = () => {
    const list = workforceService.getAttendance(selectedDate);
    setAttendanceList(list);
  };

  useEffect(() => {
    loadData();
  }, [selectedDate]);

  // Quick Status changer
  const handleQuickStatusChange = (attId: string, status: AttendanceStatus) => {
    let hours = 8;
    if (status === 'half_day') hours = 4;
    if (status === 'overtime_only') hours = 0;
    if (status === 'paid_leave' || status === 'unpaid_leave' || status === 'holiday' || status === 'weekly_off' || status === 'idle') {
      hours = 0;
    }

    workforceService.updateAttendanceRecord(attId, {
      status,
      hours_worked: hours,
      is_verified: true,
    });

    setSuccessMsg('Attendance status logged and site wages recalculated!');
    setTimeout(() => setSuccessMsg(null), 2500);
    loadData();
  };

  const handleOpenEdit = (att: SiteAttendance) => {
    setSelectedAtt(att);
    setHoursWorked(att.hours_worked.toString());
    setOvertimeHours(att.overtime_hours.toString());
    setIsNightShift(att.is_night_shift);
    setEditReason(att.edit_reason || '');
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAtt) return;

    workforceService.updateAttendanceRecord(selectedAtt.id, {
      hours_worked: parseFloat(hoursWorked) || 0,
      overtime_hours: parseFloat(overtimeHours) || 0,
      is_night_shift: isNightShift,
      edit_reason: editReason || 'Supervisor manual adjustment',
      is_verified: true,
      gps_address: selectedAtt.gps_address || 'Site Geo-Fence: Anna Salai Metro Zone (Lat: 13.0827, Long: 80.2707)',
    });

    setSuccessMsg(`Attendance & OT hours for ${selectedAtt.worker?.full_name} updated!`);
    setTimeout(() => setSuccessMsg(null), 3000);
    setIsEditModalOpen(false);
    loadData();
  };

  // KPIs
  const presentCount = attendanceList.filter(
    a => a.status === 'present' || a.status === 'half_day'
  ).length;
  const totalOtHours = attendanceList.reduce((acc, a) => acc + (a.overtime_hours || 0), 0);
  const totalCostToday = attendanceList.reduce(
    (acc, a) => acc + (a.allocated_total_cost || 0),
    0
  );
  const billableToday = attendanceList.reduce(
    (acc, a) => acc + (a.customer_billing_amount || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Daily Attendance & Site Verification
            </h1>
            <Badge variant="success">Module 05.3</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Supervisor punch-in, geo-fenced selfie validation, OT hours & automated wage allocation triggers.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-2xs">
            <Calendar className="w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="text-xs font-semibold text-slate-800 bg-transparent focus:outline-none"
            />
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Workers Present"
          value={presentCount}
          subtitle={`Across ${attendanceList.length} site shifts`}
          icon={<UserCheck className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Overtime Logged"
          value={`${totalOtHours} hrs`}
          subtitle="Compensated at 1.5x OT"
          icon={<Clock className="w-5 h-5 text-blue-600" />}
        />
        <StatCard
          title="Day Labour Cost"
          value={`₹${totalCostToday.toFixed(2)}`}
          subtitle="Proportionally allocated"
          icon={<CheckCircle className="w-5 h-5 text-brand-600" />}
        />
        <StatCard
          title="Customer Billable"
          value={`₹${billableToday.toFixed(2)}`}
          subtitle={`Gross Margin: ₹${(billableToday - totalCostToday).toFixed(0)}`}
          icon={<CheckCircle2 className="w-5 h-5 text-purple-600" />}
        />
      </div>

      {/* Attendance Sheet Table */}
      <Card>
        <CardHeader>
          <CardTitle>Supervisor Verification Sheet</CardTitle>
          <div className="text-xs text-slate-500">
            Real-time automated cost calculation enabled
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Worker</th>
                  <th className="py-3 px-4">Assigned Location / Project</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Shift Hours</th>
                  <th className="py-3 px-4 text-center">Overtime</th>
                  <th className="py-3 px-4 text-right">Site Cost Allocation</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {attendanceList.map(att => (
                  <tr key={att.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {att.worker?.full_name}
                      </div>
                      <div className="text-[11px] text-slate-400 capitalize">
                        {att.worker?.trade} • Daily: ₹{att.worker?.base_daily_wage}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {att.work_title}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>GPS Verified: Chennai Metro Zone</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleQuickStatusChange(att.id, 'present')}
                          className={`px-2 py-1 rounded text-[11px] font-semibold transition-all ${
                            att.status === 'present'
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                          title="Full Day Present"
                        >
                          Full
                        </button>
                        <button
                          onClick={() => handleQuickStatusChange(att.id, 'half_day')}
                          className={`px-2 py-1 rounded text-[11px] font-semibold transition-all ${
                            att.status === 'half_day'
                              ? 'bg-amber-500 text-white shadow-2xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                          title="Half Day"
                        >
                          Half
                        </button>
                        <button
                          onClick={() => handleQuickStatusChange(att.id, 'unpaid_leave')}
                          className={`px-2 py-1 rounded text-[11px] font-semibold transition-all ${
                            att.status === 'unpaid_leave'
                              ? 'bg-red-600 text-white shadow-2xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                          title="Absent / Leave"
                        >
                          Absent
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-semibold text-slate-900">
                      {att.hours_worked} hrs
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono">
                      {att.overtime_hours > 0 ? (
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold text-[11px]">
                          +{att.overtime_hours} hrs OT
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="font-semibold text-slate-900 font-mono">
                        ₹{att.allocated_total_cost.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Base: ₹{att.allocated_base_wage.toFixed(2)} | OT: ₹{att.allocated_overtime_pay.toFixed(2)}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenEdit(att)}
                        title="Edit Hours & Overtime"
                      >
                        Adjust OT / Notes
                      </Button>
                    </td>
                  </tr>
                ))}

                {attendanceList.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400 text-xs">
                      No attendance rows for this date. Generate allotments in Daily Allotment first.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* MODAL: EDIT ATTENDANCE / OT / LATE APPROVAL */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Adjust Attendance & Overtime"
        description="Modify confirmed shift hours, assign overtime or log supervisor sign-off."
        maxWidth="md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Standard Shift Hours"
              type="number"
              step="0.5"
              required
              value={hoursWorked}
              onChange={e => setHoursWorked(e.target.value)}
            />
            <Input
              label="Overtime Hours (OT)"
              type="number"
              step="0.5"
              value={overtimeHours}
              onChange={e => setOvertimeHours(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
            <input
              type="checkbox"
              id="nightShift"
              checked={isNightShift}
              onChange={e => setIsNightShift(e.target.checked)}
              className="rounded text-navy-700 focus:ring-navy-600"
            />
            <label htmlFor="nightShift" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer">
              <Moon className="w-3.5 h-3.5 text-blue-600" />
              Special Night Shift Allowance applicable
            </label>
          </div>

          <Input
            label="Supervisor Sign-off / Modification Reason"
            placeholder="e.g. Concrete pouring ran late by 2 hours"
            value={editReason}
            onChange={e => setEditReason(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save & Recalculate
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
