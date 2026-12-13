import { Navigate, Route, Routes } from 'react-router-dom';

import { RequireStaff } from './auth/RequireStaff.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import { StaffMenu } from './components/layout/StaffMenu.tsx';
import { EmptyState } from './components/ui/index.ts';
import SystemStatusPage from './pages/admin/SystemStatusPage.tsx';
import LoginPage from './pages/auth/LoginPage.tsx';

/**
 * Page routes:
 *   /login                staff login
 *   /admin/...            admin panel (staff only)
 *   /onboard/:token       parent onboarding form (public, no sidebar) — Phase 4
 */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/admin/*"
        element={
          <RequireStaff>
            <AppShell footer={<StaffMenu />}>
              <Routes>
                <Route index element={<Navigate to="system" replace />} />
                <Route path="system" element={<SystemStatusPage />} />
                <Route path="*" element={<EmptyState title="Page not found" />} />
              </Routes>
            </AppShell>
          </RequireStaff>
        }
      />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
