import { createClient } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase/client';
import {
  UserProfile,
  UserRole,
  Branch,
  DEFAULT_ROLE_PERMISSIONS,
  normalizeUserRole,
  isOwnerOrSuperadmin,
} from '../types/auth';
import { generateUUID } from '../utils/uuid';
import { adminService } from './adminService';
import {
  BaseStore,
  loadCache,
  saveCache,
  safeFetch,
  safeInsert,
  safeUpdate,
} from './persistenceHelper';

const env = (import.meta as any).env || (typeof process !== 'undefined' ? process.env : {});
const supabaseUrl = env?.VITE_SUPABASE_URL || 'https://ubbzsyvsmlkzmuvwlyvr.supabase.co';
const supabasePublishableKey = env?.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_As1XRH5BvC3aACPfKywPnw_cPm0GCDj';

// Isolated auth client so admin session is never replaced when creating new users
const isolatedAuthClient = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    storageKey: 'sb-admin-isolated-provisioning-key',
    detectSessionInUrl: false,
  },
});

const DEFAULT_BRANCH: Branch = {
  id: 'e1dc073a-318a-4280-a318-2657c827fa68',
  name: 'Main Headquarters',
  code: 'HQ-01',
  city: 'Chennai',
  state: 'Tamil Nadu',
  is_active: true,
};

class UserManagementStore extends BaseStore {
  private users: UserProfile[] = [];
  private branches: Branch[] = [DEFAULT_BRANCH];
  private rolePermissions: Record<UserRole, string[]> = { ...DEFAULT_ROLE_PERMISSIONS };

  constructor() {
    super();
    this.users = loadCache<UserProfile[]>('erp_user_profiles', []);
    this.branches = loadCache<Branch[]>('erp_branches', [DEFAULT_BRANCH]);
    this.rolePermissions = loadCache<Record<UserRole, string[]>>(
      'erp_role_permissions_matrix',
      { ...DEFAULT_ROLE_PERMISSIONS }
    );

    if (typeof window !== 'undefined') {
      this.loadFromSupabase();
    }
  }

