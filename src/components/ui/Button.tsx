import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'outline-dark' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium whitespace-nowrap transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-offset-[var(--erp-bg-card)] disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.99] select-none cursor-pointer';

  const sizeStyles = {
    sm: 'min-h-[32px] text-xs px-3 py-1.5 gap-1.5 rounded-lg',
    md: 'min-h-[38px] text-sm px-4 py-2 gap-2 rounded-xl',
    lg: 'min-h-[44px] text-sm px-5 py-2.5 gap-2.5 rounded-xl',
    icon: 'h-9 w-9 p-0 rounded-xl',
  };

  const variantStyles = {
    primary:
      'bg-[#126F62] hover:bg-[#164A3F] dark:bg-[#267F68] dark:hover:bg-[#1E6956] text-white shadow-xs focus:ring-[#126F62]/35 dark:focus:ring-[#36A88A]/35',
    secondary:
      'bg-[var(--erp-bg-elevated)] hover:opacity-90 border border-[var(--erp-border)] text-[var(--erp-text-primary)] focus:ring-[var(--erp-border)]',
    outline:
      'border border-[var(--erp-border)] bg-[var(--erp-bg-card)] text-[var(--erp-text-primary)] hover:border-[var(--erp-emerald)] hover:text-[var(--erp-emerald)] hover:bg-[var(--erp-emerald-soft)] focus:ring-[#126F62]/25 dark:focus:ring-[#36A88A]/30',
    'outline-dark':
      'border border-white/25 hover:border-white/40 bg-white/10 hover:bg-white/15 text-white backdrop-blur-xs focus:ring-white/25 shadow-xs',
    ghost:
      'bg-transparent hover:bg-[var(--erp-bg-elevated)] text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] focus:ring-[var(--erp-border)]',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white shadow-xs focus:ring-rose-500/35',
    success:
      'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs focus:ring-emerald-500/35',
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : icon ? (
        <span className="shrink-0 inline-flex items-center justify-center">{icon}</span>
      ) : null}
      {children}
    </button>
  );
};
