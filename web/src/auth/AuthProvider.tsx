import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { SessionResponse, StaffSummary } from '@alcovia/shared/api-types.ts';

import { api, setUnauthorizedHandler } from '../api/client.ts';

/**
 * Who is logged in. The session itself is an httpOnly cookie the browser sends
 * automatically; this context only keeps the staff member's details for the UI.
 */
interface AuthState {
  /** undefined = still checking, null = not logged in. */
  staff: StaffSummary | null | undefined;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [staff, setStaff] = useState<StaffSummary | null | undefined>(undefined);

  useEffect(() => {
    setUnauthorizedHandler(() => setStaff(null));
    api
      .get<SessionResponse>('/auth/me')
      .then(response => setStaff(response.staff))
      .catch(() => setStaff(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post<SessionResponse>('/auth/login', { email, password });
    setStaff(response.staff);
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined);
    setStaff(null);
  }, []);

  const value = useMemo(() => ({ staff, login, logout }), [staff, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
