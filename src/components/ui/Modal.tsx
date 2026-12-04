import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'lg',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthStyles = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/55 dark:bg-black/70 backdrop-blur-[2px] transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Modal Dialog Card */}
      <div
        className={`relative w-full ${maxWidthStyles[maxWidth]} max-h-[90vh] flex flex-col bg-[var(--erp-bg-card)] text-[var(--erp-text-primary)] rounded-2xl shadow-modal border border-[var(--erp-border)] overflow-hidden transform transition-all`}
        onClick={e => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--erp-border)] bg-[var(--erp-bg-elevated)]">
          <div className="min-w-0">
            <h3 id="modal-title" className="text-base font-semibold text-[var(--erp-text-primary)] leading-snug">
              {title}
            </h3>
            {description && (
              <p className="text-xs text-[var(--erp-text-secondary)] mt-0.5 leading-relaxed">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 -mr-1 -mt-0.5 h-8 w-8 inline-flex items-center justify-center rounded-lg text-[var(--erp-text-secondary)] hover:text-[var(--erp-text-primary)] hover:bg-[var(--erp-bg-card)] transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--erp-emerald)]/30"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Independently Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
          {children}
        </div>

        {/* Optional Fixed Footer */}
        {footer && (
          <div className="shrink-0 px-6 py-4 border-t border-[var(--erp-border)] bg-[var(--erp-bg-elevated)] flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
