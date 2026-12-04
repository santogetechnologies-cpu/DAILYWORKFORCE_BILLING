import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Building2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole, isOwnerOrSuperadmin, normalizeUserRole } from '../../types/auth';
import { Button } from '../ui/Button';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { isAuthenticated, isLoading, role, profile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-navy-900 flex flex-col items-center justify-center text-white">
        <div className="w-12 h-12 rounded-2xl bg-brand-600 flex items-center justify-center mb-4 shadow-lg animate-pulse">
          <Building2 className="w-6 h-6 text-white" />
        </div>
        <div className="flex items-center gap-3">
          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Verifying Supabase Security Context...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Deactivated Account Guard
  if (profile && profile.is_active === false) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white border border-rose-200 rounded-2xl shadow-sm text-center">
        <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 mb-1">
          Account Deactivated
        </h2>
        <p className="text-xs text-slate-600 mb-6">
          Your account has been deactivated by the Super Administrator. Please contact enterprise management for reinstatement.
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate('/login')}>
          Return to Sign In
        </Button>
      </div>
    );
  }

  // Owner / Superadmin has unrestricted access across all modules (PDF 9.2)
  const normRole = normalizeUserRole(role);
  const hasAccess = 
    !allowedRoles || 
    allowedRoles.length === 0 || 
    isOwnerOrSuperadmin(role) ||
    isOwnerOrSuperadmin(normRole) ||
    allowedRoles.includes(role) ||
    allowedRoles.includes(normRole);

  if (!hasAccess) {
    return (
      <div className="max-w-2xl mx-auto my-16 p-8 bg-white border border-slate-200 rounded-2xl shadow-sm text-center">
        <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 mb-1">
          Access Restricted by Role-Based Access Control (RBAC)
        </h2>
        <p className="text-xs text-slate-600 max-w-md mx-auto mb-6">
          Your current account role is <span className="font-semibold text-indigo-700 capitalize">"{role.replace('_', ' ')}"</span>, which does not have permission to view or modify this module.
        </p>

        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-left max-w-md mx-auto mb-6 text-xs text-slate-600 space-y-1">
          <div className="font-semibold text-slate-800">Authorized Roles for this module:</div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {allowedRoles?.map(r => (
              <span key={r} className="px-2 py-0.5 rounded-md bg-white border border-slate-300 font-mono text-[11px] capitalize text-slate-700">
                {r.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Go Back
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/dashboard')}>
            Return to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
