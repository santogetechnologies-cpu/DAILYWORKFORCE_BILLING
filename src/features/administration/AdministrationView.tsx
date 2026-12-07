import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Unlock,
  Hash,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Search,
  Filter,
  Plus,
  RefreshCw,
  Terminal,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Users,
  Building2
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { adminService } from '../../services/adminService';
import { UserManagementTab } from './UserManagementTab';
import { PermissionMatrixTab } from './PermissionMatrixTab';
import { BranchManagementTab } from './BranchManagementTab';
import { useAuth } from '../../context/AuthContext';
import { isOwnerOrSuperadmin } from '../../types/auth';
import {
  FinancialPeriodLock,
  NumberingSeries,
  AuditLog,
  SystemNotification,
  AuditAction,
  AlertSeverity
} from '../../types/administration';

export const AdministrationView: React.FC = () => {
  const { role } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);
  const [activeTab, setActiveTab] = useState<'users' | 'matrix' | 'branches' | 'locks' | 'series' | 'audit' | 'notifications'>('users');

  // Data from service
  const [locks, setLocks] = useState<FinancialPeriodLock[]>(() => adminService.getPeriodLocks());
  const [series, setSeries] = useState<NumberingSeries[]>(() => adminService.getNumberingSeries());
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => adminService.getAuditLogs());
  const [notifications, setNotifications] = useState<SystemNotification[]>(() => adminService.getSystemNotifications().list);
  const [unreadCount, setUnreadCount] = useState<number>(() => adminService.getSystemNotifications().unreadCount);

  // Search & Filter States
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState<string>('ALL');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Period Lock Modal State
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [selectedLock, setSelectedLock] = useState<FinancialPeriodLock | null>(null);
  const [lockActionType, setLockActionType] = useState<'LOCK' | 'UNLOCK'>('LOCK');
  const [lockReason, setLockReason] = useState('');
  const [performerName, setPerformerName] = useState('');

  // New Fiscal Period Modal State
  const [isNewPeriodModalOpen, setIsNewPeriodModalOpen] = useState(false);
  const [newFiscalYear, setNewFiscalYear] = useState('');
  const [newPeriodName, setNewPeriodName] = useState('');
  const [newStartDate, setNewStartDate] = useState('');
  const [newEndDate, setNewEndDate] = useState('');

  // Lock Testing Simulation
  const [testDate, setTestDate] = useState('');
  const [testResult, setTestResult] = useState<{ isLocked: boolean; periodName?: string } | null>(null);

  // Numbering Series Edit Modal State
  const [isEditSeriesModalOpen, setIsEditSeriesModalOpen] = useState(false);
  const [selectedSeries, setSelectedSeries] = useState<NumberingSeries | null>(null);
  const [editPrefix, setEditPrefix] = useState('');
  const [editSuffix, setEditSuffix] = useState('');
  const [editMinDigits, setEditMinDigits] = useState(3);
  const [editYearFormat, setEditYearFormat] = useState<'YYYY' | 'YY' | 'NONE'>('YYYY');
  const [generatedSample, setGeneratedSample] = useState<string | null>(null);

  // Refresh helper
  const reloadData = () => {
    setLocks(adminService.getPeriodLocks());
    setSeries(adminService.getNumberingSeries());
    setAuditLogs(adminService.getAuditLogs());
    const notifs = adminService.getSystemNotifications();
    setNotifications(notifs.list);
    setUnreadCount(notifs.unreadCount);
  };

  // Actions for Period Lock
  const handleOpenLockModal = (lock: FinancialPeriodLock, action: 'LOCK' | 'UNLOCK') => {
    setSelectedLock(lock);
    setLockActionType(action);
    setLockReason('');
    setIsLockModalOpen(true);
  };

  const handleConfirmLockToggle = () => {
    if (!selectedLock) return;
    try {
      adminService.togglePeriodLock(
        selectedLock.id,
        lockActionType === 'LOCK',
        lockReason,
        performerName
      );
      reloadData();
      setLockReason('');
      setPerformerName('');
      setIsLockModalOpen(false);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateNewPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    adminService.createPeriodLock({
      fiscal_year: newFiscalYear,
      period_name: newPeriodName,
      start_date: newStartDate,
      end_date: newEndDate,
      is_locked: false,
    });
    reloadData();
    setNewFiscalYear('');
    setNewPeriodName('');
    setNewStartDate('');
    setNewEndDate('');
    setIsNewPeriodModalOpen(false);
  };

  const handleRunLockTest = () => {
    if (!testDate) return;
    const res = adminService.isDateInLockedPeriod(testDate);
    setTestResult(res);
  };

  // Actions for Numbering Series
  const handleOpenEditSeries = (s: NumberingSeries) => {
    setSelectedSeries(s);
    setEditPrefix(s.prefix);
    setEditSuffix(s.suffix || '');
    setEditMinDigits(s.min_digits);
    setEditYearFormat(s.year_format);
    setIsEditSeriesModalOpen(true);
  };

  const handleSaveSeries = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSeries) return;
    adminService.updateNumberingSeries(selectedSeries.id, {
      prefix: editPrefix,
      suffix: editSuffix,
      min_digits: Number(editMinDigits),
      year_format: editYearFormat,
    });
    reloadData();
    setIsEditSeriesModalOpen(false);
  };

  const handleGenerateSampleNumber = (docType: string) => {
    const nextNum = adminService.generateNextNumber(docType);
    setGeneratedSample(`Generated ${docType.toUpperCase()}: ${nextNum}`);
    reloadData();
    setTimeout(() => setGeneratedSample(null), 5000);
  };

  // Actions for Notifications
  const handleMarkNotificationRead = (id: string) => {
    adminService.markNotificationRead(id);
    reloadData();
  };

  const handleSimulateLeakageAlert = () => {
    adminService.createNotification({
      alert_type: 'negative_margin',
      severity: 'critical',
      title: 'Anti-Leakage Margin Defense Triggered',
      message: 'Project WO-2026-003 (Prestige Highline) estimated gross margin dropped below 15.0% threshold (Current: 11.4%). Scope revision needed.',
      reference_entity: 'works',
      reference_id: 'WO-2026-003',
    });
    reloadData();
  };

  // Filtered Audit Logs
  const filteredAuditLogs = auditLogs.filter(log => {
    const matchesSearch =
      log.entity_name.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.performer_name.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
      (log.entity_id && log.entity_id.toLowerCase().includes(auditSearch.toLowerCase()));

    const matchesAction = auditActionFilter === 'ALL' || log.action === auditActionFilter;
    return matchesSearch && matchesAction;
  });

  // Action badge color helper
  const getActionBadgeColor = (action: AuditAction): string => {
    switch (action) {
      case 'INSERT': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'UPDATE': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'DELETE': return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'LOCK': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'UNLOCK': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'DISBURSE': return 'bg-teal-50 text-teal-700 border-teal-200';
      case 'APPROVAL': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      default: return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const getSeverityBadgeColor = (sev: AlertSeverity): string => {
    switch (sev) {
      case 'critical': return 'bg-red-50 text-red-700 border-red-200';
      case 'warning': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'info': return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Administration, Controls & Audit
            </h1>
            <Badge variant="outline" className="border-teal-500 text-teal-700 bg-teal-50 text-xs font-semibold">
              Module 12 • Enterprise Guardrails
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Financial period locking, configurable document numbering series, immutable audit logs, and anti-leakage margin alerts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'locks' && (
            <Button
              variant="primary"
              className="bg-navy-900 hover:bg-navy-800 text-white"
              onClick={() => setIsNewPeriodModalOpen(true)}
            >
              <Plus className="w-4 h-4 mr-1.5" />
              New Fiscal Period
            </Button>
          )}
          {activeTab === 'notifications' && (
            <Button
              variant="outline"
              onClick={handleSimulateLeakageAlert}
              className="text-amber-700 border-amber-300 hover:bg-amber-50"
            >
              <AlertTriangle className="w-4 h-4 mr-1.5 text-amber-600" />
              Simulate Margin Alert
            </Button>
          )}
          <Button variant="outline" onClick={reloadData} title="Refresh data">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Generated Sample Toast Banner */}
      {generatedSample && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold">{generatedSample}</span>
          </div>
          <span className="text-xs text-emerald-600">Counter atomically updated</span>
        </div>
      )}

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Period Lock Security"
          value={locks.filter(l => l.is_locked).length + ' Locked'}
          subtitle={locks.filter(l => !l.is_locked).length + ' Open periods available'}
          icon={<Lock className="w-5 h-5 text-amber-600" />}
        />
        <StatCard
          title="Document Series"
          value={series.length + ' Active'}
          subtitle="Atomic prefix & padding rules"
          icon={<Hash className="w-5 h-5 text-indigo-600" />}
        />
        <StatCard
          title="Audit Trail Logs"
          value={auditLogs.length}
          subtitle="Immutable change history"
          icon={<ShieldCheck className="w-5 h-5 text-teal-600" />}
        />
        <StatCard
          title="System Notifications"
          value={unreadCount + ' Unread'}
          subtitle={notifications.filter(n => n.severity === 'critical').length + ' Critical alerts'}
          icon={<AlertCircle className="w-5 h-5 text-rose-600" />}
        />
      </div>

      {/* Responsive Administration Navigation Buttons Grid (No Horizontal Scrollbar) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        {/* 1. User Management & RBAC */}
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`p-3.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-3 shadow-2xs group cursor-pointer ${
            activeTab === 'users'
              ? 'bg-purple-50/80 border-purple-600 shadow-sm ring-1 ring-purple-600/30'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                activeTab === 'users'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-purple-50 text-purple-600 group-hover:bg-purple-100'
              }`}
            >
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs tracking-tight ${
                  activeTab === 'users' ? 'font-bold text-purple-950' : 'font-semibold text-slate-800'
                }`}
              >
                User Management & RBAC
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                Directory, roles & credentials
              </div>
            </div>
          </div>
          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] bg-purple-100 text-purple-700 font-bold border border-purple-200">
            Super Admin
          </span>
        </button>

        {/* 2. Role Permissions Matrix */}
        <button
          type="button"
          onClick={() => setActiveTab('matrix')}
          className={`p-3.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-3 shadow-2xs group cursor-pointer ${
            activeTab === 'matrix'
              ? 'bg-indigo-50/80 border-indigo-600 shadow-sm ring-1 ring-indigo-600/30'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                activeTab === 'matrix'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs tracking-tight ${
                  activeTab === 'matrix' ? 'font-bold text-indigo-950' : 'font-semibold text-slate-800'
                }`}
              >
                Role Permissions Matrix
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                PDF Section 9.2 (A–I)
              </div>
            </div>
          </div>
          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] bg-indigo-100 text-indigo-700 font-bold border border-indigo-200">
            PDF 9.2 (A–I)
          </span>
        </button>

        {/* 3. Branch Management (Super Admin Exclusive) */}
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('branches')}
            className={`p-3.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-3 shadow-2xs group cursor-pointer ${
              activeTab === 'branches'
                ? 'bg-purple-50/80 border-purple-600 shadow-sm ring-1 ring-purple-600/30'
                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  activeTab === 'branches'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-purple-50 text-purple-600 group-hover:bg-purple-100'
                }`}
              >
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div
                  className={`text-xs tracking-tight ${
                    activeTab === 'branches' ? 'font-bold text-purple-950' : 'font-semibold text-slate-800'
                  }`}
                >
                  Branch Management
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                  Locations & personnel assignment
                </div>
              </div>
            </div>
            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] bg-purple-100 text-purple-700 font-bold border border-purple-200">
              Super Admin
            </span>
          </button>
        )}

        {/* 4. Financial Period Locks */}
        <button
          type="button"
          onClick={() => setActiveTab('locks')}
          className={`p-3.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-3 shadow-2xs group cursor-pointer ${
            activeTab === 'locks'
              ? 'bg-amber-50/80 border-amber-600 shadow-sm ring-1 ring-amber-600/30'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                activeTab === 'locks'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-600 group-hover:bg-amber-100'
              }`}
            >
              <Lock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs tracking-tight ${
                  activeTab === 'locks' ? 'font-bold text-amber-950' : 'font-semibold text-slate-800'
                }`}
              >
                Financial Period Locks
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                Fiscal period freeze controls
              </div>
            </div>
          </div>
          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700 font-bold border border-slate-200 font-mono">
            {locks.length}
          </span>
        </button>

        {/* 5. Numbering Series */}
        <button
          type="button"
          onClick={() => setActiveTab('series')}
          className={`p-3.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-3 shadow-2xs group cursor-pointer ${
            activeTab === 'series'
              ? 'bg-indigo-50/80 border-indigo-600 shadow-sm ring-1 ring-indigo-600/30'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                activeTab === 'series'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
              }`}
            >
              <Hash className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs tracking-tight ${
                  activeTab === 'series' ? 'font-bold text-indigo-950' : 'font-semibold text-slate-800'
                }`}
              >
                Numbering Series
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                Document prefixes & sequences
              </div>
            </div>
          </div>
          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700 font-bold border border-slate-200 font-mono">
            {series.length}
          </span>
        </button>

        {/* 6. Immutable Audit Trail */}
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`p-3.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-3 shadow-2xs group cursor-pointer ${
            activeTab === 'audit'
              ? 'bg-teal-50/80 border-teal-600 shadow-sm ring-1 ring-teal-600/30'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                activeTab === 'audit'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-teal-50 text-teal-600 group-hover:bg-teal-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs tracking-tight ${
                  activeTab === 'audit' ? 'font-bold text-teal-950' : 'font-semibold text-slate-800'
                }`}
              >
                Immutable Audit Trail
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                Tamper-evident system logs
              </div>
            </div>
          </div>
          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700 font-bold border border-slate-200 font-mono">
            {auditLogs.length}
          </span>
        </button>

        {/* 7. Anti-Leakage Alerts */}
        <button
          type="button"
          onClick={() => setActiveTab('notifications')}
          className={`p-3.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-3 shadow-2xs group cursor-pointer ${
            activeTab === 'notifications'
              ? 'bg-rose-50/80 border-rose-600 shadow-sm ring-1 ring-rose-600/30'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                activeTab === 'notifications'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-600 group-hover:bg-rose-100'
              }`}
            >
              <AlertCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs tracking-tight ${
                  activeTab === 'notifications' ? 'font-bold text-rose-950' : 'font-semibold text-slate-800'
                }`}
              >
                Anti-Leakage Alerts
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                Margin & WIP vigilance alerts
              </div>
            </div>
          </div>
          {unreadCount > 0 ? (
            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] bg-rose-500 text-white font-bold shadow-xs animate-pulse">
              {unreadCount} new
            </span>
          ) : (
            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-600 font-bold border border-slate-200 font-mono">
              0
            </span>
          )}
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 0: SUPER ADMIN USER MANAGEMENT & RBAC                                */}
      {/* ========================================================================= */}
      {activeTab === 'users' && <UserManagementTab />}

      {/* ========================================================================= */}
      {/* TAB 0.5: PDF SECTION 9.2 ROLE & PERMISSIONS MATRIX                        */}
      {/* ========================================================================= */}
      {activeTab === 'matrix' && <PermissionMatrixTab />}

      {/* ========================================================================= */}
      {/* TAB 0.8: SUPER ADMIN BRANCH MANAGEMENT                                    */}
      {/* ========================================================================= */}
      {activeTab === 'branches' && isSuperAdmin && <BranchManagementTab />}

      {/* ========================================================================= */}
      {/* TAB 1: FINANCIAL PERIOD LOCKS                                             */}
      {/* ========================================================================= */}
      {activeTab === 'locks' && (
        <div className="space-y-6">
          {/* Interactive Date Validation Sandbox */}
          <Card className="p-4 bg-slate-50 border-slate-200">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-brand-600" />
                  Financial Period Lock Enforcement Sandbox
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Simulate ERP transaction date validation against locked fiscal calendars before posting vouchers or invoices.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="date"
                  value={testDate}
                  onChange={(e) => {
                    setTestDate(e.target.value);
                    setTestResult(null);
                  }}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg shadow-2xs font-mono focus:ring-1 focus:ring-brand-500"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleRunLockTest}
                  className="text-xs font-medium bg-white hover:bg-slate-100"
                >
                  Verify Date Lock
                </Button>
              </div>
            </div>

            {testResult && (
              <div className={`mt-3 p-3 rounded-lg text-xs font-mono flex items-center justify-between ${testResult.isLocked
                ? 'bg-rose-50 border border-rose-200 text-rose-800'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                }`}>
                <div className="flex items-center gap-2">
                  {testResult.isLocked ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <span>
                    {testResult.isLocked
                      ? `ACCESS RESTRICTED: Transaction date ${testDate} falls within locked period "${testResult.periodName}". Retroactive modifications are rejected.`
                      : `ACCESS GRANTED: Transaction date ${testDate} is within an OPEN financial period. Journal and invoice entries permitted.`}
                  </span>
                </div>
                <Badge variant={testResult.isLocked ? 'danger' : 'success'} className="uppercase">
                  {testResult.isLocked ? 'BLOCKED' : 'PERMITTED'}
                </Badge>
              </div>
            )}
          </Card>

          {/* Period Locks Table */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Fiscal Calendar & Audit Lock Registry</h2>
                <p className="text-xs text-slate-500">
                  Prevents backdated entries, ledger tampering, and unauthorized revisions to reconciled accounting periods.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Fiscal Year</th>
                    <th className="py-3 px-4">Period Name</th>
                    <th className="py-3 px-4">Date Range</th>
                    <th className="py-3 px-4">Lock Status</th>
                    <th className="py-3 px-4">Lock Reason / Audit Note</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {locks.map((period) => (
                    <tr key={period.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {period.fiscal_year}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-800">
                        {period.period_name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <span className="font-mono">{period.start_date}</span> to <span className="font-mono">{period.end_date}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        {period.is_locked ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <Lock className="w-3 h-3 text-rose-600" />
                            Locked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Unlock className="w-3 h-3 text-emerald-600" />
                            Open
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate" title={period.unlock_reason}>
                        {period.unlock_reason || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {period.is_locked ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs text-purple-700 border-purple-200 hover:bg-purple-50"
                            onClick={() => handleOpenLockModal(period, 'UNLOCK')}
                          >
                            <Unlock className="w-3.5 h-3.5 mr-1 text-purple-600" />
                            Unlock Period
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs text-rose-700 border-rose-200 hover:bg-rose-50"
                            onClick={() => handleOpenLockModal(period, 'LOCK')}
                          >
                            <Lock className="w-3.5 h-3.5 mr-1 text-rose-600" />
                            Lock Period
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CONFIGURABLE NUMBERING SERIES                                      */}
      {/* ========================================================================= */}
      {activeTab === 'series' && (
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Document Auto-Numbering Series</h2>
                <p className="text-xs text-slate-500">
                  Defines standardized, gapless sequential numbering for works, quotations, contracts, invoices, and service jobs.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Document Type</th>
                    <th className="py-3 px-4">Prefix</th>
                    <th className="py-3 px-4">Year Format</th>
                    <th className="py-3 px-4">Padding</th>
                    <th className="py-3 px-4">Current Counter</th>
                    <th className="py-3 px-4">Live Sample (Next)</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {series.map((s) => {
                    const currentYear = new Date().getFullYear();
                    const yearPart = s.year_format === 'YYYY' ? `${currentYear}-` : s.year_format === 'YY' ? `${String(currentYear).slice(2)}-` : '';
                    const sampleNext = `${s.prefix}${yearPart}${String(s.current_number).padStart(s.min_digits, '0')}${s.suffix || ''}`;

                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 capitalize">
                          {s.document_type.replace('_', ' ')}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-medium text-indigo-700">
                          {s.prefix}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-600">
                          {s.year_format}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-600">
                          {s.min_digits} digits
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                          {s.current_number}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                            {sampleNext}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs"
                            onClick={() => handleOpenEditSeries(s)}
                          >
                            Configure
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs text-brand-700 border-brand-200 hover:bg-brand-50"
                            onClick={() => handleGenerateSampleNumber(s.document_type)}
                          >
                            Next Number
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: IMMUTABLE AUDIT TRAIL                                              */}
      {/* ========================================================================= */}
      {activeTab === 'audit' && (
        <div className="space-y-6">
          {/* Search & Action Filters */}
          <Card className="p-4 bg-white border-slate-200">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <Input
                  placeholder="Search logs by entity, user, or ID..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="pl-9 text-xs"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Filter className="w-4 h-4 text-slate-400 shrink-0" />
                <select
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg shadow-2xs font-medium text-slate-700"
                >
                  <option value="ALL">All Actions</option>
                  <option value="INSERT">INSERT</option>
                  <option value="UPDATE">UPDATE</option>
                  <option value="DELETE">DELETE</option>
                  <option value="LOCK">LOCK</option>
                  <option value="UNLOCK">UNLOCK</option>
                  <option value="DISBURSE">DISBURSE</option>
                  <option value="APPROVAL">APPROVAL</option>
                </select>
              </div>
            </div>
          </Card>

          {/* Audit Logs Table */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">System Mutation Audit Trail</h2>
              <p className="text-xs text-slate-500">
                Append-only forensic log capturing user modifications, old vs new JSON states, and actor timestamps.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Entity</th>
                    <th className="py-3 px-4">Entity ID</th>
                    <th className="py-3 px-4">Performer</th>
                    <th className="py-3 px-4">IP Address</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAuditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No audit records match the selected criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredAuditLogs.map((log) => {
                      const isExpanded = expandedLogId === log.id;
                      return (
                        <React.Fragment key={log.id}>
                          <tr className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3.5 px-4 text-slate-600 font-mono">
                              {new Date(log.created_at).toLocaleString('en-IN', {
                                dateStyle: 'short',
                                timeStyle: 'medium',
                              })}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${getActionBadgeColor(log.action)}`}>
                                {log.action}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono font-medium text-slate-800">
                              {log.entity_name}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                              {log.entity_id}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-slate-900">
                              {log.performer_name}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-slate-500">
                              {log.ip_address || '127.0.0.1'}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[11px] h-7 px-2"
                                onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                              >
                                {isExpanded ? (
                                  <>
                                    <ChevronUp className="w-3 h-3 mr-1" />
                                    Collapse
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="w-3 h-3 mr-1" />
                                    Inspect Diff
                                  </>
                                )}
                              </Button>
                            </td>
                          </tr>

                          {/* Expandable JSON Diff Row */}
                          {isExpanded && (
                            <tr className="bg-slate-50/80">
                              <td colSpan={7} className="p-4 border-t border-b border-slate-200">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <div>
                                    <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                      Previous State (Old Data)
                                    </p>
                                    <pre className="p-3 bg-white border border-slate-200 rounded-lg text-[11px] font-mono text-slate-700 overflow-x-auto max-h-48">
                                      {log.old_data ? JSON.stringify(log.old_data, null, 2) : '// No previous state (Record creation)'}
                                    </pre>
                                  </div>
                                  <div>
                                    <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                      Committed State (New Data)
                                    </p>
                                    <pre className="p-3 bg-white border border-slate-200 rounded-lg text-[11px] font-mono text-slate-700 overflow-x-auto max-h-48">
                                      {log.new_data ? JSON.stringify(log.new_data, null, 2) : '// No new state (Record deletion)'}
                                    </pre>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: SYSTEM NOTIFICATIONS & ANTI-LEAKAGE DEFENSE                         */}
      {/* ========================================================================= */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <Card className="p-4 border-slate-200 bg-white">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Anti-Leakage Margin Defense & Real-Time Alerts</h2>
                <p className="text-xs text-slate-500">
                  Automated background vigilance monitors unbilled WIP, overdue tools, negative margins, and SLA breaches.
                </p>
              </div>
            </div>
          </Card>

          <div className="space-y-3">
            {notifications.length === 0 ? (
              <div className="p-12 text-center bg-white border border-slate-200 rounded-xl shadow-2xs">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">All Systems Normal</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  No active margin leakage alerts, WIP aging warnings, or SLA breaches detected.
                </p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-4 rounded-xl border transition-all ${notif.is_read
                    ? 'bg-white border-slate-200 opacity-75'
                    : 'bg-white border-slate-300 shadow-xs'
                    }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5">
                        {notif.severity === 'critical' ? (
                          <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
                            <AlertTriangle className="w-5 h-5" />
                          </div>
                        ) : notif.severity === 'warning' ? (
                          <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                            <AlertCircle className="w-5 h-5" />
                          </div>
                        ) : (
                          <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                            <FileText className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-semibold text-slate-900">
                            {notif.title}
                          </h4>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${getSeverityBadgeColor(notif.severity)}`}>
                            {notif.severity}
                          </span>
                          {!notif.is_read && (
                            <span className="w-2 h-2 rounded-full bg-brand-600" />
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          {notif.message}
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-[11px] text-slate-400">
                          <span>Target: {notif.reference_entity}</span>
                          <span>•</span>
                          <span>{new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {!notif.is_read && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs"
                          onClick={() => handleMarkNotificationRead(notif.id)}
                        >
                          Mark as Read
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: TOGGLE FINANCIAL PERIOD LOCK                                       */}
      {/* ========================================================================= */}
      {isLockModalOpen && selectedLock && (
        <Modal
          isOpen={isLockModalOpen}
          onClose={() => setIsLockModalOpen(false)}
          title={`${lockActionType === 'LOCK' ? 'Lock' : 'Unlock'} Financial Period`}
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              {lockActionType === 'LOCK' ? (
                <span>
                  Locking <strong>{selectedLock.period_name}</strong> will strictly reject any new invoices, receipts, journal entries, or payroll postings within <span className="font-mono">{selectedLock.start_date}</span> to <span className="font-mono">{selectedLock.end_date}</span>.
                </span>
              ) : (
                <span>
                  Unlocking <strong>{selectedLock.period_name}</strong> opens the period for adjustments. This action creates an immutable forensic audit entry.
                </span>
              )}
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Authorized Reason <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={lockReason}
                onChange={(e) => setLockReason(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-brand-500 font-sans"
                placeholder="State statutory reason (e.g. Audit reconciliation, GST GSTR-3B filed, Board review)"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Authorized By
              </label>
              <Input
                value={performerName}
                onChange={(e) => setPerformerName(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="outline" onClick={() => setIsLockModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant={lockActionType === 'LOCK' ? 'primary' : 'outline'}
                onClick={handleConfirmLockToggle}
                className={lockActionType === 'LOCK' ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'text-purple-700 border-purple-300 hover:bg-purple-50'}
              >
                Confirm {lockActionType === 'LOCK' ? 'Lock' : 'Unlock'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CREATE NEW FISCAL PERIOD                                           */}
      {/* ========================================================================= */}
      {isNewPeriodModalOpen && (
        <Modal
          isOpen={isNewPeriodModalOpen}
          onClose={() => setIsNewPeriodModalOpen(false)}
          title="Create New Fiscal Period"
          maxWidth="xl"
        >
          <form onSubmit={handleCreateNewPeriod} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fiscal Year
              </label>
              <Input
                value={newFiscalYear}
                onChange={(e) => setNewFiscalYear(e.target.value)}
                className="text-xs"
                placeholder="e.g. FY2026-27"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Period Name
              </label>
              <Input
                value={newPeriodName}
                onChange={(e) => setNewPeriodName(e.target.value)}
                className="text-xs"
                placeholder="e.g. October 2026 (Q3)"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Start Date
                </label>
                <Input
                  type="date"
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  className="text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  End Date
                </label>
                <Input
                  type="date"
                  value={newEndDate}
                  onChange={(e) => setNewEndDate(e.target.value)}
                  className="text-xs"
                  required
                />
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setIsNewPeriodModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Create Fiscal Period
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT NUMBERING SERIES                                              */}
      {/* ========================================================================= */}
      {isEditSeriesModalOpen && selectedSeries && (
        <Modal
          isOpen={isEditSeriesModalOpen}
          onClose={() => setIsEditSeriesModalOpen(false)}
          title={`Configure Series: ${selectedSeries.document_type.replace('_', ' ').toUpperCase()}`}
          maxWidth="xl"
        >
          <form onSubmit={handleSaveSeries} className="space-y-4">
            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prefix
                </label>
                <Input
                  value={editPrefix}
                  onChange={(e) => setEditPrefix(e.target.value)}
                  className="text-xs font-mono"
                  placeholder="e.g. INV-"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Suffix (Optional)
                </label>
                <Input
                  value={editSuffix}
                  onChange={(e) => setEditSuffix(e.target.value)}
                  className="text-xs font-mono"
                  placeholder="e.g. -HQ"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Min Digits (Zero Padding)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={editMinDigits}
                  onChange={(e) => setEditMinDigits(Number(e.target.value))}
                  className="text-xs font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Year Format
                </label>
                <select
                  value={editYearFormat}
                  onChange={(e) => setEditYearFormat(e.target.value as any)}
                  className="w-full min-h-[40px] px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-1 focus:ring-brand-500 font-mono"
                >
                  <option value="YYYY">YYYY (e.g. 2026-)</option>
                  <option value="YY">YY (e.g. 26-)</option>
                  <option value="NONE">None (No year tag)</option>
                </select>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-[11px] text-slate-500 block">Preview of Next Format:</span>
              <span className="text-sm font-mono font-bold text-slate-800">
                {editPrefix}
                {editYearFormat === 'YYYY' ? `${new Date().getFullYear()}-` : editYearFormat === 'YY' ? `${String(new Date().getFullYear()).slice(2)}-` : ''}
                {String(selectedSeries.current_number).padStart(editMinDigits, '0')}
                {editSuffix}
              </span>
            </div>

            <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setIsEditSeriesModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save Series Configuration
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