  public async loadFromSupabase(): Promise<void> {
    const [remoteProfiles, remoteBranches, remoteRolePerms] = await Promise.all([
      safeFetch<any>('profiles'),
      safeFetch<Branch>('branches'),
      safeFetch<{ role: string; permissions: string[] }>('role_permissions'),
    ]);

    let changed = false;

    if (remoteBranches && remoteBranches.length > 0) {
      this.branches = remoteBranches;
      saveCache('erp_branches', this.branches);
      changed = true;
    }

    if (remoteRolePerms && remoteRolePerms.length > 0) {
      const merged = { ...this.rolePermissions };
      remoteRolePerms.forEach(rp => {
        const normRole = normalizeUserRole(rp.role);
        if (normRole && Array.isArray(rp.permissions)) {
          merged[normRole] = rp.permissions;
        }
      });
      this.rolePermissions = merged;
      saveCache('erp_role_permissions_matrix', this.rolePermissions);
      changed = true;
    }

    if (remoteProfiles && remoteProfiles.length > 0) {
      this.users = remoteProfiles.map(p => {
        const branch = this.branches.find(b => b.id === p.branch_id);
        const normRole = normalizeUserRole(p.role);
        
        let permissions: string[] = [];
        if (Array.isArray(p.permissions) && p.permissions.length > 0) {
          permissions = p.permissions;
        } else {
          // Default based on configured role permissions matrix
          permissions = this.rolePermissions[normRole] || [];
        }

        return {
          id: p.id,
          user_id: p.user_id,
          branch_id: p.branch_id,
          branch_name: branch?.name || (p.branch_id ? 'Branch' : 'Main Headquarters'),
          branch_code: branch?.code || 'HQ-01',
          full_name: p.full_name || 'ERP User',
          email: p.email,
          phone: p.phone,
          role: normRole,
          is_active: p.is_active ?? true,
          permissions,
          created_at: p.created_at || new Date().toISOString(),
          updated_at: p.updated_at,
        };
      });
      saveCache('erp_user_profiles', this.users);
      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  // --- BRANCHES ---
  public getBranches(): Branch[] {
    const cached = loadCache<Branch[]>('erp_branches', this.branches);
    if (cached && cached.length > 0) {
      this.branches = cached;
    }
    return [...this.branches];
  }

  public async createBranch(data: Omit<Branch, 'id'>): Promise<Branch> {
    const newBranch: Branch = {
      ...data,
      id: generateUUID(),
    };
    this.branches.push(newBranch);
    saveCache('erp_branches', this.branches);
    this.notify();

    safeInsert('branches', newBranch);

    adminService.logAudit({
      entity_name: 'branches',
      entity_id: newBranch.id,
      action: 'INSERT',
      new_data: { name: newBranch.name, code: newBranch.code },
      performer_name: 'Owner / Superadmin',
    });

    return newBranch;
  }

  // --- ROLE PERMISSION MATRIX (PDF Section 9.2) ---
  public getRolePermissions(role: UserRole): string[] {
    const norm = normalizeUserRole(role);
    return [...(this.rolePermissions[norm] || DEFAULT_ROLE_PERMISSIONS[norm] || [])];
  }

  public getAllRolePermissions(): Record<UserRole, string[]> {
    return { ...this.rolePermissions };
  }

  public async saveRolePermissions(
    role: UserRole,
    permissions: string[],
    performerName: string = 'Owner / Superadmin'
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const normRole = normalizeUserRole(role);
      this.rolePermissions[normRole] = [...permissions];
      saveCache('erp_role_permissions_matrix', this.rolePermissions);
      this.notify();

      // Upsert to Supabase
      const { error } = await supabase
        .from('role_permissions')
        .upsert(
          {
            role: normRole,
            permissions,
            updated_at: new Date().toISOString(),
            updated_by: performerName,
          },
          { onConflict: 'role' }
        );

      if (error) {
        console.warn('[userService.saveRolePermissions] Remote warning:', error.message);
      }

      adminService.logAudit({
        entity_name: 'role_permissions',
        entity_id: normRole,
        action: 'UPDATE',
        new_data: { role: normRole, permission_count: permissions.length, permissions },
        performer_name: performerName,
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update role permissions' };
    }
  }

  public async resetRolePermissionsToDefault(
    role: UserRole,
    performerName: string = 'Owner / Superadmin'
  ): Promise<{ success: boolean }> {
    const normRole = normalizeUserRole(role);
    const defaults = DEFAULT_ROLE_PERMISSIONS[normRole] || [];
    return this.saveRolePermissions(normRole, defaults, performerName);
  }

  // --- USERS ---
  public getUsers(): UserProfile[] {
    return [...this.users];
  }

  public getUserById(id: string): UserProfile | undefined {
    return this.users.find(u => u.id === id || u.user_id === id);
  }

  public getUserByEmail(email: string): UserProfile | undefined {
    const normalized = email.trim().toLowerCase();
    return this.users.find(u => u.email.toLowerCase() === normalized);
  }

  /**
   * PDF Section 9.2: Only Owner / Superadmin can create user accounts
   */
  public async createUser(params: {
    full_name: string;
    email: string;
    phone?: string;
    role: UserRole;
    branch_id?: string;
    password?: string;
    permissions?: string[];
    currentPerformerName?: string;
  }): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
    try {
      const email = params.email.trim().toLowerCase();
      const existing = this.users.find(u => u.email.toLowerCase() === email);
      if (existing) {
        return { success: false, error: `An account with email ${email} already exists.` };
      }

      const assignedRole = normalizeUserRole(params.role);
      const dbRole = assignedRole === 'owner_superadmin' ? 'superadmin' : assignedRole;

      // Password: provided by Super Admin or generated secure random string
      const password = params.password && params.password.length >= 6 
        ? params.password 
        : `User@${Math.floor(100000 + Math.random() * 900000)}`;

      const branchId = params.branch_id || this.branches[0]?.id;
      const branch = this.branches.find(b => b.id === branchId);

      // Step 1: Register in Supabase Auth via isolated client
      let authUserId: string | null = null;
      try {
        const { data: authData, error: authError } = await isolatedAuthClient.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: params.full_name,
              role: dbRole,
              branch_id: branchId,
            },
          },
        });

        if (authData?.user?.id) {
          authUserId = authData.user.id;
        } else if (authError) {
          console.error('[userService.createUser] Supabase Auth signUp error:', authError.message);
          const msg = authError.message?.toLowerCase().includes('database error saving new user')
            ? 'Supabase Auth trigger error ("Database error saving new user"). Please run migration 20261130000016_fix_handle_new_user_trigger.sql in Supabase SQL Editor.'
            : authError.message;
          return { success: false, error: msg };
        }
      } catch (err: any) {
        console.error('[userService.createUser] Supabase Auth signUp network error:', err?.message);
        return { success: false, error: err?.message || 'Failed to register account with Supabase Auth.' };
      }

