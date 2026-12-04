import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase/client';
import { UserRole, UserProfile, AuthState, normalizeUserRole, isOwnerOrSuperadmin } from '../types/auth';
import { branchService } from '../services/branchService';

interface AuthContextType extends AuthState {
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  switchBranch: (branchId: string) => void;
  refreshProfile: () => Promise<void>;
}

const DEFAULT_PROFILE: UserProfile = {
  id: 'usr-default-001',
  user_id: '83ff4390-4a8f-4cdf-9cbb-38fcd1fccd9c',
  branch_id: 'e1dc073a-318a-4280-a318-2657c827fa68',
  branch_name: 'Main Headquarters (HQ-01)',
  branch_code: 'HQ-01',
  full_name: 'Super Administrator',
  email: 'admin@billing.com',
  role: 'owner_superadmin',
  is_active: true,
  created_at: new Date().toISOString(),
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedBranchId, setSelectedBranchId] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem('erp_active_branch_id') || undefined;
    } catch {
      return undefined;
    }
  });
  const [, setBranchTick] = useState(0);

  useEffect(() => {
    return branchService.subscribe(() => {
      setBranchTick(t => t + 1);
    });
  }, []);

  // Fetch or construct profile
  const fetchProfile = async (userId: string, userEmail?: string, userMeta?: any) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*, branches(name, code)')
        .eq('user_id', userId)
        .maybeSingle();

      if (data && !error) {
        const branchInfo = data.branches as any;
        const normRole = normalizeUserRole(data.role);
        const resolved: UserProfile = {
          id: data.id,
          user_id: data.user_id,
          branch_id: data.branch_id,
          branch_name: branchInfo?.name || 'Main Headquarters (HQ-01)',
          branch_code: branchInfo?.code || 'HQ-01',
          full_name: data.full_name || 'System User',
          email: data.email || userEmail || '',
          phone: data.phone,
          role: normRole,
          is_active: data.is_active ?? true,
          avatar_url: data.avatar_url,
          permissions: data.permissions || [],
          created_at: data.created_at,
          updated_at: data.updated_at,
        };
        setProfile(resolved);
        return;
      }

      if (!error && !data && userEmail?.toLowerCase() !== 'admin@billing.com') {
        await supabase.auth.signOut().catch(() => {});
        setUser(null);
        setProfile(null);
        return;
      }
    } catch {
      // Graceful fallback to metadata / defaults if table not yet seeded
    }

    // Fallback: derive from user metadata or admin email
    const fallbackRole: UserRole = normalizeUserRole(
      (userMeta?.role as UserRole) || 
      (userEmail?.includes('admin') ? 'owner_superadmin' : 'manager')
    );

    setProfile({
      ...DEFAULT_PROFILE,
      user_id: userId,
      email: userEmail || DEFAULT_PROFILE.email,
      full_name: userMeta?.full_name || (isOwnerOrSuperadmin(fallbackRole) ? 'Super Administrator' : 'Branch Staff'),
      role: fallbackRole,
    });
  };

  useEffect(() => {
    // 1. Initial Session Check directly from Supabase Auth
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        fetchProfile(session.user.id, session.user.email, session.user.user_metadata).finally(() => {
          setIsLoading(false);
        });
      } else {
        setUser(null);
        setProfile(null);
        setIsLoading(false);
      }
    }).catch(() => {
      setUser(null);
      setProfile(null);
      setIsLoading(false);
    });

    // 2. Real-time Supabase Auth State Listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
        fetchProfile(session.user.id, session.user.email, session.user.user_metadata);
      } else {
        setUser(null);
        setProfile(null);
      }
      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    setIsLoading(true);
    const normalizedEmail = email.trim().toLowerCase();

    // Authenticate exclusively via Supabase Auth (no demo password or local bypasses)
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) {
      console.warn('[AuthContext.signIn] Supabase Auth rejected login:', error.message);
      setIsLoading(false);
      return { error };
    }

    if (data.user) {
      // Enforce active account status from Supabase profiles table
      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('is_active')
        .eq('user_id', data.user.id)
        .maybeSingle();

      if (!profErr && !prof && normalizedEmail !== 'admin@billing.com') {
        await supabase.auth.signOut().catch(() => {});
        setUser(null);
        setProfile(null);
        setIsLoading(false);
        return {
          error: new Error('Account Removed: This user profile has been deleted by the Owner / Superadmin.')
        };
      }

      if (!profErr && prof && prof.is_active === false) {
        await supabase.auth.signOut().catch(() => {});
        setUser(null);
        setProfile(null);
        setIsLoading(false);
        return { 
          error: new Error('Account Deactivated: This user account has been disabled by the Owner / Superadmin.') 
        };
      }

      setUser(data.user);
      await fetchProfile(data.user.id, data.user.email, data.user.user_metadata);
    }

    setIsLoading(false);
    return { error: null };
  };

  const signOut = async () => {
    setIsLoading(true);
    await supabase.auth.signOut().catch(() => {});
    setUser(null);
    setProfile(null);
    setIsLoading(false);
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id, user.email, user.user_metadata);
    }
  };

  const currentRole: UserRole = profile?.role ? normalizeUserRole(profile.role) : 'owner_superadmin';
  const isSuperAdmin = isOwnerOrSuperadmin(currentRole);

  const switchBranch = (targetBranchId: string) => {
    if (!isSuperAdmin) {
      console.warn('Branch switching is restricted exclusively to Owner / Superadmin.');
      return;
    }

    if (targetBranchId === 'ALL') {
      setSelectedBranchId('ALL');
      try {
        localStorage.setItem('erp_active_branch_id', 'ALL');
      } catch {}
      return;
    }

    const branch = branchService.getBranchById(targetBranchId);
    if (branch) {
      setSelectedBranchId(branch.id);
      try {
        localStorage.setItem('erp_active_branch_id', branch.id);
      } catch {}
    }
  };

  // Compute effective active branch
  let effectiveBranchId = profile?.branch_id;
  let effectiveBranchName = profile?.branch_name || 'Main Headquarters (HQ-01)';

  if (isSuperAdmin && selectedBranchId) {
    if (selectedBranchId === 'ALL') {
      effectiveBranchId = 'ALL';
      effectiveBranchName = 'All Branches (Consolidated)';
    } else {
      const b = branchService.getBranchById(selectedBranchId);
      if (b) {
        effectiveBranchId = b.id;
        effectiveBranchName = `${b.name} (${b.code})`;
      }
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role: currentRole,
        branchId: effectiveBranchId,
        branchName: effectiveBranchName,
        selectedBranchId,
        selectedBranchName: effectiveBranchName,
        isLoading,
        isAuthenticated: !!user && !!profile && profile.is_active !== false,
        signIn,
        signOut,
        switchBranch,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
