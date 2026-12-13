import { Navigate, Route, Routes } from 'react-router-dom';

import { AppShell } from './components/layout/AppShell.tsx';
import { EmptyState } from './components/ui/index.ts';
import SystemStatusPage from './pages/admin/SystemStatusPage.tsx';

/**
 * Page routes. Planned (see docs/ARCHITECTURE.md):
 *   /admin/...            admin panel (pipeline, student detail, needs attention, settings…)
 *   /onboard/:token       parent onboarding form (no sidebar)
 *   /admin/simulators/... fake payment + fake student app (test mode only)
 */
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin/system" replace />} />
      <Route
        path="/admin/*"
        element={
          <AppShell>
            <Routes>
              <Route path="system" element={<SystemStatusPage />} />
              <Route path="*" element={<EmptyState title="Page not found" />} />
            </Routes>
          </AppShell>
        }
      />
      <Route path="*" element={<Navigate to="/admin/system" replace />} />
    </Routes>
  );
}
