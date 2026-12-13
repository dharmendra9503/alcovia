import { useId, type SelectHTMLAttributes } from 'react';

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  options: Array<{ value: string; label: string }>;
}

export function SelectField({ label, hint, options, className, id, ...rest }: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  return (
    <div className={className}>
      <label htmlFor={selectId} className="block text-xs font-medium text-ink-600">
        {label}
      </label>
      <select
        id={selectId}
        className="mt-1.5 block h-10 w-full rounded-lg border-0 bg-white px-3 text-[13px] text-ink-900 ring-1 ring-ink-300 ring-inset focus:ring-2 focus:ring-gold-400 focus:outline-none"
        {...rest}
      >
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <p className="mt-1.5 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}
