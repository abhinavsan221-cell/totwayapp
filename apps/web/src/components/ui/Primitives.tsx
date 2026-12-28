import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

let openModalCount = 0;
const modalCloseStack: Array<() => void> = [];

function handleGlobalModalEscape(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  const topClose = modalCloseStack[modalCloseStack.length - 1];
  if (topClose) {
    e.stopPropagation();
    topClose();
  }
}

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'whatsapp'
  | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)] shadow-sm active:scale-[0.99]',
  secondary:
    'bg-[var(--secondary)] text-[var(--fg)] hover:bg-[var(--muted)] border border-[var(--border)]',
  outline:
    'bg-transparent text-[var(--fg)] border border-[var(--border)] hover:bg-[var(--secondary)]',
  ghost: 'bg-transparent text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--secondary)]',
  danger: 'bg-[var(--danger)] text-white hover:opacity-90 shadow-sm',
  whatsapp:
    'bg-[var(--whatsapp)] text-white hover:bg-[var(--whatsapp-hover)] shadow-sm active:scale-[0.99]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-[10px]',
  lg: 'h-11 px-5 text-sm gap-2 rounded-full',
  icon: 'h-10 w-10 p-0 rounded-[10px] justify-center',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  children,
  ...rest
}) => (
  <button
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center font-medium transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
    {...rest}
  >
    {loading && (
      <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
    )}
    {children}
  </button>
);

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className = '', onClick }) => (
  <div
    onClick={onClick}
    className={`totway-card rounded-2xl ${onClick ? 'cursor-pointer transition-all hover:border-[var(--primary)]/45 hover:shadow-sm' : ''} ${className}`}
  >
    {children}
  </div>
);

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: Array<{ id: T; label: string; count?: number; icon?: React.ReactNode }>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex max-w-full overflow-x-auto items-center gap-1 p-1 rounded-2xl bg-[var(--secondary)]/85 border border-[var(--border)]"
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`min-h-[38px] px-3.5 sm:px-4 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
              active
                ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={`text-[11px] tabular-nums ${
                  active ? 'text-[var(--primary)] font-semibold' : 'text-[var(--fg-subtle)]'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export type BadgeTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'whatsapp';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--secondary)] text-[var(--fg-muted)] border border-[var(--border)]',
  primary: 'bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/25',
  success: 'bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success)]/20',
  warning: 'bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning)]/25',
  danger: 'bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger)]/20',
  info: 'bg-[var(--info-bg)] text-[var(--info)] border border-[var(--info)]/20',
  whatsapp: 'bg-[var(--whatsapp)]/12 text-[var(--whatsapp)] border border-[var(--whatsapp)]/25',
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}> = ({ children, tone = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium leading-tight whitespace-nowrap ${BADGE_CLASSES[tone]} ${className}`}
  >
    {children}
  </span>
);

interface FieldProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const Field: React.FC<FieldProps> = ({
  label,
  hint,
  error,
  required,
  children,
  className = '',
}) => (
  <div className={`space-y-1.5 ${className}`}>
    {label && (
      <label className="block text-xs font-medium tracking-wide text-[var(--fg-muted)]">
        {label}
        {required && <span className="text-[var(--danger)] ml-0.5">*</span>}
      </label>
    )}
    {children}
    {error ? (
      <p className="text-xs text-[var(--danger)]">{error}</p>
    ) : hint ? (
      <p className="text-[11px] text-[var(--fg-subtle)]">{hint}</p>
    ) : null}
  </div>
);

export const inputBaseClass =
  'w-full h-11 md:h-10 px-3.5 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-base md:text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className = '', ...props }, ref) => (
  <input ref={ref} className={`${inputBaseClass} ${className}`} {...props} />
));
Input.displayName = 'Input';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className = '', children, ...props }, ref) => (
  <select ref={ref} className={`${inputBaseClass} ${className}`} {...props}>
    {children}
  </select>
));
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className = '', ...props }, ref) => (
  <textarea
    ref={ref}
    className={`w-full px-3.5 py-2.5 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-base md:text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all resize-y ${className}`}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Switch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
}> = ({ checked, onChange, label, description }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex items-center justify-between gap-4 w-full text-left py-1.5 cursor-pointer group"
  >
    {(label || description) && (
      <div className="min-w-0">
        {label && <div className="text-sm font-medium text-[var(--fg)]">{label}</div>}
        {description && (
          <div className="text-xs text-[var(--fg-muted)] mt-0.5">{description}</div>
        )}
      </div>
    )}
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
        checked ? 'bg-[var(--primary)]' : 'bg-[var(--border)]'
      }`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? 'translate-x-5.5' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl' | 'full';
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'lg', footer, children }) => {
  useEffect(() => {
    if (!open) return;
    const handler = () => onClose();
    if (modalCloseStack.length === 0) {
      document.addEventListener('keydown', handleGlobalModalEscape);
    }
    modalCloseStack.push(handler);
    openModalCount += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      const idx = modalCloseStack.lastIndexOf(handler);
      if (idx !== -1) modalCloseStack.splice(idx, 1);
      if (modalCloseStack.length === 0) {
        document.removeEventListener('keydown', handleGlobalModalEscape);
      }
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = '';
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const widthClass =
    size === 'md'
      ? 'max-w-lg'
      : size === 'lg'
        ? 'max-w-2xl'
        : size === 'xl'
          ? 'max-w-4xl'
          : 'max-w-5xl';

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[90] flex items-end md:items-center justify-center p-0 md:p-4 no-print"
    >
      <div
        className="fixed inset-0 bg-[#190F0A]/55 backdrop-blur-[2px] totway-backdrop-enter"
        onClick={onClose}
      />
      <div
        className={`relative z-10 w-full ${widthClass} max-h-[90dvh] md:max-h-[90vh] flex flex-col bg-[var(--bg)] border border-[var(--border)] rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden totway-modal-enter`}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 bg-[var(--card)] border-b border-[var(--border)] shrink-0">
          <div className="min-w-0">
            <h2 className="font-heading text-xl text-[var(--fg)] leading-tight truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--fg-muted)] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-9 w-9 rounded-full flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--secondary)] hover:text-[var(--fg)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 bg-[var(--card)] border-t border-[var(--border)] flex flex-wrap items-center justify-end gap-2.5 shrink-0 pb-safe">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};

export const PageHeader: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ eyebrow, title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
    <div className="min-w-0">
      {eyebrow && (
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--primary)] mb-1">
          {eyebrow}
        </div>
      )}
      <h1 className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tracking-tight leading-tight">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm text-[var(--fg-muted)] mt-1 max-w-2xl">{subtitle}</p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <Card className="p-8 sm:p-12 text-center flex flex-col items-center justify-center">
    <div className="h-12 w-12 rounded-2xl bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center mb-3.5">
      {icon}
    </div>
    <h3 className="font-heading text-xl text-[var(--fg)]">{title}</h3>
    <p className="text-sm text-[var(--fg-muted)] mt-1 max-w-md">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </Card>
);
