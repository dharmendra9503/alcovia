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
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? helpId : undefined}
        className={cn(
          'mt-1.5 block h-10 w-full rounded-lg border-0 bg-white px-3 text-sm text-slate-900 shadow-sm ring-1 ring-inset',
          'placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:outline-none',
          error ? 'ring-rose-300 focus:ring-rose-500' : 'ring-slate-300 focus:ring-brand-600'
        )}
        {...rest}
      />
      {(error || hint) && (
        <p id={helpId} className={cn('mt-1.5 text-xs', error ? 'text-rose-600' : 'text-slate-500')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
