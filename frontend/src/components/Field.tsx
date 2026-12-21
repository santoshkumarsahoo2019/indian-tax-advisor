import type { ReactNode } from 'react';

export function NumberInput({
  label,
  value,
  onChange,
  hint,
  prefix = '₹',
  step = 1000,
  large = false,
  autoFocus = false,
  onEnter
}: {
  label?: string;
  value: number;
  onChange: (val: number) => void;
  hint?: string;
  prefix?: string;
  step?: number;
  large?: boolean;
  autoFocus?: boolean;
  onEnter?: () => void;
}) {
  return (
    <label className="block space-y-1.5">
      {label && <span className="text-xs font-semibold text-slate-700">{label}</span>}
      <div className="relative flex items-center">
        {prefix && (
          <span
            className={`pointer-events-none absolute left-3.5 font-semibold text-emerald-700 ${
              large ? 'text-xl' : 'text-sm'
            }`}
          >
            {prefix}
          </span>
        )}
        <input
          type="number"
          step={step}
          autoFocus={autoFocus}
          value={Number.isFinite(value) && value !== 0 ? value : ''}
          placeholder="0"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onEnter) {
              e.preventDefault();
              onEnter();
            }
          }}
          onChange={(e) => {
            const num = parseFloat(e.target.value);
            onChange(Number.isFinite(num) ? num : 0);
          }}
          className={`w-full rounded-xl border border-slate-300 bg-white pr-4 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 ${
            large
              ? `py-4 text-2xl font-bold ${prefix ? 'pl-10' : 'pl-4'}`
              : `py-2.5 text-sm font-medium ${prefix ? 'pl-8' : 'pl-3.5'}`
          }`}
        />
      </div>
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint
}: {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
  hint?: string;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
        checked
          ? 'border-emerald-500 bg-emerald-50/70'
          : 'border-slate-200 bg-white hover:border-emerald-300'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600"
      />
      <span className="space-y-0.5">
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (val: T) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-slate-700">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SectionCard({
  title,
  subtitle,
  children,
  badge
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        {badge && (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
            {badge}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
