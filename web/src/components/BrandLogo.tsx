import { cn } from '../lib/cn.ts';

/**
 * The Alcovia logo (star + "alcovia · AHEAD OF THE CURVE"), taken from alcovia.life.
 * Files live in web/public/brand/:
 *   on-dark  → white wordmark, for forest green surfaces
 *   on-light → navy wordmark, for cream / white surfaces
 *   symbol   → the star alone (favicon, tight spaces)
 */
type Variant = 'on-dark' | 'on-light' | 'symbol';

const SOURCES: Record<Variant, string> = {
  'on-dark': '/brand/alcovia-logo-on-dark.webp',
  'on-light': '/brand/alcovia-logo-on-light.webp',
  symbol: '/brand/alcovia-symbol.png',
};

export function BrandLogo({ variant, className }: { variant: Variant; className?: string }) {
  return (
    <img
      src={SOURCES[variant]}
      alt="Alcovia"
      className={cn('object-contain select-none', className)}
      draggable={false}
    />
  );
}
