import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

import { useTestMode } from '../../api/useTestMode.ts';
import { cn } from '../../lib/cn.ts';
import { NAV_ITEMS, type NavItem } from './navigation.ts';

const SECTIONS: NavItem['section'][] = ['Onboarding', 'Demo tools', 'System'];

/** Admin panel frame: sidebar on the left, page content on the right. */
export function AppShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const testMode = useTestMode();
  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">A</span>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-slate-900">Alcovia</p>
            <p className="text-xs text-slate-500">Onboarding Engine</p>
          </div>
        </div>
        <nav className="flex-1 space-y-6 px-3 py-5">
          {SECTIONS.map(section => {
            const items = NAV_ITEMS.filter(item => item.section === section && (testMode || !item.testModeOnly));
            if (items.length === 0) return null;
            return (
              <div key={section}>
                <p className="px-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">{section}</p>
                <ul className="mt-2 space-y-0.5">
                  {items.map(item => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive }) =>
                          cn(
                            'block rounded-lg px-2 py-1.5 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-brand-50 text-brand-700'
                              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          )
                        }
                      >
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        {footer && <div className="border-t border-slate-100 p-3">{footer}</div>}
      </aside>
      <main className="min-w-0 flex-1 px-8 py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
