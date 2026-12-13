import { cn } from '../../lib/cn.ts';

/** One-of-many choice as tappable chips; the chosen one gets the gold outline. */
export function ChoiceChips({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="text-[11px] font-medium text-ink-50/60">{label}</legend>
      <div className="mt-1.5 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {options.map(option => {
          const isChosen = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isChosen}
              onClick={() => onChange(option.value)}
              className={cn(
                'h-10 rounded-lg border text-[13px] transition-colors',
                isChosen
                  ? 'border-2 border-gold-400 bg-gold-400/10 font-semibold text-gold-300'
                  : 'border-white/10 bg-white/5 text-ink-50/80 hover:border-white/25'
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-[11px] text-maroon-100">{error}</p>}
    </fieldset>
  );
}
