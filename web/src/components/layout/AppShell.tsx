import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

import { useAttentionCount } from '../../api/useAttentionCount.ts';
import { useTestMode } from '../../api/useTestMode.ts';
import { cn } from '../../lib/cn.ts';
import { BrandLogo } from '../BrandLogo.tsx';
import { ClockBar } from '../ClockBar.tsx';
import { NAV_ITEMS, type NavItem } from './navigation.ts';

const SECTIONS: NavItem['section'][] = ['Overview', 'Onboarding', 'Demo tools', 'System'];

/** Admin panel frame: forest green sidebar with the logo, cream page on the right. */
export function AppShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const testMode = useTestMode();
  const attentionCount = useAttentionCount();
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-80 shrink-0 flex-col bg-forest-900 text-ink-50">
        <div className="flex flex-col items-center border-b border-white/10 px-5 pt-6 pb-5">
          <BrandLogo variant="on-dark" className="h-24 w-24" />
          <p className="eyebrow mt-1 text-[11px] text-gold-400">Onboarding engine</p>
        </div>
        <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-6">
          {SECTIONS.map(section => {
            const items = NAV_ITEMS.filter(item => item.section === section && (testMode || !item.testModeOnly));
            if (items.length === 0) return null;
            return (
              <div key={section}>
                <p className="eyebrow px-3 text-[11px] text-ink-50/40">{section}</p>
                <ul className="mt-2.5 space-y-1">
                  {items.map(item => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] transition-colors duration-200',
                            isActive
                              ? 'border-gold-400/60 bg-gold-400/10 text-gold-400'
                              : 'border-transparent text-ink-50/75 hover:bg-white/5 hover:text-ink-50'
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span className={cn('size-1.5 rounded-full', isActive ? 'bg-gold-400' : 'bg-ink-50/25')} />
                            {item.label}
                            {item.showsAttentionCount && attentionCount > 0 && (
                              <span className="ml-auto rounded-full bg-maroon-500 px-2 py-0.5 text-[10px] font-bold text-white">
                                {attentionCount}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        {footer && <div className="border-t border-white/10 p-4">{footer}</div>}
      </aside>
      <div className="min-w-0 flex-1">
        {testMode && <ClockBar />}
        <main className="px-6 pt-6 pb-10 xl:px-8">
          {/* Use the screen: wide monitors get wide pages (capped so lines stay readable). */}
          <div className="mx-auto max-w-[1600px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
