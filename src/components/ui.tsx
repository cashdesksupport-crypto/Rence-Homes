import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Inbox, AlertTriangle } from 'lucide-react';
import { STATUS_STYLE } from '../lib/constants';

/* ----------------------------- Button ----------------------------- */

type Variant = 'primary' | 'secondary' | 'whatsapp' | 'ghost' | 'danger' | 'light';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  to?: string;
  href?: string;
  loading?: boolean;
  icon?: ReactNode;
  full?: boolean;
}

const variantClass: Record<Variant, string> = {
  primary: 'bg-navy text-white hover:bg-navy-accent shadow-sm',
  secondary: 'bg-white text-ink ring-1 ring-line hover:bg-mist hover:ring-slate-muted',
  whatsapp: 'bg-brand-green text-white hover:bg-green-deep shadow-sm',
  ghost: 'text-navy hover:bg-navy/5',
  danger: 'bg-danger text-white hover:brightness-110 shadow-sm',
  light: 'bg-white/10 text-white ring-1 ring-white/40 hover:bg-white/20 backdrop-blur',
};

const sizeClass: Record<Size, string> = {
  sm: 'h-9 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-11 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-13 px-6 text-[15px] gap-2.5 rounded-xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  to,
  href,
  loading,
  icon,
  full,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonProps) {
  const classes = `inline-flex items-center justify-center font-semibold transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 ${variantClass[variant]} ${sizeClass[size]} ${full ? 'w-full' : ''} ${className}`;
  const inner = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={classes}>
        {inner}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={classes} target="_blank" rel="noreferrer">
        {inner}
      </a>
    );
  }
  return (
    <button type="button" className={classes} disabled={disabled || loading} {...rest}>
      {inner}
    </button>
  );
}

/* ------------------------------ Forms ----------------------------- */

interface FieldProps {
  label: string;
  help?: string;
  error?: string | null;
  required?: boolean;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}

export function Field({ label, help, error, required, children, className = '', htmlFor }: FieldProps) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      {children}
      {help && !error && <p className="mt-1 text-xs text-ink-muted">{help}</p>}
      {error && (
        <p className="mt-1 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClass = (invalid?: boolean | null) =>
  `block w-full rounded-lg border bg-white px-3 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 h-11 ${
    invalid ? 'border-danger focus:ring-danger/30' : 'border-line focus:border-navy focus:ring-navy/20'
  }`;

export function Input({ invalid, className = '', ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean | null }) {
  return <input {...rest} className={`${inputClass(invalid)} ${className}`} />;
}

export function Select({ invalid, className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean | null }) {
  return (
    <select {...rest} className={`${inputClass(invalid)} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%228%22 viewBox=%220 0 12 8%22><path fill=%22%235B6470%22 d=%22M1.41 0 6 4.58 10.59 0 12 1.41l-6 6-6-6z%22/></svg>')] bg-[length:12px] bg-[right_0.75rem_center] bg-no-repeat pr-9 ${className}`}>
      {children}
    </select>
  );
}

export function Textarea({ invalid, className = '', rows = 4, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean | null }) {
  return <textarea rows={rows} {...rest} className={`${inputClass(invalid)} h-auto py-2.5 leading-relaxed ${className}`} />;
}

/* ------------------------------ Modal ----------------------------- */

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const focusables = ref.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    window.setTimeout(() => ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus(), 30);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={ref} className={`relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-float sm:rounded-2xl ${sizes[size]}`}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-ink">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-ink-muted hover:bg-mist hover:text-ink"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-mist/60 px-5 py-3 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}

/* --------------------------- Small pieces ------------------------- */

export function StatusPill({ status, className = '' }: { status: string | null | undefined; className?: string }) {
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : '—';
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ring-1 ring-inset ${
        STATUS_STYLE[status ?? ''] ?? 'bg-slate-100 text-slate-600 ring-slate-200'
      } ${className}`}
    >
      {label}
    </span>
  );
}

export function Card({ children, className = '', padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return <div className={`rounded-xl bg-white shadow-card ring-1 ring-line ${padded ? 'p-5' : ''} ${className}`}>{children}</div>;
}

interface StatProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: 'navy' | 'green' | 'amber' | 'red' | 'slate';
}

const toneClass = {
  navy: 'bg-navy/10 text-navy',
  green: 'bg-brand-green/10 text-brand-green',
  amber: 'bg-brand-amber/15 text-amber-700',
  red: 'bg-danger/10 text-danger',
  slate: 'bg-slate-100 text-slate-700',
};

export function Stat({ label, value, hint, icon, tone = 'navy' }: StatProps) {
  return (
    <Card className="flex items-start gap-4">
      {icon && <span className={`rounded-xl p-2.5 ${toneClass[tone]}`}>{icon}</span>}
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</p>
        <p className="tabular mt-1 truncate text-2xl font-bold text-ink">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>}
      </div>
    </Card>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-brand-green">{eyebrow}</p>}
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, message, action, icon }: { title: string; message?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-white px-6 py-14 text-center">
      <span className="mb-3 rounded-2xl bg-mist p-3.5 text-ink-muted">{icon ?? <Inbox className="h-6 w-6" />}</span>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-ink-muted">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-danger/20 bg-white px-6 py-12 text-center" role="alert">
      <span className="mb-3 rounded-2xl bg-danger/10 p-3.5 text-danger">
        <AlertTriangle className="h-6 w-6" />
      </span>
      <h3 className="text-base font-semibold text-ink">We could not load this</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Spinner({ label = 'Loading…', className = '' }: { label?: string; className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 py-10 text-sm text-ink-muted ${className}`} role="status">
      <Loader2 className="h-5 w-5 animate-spin text-navy" />
      {label}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function Avatar({ name, size = 36, tone = 'navy' }: { name: string | null | undefined; size?: number; tone?: string }) {
  const parts = (name ?? '?').split(/\s+/).filter(Boolean);
  const init = parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
  const tones: Record<string, string> = {
    navy: 'bg-navy/10 text-navy',
    green: 'bg-brand-green/10 text-brand-green',
    amber: 'bg-brand-amber/15 text-amber-700',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${tones[tone] ?? tones.navy}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {init}
    </span>
  );
}

export function Th({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return (
    <th className={`px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-ink-muted ${className}`}>{children}</th>
  );
}

export function Td({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-middle text-sm text-ink ${className}`}>{children}</td>;
}
