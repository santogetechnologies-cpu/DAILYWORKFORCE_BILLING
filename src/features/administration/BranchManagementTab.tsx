import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Edit2,
  Users,
  MapPin,
  Phone,
  Mail,
  Shield,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  Check,
  RefreshCw,
  Trash2
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { branchService, MAIN_HQ_BRANCH } from '../../services/branchService';
import { userService } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { Branch, UserProfile, isOwnerOrSuperadmin } from '../../types/auth';

export const BranchManagementTab: React.FC = () => {
  const { role, profile } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(role);

  // Live branch & user store data
  const [branches, setBranches] = useState<Branch[]>(() => branchService.getBranches());
  const [allUsers, setAllUsers] = useState<UserProfile[]>(() => userService.getUsers());
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search, filter & pagination state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Add Branch Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    name: '',
    code: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    email: '',
    gstin: '',
    is_active: true,
  });
  const [addError, setAddError] = useState<string | null>(null);
  const [addLoading, setAddLoading] = useState(false);

  // Edit Branch Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    code: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    email: '',
    gstin: '',
    is_active: true,
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  // User Assignment Modal State
  const [isUserAssignModalOpen, setIsUserAssignModalOpen] = useState(false);
  const [selectedBranchForUsers, setSelectedBranchForUsers] = useState<Branch | null>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userAssignSearch, setUserAssignSearch] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);

  // Delete Branch Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState<Branch | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Toast / Status Message
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Subscribe to store updates
  useEffect(() => {
    const unsubBranches = branchService.subscribe(() => {
      setBranches(branchService.getBranches());
    });
    const unsubUsers = userService.subscribe(() => {
      setAllUsers(userService.getUsers());
    });
    return () => {
      unsubBranches();
      unsubUsers();
    };
  }, []);

  // Show Toast Auto-dismiss
  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([
      branchService.loadFromSupabase(),
      userService.loadFromSupabase(),
    ]);
    setIsRefreshing(false);
    setToastMessage({ type: 'success', text: 'Branch directory refreshed from Supabase.' });
  };

  // Filtered & Paginated Branches
  const filteredBranches = useMemo(() => {
    return branches.filter(b => {
      const q = search.toLowerCase();
      const matchesSearch =
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        (b.city && b.city.toLowerCase().includes(q)) ||
        (b.state && b.state.toLowerCase().includes(q)) ||
        (b.gstin && b.gstin.toLowerCase().includes(q)) ||
        (b.phone && b.phone.toLowerCase().includes(q));

      const matchesStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'ACTIVE'
          ? b.is_active
          : !b.is_active;

      return matchesSearch && matchesStatus;
    });
  }, [branches, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBranches.length / pageSize));
  const paginatedBranches = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredBranches.slice(start, start + pageSize);
  }, [filteredBranches, currentPage, pageSize]);

  // Handler: Open Add Modal
  const handleOpenAdd = () => {
    setAddForm({
      name: '',
      code: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      phone: '',
      email: '',
      gstin: '',
      is_active: true,
    });
    setAddError(null);
    setIsAddModalOpen(true);
  };

  // Handler: Submit Add Branch
  const handleSubmitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      setAddError('Permission denied: Only Owner / Superadmin can create branches.');
      return;
    }

    setAddError(null);
    setAddLoading(true);

    try {
      const res = await branchService.createBranch(
        addForm,
        profile?.full_name || 'Owner / Superadmin'
      );

      if (!res.success) {
        setAddError(res.error || 'Failed to create branch record.');
        setAddLoading(false);
        return;
      }

      setIsAddModalOpen(false);
      setToastMessage({
        type: 'success',
        text: `Branch "${res.branch?.name}" (${res.branch?.code}) successfully provisioned and integrated into ERP.`,
      });
    } catch (err: any) {
      setAddError(err?.message || 'An unexpected error occurred during branch creation.');
    } finally {
      setAddLoading(false);
    }
  };

  // Handler: Open Edit Modal
  const handleOpenEdit = (b: Branch) => {
    setEditingBranch(b);
    setEditForm({
      name: b.name,
      code: b.code,
      address: b.address || '',
      city: b.city || '',
      state: b.state || '',
      pincode: b.pincode || '',
      phone: b.phone || '',
      email: b.email || '',
      gstin: b.gstin || '',
      is_active: b.is_active,
    });
    setEditError(null);
    setIsEditModalOpen(true);
  };

  // Handler: Submit Edit Branch
  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !editingBranch) return;

    setEditError(null);
    setEditLoading(true);

    try {
      const res = await branchService.updateBranch(
        editingBranch.id,
        editForm,
        profile?.full_name || 'Owner / Superadmin'
      );

      if (!res.success) {
        setEditError(res.error || 'Failed to update branch details.');
        setEditLoading(false);
        return;
      }

      setIsEditModalOpen(false);
      setToastMessage({
        type: 'success',
        text: `Branch "${res.branch?.name}" details updated successfully.`,
      });
    } catch (err: any) {
      setEditError(err?.message || 'Failed to save branch changes.');
    } finally {
      setEditLoading(false);
    }
  };

  // Handler: Toggle Active / Inactive
  const handleToggleStatus = async (b: Branch) => {
    if (!isSuperAdmin) return;
    if (b.code === 'HQ-01') {
      alert('Main Headquarters (HQ-01) is protected and cannot be deactivated.');
      return;
    }

    const actionText = b.is_active ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${actionText} "${b.name}" (${b.code})?`)) {
      return;
    }

    const res = await branchService.toggleBranchStatus(
      b.id,
      !b.is_active,
      profile?.full_name || 'Owner / Superadmin'
    );

    if (res.success) {
      setToastMessage({
        type: 'success',
        text: `Branch "${b.name}" has been ${!b.is_active ? 'activated' : 'deactivated'}.`,
      });
    } else {
      alert(res.error || 'Failed to update branch status.');
    }
  };

  // Handler: Open Delete Confirmation Modal
  const handleOpenDelete = (b: Branch) => {
    if (!isSuperAdmin) return;
    if (b.code === 'HQ-01' || b.id === MAIN_HQ_BRANCH.id) {
      alert('Main Headquarters (HQ-01) is protected and cannot be deleted.');
      return;
    }
    setBranchToDelete(b);
    setDeleteError(null);
    setIsDeleteModalOpen(true);
  };

  // Handler: Execute Branch Deletion
  const handleConfirmDelete = async () => {
    if (!isSuperAdmin || !branchToDelete) return;
    setDeleteLoading(true);
    setDeleteError(null);

    try {
      const res = await branchService.deleteBranch(
        branchToDelete.id,
        profile?.full_name || 'Owner / Superadmin'
      );

      if (!res.success) {
        setDeleteError(res.error || 'Failed to delete branch.');
        setDeleteLoading(false);
        return;
      }

      setIsDeleteModalOpen(false);
      setToastMessage({
        type: 'success',
        text: `Branch "${branchToDelete.name}" (${branchToDelete.code}) was deleted successfully.`,
      });
      setBranchToDelete(null);
    } catch (err: any) {
      setDeleteError(err?.message || 'An unexpected error occurred while deleting the branch.');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Handler: Open User Assignment Modal
  const handleOpenUserAssignment = (b: Branch) => {
    setSelectedBranchForUsers(b);
    // Find all users assigned to this branch
    const branchUsers = allUsers.filter(u => u.branch_id === b.id).map(u => u.id);
    setSelectedUserIds(branchUsers);
    setUserAssignSearch('');
    setIsUserAssignModalOpen(true);
  };

  // Handler: Toggle user selection
  const handleToggleUserSelection = (userId: string) => {
    setSelectedUserIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  // Handler: Submit User Assignment
  const handleSubmitUserAssignment = async () => {
    if (!selectedBranchForUsers) return;
    setAssignLoading(true);

    try {
      const res = await branchService.assignUsersToBranch(
        selectedBranchForUsers.id,
        selectedUserIds,
        profile?.full_name || 'Owner / Superadmin'
      );

      if (res.success) {
        setIsUserAssignModalOpen(false);
        setToastMessage({
          type: 'success',
          text: `Updated branch staff assignments for "${selectedBranchForUsers.name}".`,
        });
      } else {
        alert(res.error || 'Failed to assign users to branch.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error occurred during staff assignment.');
    } finally {
      setAssignLoading(false);
    }
  };

  // Non-superadmin security gate
  if (!isSuperAdmin) {
    return (
      <Card className="p-8 text-center bg-slate-50 border-slate-200">
        <Shield className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-900">Access Restricted</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
          Branch Management is exclusively reserved for the Owner / Superadmin role. Your account is authorized to view only your assigned operational branch.
        </p>
      </Card>
    );
  }

  // Branch statistics
  const activeCount = branches.filter(b => b.is_active).length;
  const inactiveCount = branches.filter(b => !b.is_active).length;
  const totalStaffCount = allUsers.length;

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold shadow-sm animate-in fade-in duration-200 ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Branches"
          value={branches.length}
          subtitle="Operating locations in ERP"
          icon={<Building2 className="w-5 h-5 text-purple-600" />}
        />
        <StatCard
          title="Active Operational"
          value={activeCount}
          subtitle="Enabled for daily transactions"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Inactive / Archived"
          value={inactiveCount}
          subtitle="Suspended regional units"
          icon={<XCircle className="w-5 h-5 text-slate-400" />}
        />
        <StatCard
          title="Assigned Personnel"
          value={totalStaffCount}
          subtitle="Personnel across branches"
          icon={<Users className="w-5 h-5 text-brand-600" />}
        />
      </div>

      {/* Control Bar: Search, Filters & Actions */}
      <Card className="p-4 bg-white border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-1 items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by branch name, code, city, GSTIN..."
                value={search}
                onChange={e => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-500 focus:bg-white text-slate-800 placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-brand-500"
              >
                <option value="ALL">All Statuses ({branches.length})</option>
                <option value="ACTIVE">Active Only ({activeCount})</option>
                <option value="INACTIVE">Inactive Only ({inactiveCount})</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Refresh branches from database"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenAdd}
              icon={<Plus className="w-4 h-4" />}
              className="bg-purple-600 hover:bg-purple-700 text-white font-semibold"
            >
              Add New Branch
            </Button>
          </div>
        </div>
      </Card>

      {/* Branch Listing Table */}
      <Card className="overflow-hidden border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/80 text-slate-700 uppercase tracking-wider text-[10px] font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Branch Details</th>
                <th className="py-3 px-3">Branch Code</th>
                <th className="py-3 px-3">Location & Address</th>
                <th className="py-3 px-3">Contact Information</th>
                <th className="py-3 px-3">GSTIN / Tax ID</th>
                <th className="py-3 px-3">Assigned Staff</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedBranches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Building2 className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600">No branches match your criteria</p>
                    <p className="text-[11px] mt-0.5">Try adjusting your search terms or status filter.</p>
                  </td>
                </tr>
              ) : (
                paginatedBranches.map(b => {
                  const isHQ = b.code === 'HQ-01';
                  const branchStaff = allUsers.filter(u => u.branch_id === b.id);

                  return (
                    <tr key={b.id} className="hover:bg-slate-50/60 transition-colors group">
                      {/* Name & Type */}
                      <td className="py-3.5 px-4 font-medium text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isHQ
                                ? 'bg-purple-100 text-purple-700'
                                : b.is_active
                                ? 'bg-brand-50 text-brand-600'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                              <span>{b.name}</span>
                              {isHQ && (
                                <Badge variant="purple" className="bg-purple-100 text-purple-700 text-[9px] px-1.5 py-0 border-0">
                                  HQ
                                </Badge>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Added {b.created_at ? new Date(b.created_at).toLocaleDateString() : 'Initial'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Code */}
                      <td className="py-3 px-3">
                        <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {b.code}
                        </span>
                      </td>

                      {/* Location */}
                      <td className="py-3 px-3 text-slate-600 max-w-[200px]">
                        <div className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <div className="truncate">
                            <div className="font-medium truncate">{b.city || 'Not specified'}{b.state ? `, ${b.state}` : ''}</div>
                            {b.address && <div className="text-[11px] text-slate-400 truncate">{b.address}</div>}
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-3 text-slate-600">
                        <div className="space-y-0.5">
                          {b.phone ? (
                            <div className="flex items-center gap-1 text-[11px]">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{b.phone}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                          {b.email && (
                            <div className="flex items-center gap-1 text-[11px] text-slate-400">
                              <Mail className="w-3 h-3 text-slate-400" />
                              <span className="truncate max-w-[140px]">{b.email}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* GSTIN */}
                      <td className="py-3 px-3">
                        {b.gstin ? (
                          <span className="font-mono text-[11px] bg-slate-50 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                            {b.gstin}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px] italic">Not registered</span>
                        )}
                      </td>

                      {/* Staff */}
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => handleOpenUserAssignment(b)}
                          className="flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-900 bg-brand-50 hover:bg-brand-100 px-2 py-1 rounded-md transition-colors"
                          title="View & manage assigned personnel"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>{branchStaff.length} Users</span>
                        </button>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3">
                        {b.is_active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            Inactive
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenEdit(b)}
                            className="p-1.5 h-auto text-slate-500 hover:text-slate-900"
                            title="Edit Branch Information"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenUserAssignment(b)}
                            className="p-1.5 h-auto text-brand-600 hover:text-brand-800"
                            title="Assign Users to Branch"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </Button>
                          {!isHQ && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleToggleStatus(b)}
                              className={`p-1.5 h-auto ${
                                b.is_active
                                  ? 'text-amber-500 hover:text-amber-700 hover:bg-amber-50'
                                  : 'text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50'
                              }`}
                              title={b.is_active ? 'Deactivate Branch' : 'Activate Branch'}
                            >
                              {b.is_active ? (
                                <XCircle className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                            </Button>
                          )}
                          {!isHQ && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleOpenDelete(b)}
                              className="p-1.5 h-auto text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                              title="Delete Branch"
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

        {/* Pagination Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-500">
          <div>
            Showing{' '}
            <span className="font-semibold text-slate-800">
              {filteredBranches.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-slate-800">
              {Math.min(currentPage * pageSize, filteredBranches.length)}
            </span>{' '}
            of <span className="font-semibold text-slate-800">{filteredBranches.length}</span> branches
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              className="p-1 h-7 w-7"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <span className="px-2 font-medium text-slate-700">
              {currentPage} / {totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              className="p-1 h-7 w-7"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* ========================================================================= */}
      {/* ADD NEW BRANCH MODAL                                                      */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => !addLoading && setIsAddModalOpen(false)}
        title="Add New Operating Branch"
        maxWidth="xl"
      >
        <form onSubmit={handleSubmitAdd} className="space-y-4">
          {addError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{addError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Branch Name <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                placeholder="e.g. Coimbatore Regional Office"
                value={addForm.name}
                onChange={e => setAddForm(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Branch Code <span className="text-rose-500">* (Unique)</span>
              </label>
              <Input
                required
                placeholder="e.g. CBE-02"
                value={addForm.code}
                onChange={e => setAddForm(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                className="font-mono uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Physical Street Address
            </label>
            <Input
              placeholder="Building No, Street, Industrial Area"
              value={addForm.address}
              onChange={e => setAddForm(prev => ({ ...prev, address: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
              <Input
                placeholder="City"
                value={addForm.city}
                onChange={e => setAddForm(prev => ({ ...prev, city: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
              <Input
                placeholder="State"
                value={addForm.state}
                onChange={e => setAddForm(prev => ({ ...prev, state: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
              <Input
                placeholder="Postal Code"
                value={addForm.pincode}
                onChange={e => setAddForm(prev => ({ ...prev, pincode: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
              <Input
                placeholder="+91 98765 43210"
                value={addForm.phone}
                onChange={e => setAddForm(prev => ({ ...prev, phone: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Official Email</label>
              <Input
                type="email"
                placeholder="branch@universal-erp.com"
                value={addForm.email}
                onChange={e => setAddForm(prev => ({ ...prev, email: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                GSTIN / State Tax ID <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <Input
                placeholder="33AAAAA0000A1Z5"
                value={addForm.gstin}
                onChange={e => setAddForm(prev => ({ ...prev, gstin: e.target.value.toUpperCase() }))}
                className="font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Status</label>
              <select
                value={addForm.is_active ? 'active' : 'inactive'}
                onChange={e => setAddForm(prev => ({ ...prev, is_active: e.target.value === 'active' }))}
                className="w-full min-h-[40px] px-3.5 py-2 text-sm bg-[var(--erp-bg-card)] border border-[var(--erp-border)] rounded-xl focus:outline-none focus:border-[var(--erp-emerald)] font-medium"
              >
                <option value="active">Active (Operational immediately)</option>
                <option value="inactive">Inactive (Disabled temporarily)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              disabled={addLoading}
              onClick={() => setIsAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={addLoading}
              className="bg-purple-600 hover:bg-purple-700 text-white font-semibold"
            >
              {addLoading ? 'Saving...' : 'Save Branch'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* EDIT BRANCH MODAL                                                         */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => !editLoading && setIsEditModalOpen(false)}
        title={`Edit Branch: ${editingBranch?.name}`}
        maxWidth="xl"
      >
        <form onSubmit={handleSubmitEdit} className="space-y-4">
          {editError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{editError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Branch Name <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                value={editForm.name}
                onChange={e => setEditForm(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Branch Code <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                disabled={editingBranch?.code === 'HQ-01'}
                value={editForm.code}
                onChange={e => setEditForm(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                className="font-mono uppercase disabled:bg-slate-100 disabled:text-slate-500"
              />
              {editingBranch?.code === 'HQ-01' && (
                <span className="text-[10px] text-purple-600 font-medium">Headquarters code is protected.</span>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <Input
              value={editForm.address}
              onChange={e => setEditForm(prev => ({ ...prev, address: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
              <Input
                value={editForm.city}
                onChange={e => setEditForm(prev => ({ ...prev, city: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
              <Input
                value={editForm.state}
                onChange={e => setEditForm(prev => ({ ...prev, state: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
              <Input
                value={editForm.pincode}
                onChange={e => setEditForm(prev => ({ ...prev, pincode: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
              <Input
                value={editForm.phone}
                onChange={e => setEditForm(prev => ({ ...prev, phone: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <Input
                type="email"
                value={editForm.email}
                onChange={e => setEditForm(prev => ({ ...prev, email: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN</label>
              <Input
                value={editForm.gstin}
                onChange={e => setEditForm(prev => ({ ...prev, gstin: e.target.value.toUpperCase() }))}
                className="font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                disabled={editingBranch?.code === 'HQ-01'}
                value={editForm.is_active ? 'active' : 'inactive'}
                onChange={e => setEditForm(prev => ({ ...prev, is_active: e.target.value === 'active' }))}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-500 font-medium disabled:bg-slate-100"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <div>
              {editingBranch?.code !== 'HQ-01' && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    if (editingBranch) handleOpenDelete(editingBranch);
                  }}
                  className="text-rose-600 border-rose-200 hover:bg-rose-50 hover:border-rose-300 flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Branch
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={editLoading}
                onClick={() => setIsEditModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={editLoading}
                className="bg-purple-600 hover:bg-purple-700 text-white font-semibold"
              >
                {editLoading ? 'Updating...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* USER ASSIGNMENT MODAL                                                     */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isUserAssignModalOpen}
        onClose={() => !assignLoading && setIsUserAssignModalOpen(false)}
        title={`Assign Personnel to ${selectedBranchForUsers?.name} (${selectedBranchForUsers?.code})`}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Select the enterprise staff members who operate within this branch. Non-superadmin users will be restricted strictly to records within their assigned operational branch.
          </p>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search staff by name, email or role..."
              value={userAssignSearch}
              onChange={e => setUserAssignSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {allUsers
              .filter(u => {
                const q = userAssignSearch.toLowerCase();
                return (
                  u.full_name.toLowerCase().includes(q) ||
                  u.email.toLowerCase().includes(q) ||
                  u.role.toLowerCase().includes(q)
                );
              })
              .map(u => {
                const isSelected = selectedUserIds.includes(u.id);
                const isCurrentBranch = u.branch_id === selectedBranchForUsers?.id;

                return (
                  <div
                    key={u.id}
                    onClick={() => handleToggleUserSelection(u.id)}
                    className={`flex items-center justify-between p-2.5 text-xs cursor-pointer transition-colors ${
                      isSelected ? 'bg-purple-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-purple-600 border-purple-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-800">{u.full_name}</div>
                        <div className="text-[10px] text-slate-400">
                          {u.email} • <span className="uppercase">{u.role.replace('_', ' ')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600">
                        {isCurrentBranch ? 'Currently Assigned' : u.branch_name || 'Unassigned'}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-700">
              {selectedUserIds.length} user(s) selected
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={assignLoading}
                onClick={() => setIsUserAssignModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={assignLoading}
                onClick={handleSubmitUserAssignment}
                className="bg-purple-600 hover:bg-purple-700 text-white font-semibold"
              >
                {assignLoading ? 'Saving...' : 'Confirm Assignments'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* DELETE BRANCH CONFIRMATION MODAL                                          */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => !deleteLoading && setIsDeleteModalOpen(false)}
        title="Confirm Branch Deletion"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 bg-rose-50 border border-rose-200 rounded-xl">
            <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0 text-rose-600">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-rose-900">
                Are you sure you want to permanently delete this branch?
              </h4>
              <p className="text-xs text-rose-700 leading-relaxed">
                You are about to remove branch <strong className="font-semibold text-rose-950">"{branchToDelete?.name}"</strong> ({branchToDelete?.code}).
              </p>
            </div>
          </div>

          {deleteError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{deleteError}</span>
            </div>
          )}

          {branchToDelete && allUsers.filter(u => u.branch_id === branchToDelete.id).length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
              <div className="font-semibold flex items-center gap-1.5 text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Personnel Reassignment Notice</span>
              </div>
              <p className="text-amber-700">
                This branch currently has{' '}
                <strong>{allUsers.filter(u => u.branch_id === branchToDelete.id).length}</strong> assigned
                staff member(s). Deleting this branch will automatically reassign them to{' '}
                <strong>Main Headquarters (HQ-01)</strong>.
              </p>
            </div>
          )}

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 text-[11px] leading-relaxed">
            <p>
              <strong>Notice:</strong> This action will permanently remove this branch record from both local storage and the central Supabase database. This action cannot be undone.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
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
              variant="primary"
              disabled={deleteLoading}
              onClick={handleConfirmDelete}
              className="bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-1.5"
            >
              {deleteLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  Yes, Delete Branch
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
