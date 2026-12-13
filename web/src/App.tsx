import { Route, Routes } from 'react-router-dom';

import SystemStatusPage from './pages/admin/SystemStatusPage.tsx';

/**
 * Page routes. Planned (see docs/ARCHITECTURE.md):
 *   /admin/...            admin panel (pipeline, student detail, needs attention, settings…)
 *   /onboard/:token       parent onboarding form
 *   /simulators/...       fake payment + fake student app (test mode only)
 */
export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <strong>Alcovia</strong> · Onboarding Engine
      </header>
      <main className="app-main">
        <Routes>
          <Route path="/" element={<SystemStatusPage />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </div>
  );
}
