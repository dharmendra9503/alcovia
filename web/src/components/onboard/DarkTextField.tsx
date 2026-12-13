import { useId, type InputHTMLAttributes } from 'react';

import { cn } from '../../lib/cn.ts';

interface DarkTextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

/** Text field for forest-green pages (the parent form), like the brochure form on alcovia.life. */
export function DarkTextField({ label, hint, error, id, className, ...rest }: DarkTextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="block text-[11px] font-medium text-ink-50/60">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${inputId}-help` : undefined}
        className={cn(
          'mt-1.5 block h-11 w-full rounded-lg border bg-white/5 px-3 text-[14px] text-ink-50 transition-colors',
          'placeholder:text-ink-50/30 focus:bg-white/[0.07] focus:outline-none',
          error ? 'border-maroon-400' : 'border-white/10 focus:border-gold-400'
        )}
        {...rest}
      />
      {(error || hint) && (
        <p id={`${inputId}-help`} className={cn('mt-1.5 text-[11px]', error ? 'text-maroon-100' : 'text-ink-50/45')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
