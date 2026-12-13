import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { Spinner } from '../components/ui/index.ts';
import { useAuth } from './AuthProvider.tsx';

/** Shows its children only to logged-in staff; everyone else goes to /login. */
export function RequireStaff({ children }: { children: ReactNode }) {
  const { staff } = useAuth();
  const location = useLocation();

  if (staff === undefined) {
    return (
      <div className="grid min-h-screen place-items-center text-slate-400">
        <Spinner className="size-6" />
      </div>
    );
  }
  if (staff === null) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
