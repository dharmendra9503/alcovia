import type { ButtonHTMLAttributes } from 'react';

import { cn } from '../../lib/cn.ts';
import { Spinner } from './Spinner.tsx';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md';

const variants: Record<Variant, string> = {
  // The alcovia.life call-to-action: gold, thin ink border, soft gold glow.
  primary:
    'bg-gold-400 text-forest-900 border border-ink-900 shadow-gold hover:bg-gold-300 focus-visible:outline-gold-500',
  secondary: 'bg-white text-ink-900 border border-ink-900 hover:bg-ink-100 focus-visible:outline-ink-900',
  danger: 'bg-maroon-600 text-white border border-maroon-700 hover:bg-maroon-700 focus-visible:outline-maroon-600',
  ghost: 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-[11px] gap-1.5',
  md: 'h-10 px-4 text-xs gap-2',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Shows a spinner and blocks clicks (e.g. while a request is running). */
  isLoading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={cn(
        'inline-flex items-center justify-center rounded-xl font-bold tracking-[0.06em] uppercase transition-all duration-200 ease-out-expo active:translate-y-px',
        'focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {isLoading && <Spinner className="size-4" />}
      {children}
    </button>
  );
}
