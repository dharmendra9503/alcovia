import { useId, type InputHTMLAttributes } from 'react';

import { cn } from '../../lib/cn.ts';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Small grey text under the field. */
  hint?: string;
  /** Red text under the field; also marks the field invalid. */
  error?: string;
}

/** Label + input + hint/error, so every form looks and behaves the same. */
export function TextField({ label, hint, error, className, id, ...rest }: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helpId = `${inputId}-help`;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="block text-xs font-medium text-ink-600">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? helpId : undefined}
        className={cn(
          'mt-1.5 block h-10 w-full rounded-lg border-0 bg-white px-3 text-[13px] text-ink-900 ring-1 ring-inset',
          'transition-shadow placeholder:text-ink-400 focus:ring-2 focus:ring-inset focus:outline-none',
          error ? 'ring-maroon-400 focus:ring-maroon-500' : 'ring-ink-300 focus:ring-gold-400'
        )}
        {...rest}
      />
      {(error || hint) && (
        <p id={helpId} className={cn('mt-1.5 text-xs', error ? 'text-maroon-600' : 'text-ink-500')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
