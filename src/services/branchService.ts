import { Branch, UserProfile } from '../types/auth';
import { generateUUID } from '../utils/uuid';
import { safeFetch, safeInsert, safeUpdate, safeDelete, loadCache, saveCache, BaseStore } from './persistenceHelper';
import { adminService } from './adminService';
import { userService } from './userService';
import { supabase } from '../lib/supabase/client';

export const MAIN_HQ_BRANCH: Branch = {
  id: 'e1dc073a-318a-4280-a318-2657c827fa68',
  name: 'Main Headquarters',
  code: 'HQ-01',
  address: 'Commercial Tower, Sector 4, Guindy',
  city: 'Chennai',
  state: 'Tamil Nadu',
  pincode: '600032',
  phone: '+91 44 2250 8890',
  email: 'hq@universal-erp.com',
  gstin: '33AABCU9876C1Z5',
  is_active: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

export const INITIAL_BRANCHES: Branch[] = [MAIN_HQ_BRANCH];

export const isMockBranch = (b: Partial<Branch> | null | undefined): boolean => {
  if (!b) return false;
  const code = (b.code || '').trim().toUpperCase();
  const name = (b.name || '').trim().toLowerCase();
  const id = b.id || '';
  const gstin = (b.gstin || '').trim().toUpperCase();
  return (
    code === 'BR-NGL' ||
    id === 'b2e04910-5301-49e0-82d2-8b631d871234' ||
    name.includes('regional branch') ||
    gstin === '33AABCN4321D1Z8'
  );
};

class BranchManagementStore extends BaseStore {
  private branches: Branch[] = INITIAL_BRANCHES;

  constructor() {
    super();
    const cached = loadCache<Branch[]>('erp_branches', INITIAL_BRANCHES);
    // Purge mock Nagercoil branch from local cache
    const cleaned = cached.filter(b => !isMockBranch(b));
    // Ensure Main HQ is retained
    const hasHq = cleaned.some(b => b.code === 'HQ-01' || b.id === MAIN_HQ_BRANCH.id);
    this.branches = hasHq ? cleaned : [MAIN_HQ_BRANCH, ...cleaned];
    saveCache('erp_branches', this.branches);
    this.loadFromSupabase();
  }

  public async loadFromSupabase(): Promise<void> {
    try {
      const remote = await safeFetch<Branch>('branches');
      if (remote && remote.length > 0) {
        // Automatically purge any mock branch from Supabase remote database
        const mockBranches = remote.filter(isMockBranch);
        for (const mb of mockBranches) {
          if (mb.id) {
            safeDelete('branches', mb.id).catch(() => {});
          }
        }

        // Filter out mock branch from remote if present
        const cleanedRemote = remote.filter(b => !isMockBranch(b));
        const hasHq = cleanedRemote.some(b => b.code === 'HQ-01' || b.id === MAIN_HQ_BRANCH.id);
        const merged = hasHq ? cleanedRemote : [MAIN_HQ_BRANCH, ...cleanedRemote];
        
        this.branches = merged.sort((a, b) => {
          if (a.code === 'HQ-01') return -1;
          if (b.code === 'HQ-01') return 1;
          return a.name.localeCompare(b.name);
        });
        saveCache('erp_branches', this.branches);
        this.notify();
      }
    } catch (e) {
      console.warn('[BranchService] Remote fetch failed, using cached store:', e);
    }
  }

  public getCurrentBranchId(): string | undefined {
    try {
      const rawSession = localStorage.getItem('erp_active_session');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        const userRole = parsed.profile?.role;
        const isSuperAdmin = userRole === 'owner_superadmin' || userRole === 'superadmin' || userRole === 'owner';
        
        // Non-superadmin roles (e.g. manager) are strictly restricted to their assigned branch
        if (!isSuperAdmin && parsed.profile?.branch_id) {
          return parsed.profile.branch_id;
        }

        // For Superadmin, honor active branch selector or fallback
        const selectedBranch = localStorage.getItem('erp_active_branch_id');
        if (selectedBranch && selectedBranch !== 'ALL') {
          return selectedBranch;
        }

        return parsed.profile?.branch_id || MAIN_HQ_BRANCH.id;
      }
    } catch {}
    return MAIN_HQ_BRANCH.id;
  }

  public getBranches(): Branch[] {
    return this.branches.filter(b => !isMockBranch(b));
  }

  public getActiveBranches(): Branch[] {
    return this.branches.filter(b => b.is_active && !isMockBranch(b));
  }

  public getBranchById(id: string): Branch | undefined {
    const found = this.branches.find(b => b.id === id);
    return isMockBranch(found) ? undefined : found;
  }

  public getBranchByCode(code: string): Branch | undefined {
    const found = this.branches.find(b => b.code.toUpperCase() === code.trim().toUpperCase());
    return isMockBranch(found) ? undefined : found;
  }

  public isCodeUnique(code: string, excludeId?: string): boolean {
    const formatted = code.trim().toUpperCase();
    return !this.branches.some(b => b.code.toUpperCase() === formatted && b.id !== excludeId);
  }

  public async createBranch(
    data: {
      name: string;
      code: string;
      address?: string;
      city?: string;
      state?: string;
      pincode?: string;
      phone?: string;
      email?: string;
      gstin?: string;
      is_active?: boolean;
    },
    performerName: string = 'Owner / Superadmin'
  ): Promise<{ success: boolean; branch?: Branch; error?: string }> {
    const trimmedCode = data.code.trim().toUpperCase();
    const trimmedName = data.name.trim();

    if (!trimmedName) {
      return { success: false, error: 'Branch Name is required.' };
    }
    if (!trimmedCode) {
      return { success: false, error: 'Branch Code is required.' };
    }

    if (!this.isCodeUnique(trimmedCode)) {
      return { 
        success: false, 
        error: `Branch Code "${trimmedCode}" is already in use. Each branch must possess a globally unique identifier.` 
      };
    }

    // Verify in Supabase directly to prevent race conditions
    try {
      const { data: existingRemote } = await supabase
        .from('branches')
        .select('id, code')
        .eq('code', trimmedCode)
        .maybeSingle();

      if (existingRemote) {
        return { 
          success: false, 
          error: `Branch Code "${trimmedCode}" already exists in the central ERP database.` 
        };
      }
    } catch {
      // safe fallback if offline or table check fails
    }

    const newBranch: Branch = {
      id: generateUUID(),
      name: trimmedName,
      code: trimmedCode,
      address: data.address?.trim() || '',
      city: data.city?.trim() || '',
      state: data.state?.trim() || '',
      pincode: data.pincode?.trim() || '',
      phone: data.phone?.trim() || '',
      email: data.email?.trim() || '',
      gstin: data.gstin?.trim()?.toUpperCase() || '',
      is_active: data.is_active ?? true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Update in memory and local storage
    this.branches.push(newBranch);
    saveCache('erp_branches', this.branches);
    this.notify();

    // Persist to Supabase
    await safeInsert('branches', newBranch);

    // Write audit log
    adminService.logAudit({
      entity_name: 'branches',
      entity_id: newBranch.id,
      action: 'INSERT',
      new_data: {
        name: newBranch.name,
        code: newBranch.code,
        city: newBranch.city,
        state: newBranch.state,
        is_active: newBranch.is_active,
      },
      performer_name: performerName,
    });

    return { success: true, branch: newBranch };
  }

  public async updateBranch(
    id: string,
    updates: Partial<Omit<Branch, 'id' | 'created_at'>>,
    performerName: string = 'Owner / Superadmin'
  ): Promise<{ success: boolean; branch?: Branch; error?: string }> {
    const index = this.branches.findIndex(b => b.id === id);
    if (index === -1) {
      return { success: false, error: 'Branch record not found.' };
    }

    const current = this.branches[index];

    // Protect Headquarters code
    if (current.code === 'HQ-01' && updates.code && updates.code.toUpperCase() !== 'HQ-01') {
      return { success: false, error: 'Main Headquarters (HQ-01) identifier code is protected and cannot be renamed.' };
    }

    // Protect Headquarters active status
    if (current.code === 'HQ-01' && updates.is_active === false) {
      return { success: false, error: 'Main Headquarters must remain active as the primary operating branch.' };
    }

    // Check code uniqueness if code is updated
    if (updates.code) {
      const trimmedCode = updates.code.trim().toUpperCase();
      if (!this.isCodeUnique(trimmedCode, id)) {
        return { 
          success: false, 
          error: `Branch Code "${trimmedCode}" is already in use by another branch.` 
        };
      }
      updates.code = trimmedCode;
    }

    if (updates.name !== undefined) {
      updates.name = updates.name.trim();
      if (!updates.name) {
        return { success: false, error: 'Branch Name cannot be empty.' };
      }
    }

    const updatedBranch: Branch = {
      ...current,
      ...updates,
      updated_at: new Date().toISOString(),
    };

    this.branches[index] = updatedBranch;
    saveCache('erp_branches', this.branches);
    this.notify();

    // Persist to Supabase
    await safeUpdate('branches', id, updatedBranch);

    // Write audit log
    adminService.logAudit({
      entity_name: 'branches',
      entity_id: id,
      action: 'UPDATE',
      old_data: {
        name: current.name,
        code: current.code,
        is_active: current.is_active,
      },
      new_data: {
        name: updatedBranch.name,
        code: updatedBranch.code,
        is_active: updatedBranch.is_active,
      },
      performer_name: performerName,
    });

    return { success: true, branch: updatedBranch };
  }

  public async toggleBranchStatus(
    id: string,
    isActive: boolean,
    performerName: string = 'Owner / Superadmin'
  ): Promise<{ success: boolean; error?: string }> {
    return this.updateBranch(id, { is_active: isActive }, performerName);
  }

  public getBranchUsers(branchId: string): UserProfile[] {
    const allUsers = userService.getUsers();
    return allUsers.filter(u => u.branch_id === branchId);
  }

  public async assignUsersToBranch(
    branchId: string,
    userIds: string[],
    performerName: string = 'Owner / Superadmin'
  ): Promise<{ success: boolean; count: number; error?: string }> {
    const targetBranch = this.getBranchById(branchId);
    if (!targetBranch) {
      return { success: false, count: 0, error: 'Target branch does not exist.' };
    }

    let updatedCount = 0;
    for (const uid of userIds) {
      const res = await userService.updateUser(
        uid,
        { branch_id: branchId },
        performerName
      );
      if (res.success) updatedCount++;
    }

    adminService.logAudit({
      entity_name: 'branches',
      entity_id: branchId,
      action: 'UPDATE',
      new_data: {
        action: 'ASSIGN_USERS',
        branch_name: targetBranch.name,
        assigned_user_count: updatedCount,
      },
      performer_name: performerName,
    });

    this.notify();
    return { success: true, count: updatedCount };
  }

  public async deleteBranch(
    id: string,
    performerName: string = 'Owner / Superadmin'
  ): Promise<{ success: boolean; error?: string }> {
    const branch = this.branches.find(b => b.id === id);
    if (!branch) {
      return { success: false, error: 'Branch record not found.' };
    }

    // Protect Main Headquarters
    if (branch.code === 'HQ-01' || branch.id === MAIN_HQ_BRANCH.id) {
      return { success: false, error: 'Main Headquarters (HQ-01) is protected and cannot be deleted.' };
    }

    // Ensure at least one branch remains in system
    if (this.branches.length <= 1) {
      return { success: false, error: 'At least one operating branch must remain in the ERP system.' };
    }

    // Reset active branch in localStorage if currently pointing to this branch
    try {
      const activeBranchId = localStorage.getItem('erp_active_branch_id');
      if (activeBranchId === id) {
        localStorage.setItem('erp_active_branch_id', 'ALL');
      }
    } catch {}

    // Reassign any users belonging to this branch to Main Headquarters
    try {
      const branchUsers = userService.getUsers().filter(u => u.branch_id === id);
      for (const u of branchUsers) {
        await userService.updateUser(
          u.id,
          { branch_id: MAIN_HQ_BRANCH.id },
          performerName
        );
      }
    } catch (e) {
      console.warn('[BranchService] Failed to reassign some users to HQ:', e);
    }

    // Remove from in-memory array
    this.branches = this.branches.filter(b => b.id !== id);
    saveCache('erp_branches', this.branches);
    this.notify();

    // Persist deletion to Supabase
    await safeDelete('branches', id);

    // Write audit log
    adminService.logAudit({
      entity_name: 'branches',
      entity_id: id,
      action: 'DELETE',
      old_data: {
        name: branch.name,
        code: branch.code,
        city: branch.city,
        state: branch.state,
      },
      performer_name: performerName,
    });

    return { success: true };
  }
}

export const branchService = new BranchManagementStore();
