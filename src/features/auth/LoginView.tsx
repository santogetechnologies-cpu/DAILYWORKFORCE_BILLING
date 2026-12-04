import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  ClipboardCheck,
  Users,
  ReceiptText,
  Network,
  Check,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getRoleRedirectPath } from '../../types/auth';
import { userService } from '../../services/userService';

const REMEMBER_EMAIL_KEY = 'erp_remembered_email';

const FEATURE_HIGHLIGHTS = [
  { icon: ClipboardCheck, label: 'Site Management' },
  { icon: Users, label: 'Workforce Management' },
  { icon: ReceiptText, label: 'Billing & Expenses' },
  { icon: Network, label: 'Multi-Branch Operations' },
] as const;

export const LoginView: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { signIn } = useAuth();
  const navigate = useNavigate();

  // Restore remembered corporate email (never stores passwords)
  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (savedEmail) {
        setEmail(savedEmail);
        setRememberMe(true);
      }
    } catch {
      // Ignore storage access failures
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your corporate email address and password.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await signIn(email, password);
      if (res.error) {
        const lowerMsg = (res.error.message || '').toLowerCase();
        if (lowerMsg.includes('email not confirmed')) {
          setErrorMsg('Email not confirmed in Supabase. Please confirm your email address or confirm the user in Supabase Dashboard → Authentication → Users.');
        } else if (lowerMsg.includes('invalid login credentials')) {
          setErrorMsg('Invalid email or password in Supabase Auth. Please verify your credentials or contact your Administrator.');
        } else {
          setErrorMsg(res.error.message || 'Authentication failed. Please verify your corporate email and password.');
        }
        setIsSubmitting(false);
        return;
      }

      // Persist or clear remembered email on successful sign-in
      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // Ignore storage errors
      }

      // Redirect based on user's authorized role from verified profile
      const normalizedEmail = email.trim().toLowerCase();
      const targetUser = userService.getUsers().find(u => u.email.toLowerCase() === normalizedEmail);
      const targetRole = targetUser?.role || (normalizedEmail === 'admin@billing.com' ? 'owner_superadmin' : 'manager');
      navigate(getRoleRedirectPath(targetRole));
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred during sign-in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F8F6F0] text-[#153B32] selection:bg-[#075B43] selection:text-white">
      {/* =================================================================== */}
      {/* LEFT SECTION (~55% Desktop): Brand, Value Prop & Site Visual        */}
      {/* =================================================================== */}
      <section className="relative w-full lg:w-[55%] flex flex-col justify-between overflow-hidden bg-[#F8F6F0] min-h-[380px] sm:min-h-[430px] lg:min-h-screen">
        {/* Background Photographic Visual anchored at the bottom */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-bottom bg-no-repeat pointer-events-none"
          style={{ backgroundImage: "url('/images/login-hero.jpg')" }}
        />

        {/* Seamless Warm Ivory Top-to-Bottom Wash for Crisp Typography Readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, #F8F6F0 0%, rgba(248, 246, 240, 0.96) 36%, rgba(248, 246, 240, 0.72) 56%, rgba(248, 246, 240, 0.12) 80%, rgba(248, 246, 240, 0) 100%)',
          }}
        />

        {/* Subtle Geometric Emerald Architectural Ribbon Accent (Top-Right Edge of Left Panel) */}
        <div aria-hidden="true" className="hidden sm:block absolute top-0 right-0 pointer-events-none z-10">
          <svg
            width="160"
            height="340"
            viewBox="0 0 160 340"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="opacity-90"
          >
            <polygon points="75,0 160,0 160,340 135,280" fill="#075B43" fillOpacity="0.16" />
            <polygon points="105,0 160,0 160,260" fill="#103B30" fillOpacity="0.24" />
          </svg>
        </div>

        {/* Main Content Stack (Logo + Headline + Supporting Copy + 4 Features) */}
        <div className="relative z-20 px-6 pt-7 pb-36 sm:px-10 sm:pt-9 sm:pb-48 lg:px-14 lg:pt-11 lg:pb-64 max-w-2xl">
          {/* Existing Project Logo & Brand Header */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#075B43] flex items-center justify-center text-white shadow-sm shrink-0">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div className="leading-tight">
              <span className="font-bold text-[#153B32] text-lg tracking-tight block">
                UNIVERSAL ERP
              </span>
              <span className="text-[11px] text-[#68756F] font-medium tracking-wide block">
                Work, Site &amp; Workforce Management
              </span>
            </div>
          </div>

          {/* Primary Headline */}
          <div className="mt-8 sm:mt-10 lg:mt-12">
            <h1 className="text-3xl sm:text-4xl xl:text-[46px] font-bold text-[#153B32] tracking-tight leading-[1.12]">
              Manage Work, Sites &amp; Workforce{' '}
              <span className="relative inline-block">
                Effortlessly.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 240 14"
                  fill="none"
                  className="absolute -bottom-1.5 left-0 w-full h-3 text-[#075B43]/35 pointer-events-none"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M3 9.5C58 4 150 2.5 237 7.5"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            {/* Supporting Copy */}
            <p className="mt-4 sm:mt-5 text-sm sm:text-base text-[#68756F] max-w-md leading-relaxed font-normal">
              A unified platform for billing, site operations, workforce management and branch control.
            </p>
          </div>

          {/* Four Compact Feature Highlights */}
          <div className="mt-7 sm:mt-9 grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5 max-w-xl">
            {FEATURE_HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <div key={label} className="flex flex-col items-start sm:items-center sm:text-center gap-2">
                <div className="w-9 h-9 rounded-lg bg-[#FFFFFF]/85 border border-[#E5E9E4] flex items-center justify-center text-[#075B43] shadow-xs">
                  <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
                </div>
                <span className="text-xs font-semibold text-[#153B32] leading-snug">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* RIGHT SECTION (~45% Desktop): Warm Ivory Backdrop & White Login Card*/}
      {/* =================================================================== */}
      <main className="w-full lg:w-[45%] flex items-center justify-center px-5 py-10 sm:px-8 sm:py-14 lg:px-12 bg-[#F8F6F0] lg:border-l lg:border-[#E5E9E4]/70">
        <div className="relative w-full max-w-[440px] bg-[#FFFFFF] rounded-2xl border border-[#E5E9E4] shadow-[0_24px_60px_-18px_rgba(16,59,48,0.10)] p-7 sm:p-10 overflow-hidden">
          {/* Subtle Emerald Corner Fold Accent */}
          <div
            aria-hidden="true"
            className="absolute top-0 right-0 w-16 h-16 pointer-events-none"
          >
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
              <polygon points="16,0 64,0 64,48" fill="#075B43" fillOpacity="0.65" />
            </svg>
          </div>

          {/* Sign In View */}
          <div>
              <div className="mb-7">
                <h2 className="text-[26px] sm:text-[28px] font-bold text-[#153B32] tracking-tight">
                  Welcome Back
                </h2>
                <p className="text-sm text-[#68756F] mt-1">
                  Sign in to your account.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-800 text-xs"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div className="flex-1 leading-relaxed font-medium">{errorMsg}</div>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                {/* Email Address */}
                <div>
                  <label htmlFor="login-email" className="sr-only">
                    Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#68756F]">
                      <Mail className="w-4 h-4" strokeWidth={1.75} />
                    </div>
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="Email Address"
                      className="block w-full pl-10 pr-3.5 py-3 text-sm bg-[#FFFFFF] text-[#153B32] placeholder:text-[#68756F]/75 border border-[#E5E9E4] rounded-xl focus:outline-none focus:border-[#075B43] focus:ring-2 focus:ring-[#075B43]/15 transition-all"
                    />
                  </div>
                </div>

                {/* Password with Show / Hide Toggle */}
                <div>
                  <label htmlFor="login-password" className="sr-only">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#68756F]">
                      <Lock className="w-4 h-4" strokeWidth={1.75} />
                    </div>
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Password"
                      className="block w-full pl-10 pr-11 py-3 text-sm bg-[#FFFFFF] text-[#153B32] placeholder:text-[#68756F]/75 border border-[#E5E9E4] rounded-xl focus:outline-none focus:border-[#075B43] focus:ring-2 focus:ring-[#075B43]/15 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(prev => !prev)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#68756F] hover:text-[#153B32] transition-colors focus:outline-none"
                      title={showPassword ? 'Hide password' : 'Show password'}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Remember Me Row */}
                <div className="flex items-center justify-between pt-1 pb-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none group">
                    <span className="relative flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={e => setRememberMe(e.target.checked)}
                        className="peer sr-only"
                      />
                      <span className="w-4 h-4 rounded-[4px] border border-[#E5E9E4] bg-[#FFFFFF] peer-checked:bg-[#075B43] peer-checked:border-[#075B43] peer-focus-visible:ring-2 peer-focus-visible:ring-[#075B43]/30 flex items-center justify-center transition-colors">
                        {rememberMe && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
                      </span>
                    </span>
                    <span className="text-xs sm:text-sm font-medium text-[#153B32]">
                      Remember me
                    </span>
                  </label>
                </div>

                {/* Full-Width Deep Emerald Sign In Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#075B43] hover:bg-[#103B30] active:bg-[#103B30] text-white font-semibold text-sm shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#075B43]/40 focus:ring-offset-2"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
        </div>
      </main>
    </div>
  );
};
