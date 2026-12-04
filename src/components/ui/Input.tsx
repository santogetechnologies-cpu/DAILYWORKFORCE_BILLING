import React from 'react';
import { AlertCircle } from 'lucide-react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftIcon, rightIcon, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full min-w-0">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-[var(--erp-text-primary)] mb-1.5 leading-snug"
          >
            {label}
            {props.required && (
              <span className="text-rose-500 ml-0.5 font-bold" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <div className="relative rounded-xl">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--erp-text-secondary)]">
              {leftIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            aria-invalid={Boolean(error)}
            className={`block w-full min-h-[40px] rounded-xl border text-sm text-[var(--erp-text-primary)] placeholder:text-[#78827F] dark:placeholder:text-[#84968E] bg-[var(--erp-bg-card)] transition-all
              ${leftIcon ? 'pl-9' : 'pl-3.5'}
              ${rightIcon ? 'pr-9' : 'pr-3.5'}
              py-2
              ${
                error
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
                  : 'border-[var(--erp-border)] hover:border-[#126F62]/50 dark:hover:border-[#36A88A]/50 focus:border-[var(--erp-emerald)] focus:ring-2 focus:ring-[#126F62]/15 dark:focus:ring-[#36A88A]/20'
              }
              focus:outline-none disabled:bg-[var(--erp-bg-elevated)] disabled:text-[var(--erp-text-secondary)] disabled:cursor-not-allowed
              ${className}
            `}
            {...props}
          />
          {rightIcon && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[var(--erp-text-secondary)]">
              {rightIcon}
            </div>
          )}
        </div>
        {error ? (
          <p role="alert" className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1 leading-snug">
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{error}</span>
          </p>
        ) : helperText ? (
          <p className="mt-1.5 text-[11px] text-[var(--erp-text-secondary)] leading-snug">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options?: { value: string; label: string }[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helperText, options, children, className = '', id, ...props }, ref) => {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full min-w-0">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold text-[var(--erp-text-primary)] mb-1.5 leading-snug"
          >
            {label}
            {props.required && (
              <span className="text-rose-500 ml-0.5 font-bold" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <select
          id={selectId}
          ref={ref}
          aria-invalid={Boolean(error)}
          className={`block w-full min-h-[40px] rounded-xl border text-sm text-[var(--erp-text-primary)] bg-[var(--erp-bg-card)] transition-all px-3.5 py-2
            ${
              error
                ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
                : 'border-[var(--erp-border)] hover:border-[#126F62]/50 dark:hover:border-[#36A88A]/50 focus:border-[var(--erp-emerald)] focus:ring-2 focus:ring-[#126F62]/15 dark:focus:ring-[#36A88A]/20'
            }
            focus:outline-none disabled:bg-[var(--erp-bg-elevated)] disabled:text-[var(--erp-text-secondary)] disabled:cursor-not-allowed
            ${className}
          `}
          {...props}
        >
          {options
            ? options.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        {error ? (
          <p role="alert" className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1 leading-snug">
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{error}</span>
          </p>
        ) : helperText ? (
          <p className="mt-1.5 text-[11px] text-[var(--erp-text-secondary)] leading-snug">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, className = '', id, rows = 3, ...props }, ref) => {
    const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full min-w-0">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-xs font-semibold text-[var(--erp-text-primary)] mb-1.5 leading-snug"
          >
            {label}
            {props.required && (
              <span className="text-rose-500 ml-0.5 font-bold" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <textarea
          id={textareaId}
          ref={ref}
          rows={rows}
          aria-invalid={Boolean(error)}
          className={`block w-full rounded-xl border text-sm text-[var(--erp-text-primary)] placeholder:text-[#78827F] dark:placeholder:text-[#84968E] bg-[var(--erp-bg-card)] transition-all px-3.5 py-2.5
            ${
              error
                ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
                : 'border-[var(--erp-border)] hover:border-[#126F62]/50 dark:hover:border-[#36A88A]/50 focus:border-[var(--erp-emerald)] focus:ring-2 focus:ring-[#126F62]/15 dark:focus:ring-[#36A88A]/20'
            }
            focus:outline-none disabled:bg-[var(--erp-bg-elevated)] disabled:text-[var(--erp-text-secondary)] disabled:cursor-not-allowed
            ${className}
          `}
          {...props}
        />
        {error ? (
          <p role="alert" className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1 leading-snug">
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{error}</span>
          </p>
        ) : helperText ? (
          <p className="mt-1.5 text-[11px] text-[var(--erp-text-secondary)] leading-snug">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