      if (!authUserId) {
        return { success: false, error: 'Failed to obtain authorized user ID from Supabase Auth.' };
      }

      const effectiveUserId = authUserId;
      let profileId = generateUUID();

      // Step 2: Calculate permissions (PDF Section 9.2: default-deny for workers unless configured)
      const roleDefaults = this.getRolePermissions(assignedRole);
      const assignedPerms = params.permissions !== undefined 
        ? params.permissions 
        : roleDefaults;

      // Step 3: Sync into Supabase profiles table (without overwriting primary key id if trigger created it)
      const { data: existingProf } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', effectiveUserId)
        .maybeSingle();

      if (existingProf?.id) {
        profileId = existingProf.id;
        const { error: dbError } = await supabase
          .from('profiles')
          .update({
            branch_id: branchId || null,
            full_name: params.full_name,
            email,
            phone: params.phone || null,
            role: dbRole,
            is_active: true,
            permissions: assignedPerms,
            updated_at: new Date().toISOString(),
          })
          .eq('id', profileId);
        if (dbError) {
          console.warn('[userService.createUser] Supabase profile update warning:', dbError.message);
        }
      } else {
        const { error: dbError } = await supabase.from('profiles').insert({
          id: profileId,
          user_id: effectiveUserId,
          branch_id: branchId || null,
          full_name: params.full_name,
          email,
          phone: params.phone || null,
          role: dbRole,
          is_active: true,
          permissions: assignedPerms,
        });
        if (dbError) {
          console.warn('[userService.createUser] Supabase profile insert warning:', dbError.message);
        }
      }

