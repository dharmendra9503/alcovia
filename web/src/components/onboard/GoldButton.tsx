import type { ButtonHTMLAttributes } from 'react';

import { cn } from '../../lib/cn.ts';
import { Spinner } from '../ui/index.ts';

/** The metallic gold call-to-action used on alcovia.life's forms. */
export function GoldButton({
  isLoading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { isLoading?: boolean }) {
  return (
    <button
      disabled={disabled || isLoading}
      className={cn(
        'flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[13px] font-bold tracking-[0.08em] text-ink-900 uppercase',
        'bg-[linear-gradient(135deg,#bf953f_0%,#fcf6ba_25%,#b38728_50%,#fbf5b7_75%,#aa771c_100%)]',
        'shadow-gold transition-[filter,transform] hover:brightness-105 active:translate-y-px disabled:opacity-60',
        className
      )}
      {...rest}
    >
      {isLoading && <Spinner className="size-4" />}
      {children}
    </button>
  );
}
