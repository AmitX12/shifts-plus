'use client';

import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';

export const inputCls =
  'w-full border border-line bg-surface px-3 py-2.5 text-ink outline-none focus:border-accent';

export const PALETTE = ['#2563EB', '#0D9488', '#D97706', '#DB2777', '#7C3AED', '#475569'];

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-mute">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-mute">{hint}</span>}
    </label>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' };

export function Btn({ variant = 'ghost', className = '', type = 'button', ...p }: BtnProps) {
  const v = {
    primary: 'border border-accent bg-accent text-accent-ink',
    ghost: 'border border-line bg-surface text-ink',
    danger: 'border border-danger bg-surface text-danger',
  }[variant];
  return <button type={type} {...p} className={`px-4 py-2.5 font-medium disabled:opacity-50 ${v} ${className}`} />;
}

export function Seg<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
}) {
  return (
    <div className="grid border border-line" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`px-3 py-2 text-sm font-medium ${o.value === value ? 'bg-ink text-bg' : 'bg-surface text-mute'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex gap-2">
      {PALETTE.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`צבע ${c}`}
          aria-pressed={c === value}
          onClick={() => onChange(c)}
          className={`h-9 w-9 ${c === value ? 'outline outline-2 outline-offset-2 outline-ink' : ''}`}
          style={{ background: c }}
        />
      ))}
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="סגירה" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="sheet-enter relative max-h-[92dvh] w-full max-w-xl overflow-y-auto border border-line bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="סגירה" className="p-1 text-mute">
            <IconClose />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

type IP = { className?: string };
const base = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'square' as const,
  strokeLinejoin: 'miter' as const,
  'aria-hidden': true,
};

export const IconChevron = ({ dir, className }: IP & { dir: 'left' | 'right' }) => (
  <svg {...base} className={className}>
    <path d={dir === 'right' ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
  </svg>
);
export const IconPlus = ({ className }: IP) => (
  <svg {...base} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const IconClose = ({ className }: IP) => (
  <svg {...base} className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const IconList = ({ className }: IP) => (
  <svg {...base} className={className}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);
export const IconGrid = ({ className }: IP) => (
  <svg {...base} className={className}>
    <path d="M4 4h16v16H4zM4 12h16M12 4v16" />
  </svg>
);
export const IconClock = ({ className }: IP) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l3 2" />
  </svg>
);
export const IconSync = ({ className }: IP) => (
  <svg {...base} className={className}>
    <path d="M20 12a8 8 0 0 0-14-5.3L4 9M4 4v5h5M4 12a8 8 0 0 0 14 5.3L20 15M20 20v-5h-5" />
  </svg>
);
export const IconGear = ({ className }: IP) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
  </svg>
);
