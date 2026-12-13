import { useEffect, useState, type ReactNode } from 'react';

import { cn } from '../../lib/cn.ts';

/** A row of compact filters above a list. */
export function FilterBar({
  children,
  onClear,
  activeCount,
}: {
  children: ReactNode;
  onClear: () => void;
  activeCount: number;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 ring-1 ring-ink-200">
      {children}
      {activeCount > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="ml-auto rounded-lg px-2.5 py-1.5 text-[11px] font-semibold tracking-wide text-maroon-600 uppercase hover:bg-maroon-50"
        >
          Clear {activeCount} filter{activeCount > 1 ? 's' : ''}
        </button>
      )}
    </div>
  );
}

/** Search box that waits until typing pauses before filtering. */
export function FilterSearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onChange(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);
  return (
    <input
      type="search"
      value={text}
      onChange={event => setText(event.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="h-9 min-w-56 flex-1 rounded-lg border-0 bg-ink-50 px-3 text-[13px] text-ink-900 ring-1 ring-ink-200 ring-inset placeholder:text-ink-400 focus:bg-white focus:ring-2 focus:ring-gold-400 focus:outline-none sm:flex-none"
    />
  );
}

/** A labelled dropdown filter; the first option should be the "all" choice with value "". */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label
      className={cn(
        'flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12px] ring-1 ring-inset',
        value ? 'bg-gold-50 text-gold-900 ring-gold-400' : 'bg-white text-ink-600 ring-ink-200'
      )}
    >
      <span className="text-ink-400">{label}</span>
      <select
        value={value}
        onChange={event => onChange(event.target.value)}
        className="bg-transparent pr-1 font-medium focus:outline-none"
      >
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** An on/off quick filter, e.g. "Needs a human". */
export function FilterToggle({ label, isOn, onToggle }: { label: string; isOn: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onToggle}
      className={cn(
        'h-9 rounded-lg px-3 text-[12px] font-medium ring-1 ring-inset transition-colors',
        isOn ? 'bg-forest-900 text-gold-400 ring-forest-900' : 'bg-white text-ink-600 ring-ink-200 hover:ring-ink-400'
      )}
    >
      {label}
    </button>
  );
}
