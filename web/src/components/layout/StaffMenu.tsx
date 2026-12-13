import { ROLE_LABELS } from '@alcovia/shared/plain-words.ts';
import { useAuth } from '../../auth/AuthProvider.tsx';

/** Bottom of the sidebar: who is logged in, and a sign-out link. */
export function StaffMenu() {
  const { staff, logout } = useAuth();
  if (!staff) return null;
  const initials = staff.name
    .split(' ')
    .map(part => part[0])
    .slice(0, 2)
    .join('');
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-400 text-xs font-bold text-forest-900">
        {initials}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-[13px] font-medium text-ink-50">{staff.name}</p>
        <p className="eyebrow mt-0.5 text-[11px] text-cream/60">{ROLE_LABELS[staff.role] ?? staff.role}</p>
      </div>
      <button
        type="button"
        onClick={() => void logout()}
        className="rounded-md px-2 py-1 text-[11px] text-ink-50/60 transition-colors hover:bg-white/5 hover:text-gold-400"
      >
        Sign out
      </button>
    </div>
  );
}
