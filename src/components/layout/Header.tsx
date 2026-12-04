import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  MapPin,
  Calendar,
  Building2,
  ChevronDown,
  Check,
  CheckCheck,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  Clock,
  ExternalLink,
  Globe,
  Settings,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { branchService } from '../../services/branchService';
import { adminService } from '../../services/adminService';
import { isOwnerOrSuperadmin } from '../../types/auth';
import { SystemNotification } from '../../types/administration';
import { GlobalSearch } from './GlobalSearch';

function formatTimeAgo(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMins = Math.floor(diffMs / (60 * 1000));
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  } catch {
    return 'Recently';
  }
}

interface HeaderProps {
  sidebarCollapsed: boolean;
  onOpenNewWorker?: () => void;
  onOpenNewAllotment?: () => void;
  onOpenNewAdvance?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  sidebarCollapsed,
}) => {
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [activeBranches, setActiveBranches] = useState(() => branchService.getActiveBranches());
  
  // Notification state
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState<SystemNotification[]>(() => adminService.getSystemNotifications().list);
  const [unreadCount, setUnreadCount] = useState<number>(() => adminService.getSystemNotifications().unreadCount);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');

  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifDropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { branchId, branchName, role, switchBranch } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  useEffect(() => {
    return branchService.subscribe(() => {
      setActiveBranches(branchService.getActiveBranches());
    });
  }, []);

  useEffect(() => {
    return adminService.subscribe(() => {
      const data = adminService.getSystemNotifications();
      setNotifications(data.list);
      setUnreadCount(data.unreadCount);
    });
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setBranchDropdownOpen(false);
      }
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target as Node)) {
        setNotificationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const filteredNotifications = notifications.filter(n => {
    if (notifFilter === 'unread') return !n.is_read;
    return true;
  });

  const handleNotificationClick = (notif: SystemNotification) => {
    if (!notif.is_read) {
      adminService.markNotificationRead(notif.id);
    }
    setNotificationOpen(false);
    if (notif.reference_entity === 'works') {
      navigate('/works');
    } else if (notif.reference_entity === 'expenses') {
      navigate('/expenses');
    } else if (notif.reference_entity === 'materials' || notif.reference_entity === 'inventory') {
      navigate('/materials');
    } else if (notif.reference_entity === 'billing' || notif.reference_entity === 'invoices') {
      navigate('/billing');
    } else if (notif.reference_entity === 'admin') {
      navigate('/admin');
    }
  };

  const handleMarkAllRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    adminService.markAllNotificationsRead();
  };

  return (
    <header
      className={`fixed top-0 right-0 z-30 h-16 bg-[var(--erp-bg-secondary)] border-b border-[var(--erp-border)] transition-all duration-300 flex items-center justify-between px-6 ${
        sidebarCollapsed ? 'left-20' : 'left-64'
      }`}
    >
      {/* Left: Branch selector & Current Date */}
      <div className="flex items-center gap-4">
        {/* Interactive Branch Selector for Superadmin, Static for other roles */}
        <div className="relative" ref={dropdownRef}>
          {isSuperAdmin ? (
            <button
              type="button"
              onClick={() => setBranchDropdownOpen(!branchDropdownOpen)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--erp-bg-elevated)] hover:opacity-90 border border-[var(--erp-border)] text-xs font-medium text-[var(--erp-text-primary)] transition-colors group cursor-pointer"
              title="Switch Active Operating Branch"
            >
              <Building2 className="w-3.5 h-3.5 text-[var(--erp-emerald)] shrink-0" />
              <span className="font-medium text-[var(--erp-text-secondary)]">Branch:</span>
              <span className="truncate max-w-[170px] font-semibold text-[var(--erp-emerald)]">
                {branchName}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-[var(--erp-text-secondary)] group-hover:text-[var(--erp-text-primary)] transition-transform ${branchDropdownOpen ? 'rotate-180' : ''}`} />
            </button>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-xs font-medium text-[var(--erp-text-primary)]">
              <MapPin className="w-3.5 h-3.5 text-[var(--erp-emerald)] shrink-0" />
              <span className="font-medium text-[var(--erp-text-secondary)]">Branch:</span>
              <span className="truncate max-w-[180px] font-semibold text-[var(--erp-emerald)]">{branchName}</span>
            </div>
          )}

          {isSuperAdmin && branchDropdownOpen && (
            <div className="absolute left-0 mt-2 w-72 bg-[var(--erp-bg-card)] rounded-xl shadow-lg border border-[var(--erp-border)] py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--erp-text-secondary)] border-b border-[var(--erp-border)] flex items-center justify-between">
                <span>Select Operating Branch</span>
                <span className="text-[10px] text-[var(--erp-emerald)] font-semibold lowercase">super admin</span>
              </div>

              <div className="max-h-60 overflow-y-auto py-1">
                {/* All Branches Consolidated Option */}
                <button
                  type="button"
                  onClick={() => {
                    switchBranch('ALL');
                    setBranchDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-[var(--erp-bg-elevated)] transition-colors ${
                    branchId === 'ALL' ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold' : 'text-[var(--erp-text-primary)]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[var(--erp-emerald)] shrink-0" />
                    <div>
                      <div className="font-medium">All Branches (Consolidated)</div>
                      <div className="text-[10px] text-[var(--erp-text-secondary)]">Enterprise cross-branch view</div>
                    </div>
                  </div>
                  {branchId === 'ALL' && <Check className="w-4 h-4 text-[var(--erp-emerald)] shrink-0" />}
                </button>

                <div className="my-1 border-t border-[var(--erp-border)]" />

                {/* Individual Active Branches */}
                {activeBranches.map(b => {
                  const isSelected = branchId === b.id || (!branchId && b.code === 'HQ-01');
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        switchBranch(b.id);
                        setBranchDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-[var(--erp-bg-elevated)] transition-colors ${
                        isSelected ? 'bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold' : 'text-[var(--erp-text-primary)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className={`w-4 h-4 shrink-0 ${b.code === 'HQ-01' ? 'text-[var(--erp-emerald)]' : 'text-[var(--erp-text-secondary)]'}`} />
                        <div className="truncate">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="truncate">{b.name}</span>
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[var(--erp-bg-elevated)] border border-[var(--erp-border)] text-[var(--erp-text-secondary)] font-semibold">
                              {b.code}
                            </span>
                          </div>
                          {b.city && <div className="text-[10px] text-[var(--erp-text-secondary)] truncate">{b.city}{b.state ? `, ${b.state}` : ''}</div>}
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[var(--erp-emerald)] shrink-0 ml-2" />}
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-[var(--erp-border)] pt-1 mt-1 px-2">
                <button
                  type="button"
                  onClick={() => {
                    setBranchDropdownOpen(false);
                    navigate('/admin');
                  }}
                  className="w-full text-left px-2 py-1.5 text-xs text-[var(--erp-text-secondary)] hover:text-[var(--erp-emerald)] hover:bg-[var(--erp-bg-elevated)] rounded-lg flex items-center gap-2 transition-colors font-medium"
                >
                  <Settings className="w-3.5 h-3.5 text-[var(--erp-text-secondary)]" />
                  <span>Manage Branches in Settings</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-xs text-[var(--erp-text-secondary)] font-medium">
          <Calendar className="w-3.5 h-3.5 text-[var(--erp-text-secondary)]" />
          <span>{currentDate}</span>
        </div>
      </div>

      {/* Right: Search, Theme Toggle & Notifications */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Global Search Bar & Mobile Trigger */}
        <GlobalSearch />

        {/* Light / Dark Theme Toggle Button */}
        <button
          type="button"
          onClick={toggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg-card)] hover:bg-[var(--erp-bg-elevated)] text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] active:scale-95 transition-all cursor-pointer"
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-[var(--erp-emerald)]" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        {/* Notification Bell Dropdown */}
        <div className="relative" ref={notifDropdownRef}>
          <button
            type="button"
            onClick={() => setNotificationOpen(!notificationOpen)}
            className={`relative p-2 rounded-xl border transition-colors cursor-pointer ${
              notificationOpen
                ? 'bg-[var(--erp-emerald-soft)] border-[var(--erp-emerald-border)] text-[var(--erp-emerald)]'
                : 'bg-[var(--erp-bg-card)] border-[var(--erp-border)] text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-elevated)]'
            }`}
            title="Notifications & System Alerts"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white ring-2 ring-[var(--erp-bg-secondary)] animate-in zoom-in-50">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notificationOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[var(--erp-bg-card)] rounded-2xl shadow-xl border border-[var(--erp-border)] overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
              {/* Header */}
              <div className="p-3.5 bg-[var(--erp-bg-elevated)] border-b border-[var(--erp-border)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] flex items-center justify-center font-bold">
                    <Bell className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-[var(--erp-text-primary)] flex items-center gap-1.5">
                      <span>Notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-500">
                          {unreadCount} new
                        </span>
                      )}
                    </h3>
                    <p className="text-[10px] text-[var(--erp-text-secondary)]">Anti-leakage alerts & audit signals</p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] font-semibold text-[var(--erp-emerald)] hover:opacity-85 hover:bg-[var(--erp-emerald-soft)] px-2 py-1 rounded-md transition-colors flex items-center gap-1"
                      title="Mark all notifications as read"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Mark all read</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center px-3 pt-2 pb-1.5 border-b border-[var(--erp-border)] gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setNotifFilter('all')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                    notifFilter === 'all'
                      ? 'bg-[var(--erp-emerald-muted)] text-white'
                      : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)]'
                  }`}
                >
                  All ({notifications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setNotifFilter('unread')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                    notifFilter === 'unread'
                      ? 'bg-rose-500/15 text-rose-500'
                      : 'text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)]'
                  }`}
                >
                  Unread ({unreadCount})
                </button>
              </div>

              {/* Notification List */}
              <div className="max-h-80 overflow-y-auto divide-y divide-[var(--erp-border)]">
                {filteredNotifications.length === 0 ? (
                  <div className="py-10 text-center text-[var(--erp-text-secondary)] px-4">
                    <CheckCircle2 className="w-8 h-8 text-[var(--erp-emerald)] mx-auto mb-2 opacity-80" />
                    <p className="text-xs font-semibold text-[var(--erp-text-primary)]">All caught up!</p>
                    <p className="text-[11px] text-[var(--erp-text-secondary)] mt-0.5">
                      No {notifFilter === 'unread' ? 'unread ' : ''}notifications at this moment.
                    </p>
                  </div>
                ) : (
                  filteredNotifications.map(notif => {
                    const isUnread = !notif.is_read;
                    return (
                      <div
                        key={notif.id}
                        onClick={() => handleNotificationClick(notif)}
                        className={`p-3 text-xs cursor-pointer transition-colors flex items-start gap-3 hover:bg-[var(--erp-bg-elevated)] ${
                          isUnread ? 'bg-[var(--erp-emerald-tint)]' : 'bg-[var(--erp-bg-card)] opacity-85'
                        }`}
                      >
                        {/* Icon based on severity */}
                        <div className="mt-0.5 shrink-0">
                          {notif.severity === 'critical' ? (
                            <div className="w-6 h-6 rounded-lg bg-rose-500/15 text-rose-500 flex items-center justify-center">
                              <AlertTriangle className="w-3.5 h-3.5" />
                            </div>
                          ) : notif.severity === 'warning' ? (
                            <div className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center">
                              <AlertCircle className="w-3.5 h-3.5" />
                            </div>
                          ) : (
                            <div className="w-6 h-6 rounded-lg bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] flex items-center justify-center">
                              <Info className="w-3.5 h-3.5" />
                            </div>
                          )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <h4 className={`text-xs font-bold truncate ${isUnread ? 'text-[var(--erp-text-primary)]' : 'text-[var(--erp-text-secondary)]'}`}>
                              {notif.title}
                            </h4>
                            {isUnread && (
                              <span className="w-2 h-2 rounded-full bg-[var(--erp-emerald)] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--erp-text-secondary)] line-clamp-2 mt-0.5 leading-relaxed">
                            {notif.message}
                          </p>
                          <div className="flex items-center justify-between text-[10px] text-[var(--erp-text-secondary)] mt-1.5">
                            <span className="font-semibold text-[var(--erp-text-secondary)] uppercase tracking-wider text-[9px] bg-[var(--erp-bg-elevated)] px-1.5 py-0.2 rounded border border-[var(--erp-border)]">
                              {notif.reference_entity || 'System'}
                            </span>
                            <span className="flex items-center gap-1 font-mono text-[10px]">
                              <Clock className="w-3 h-3" />
                              {formatTimeAgo(notif.created_at)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              <div className="p-2.5 bg-[var(--erp-bg-elevated)] border-t border-[var(--erp-border)] flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationOpen(false);
                    navigate('/admin');
                  }}
                  className="w-full text-center py-1 font-semibold text-[var(--erp-emerald)] hover:opacity-85 text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>View All Alerts in Settings & Admin</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
