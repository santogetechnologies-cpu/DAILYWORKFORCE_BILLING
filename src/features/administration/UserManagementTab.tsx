import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  ShieldCheck,
  ShieldAlert,
  Key,
  Lock,
  Unlock,
  Search,
  CheckCircle2,
  History,
  Building,
  Phone,
  Edit2,
  Copy,
  Check,
  RefreshCw,
  Sparkles,
  AlertTriangle,
  Info,
  Eye,
  Sliders,
  ChevronDown,
  ChevronUp,
  Trash2,
  AlertCircle
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { userService } from '../../services/userService';
import { branchService } from '../../services/branchService';
import { useAuth } from '../../context/AuthContext';
import {
  UserProfile,
  UserRole,
  Branch,
  PDF_PERMISSION_CATEGORIES,
  ROLE_METADATA,
  PermissionCategoryDefinition,
  PermissionKey,
  PermissionState,
  getCategoryPermissionState,
  isOwnerOrSuperadmin,
  normalizeUserRole
} from '../../types/auth';

export const UserManagementTab: React.FC = () => {
  const { profile: currentAdminProfile, role: currentRole } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(currentRole);

  // Live state
  const [users, setUsers] = useState<UserProfile[]>(() => userService.getUsers());
  const [branches, setBranches] = useState<Branch[]>(() => userService.getBranches());
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Add User Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: 'manager' as UserRole,
    branch_id: '',
    password: '',
    permissions: userService.getRolePermissions('manager'),
  });
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Edit User Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    phone: '',
    role: 'manager' as UserRole,
    branch_id: '',
    is_active: true,
    permissions: [] as string[],
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Expanded category sections in modals
  const [expandedCatsAdd, setExpandedCatsAdd] = useState<Record<string, boolean>>({});
  const [expandedCatsEdit, setExpandedCatsEdit] = useState<Record<string, boolean>>({});

  // Password Reset / Account Activation State
  const [resetSuccessEmail, setResetSuccessEmail] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; pass: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Password Reset Modal State
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetTargetUser, setResetTargetUser] = useState<UserProfile | null>(null);
  const [newDirectPassword, setNewDirectPassword] = useState('');
  const [directResetSuccess, setDirectResetSuccess] = useState<string | null>(null);
  const [emailResetLoading, setEmailResetLoading] = useState(false);
  const [emailCooldown, setEmailCooldown] = useState<number>(0);
  const [resetModalError, setResetModalError] = useState<string | null>(null);
  const [copiedResetCredentials, setCopiedResetCredentials] = useState(false);

  // Activity History Modal State
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [selectedUserForHistory, setSelectedUserForHistory] = useState<UserProfile | null>(null);
  const [userActivityLogs, setUserActivityLogs] = useState<any[]>([]);

  // Delete User Confirmation Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Subscribe to changes
  useEffect(() => {
    const unsub1 = userService.subscribe(() => {
      setUsers(userService.getUsers());
      setBranches(branchService.getBranches());
    });
    const unsub2 = branchService.subscribe(() => {
      setBranches(branchService.getBranches());
    });
    return () => {
      unsub1();
      unsub2();
    };
  }, []);

  // Cooldown timer for Supabase recovery emails (prevents HTTP 429)
  useEffect(() => {
    if (emailCooldown <= 0) return;
    const timer = setInterval(() => {
      setEmailCooldown(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [emailCooldown]);

  const refreshData = async () => {
    await Promise.all([userService.loadFromSupabase(), branchService.loadFromSupabase()]);
    setUsers(userService.getUsers());
    setBranches(branchService.getBranches());
  };

  // Generate a random temporary password
  const generateRandomPassword = () => {
    const pass = `Econ#${Math.floor(100000 + Math.random() * 900000)}`;
    setAddForm(prev => ({ ...prev, password: pass }));
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    if (!isSuperAdmin) {
      alert('Only Owner / Superadmin has authority to create enterprise users.');
      return;
    }
    const defaultRole: UserRole = 'manager';
    setAddForm({
      full_name: '',
      email: '',
      phone: '',
      role: defaultRole,
      branch_id: '',
      password: '',
      permissions: userService.getRolePermissions(defaultRole),
    });
    setAddError(null);
    setIsAddModalOpen(true);
  };

  // Submit Add User
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddLoading(true);
    setAddError(null);

    const res = await userService.createUser({
      full_name: addForm.full_name,
      email: addForm.email,
      phone: addForm.phone,
      role: addForm.role,
      branch_id: addForm.branch_id,
      password: addForm.password,
      permissions: addForm.permissions,
      currentPerformerName: currentAdminProfile?.full_name || 'Owner / Superadmin',
    });

    setAddLoading(false);

    if (!res.success) {
      setAddError(res.error || 'Failed to create user account');
      return;
    }

    setCreatedCredentials({
      email: addForm.email,
      pass: addForm.password,
    });

    setIsAddModalOpen(false);
    await refreshData();
  };

  // Open Edit Modal
  const handleOpenEditModal = (user: UserProfile) => {
    if (!isSuperAdmin) {
      alert('Only Owner / Superadmin has authority to edit user accounts and assign roles.');
      return;
    }
    setEditingUser(user);
    setEditForm({
      full_name: user.full_name,
      phone: user.phone || '',
      role: normalizeUserRole(user.role),
      branch_id: user.branch_id || branches[0]?.id || '',
      is_active: user.is_active,
      permissions: user.permissions || userService.getRolePermissions(user.role),
    });
    setEditError(null);
    setIsEditModalOpen(true);
  };

  // Submit Edit User
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setEditLoading(true);
    setEditError(null);

    const res = await userService.updateUser(
      editingUser.id,
      {
        full_name: editForm.full_name,
        phone: editForm.phone,
        role: editForm.role,
        branch_id: editForm.branch_id,
        is_active: editForm.is_active,
        permissions: editForm.permissions,
      },
      currentAdminProfile?.full_name || 'Owner / Superadmin'
    );

    setEditLoading(false);

    if (!res.success) {
      setEditError(res.error || 'Failed to update user profile');
      return;
    }

    setIsEditModalOpen(false);
    await refreshData();
  };

  // Toggle Status
  const handleToggleStatus = async (user: UserProfile) => {
    if (!isSuperAdmin) {
      alert('Only Owner / Superadmin can activate or deactivate accounts.');
      return;
    }
    const nextStatus = !user.is_active;
    const res = await userService.toggleUserStatus(
      user.id,
      nextStatus,
      currentAdminProfile?.full_name || 'Owner / Superadmin'
    );

    if (!res.success) {
      alert(res.error || 'Cannot update account status');
      return;
    }
    await refreshData();
  };

  // Open Password Reset Modal
  const handleOpenResetModal = (user: UserProfile) => {
    if (!isSuperAdmin) {
      alert('Only Owner / Superadmin can reset user credentials.');
      return;
    }
    setResetTargetUser(user);
    setNewDirectPassword(`Pass@${Math.floor(100000 + Math.random() * 900000)}`);
    setDirectResetSuccess(null);
    setResetModalError(null);
    setCopiedResetCredentials(false);
    setIsResetModalOpen(true);
  };

  // Direct Password Reset (Instant - No Supabase Rate Limits)
  const handleDirectPasswordReset = async () => {
    if (!resetTargetUser) return;
    setResetModalError(null);
    const res = await userService.setDirectPassword(
      resetTargetUser.id,
      newDirectPassword,
      currentAdminProfile?.full_name || 'Owner / Superadmin'
    );
    if (res.success) {
      setDirectResetSuccess(newDirectPassword);
    } else {
      setResetModalError(res.error || 'Failed to update user password.');
    }
  };

  // Dispatch Password Reset via Supabase Auth Email (with 60s cooldown)
  const handleSendResetEmail = async () => {
    if (!resetTargetUser) return;
    if (emailCooldown > 0) return;
    setEmailResetLoading(true);
    setResetModalError(null);

    const res = await userService.sendPasswordReset(
      resetTargetUser.email,
      currentAdminProfile?.full_name || 'Owner / Superadmin'
    );

    setEmailResetLoading(false);
    if (res.success) {
      setResetSuccessEmail(resetTargetUser.email);
      setEmailCooldown(60);
      setIsResetModalOpen(false);
    } else {
      setResetModalError(res.error || 'Failed to dispatch email link.');
      if (
        res.error?.includes('after') ||
        res.error?.includes('rate limit') ||
        res.error?.includes('security purposes')
      ) {
        setEmailCooldown(60);
      }
    }
  };

  // View Activity History
  const handleOpenHistory = (user: UserProfile) => {
    setSelectedUserForHistory(user);
    const logs = userService.getUserActivityHistory(user.email, user.full_name);
    setUserActivityLogs(logs);
    setIsHistoryModalOpen(true);
  };

  // Delete User Modal Handlers
  const handleOpenDeleteModal = (user: UserProfile) => {
    if (!isSuperAdmin) return;
    setUserToDelete(user);
    setDeleteError(null);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    setDeleteLoading(true);
    setDeleteError(null);

    const res = await userService.deleteUser(
      userToDelete.id,
      currentAdminProfile?.full_name
    );

    setDeleteLoading(false);
    if (!res.success) {
      setDeleteError(res.error || 'Failed to delete user profile.');
      return;
    }

    setIsDeleteModalOpen(false);
    setUserToDelete(null);
  };

  // Filtered Users
  const filteredUsers = users.filter(u => {
    const matchesSearch =
      u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.phone && u.phone.includes(search));

    const norm = normalizeUserRole(u.role);
    const matchesRole = roleFilter === 'ALL' || norm === roleFilter;
    const matchesBranch = branchFilter === 'ALL' || u.branch_id === branchFilter;
    const matchesStatus =
      statusFilter === 'ALL'
        ? true
        : statusFilter === 'ACTIVE'
        ? u.is_active
        : !u.is_active;

    return matchesSearch && matchesRole && matchesBranch && matchesStatus;
  });

  // Permission Category Helpers
  const togglePermissionKey = (key: PermissionKey, isEdit: boolean) => {
    if (isEdit) {
      setEditForm(prev => {
        const cur = prev.permissions || [];
        return {
          ...prev,
          permissions: cur.includes(key) ? cur.filter(k => k !== key) : [...cur, key],
        };
      });
    } else {
      setAddForm(prev => {
        const cur = prev.permissions || [];
        return {
          ...prev,
          permissions: cur.includes(key) ? cur.filter(k => k !== key) : [...cur, key],
        };
      });
    }
  };

  const applyCategoryPreset = (category: PermissionCategoryDefinition, preset: 'FULL' | 'VIEW_ONLY' | 'CLEAR', isEdit: boolean) => {
    const catKeys = category.permissions.map(p => p.key);
    const updater = (cur: string[]) => {
      const remaining = cur.filter(k => !catKeys.includes(k as any));
      if (preset === 'CLEAR') return remaining;
      if (preset === 'VIEW_ONLY') {
        const viewKeys = category.permissions.filter(p => !p.isApprovalOrWrite).map(p => p.key);
        return [...remaining, ...viewKeys];
      }
      if (preset === 'FULL') {
        return [...remaining, ...catKeys];
      }
      return cur;
    };

    if (isEdit) {
      setEditForm(prev => ({ ...prev, permissions: updater(prev.permissions) }));
    } else {
      setAddForm(prev => ({ ...prev, permissions: updater(prev.permissions) }));
    }
  };

  const getStateBadge = (state: PermissionState) => {
    switch (state) {
      case 'full_access':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
            Full Access
          </span>
        );
      case 'view_only':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-100 text-sky-800 border border-sky-300">
            <Eye className="w-2.5 h-2.5 text-sky-600" />
            View Only
          </span>
        );
      case 'restricted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-300">
            <Sliders className="w-2.5 h-2.5 text-amber-600" />
            Restricted
          </span>
        );
      case 'no_access':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
            <Lock className="w-2.5 h-2.5 text-slate-400" />
            No Access
          </span>
        );
    }
  };

  // Render the Section 9.2 Grouped Category Checkboxes
  const renderPermissionCategoryList = (
    currentPerms: string[],
    isEdit: boolean,
    expandedMap: Record<string, boolean>,
    setExpandedMap: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  ) => {
    return (
      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 border border-slate-200 rounded-xl p-2.5 bg-slate-50/60">
        {PDF_PERMISSION_CATEGORIES.map(category => {
          const state = getCategoryPermissionState(category, currentPerms);
          const isExpanded = expandedMap[category.key] ?? false;

          return (
            <div key={category.key} className="border border-slate-200 rounded-lg bg-white overflow-hidden shadow-2xs">
              <div
                className="p-2.5 bg-slate-50 flex items-center justify-between cursor-pointer select-none"
                onClick={() => setExpandedMap(prev => ({ ...prev, [category.key]: !isExpanded }))}
              >
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-indigo-100 text-indigo-700 font-bold text-[11px] flex items-center justify-center border border-indigo-200">
                    {category.code}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">{category.title}</span>
                    {getStateBadge(state)}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      applyCategoryPreset(category, 'FULL', isEdit);
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded text-emerald-700 hover:bg-emerald-50 font-medium"
                  >
                    Full
                  </button>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      applyCategoryPreset(category, 'VIEW_ONLY', isEdit);
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded text-sky-700 hover:bg-sky-50 font-medium"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      applyCategoryPreset(category, 'CLEAR', isEdit);
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded text-slate-500 hover:bg-slate-100 font-medium"
                  >
                    Clear
                  </button>
                  <span className="text-slate-400 ml-1">
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </div>
              </div>

              {isExpanded && (
                <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white border-t border-slate-100">
                  {category.permissions.map(perm => {
                    const isChecked = currentPerms.includes(perm.key) || currentPerms.includes('*');
                    return (
                      <label
                        key={perm.key}
                        className={`flex items-start gap-2 p-1.5 rounded border text-[11px] cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-indigo-50/40 border-indigo-200 text-slate-900 font-medium'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => togglePermissionKey(perm.key, isEdit)}
                          className="mt-0.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500/20"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="truncate">{perm.label}</span>
                            {perm.isApprovalOrWrite && (
                              <span className="text-[9px] px-1 rounded bg-amber-100 text-amber-800 font-semibold">
                                Action
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 line-clamp-1">{perm.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // KPI Calculations
  const activeCount = users.filter(u => u.is_active).length;
  const deactivatedCount = users.length - activeCount;
  const superAdminCount = users.filter(u => isOwnerOrSuperadmin(u.role)).length;

  return (
    <div className="space-y-6">
      {/* Top Banner Alert when reset dispatched */}
      {resetSuccessEmail && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-900 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              A password reset dispatch has been logged and sent to <strong>{resetSuccessEmail}</strong>.
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setResetSuccessEmail(null)} className="text-emerald-800">
            Dismiss
          </Button>
        </div>
      )}

      {/* Account Created Credentials Callout */}
      {createdCredentials && (
        <Card className="p-4 bg-purple-50/90 border border-purple-200 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-purple-700" />
                <span className="text-xs font-bold uppercase tracking-wider text-purple-900">
                  Account Created & Persisted to Supabase
                </span>
              </div>
              <p className="text-xs text-purple-800">
                Identity registered with PDF Section 9.2 default-deny governance. Share these credentials securely:
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs bg-white/80 p-2.5 rounded-lg border border-purple-200 font-mono">
                <div>
                  Email: <span className="font-bold text-slate-900">{createdCredentials.email}</span>
                </div>
                <div className="text-slate-300">|</div>
                <div>
                  Initial Password: <span className="font-bold text-purple-700">{createdCredentials.pass}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `Email: ${createdCredentials.email}\nPassword: ${createdCredentials.pass}`
                  );
                  setCopiedKey(true);
                  setTimeout(() => setCopiedKey(false), 2000);
                }}
                className="text-xs"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                {copiedKey ? 'Copied' : 'Copy'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCreatedCredentials(null)}
                className="text-xs text-purple-900"
              >
                Dismiss
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total User Accounts"
          value={users.length.toString()}
          subtitle="Provisioned profiles in database"
          icon={<Users className="w-5 h-5 text-purple-600" />}
        />
        <StatCard
          title="Active Accounts"
          value={activeCount.toString()}
          subtitle="Authorized to log in"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Deactivated Accounts"
          value={deactivatedCount.toString()}
          subtitle="Blocked by Owner / Superadmin"
          icon={<ShieldAlert className="w-5 h-5 text-rose-600" />}
        />
        <StatCard
          title="Supreme Authority (9.2)"
          value={superAdminCount.toString()}
          subtitle="Owner / Superadmin controllers"
          icon={<ShieldCheck className="w-5 h-5 text-indigo-600" />}
        />
      </div>

      {/* Filters & Actions Bar */}
      <Card className="p-4 border border-[var(--erp-border)] shadow-xs bg-[var(--erp-bg-card)]">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] xl:max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--erp-text-secondary)]" />
            <input
              type="text"
              placeholder="Search by name, email, or phone..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3.5 border border-[var(--erp-border)] rounded-xl text-xs bg-[var(--erp-bg-elevated)] text-[var(--erp-text-primary)] placeholder:text-[var(--erp-text-secondary)] focus:outline-none focus:border-[var(--erp-emerald)] focus:bg-[var(--erp-bg-card)] transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Role Filter: EXACT 7 PDF Section 9.2 Roles */}
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              className="h-9 text-xs border border-[var(--erp-border)] rounded-xl px-3 bg-[var(--erp-bg-card)] text-[var(--erp-text-primary)] font-medium focus:outline-none focus:border-[var(--erp-emerald)]"
            >
              <option value="ALL">All Roles (7)</option>
              <option value="owner_superadmin">1. Owner / Superadmin</option>
              <option value="manager">2. Manager</option>
              <option value="site_supervisor">3. Site Supervisor</option>
              <option value="accountant">4. Accountant</option>
              <option value="storekeeper">5. Storekeeper</option>
              <option value="worker">6. Employee / Worker</option>
              <option value="customer">7. Customer (Optional)</option>
            </select>

            {/* Branch Filter */}
            <select
              value={branchFilter}
              onChange={e => setBranchFilter(e.target.value)}
              className="h-9 text-xs border border-[var(--erp-border)] rounded-xl px-3 bg-[var(--erp-bg-card)] text-[var(--erp-text-primary)] font-medium focus:outline-none focus:border-[var(--erp-emerald)]"
            >
              <option value="ALL">All Branches</option>
              {branches.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="h-9 text-xs border border-[var(--erp-border)] rounded-xl px-3 bg-[var(--erp-bg-card)] text-[var(--erp-text-primary)] font-medium focus:outline-none focus:border-[var(--erp-emerald)]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Deactivated Only</option>
            </select>

            <Button variant="outline" size="sm" onClick={refreshData} className="h-9">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </Button>

            {/* Add User Button (Owner / Superadmin Only) */}
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenAddModal}
              disabled={!isSuperAdmin}
              className="h-9"
              icon={<UserPlus className="w-3.5 h-3.5" />}
            >
              Add Enterprise User
            </Button>
          </div>
        </div>
      </Card>

      {/* Users Directory Table */}
      <Card className="border border-[var(--erp-border)] shadow-xs overflow-hidden bg-[var(--erp-bg-card)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[var(--erp-text-secondary)] border-collapse">
            <thead className="bg-[var(--erp-bg-elevated)] border-b border-[var(--erp-border)] text-[11px] font-semibold text-[var(--erp-text-secondary)] uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4 whitespace-nowrap">User Identity</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Enterprise Role</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Assigned Branch</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Permissions</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Status</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Owner Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--erp-border)]">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[var(--erp-text-secondary)]">
                    <Users className="w-10 h-10 mx-auto opacity-40 mb-2" />
                    <p className="font-medium text-[var(--erp-text-primary)]">No user accounts found</p>
                    <p className="text-xs mt-1">Try clearing filters or search queries</p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map(user => {
                  const normRole = normalizeUserRole(user.role);
                  const roleMeta = ROLE_METADATA[normRole] || ROLE_METADATA['worker'];
                  const isPrimaryRoot = user.email === 'admin@billing.com';
                  const isSelf =
                    user.email.toLowerCase() === (currentAdminProfile?.email || '').toLowerCase();
                  const activePermsCount = user.permissions?.length || 0;

                  return (
                    <tr key={user.id} className="hover:bg-[var(--erp-elevated-hover)] transition-colors">
                      {/* Identity */}
                      <td className="py-3.5 px-4 align-middle">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div className="w-9 h-9 rounded-full bg-[var(--erp-emerald-soft)] border border-[var(--erp-emerald-border)] flex items-center justify-center font-bold text-xs text-[var(--erp-emerald)] shrink-0">
                            {user.full_name
                              .split(' ')
                              .map(n => n[0])
                              .join('')
                              .toUpperCase()
                              .slice(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--erp-text-primary)] flex items-center gap-2 flex-wrap">
                              <span className="truncate max-w-[150px]">{user.full_name}</span>
                              {isPrimaryRoot && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--erp-emerald-soft)] text-[var(--erp-emerald)] font-semibold border border-[var(--erp-emerald-border)] whitespace-nowrap shrink-0">
                                  Primary Root
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--erp-text-secondary)] font-mono truncate max-w-[210px]">
                              {user.email}
                            </div>
                            {user.phone && (
                              <div className="text-[11px] text-[var(--erp-text-secondary)] flex items-center gap-1 mt-0.5 whitespace-nowrap">
                                <Phone className="w-3 h-3 shrink-0" /> <span>{user.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Enterprise Role */}
                      <td className="py-3.5 px-3 whitespace-nowrap align-middle">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap ${roleMeta.badgeClass}`}>
                          {roleMeta.label}
                        </span>
                      </td>

                      {/* Branch */}
                      <td className="py-3.5 px-3 align-middle">
                        <div className="flex items-center gap-1.5 text-xs text-[var(--erp-text-primary)] font-medium whitespace-nowrap">
                          <Building className="w-3.5 h-3.5 text-[var(--erp-text-secondary)] shrink-0" />
                          <span className="font-semibold truncate max-w-[140px]">
                            {user.branch_name || 'Main Headquarters'}
                          </span>
                        </div>
                        <span className="text-[10px] text-[var(--erp-text-secondary)] font-mono pl-5 block mt-0.5 whitespace-nowrap">
                          {user.branch_code || 'HQ-01'}
                        </span>
                      </td>

                      {/* Permissions */}
                      <td className="py-3.5 px-3 whitespace-nowrap align-middle">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <ShieldCheck className="w-4 h-4 text-[var(--erp-emerald)] shrink-0" />
                          <span className="font-medium text-[var(--erp-text-primary)] text-xs whitespace-nowrap">
                            {isOwnerOrSuperadmin(user.role)
                              ? 'Full Access (31/31)'
                              : activePermsCount === 0
                              ? 'Default-Deny (0)'
                              : `${activePermsCount} Controls`}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 whitespace-nowrap align-middle">
                        {user.is_active ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                            Deactivated
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap align-middle">
                        <div className="inline-flex items-center justify-end gap-1">
                          {/* Edit User Button */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={!isSuperAdmin}
                            onClick={() => handleOpenEditModal(user)}
                            className="h-8 w-8 text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)]"
                            title="Edit Role & Branch"
                            aria-label={`Edit ${user.full_name}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>

                          {/* Password Reset */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={!isSuperAdmin}
                            onClick={() => handleOpenResetModal(user)}
                            className="h-8 w-8 text-[var(--erp-emerald)] hover:bg-[var(--erp-emerald-soft)]"
                            title="Reset Credentials or Dispatch Recovery Email"
                            aria-label={`Reset password for ${user.full_name}`}
                          >
                            <Key className="w-3.5 h-3.5" />
                          </Button>

                          {/* Toggle Active / Deactivate */}
                          {!isPrimaryRoot && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={!isSuperAdmin}
                              onClick={() => handleToggleStatus(user)}
                              className={`h-8 w-8 ${
                                user.is_active
                                  ? 'text-amber-600 hover:text-amber-700 hover:bg-amber-50'
                                  : 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50'
                              }`}
                              title={user.is_active ? 'Deactivate account' : 'Reactivate account'}
                              aria-label={user.is_active ? `Deactivate ${user.full_name}` : `Activate ${user.full_name}`}
                            >
                              {user.is_active ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : (
                                <Unlock className="w-3.5 h-3.5" />
                              )}
                            </Button>
                          )}

                          {/* Activity History */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenHistory(user)}
                            className="h-8 w-8 text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)]"
                            title="View security audit logs"
                            aria-label={`View audit history for ${user.full_name}`}
                          >
                            <History className="w-3.5 h-3.5" />
                          </Button>

                          {/* Delete User (Owner / Superadmin Only, excludes primary root & current admin) */}
                          {!isPrimaryRoot && !isSelf && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={!isSuperAdmin}
                              onClick={() => handleOpenDeleteModal(user)}
                              className="h-8 w-8 text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                              title="Delete User"
                              aria-label={`Delete ${user.full_name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ========================================================================= */}
      {/* MODAL: ADD ENTERPRISE USER                                                */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Enterprise User (Section 9.2)"
        maxWidth="xl"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          {addError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{addError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                placeholder="e.g. Ramesh Kumar"
                value={addForm.full_name}
                onChange={e => setAddForm(prev => ({ ...prev, full_name: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Official Email Address <span className="text-rose-500">*</span>
              </label>
              <Input
                type="email"
                required
                placeholder="ramesh@billing.com"
                value={addForm.email}
                onChange={e => setAddForm(prev => ({ ...prev, email: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Phone / Mobile
              </label>
              <Input
                placeholder="+91 98400 11223"
                value={addForm.phone}
                onChange={e => setAddForm(prev => ({ ...prev, phone: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Branch <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={addForm.branch_id}
                onChange={e => setAddForm(prev => ({ ...prev, branch_id: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              >
                <option value="">Select branch...</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code}) — {b.city || 'Tamil Nadu'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Role Selection: STRICT PDF SECTION 9.2 ROLES */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Enterprise Role <span className="text-rose-500">*</span>
            </label>
            <select
              value={addForm.role}
              onChange={e => {
                const newRole = e.target.value as UserRole;
                setAddForm(prev => ({
                  ...prev,
                  role: newRole,
                  permissions: newRole === 'worker' ? [] : userService.getRolePermissions(newRole),
                }));
              }}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-semibold"
            >
              <option value="owner_superadmin">1. Owner / Superadmin</option>
              <option value="manager">2. Manager</option>
              <option value="site_supervisor">3. Site Supervisor</option>
              <option value="accountant">4. Accountant</option>
              <option value="storekeeper">5. Storekeeper</option>
              <option value="worker">6. Employee / Worker (Default-Deny)</option>
              <option value="customer">7. Customer (Optional)</option>
            </select>

            <div className="mt-2 p-3 bg-purple-50/50 border border-purple-100 rounded-lg flex items-start gap-2 text-xs text-purple-900">
              <Info className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">{ROLE_METADATA[addForm.role]?.label}:</span>{' '}
                {ROLE_METADATA[addForm.role]?.description}
              </div>
            </div>
          </div>

          {/* Initial Password */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Initial Account Password <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={generateRandomPassword}
                className="text-xs text-purple-700 hover:text-purple-900 font-medium flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> Generate Password
              </button>
            </div>
            <Input
              required
              placeholder="Minimum 6 characters"
              value={addForm.password}
              onChange={e => setAddForm(prev => ({ ...prev, password: e.target.value }))}
            />
          </div>

          {/* PDF Section 9.2 Permission Categories (A through I) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Section 9.2 Permissions ({addForm.permissions.length} Active Controls)
              </label>
              <span className="text-[11px] text-slate-500">
                Default-deny enforced for newly created worker operatives
              </span>
            </div>
            {renderPermissionCategoryList(addForm.permissions, false, expandedCatsAdd, setExpandedCatsAdd)}
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddModalOpen(false)}
              disabled={addLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={addLoading}
              className="bg-purple-600 hover:bg-purple-500 text-white font-medium shadow-md shadow-purple-900/20"
            >
              {addLoading ? 'Creating User in Supabase...' : 'Create Account & Assign Role'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: EDIT USER ROLE & PERMISSIONS                                       */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Edit Enterprise User: ${editingUser?.full_name || ''}`}
        maxWidth="xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          {editError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{editError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <Input
                required
                value={editForm.full_name}
                onChange={e => setEditForm(prev => ({ ...prev, full_name: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
              <Input
                value={editForm.phone}
                onChange={e => setEditForm(prev => ({ ...prev, phone: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Role (PDF 9.2)</label>
              <select
                value={editForm.role}
                disabled={editingUser?.email === 'admin@billing.com'}
                onChange={e => {
                  const newRole = e.target.value as UserRole;
                  setEditForm(prev => ({
                    ...prev,
                    role: newRole,
                    permissions: newRole === 'worker' ? [] : userService.getRolePermissions(newRole),
                  }));
                }}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-semibold"
              >
                <option value="owner_superadmin">1. Owner / Superadmin</option>
                <option value="manager">2. Manager</option>
                <option value="site_supervisor">3. Site Supervisor</option>
                <option value="accountant">4. Accountant</option>
                <option value="storekeeper">5. Storekeeper</option>
                <option value="worker">6. Employee / Worker</option>
                <option value="customer">7. Customer (Optional)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Branch</label>
              <select
                value={editForm.branch_id}
                onChange={e => setEditForm(prev => ({ ...prev, branch_id: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              >
                {branches.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Account Status Toggle */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-900">Account Active Status</div>
              <div className="text-[11px] text-slate-500">
                Deactivated users are blocked from logging in across all modules.
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={editForm.is_active}
                disabled={editingUser?.email === 'admin@billing.com'}
                onChange={e => setEditForm(prev => ({ ...prev, is_active: e.target.checked }))}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
            </label>
          </div>

          {/* Section 9.2 Grouped Category Checkboxes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Section 9.2 Permissions ({editForm.permissions.length} Active Controls)
              </label>
              <span className="text-[11px] text-slate-500">
                Override permissions for this specific user
              </span>
            </div>
            {renderPermissionCategoryList(editForm.permissions, true, expandedCatsEdit, setExpandedCatsEdit)}
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditModalOpen(false)}
              disabled={editLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={editLoading}
              className="bg-purple-600 hover:bg-purple-500 text-white font-medium"
            >
              {editLoading ? 'Saving in Supabase...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: USER ACTIVITY HISTORY & AUDIT LOG                                  */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        title={`Audit Trail: ${selectedUserForHistory?.full_name || ''}`}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs flex items-center justify-between">
            <div>
              <span className="font-semibold text-slate-900">{selectedUserForHistory?.email}</span>
              <span className="text-slate-500 ml-2">({selectedUserForHistory?.role.toUpperCase()})</span>
            </div>
            <Badge variant="outline" className="text-[10px]">
              {userActivityLogs.length} Security Events Recorded
            </Badge>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {userActivityLogs.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No activity logs recorded for this user yet.
              </div>
            ) : (
              userActivityLogs.map((log, idx) => (
                <div key={idx} className="p-3 hover:bg-slate-50/60 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                      {log.action} on {log.entity_name}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Performer: <strong>{log.performer_name}</strong> | IP: {log.ip_address}
                  </div>
                  {log.new_data && (
                    <pre className="text-[10px] bg-slate-100 p-2 rounded text-slate-700 font-mono overflow-x-auto mt-1">
                      {JSON.stringify(log.new_data, null, 2)}
                    </pre>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsHistoryModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: SECURE PASSWORD RESET & CREDENTIALS MANAGEMENT                     */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title={`Reset Credentials: ${resetTargetUser?.full_name}`}
        maxWidth="lg"
      >
        <div className="space-y-4">
          {/* Target User Info Header */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
            <div className="space-y-0.5">
              <div className="font-semibold text-slate-800">{resetTargetUser?.full_name}</div>
              <div className="text-[11px] text-slate-500 font-mono">{resetTargetUser?.email}</div>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                {resetTargetUser?.role.replace('_', ' ')}
              </span>
              <div className="text-[10px] text-slate-400 mt-0.5">{resetTargetUser?.branch_name}</div>
            </div>
          </div>

          {/* Modal Error Banner */}
          {resetModalError && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xl flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-semibold">Notice:</span>
                <p className="leading-relaxed">{resetModalError}</p>
                {resetModalError.toLowerCase().includes('rate limit') && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    Tip: You can use <strong>Direct Password Reset</strong> below to instantly update the password without waiting.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Option A: Direct Password Assignment (Instant & Offline-First) */}
          <Card className="p-4 bg-white border border-purple-200 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-purple-100 flex items-center justify-center text-purple-700 shrink-0">
                <Key className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900">Direct Password Reset (Instant)</h4>
                <p className="text-[11px] text-slate-500">
                  Directly assign a new password. Bypasses email rate limits and takes effect immediately.
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Input
                    placeholder="Enter new password (min 6 characters)"
                    value={newDirectPassword}
                    onChange={e => setNewDirectPassword(e.target.value)}
                    className="font-mono text-xs pr-20"
                  />
                  <button
                    type="button"
                    onClick={() => setNewDirectPassword(`Pass@${Math.floor(100000 + Math.random() * 900000)}`)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-purple-700 hover:text-purple-900 flex items-center gap-1 font-semibold"
                  >
                    <Sparkles className="w-3 h-3" /> Generate
                  </button>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleDirectPasswordReset}
                  className="bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs shrink-0"
                >
                  Save Password
                </Button>
              </div>

              {/* Direct Reset Success Alert */}
              {directResetSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs space-y-2 animate-in fade-in">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Password successfully updated!</span>
                  </div>
                  <div className="bg-white/80 p-2 rounded border border-emerald-200 font-mono text-[11px] text-slate-800 flex items-center justify-between">
                    <div>
                      <span>Email: <strong>{resetTargetUser?.email}</strong></span>
                      <span className="mx-2 text-slate-300">|</span>
                      <span>Password: <strong>{directResetSuccess}</strong></span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          `Universal ERP Credentials\nEmail: ${resetTargetUser?.email}\nPassword: ${directResetSuccess}`
                        );
                        setCopiedResetCredentials(true);
                        setTimeout(() => setCopiedResetCredentials(false), 2500);
                      }}
                      className="text-emerald-700 hover:text-emerald-900 text-xs p-1 h-auto"
                    >
                      {copiedResetCredentials ? (
                        <span className="flex items-center gap-1 text-emerald-600"><Check className="w-3 h-3" /> Copied!</span>
                      ) : (
                        <span className="flex items-center gap-1"><Copy className="w-3 h-3" /> Copy</span>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Option B: Email Password Recovery Link via Supabase */}
          <Card className="p-4 bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-slate-800">Dispatch Email Recovery Link</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Sends an automated recovery link via Supabase Auth to <strong>{resetTargetUser?.email}</strong>.
                </p>
                <div className="text-[10px] text-slate-400">
                  Note: Supabase limits email dispatch to once per 60 seconds per recipient.
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={emailResetLoading || emailCooldown > 0}
                onClick={handleSendResetEmail}
                className="text-xs font-semibold shrink-0"
              >
                {emailResetLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Sending...
                  </>
                ) : emailCooldown > 0 ? (
                  `Wait ${emailCooldown}s`
                ) : (
                  'Send Reset Email'
                )}
              </Button>
            </div>
          </Card>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsResetModalOpen(false)}
            >
              Done / Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: CONFIRM USER DELETION (OWNER / SUPERADMIN ONLY)                    */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => !deleteLoading && setIsDeleteModalOpen(false)}
        title="Confirm User Deletion"
        description="Permanently remove user profile and revoke ERP access."
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 bg-rose-50 border border-rose-200 rounded-xl">
            <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0 text-rose-600">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <h4 className="text-sm font-bold text-rose-900">
                Delete user account permanently?
              </h4>
              <p className="text-xs text-rose-700 leading-relaxed">
                You are about to remove <strong className="font-semibold">{userToDelete?.full_name}</strong>{' '}
                (<span className="font-mono">{userToDelete?.email}</span>). Their ERP access will be revoked immediately.
              </p>
            </div>
          </div>

          {deleteError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{deleteError}</span>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-[11px] leading-relaxed">
            <strong>Notice:</strong> This removes the user profile from local storage and the Supabase <code className="font-mono">profiles</code> table and records an immutable audit log entry. This cannot be undone.
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              disabled={deleteLoading}
              onClick={() => setIsDeleteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deleteLoading}
              isLoading={deleteLoading}
              onClick={handleConfirmDelete}
              icon={!deleteLoading ? <Trash2 className="w-3.5 h-3.5" /> : undefined}
            >
              {deleteLoading ? 'Deleting...' : 'Delete User'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