      const newProfile: UserProfile = {
        id: profileId,
        user_id: effectiveUserId,
        branch_id: branchId,
        branch_name: branch?.name || 'Main Headquarters',
        branch_code: branch?.code || 'HQ-01',
        full_name: params.full_name,
        email,
        phone: params.phone,
        role: assignedRole,
        is_active: true,
        permissions: assignedPerms,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      // Step 4: Local store update
      this.users.unshift(newProfile);
      saveCache('erp_user_profiles', this.users);
      this.notify();

      // Step 5: Immutable Audit Log
      adminService.logAudit({
        entity_name: 'profiles',
        entity_id: profileId,
        action: 'INSERT',
        new_data: {
          email,
          full_name: params.full_name,
          role: assignedRole,
          branch: branch?.name,
          auth_uid: authUserId,
          permissions_granted: assignedPerms.length,
        },
        performer_name: params.currentPerformerName || 'Owner / Superadmin',
      });

      return { success: true, user: newProfile };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to create user account' };
    }
  }

  /**
   * PDF Section 9.2: Only Owner / Superadmin can edit user information and assign roles
   */
  public async updateUser(
    profileId: string,
    updates: Partial<UserProfile>,
    currentPerformerName?: string
  ): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
    try {
      const index = this.users.findIndex(u => u.id === profileId || u.user_id === profileId);
      if (index === -1) {
        return { success: false, error: 'User profile not found.' };
      }

      const existing = this.users[index];

      // Security check: Prevent modifying the primary Owner / Superadmin root email
      if (existing.email === 'admin@billing.com') {
        if (updates.role && !isOwnerOrSuperadmin(updates.role)) {
          return { success: false, error: 'Cannot demote the primary Owner / Superadmin account.' };
        }
        if (updates.is_active === false) {
          return { success: false, error: 'Cannot deactivate the primary Owner / Superadmin account.' };
        }
      }

      const branch = updates.branch_id 
        ? this.branches.find(b => b.id === updates.branch_id) 
        : this.branches.find(b => b.id === existing.branch_id);

      const targetRole = updates.role ? normalizeUserRole(updates.role) : existing.role;

      const updatedUser: UserProfile = {
        ...existing,
        ...updates,
        role: targetRole,
        branch_name: branch?.name || existing.branch_name,
        branch_code: branch?.code || existing.branch_code,
        updated_at: new Date().toISOString(),
      };

      this.users[index] = updatedUser;
      saveCache('erp_user_profiles', this.users);
      this.notify();

      // Sync to Supabase
      const dbPayload: Record<string, any> = {
        updated_at: updatedUser.updated_at,
      };
      if (updates.full_name !== undefined) dbPayload.full_name = updates.full_name;
      if (updates.phone !== undefined) dbPayload.phone = updates.phone;
      if (updates.role !== undefined) {
        dbPayload.role = targetRole === 'owner_superadmin' ? 'superadmin' : targetRole;
      }
      if (updates.branch_id !== undefined) dbPayload.branch_id = updates.branch_id;
      if (updates.is_active !== undefined) dbPayload.is_active = updates.is_active;
      if (updates.permissions !== undefined) dbPayload.permissions = updates.permissions;

      await safeUpdate('profiles', existing.id, dbPayload);

      // Audit Log
      adminService.logAudit({
        entity_name: 'profiles',
        entity_id: existing.id,
        action: 'UPDATE',
        old_data: { role: existing.role, is_active: existing.is_active, branch: existing.branch_name },
        new_data: { role: updatedUser.role, is_active: updatedUser.is_active, branch: updatedUser.branch_name },
        performer_name: currentPerformerName || 'Owner / Superadmin',
      });

      return { success: true, user: updatedUser };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update user profile' };
    }
  }

  /**
   * PDF Section 9.2: Activate / Deactivate Users
   */
  public async toggleUserStatus(
    profileId: string,
    isActive: boolean,
    currentPerformerName?: string
  ): Promise<{ success: boolean; error?: string }> {
    const user = this.users.find(u => u.id === profileId || u.user_id === profileId);
    if (!user) return { success: false, error: 'User profile not found.' };

    if (user.email === 'admin@billing.com' && !isActive) {
      return { success: false, error: 'Cannot deactivate the root Owner / Superadmin account.' };
    }

    return this.updateUser(profileId, { is_active: isActive }, currentPerformerName);
  }

  /**
   * PDF Section 9.2: Permanently Delete User Profile (Owner / Superadmin Only)
   */
  public async deleteUser(
    profileId: string,
    currentPerformerName?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const user = this.users.find(u => u.id === profileId || u.user_id === profileId);
      if (!user) {
        return { success: false, error: 'User profile not found.' };
      }

      if (user.email.toLowerCase() === 'admin@billing.com') {
        return { success: false, error: 'Cannot delete the primary Owner / Superadmin account.' };
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (
        session?.user &&
        (session.user.id === user.user_id ||
          session.user.email?.toLowerCase() === user.email.toLowerCase())
      ) {
        return { success: false, error: 'You cannot delete your own currently signed-in account.' };
      }

      // Delete from both Supabase profiles & auth.users via RPC (with profiles fallback)
      const targetUid = user.user_id || user.id;
      const { error: rpcError } = await supabase.rpc('admin_delete_user', {
        target_user_id: targetUid,
      });

      if (rpcError) {
        // Fallback to direct profiles deletion if RPC isn't available yet
        const { error: dbError } = await supabase
          .from('profiles')
          .delete()
          .eq('id', user.id);

        if (dbError) {
          console.error('[userService.deleteUser] Supabase delete error:', dbError.message);
          return { success: false, error: dbError.message };
        }
      }

      // Remove from local store & cache
      this.users = this.users.filter(u => u.id !== user.id);
      saveCache('erp_user_profiles', this.users);
      this.notify();

      // Immutable Audit Log
      adminService.logAudit({
        entity_name: 'profiles',
        entity_id: user.id,
        action: 'DELETE',
        old_data: {
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          branch: user.branch_name,
        },
        performer_name: currentPerformerName || 'Owner / Superadmin',
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to delete user profile' };
    }
  }

  /**
   * PDF Section 9.2: Password Reset via Secure Process
   */
  public async sendPasswordReset(
    email: string,
    currentPerformerName?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const redirectUrl = typeof window !== 'undefined' 
        ? `${window.location.origin}/login`
        : 'http://localhost:5173/login';

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectUrl,
      });

      if (error) {
        const isRateLimit = error.message?.toLowerCase().includes('rate limit') || 
                            error.message?.toLowerCase().includes('security purposes') ||
                            (error as any).status === 429;
        const errorMsg = isRateLimit
          ? (error.message || 'Supabase email rate limit exceeded. Supabase restricts reset emails to once per 60 seconds.')
          : error.message;

        return { success: false, error: errorMsg };
      }

      adminService.logAudit({
        entity_name: 'auth.users',
        entity_id: email,
        action: 'APPROVAL',
        new_data: { event: 'PASSWORD_RESET_DISPATCHED', email },
        performer_name: currentPerformerName || 'Owner / Superadmin',
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to dispatch password reset' };
    }
  }

  /**
   * PDF Section 9.2: Direct Password Update by Superadmin
   */
  public async setDirectPassword(
    profileId: string,
    newPassword: string,
    currentPerformerName?: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!newPassword || newPassword.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters long.' };
    }

    const index = this.users.findIndex(u => u.id === profileId || u.user_id === profileId);
    if (index === -1) {
      return { success: false, error: 'User profile not found.' };
    }

    const targetUser = this.users[index];

    // Check if target user is current active authenticated user
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user && (session.user.id === targetUser.user_id || session.user.email === targetUser.email)) {
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) {
        return { success: false, error: updateErr.message };
      }
    } else {
      // Dispatches password recovery link to target user's email
      const resetRes = await this.sendPasswordReset(targetUser.email, currentPerformerName);
      if (!resetRes.success) {
        return resetRes;
      }
    }

    adminService.logAudit({
      entity_name: 'auth.users',
      entity_id: targetUser.email,
      action: 'UPDATE',
      new_data: { event: 'PASSWORD_RESET_DISPATCHED', email: targetUser.email },
      performer_name: currentPerformerName || 'Owner / Superadmin',
    });

    return { success: true };
  }

  /**
   * PDF Section 9.2: View User Activity History
   */
  public getUserActivityHistory(userEmail: string, userName: string): any[] {
    const allLogs = adminService.getAuditLogs();
    return allLogs.filter(
      l =>
        l.performer_name.toLowerCase() === userName.toLowerCase() ||
        (l.new_data && JSON.stringify(l.new_data).toLowerCase().includes(userEmail.toLowerCase())) ||
        (l.old_data && JSON.stringify(l.old_data).toLowerCase().includes(userEmail.toLowerCase()))
    );
  }
}

export const userService = new UserManagementStore();
