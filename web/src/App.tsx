import { Navigate, Route, Routes } from 'react-router-dom';

import { RequireStaff } from './auth/RequireStaff.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import { StaffMenu } from './components/layout/StaffMenu.tsx';
import { EmptyState } from './components/ui/index.ts';
import OutboxPage from './pages/admin/OutboxPage.tsx';
import AuditLogPage from './pages/admin/settings/AuditLogPage.tsx';
import SettingsPage from './pages/admin/settings/SettingsPage.tsx';
import AttentionPage from './pages/admin/overview/AttentionPage.tsx';
import PipelinePage from './pages/admin/overview/PipelinePage.tsx';
import QuestionSetPage from './pages/admin/questions/QuestionSetPage.tsx';
import QuestionSetsPage from './pages/admin/questions/QuestionSetsPage.tsx';
import PaymentSimulatorPage from './pages/admin/simulators/PaymentSimulatorPage.tsx';
import ProviderFailuresPage from './pages/admin/simulators/ProviderFailuresPage.tsx';
import GrantTrialPage from './pages/admin/students/GrantTrialPage.tsx';
import StudentDetailPage from './pages/admin/students/StudentDetailPage.tsx';
import StudentsPage from './pages/admin/students/StudentsPage.tsx';
import SystemStatusPage from './pages/admin/SystemStatusPage.tsx';
import LoginPage from './pages/auth/LoginPage.tsx';
import AppDownloadPage from './pages/app/AppDownloadPage.tsx';
import DemoApkPage from './pages/app/DemoApkPage.tsx';
import ParentFormPage from './pages/onboard/ParentFormPage.tsx';
import StudentAppSimulatorPage from './pages/admin/simulators/StudentAppSimulatorPage.tsx';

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
      <Route path="/onboard/:token" element={<ParentFormPage />} />
      <Route path="/app/:studentId/:token" element={<AppDownloadPage />} />
      <Route path="/app-download/demo-apk" element={<DemoApkPage />} />
      <Route
        path="/admin/*"
        element={
          <RequireStaff>
            <AppShell footer={<StaffMenu />}>
              <Routes>
                <Route index element={<Navigate to="pipeline" replace />} />
                <Route path="pipeline" element={<PipelinePage />} />
                <Route path="attention" element={<AttentionPage />} />
                <Route path="students" element={<StudentsPage />} />
                <Route path="students/:studentId" element={<StudentDetailPage />} />
                <Route path="trials/new" element={<GrantTrialPage />} />
                <Route path="simulators/payment" element={<PaymentSimulatorPage />} />
                <Route path="simulators/providers" element={<ProviderFailuresPage />} />
                <Route path="simulators/student-app" element={<StudentAppSimulatorPage />} />
                <Route path="outbox" element={<OutboxPage />} />
                <Route path="questions" element={<QuestionSetsPage />} />
                <Route path="questions/:setId" element={<QuestionSetPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="audit-log" element={<AuditLogPage />} />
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
