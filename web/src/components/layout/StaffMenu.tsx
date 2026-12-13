import { useAuth } from '../../auth/AuthProvider.tsx';
import { Button } from '../ui/index.ts';

/** Bottom of the sidebar: who is logged in, and a sign-out button. */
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
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
        {initials}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-medium text-slate-900">{staff.name}</p>
        <p className="text-xs text-slate-500">{staff.role}</p>
      </div>
      <Button variant="ghost" size="sm" onClick={() => void logout()}>
        Sign out
      </Button>
    </div>
  );
}
