import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Lock,
  Eye,
  Sliders,
  RotateCcw,
  Save,
  Info,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { userService } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import {
  UserRole,
  PDF_ROLES,
  PDF_PERMISSION_CATEGORIES,
  ROLE_METADATA,
  PermissionCategoryDefinition,
  PermissionState,
  getCategoryPermissionState,
  DEFAULT_ROLE_PERMISSIONS,
  PermissionKey,
  isOwnerOrSuperadmin
} from '../../types/auth';

export const PermissionMatrixTab: React.FC = () => {
  const { profile: currentAdminProfile, role: currentRole } = useAuth();
  const isSuperAdmin = isOwnerOrSuperadmin(currentRole);

  const [rolePermissions, setRolePermissions] = useState<Record<UserRole, string[]>>(() =>
    userService.getAllRolePermissions()
  );
  const [selectedRole, setSelectedRole] = useState<UserRole>('manager');
  const [editingPermissions, setEditingPermissions] = useState<string[]>([]);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Subscribe to updates
  useEffect(() => {
    const unsub = userService.subscribe(() => {
      setRolePermissions(userService.getAllRolePermissions());
    });
    return unsub;
  }, []);

  const openRoleEditor = (role: UserRole) => {
    setSelectedRole(role);
    setEditingPermissions(userService.getRolePermissions(role));
    setIsEditModalOpen(true);
    setSaveSuccess(false);
    setSaveError(null);
  };

  const toggleSinglePermission = (key: PermissionKey) => {
    setEditingPermissions(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const applyCategoryPreset = (category: PermissionCategoryDefinition, preset: 'FULL' | 'VIEW_ONLY' | 'CLEAR') => {
    const catKeys = category.permissions.map(p => p.key);
    setEditingPermissions(prev => {
      const remaining = prev.filter(k => !catKeys.includes(k as any));
      if (preset === 'CLEAR') {
        return remaining;
      }
      if (preset === 'VIEW_ONLY') {
        const viewKeys = category.permissions
          .filter(p => !p.isApprovalOrWrite)
          .map(p => p.key);
        return [...remaining, ...viewKeys];
      }
      if (preset === 'FULL') {
        return [...remaining, ...catKeys];
      }
      return prev;
    });
  };

  const handleSavePermissions = async () => {
    if (!isSuperAdmin) {
      alert('Only Owner / Superadmin is authorized to modify role permissions.');
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    try {
      const res = await userService.saveRolePermissions(
        selectedRole,
        editingPermissions,
        currentAdminProfile?.full_name || 'Owner / Superadmin'
      );
      if (res.success) {
        setSaveSuccess(true);
        setTimeout(() => {
          setSaveSuccess(false);
          setIsEditModalOpen(false);
        }, 1200);
      } else {
        setSaveError(res.error || 'Failed to persist permissions.');
      }
    } catch (err: any) {
      setSaveError(err.message || 'An unexpected error occurred.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!window.confirm(`Reset permissions for "${ROLE_METADATA[selectedRole].label}" to PDF Section 9.2 recommended defaults?`)) {
      return;
    }
    const defaults = DEFAULT_ROLE_PERMISSIONS[selectedRole] || [];
    setEditingPermissions([...defaults]);
  };

  const getStateBadge = (state: PermissionState) => {
    switch (state) {
      case 'full_access':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Full Access
          </span>
        );
      case 'view_only':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-100 text-sky-800 border border-sky-300">
            <Eye className="w-3 h-3 text-sky-600" />
            View Only
          </span>
        );
      case 'restricted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-300">
            <Sliders className="w-3 h-3 text-amber-600" />
            Restricted
          </span>
        );
      case 'no_access':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
            <Lock className="w-3 h-3 text-slate-400" />
            No Access
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <Card className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-0 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded bg-brand-500/20 text-brand-300 border border-brand-500/30 font-mono text-xs uppercase tracking-wider font-bold">
                PDF Section 9.2
              </span>
              <span className="text-xs text-slate-300">Configurable Enterprise Access Matrix</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-brand-400" />
              Role-Based Access Control (RBAC) & Permission Matrix
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-3xl">
              Configurable permission matrix across all 9 categories (A–I) defined in the Master Specification. Owner / Superadmin holds exclusive authority to configure default capability tiers per role and individual user profiles.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="p-2.5 bg-white/10 rounded-xl border border-white/15 text-xs text-slate-200 flex items-center gap-2">
              <Info className="w-4 h-4 text-brand-300" />
              <span>Default-Deny Enforced for New Operatives</span>
            </div>
          </div>
        </div>

        {/* Legend of Permission States */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-4 text-xs">
          <span className="text-slate-400 font-medium">Permission States (PDF 9.2):</span>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-slate-200 font-semibold">Full Access</span>
            <span className="text-slate-400 text-[11px]">(All view, write & approval controls)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
            <span className="text-slate-200 font-semibold">View Only</span>
            <span className="text-slate-400 text-[11px]">(Read registers without write/approval)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span className="text-slate-200 font-semibold">Restricted</span>
            <span className="text-slate-400 text-[11px]">(Selective actions within authorized limits)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
            <span className="text-slate-200 font-semibold">No Access</span>
            <span className="text-slate-400 text-[11px]">(Strictly blocked by database RLS)</span>
          </div>
        </div>
      </Card>

      {/* Main Matrix Table */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-slate-600" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Enterprise Role Matrix across Categories A – I
            </span>
          </div>
          <span className="text-xs text-slate-500">
            Click on any role row or button to configure granular permissions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-semibold">
                <th className="py-3 px-4 w-60 sticky left-0 bg-slate-100 z-10 border-r border-slate-200">
                  Role (Section 9.2)
                </th>
                {PDF_PERMISSION_CATEGORIES.map(cat => (
                  <th key={cat.key} className="py-3 px-3 text-center min-w-[140px] border-r border-slate-200 last:border-r-0">
                    <div className="font-bold text-slate-900">{cat.code}. {cat.title}</div>
                    <div className="text-[10px] text-slate-500 font-normal">
                      {cat.permissions.length} Controls
                    </div>
                  </th>
                ))}
                <th className="py-3 px-4 text-center w-28 bg-slate-100 sticky right-0 z-10 border-l border-slate-200">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {PDF_ROLES.map(role => {
                const meta = ROLE_METADATA[role];
                const activePerms = rolePermissions[role] || [];
                const isSuper = role === 'owner_superadmin';

                return (
                  <tr
                    key={role}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    onClick={() => openRoleEditor(role)}
                  >
                    {/* Role Header Column */}
                    <td className="py-3.5 px-4 sticky left-0 bg-white group-hover:bg-slate-50 z-10 border-r border-slate-200">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-xs border ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                        {isSuper && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 font-bold">
                            Root
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                        {meta.description}
                      </div>
                    </td>

                    {/* Category State Columns A to I */}
                    {PDF_PERMISSION_CATEGORIES.map(cat => {
                      const state = isSuper ? 'full_access' : getCategoryPermissionState(cat, activePerms);
                      return (
                        <td
                          key={cat.key}
                          className="py-3 px-2 text-center border-r border-slate-200 last:border-r-0"
                        >
                          {getStateBadge(state)}
                        </td>
                      );
                    })}

                    {/* Action Button */}
                    <td className="py-3 px-3 text-center sticky right-0 bg-white group-hover:bg-slate-50 z-10 border-l border-slate-200">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!isSuperAdmin}
                        onClick={e => {
                          e.stopPropagation();
                          openRoleEditor(role);
                        }}
                        className="text-xs py-1 px-2.5 h-auto text-indigo-700 hover:bg-indigo-50 border-indigo-200"
                      >
                        <Sliders className="w-3 h-3 mr-1" />
                        Configure
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Role Permission Configurator Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Configure Role Permissions: ${ROLE_METADATA[selectedRole]?.label || ''}`}
        maxWidth="2xl"
      >
        <div className="space-y-6">
          {/* Top Banner */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <span>Enterprise Role:</span>
                <span className={`px-2 py-0.5 rounded text-xs border ${ROLE_METADATA[selectedRole]?.badgeClass}`}>
                  {ROLE_METADATA[selectedRole]?.label}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                {ROLE_METADATA[selectedRole]?.description}
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleResetDefaults}
              className="text-xs text-slate-600 hover:text-slate-900"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Reset Defaults
            </Button>
          </div>

          {selectedRole === 'owner_superadmin' && (
            <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs text-purple-900 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
              <span>
                <strong>Owner / Superadmin</strong> is the supreme authority in the ERP. Per PDF Section 9.2, this role holds unrestricted full access across all 9 categories and cannot be restricted.
              </span>
            </div>
          )}

          {/* Grouped Category Checkboxes (A through I) */}
          <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
            {PDF_PERMISSION_CATEGORIES.map(category => {
              const state = selectedRole === 'owner_superadmin'
                ? 'full_access'
                : getCategoryPermissionState(category, editingPermissions);

              return (
                <div
                  key={category.key}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs"
                >
                  {/* Category Header */}
                  <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center border border-indigo-200">
                        {category.code}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                          <span>{category.title}</span>
                          {getStateBadge(state)}
                        </div>
                        <div className="text-[11px] text-slate-500">{category.description}</div>
                      </div>
                    </div>

                    {selectedRole !== 'owner_superadmin' && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => applyCategoryPreset(category, 'FULL')}
                          className="text-[11px] h-7 px-2 text-emerald-700 hover:bg-emerald-50"
                        >
                          Full
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => applyCategoryPreset(category, 'VIEW_ONLY')}
                          className="text-[11px] h-7 px-2 text-sky-700 hover:bg-sky-50"
                        >
                          View Only
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => applyCategoryPreset(category, 'CLEAR')}
                          className="text-[11px] h-7 px-2 text-slate-500 hover:bg-slate-100"
                        >
                          Clear
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Individual Checkboxes */}
                  <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-2 bg-white">
                    {category.permissions.map(perm => {
                      const isChecked = selectedRole === 'owner_superadmin' || editingPermissions.includes(perm.key);
                      const isLocked = selectedRole === 'owner_superadmin';

                      return (
                        <label
                          key={perm.key}
                          className={`flex items-start gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-indigo-50/40 border-indigo-200 text-slate-900'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          } ${isLocked ? 'cursor-not-allowed opacity-90' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={isLocked}
                            onChange={() => toggleSinglePermission(perm.key)}
                            className="mt-0.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500/20"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold flex items-center gap-1.5">
                              <span>{perm.label}</span>
                              {perm.isApprovalOrWrite && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-medium">
                                  Action
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                              {perm.description}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Feedback messages */}
          {saveSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Role permissions updated and saved to Supabase successfully!</span>
            </div>
          )}

          {saveError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Footer Controls */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Total active controls: <strong>{editingPermissions.length}</strong> of 31
            </span>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditModalOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSavePermissions}
                disabled={isSaving || selectedRole === 'owner_superadmin'}
              >
                {isSaving ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-1.5" />
                    Persisting to Supabase...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5 mr-1.5" />
                    Save Role Permissions
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};
