/** Sidebar links. Add a page here to show it in the admin sidebar. */
export interface NavItem {
  to: string;
  label: string;
  /** Section heading the link sits under. */
  section: 'Overview' | 'Onboarding' | 'Demo tools' | 'System';
  /** Shows the live "needs attention" count next to the link. */
  showsAttentionCount?: boolean;
  /** Only shown when the server runs in test mode. */
  testModeOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/admin/pipeline', label: 'Pipeline', section: 'Overview' },
  { to: '/admin/attention', label: 'Needs attention', section: 'Overview', showsAttentionCount: true },
  { to: '/admin/students', label: 'Students', section: 'Onboarding' },
  { to: '/admin/trials/new', label: 'Grant trial', section: 'Onboarding' },
  { to: '/admin/outbox', label: 'Message outbox', section: 'Onboarding' },
  { to: '/admin/questions', label: 'Onboarding questions', section: 'Onboarding' },
  { to: '/admin/simulators/payment', label: 'Razorpay payment', section: 'Demo tools', testModeOnly: true },
  { to: '/admin/simulators/student-app', label: 'Student app', section: 'Demo tools', testModeOnly: true },
  { to: '/admin/simulators/providers', label: 'Provider failures', section: 'Demo tools', testModeOnly: true },
  { to: '/admin/settings', label: 'Settings', section: 'System' },
  { to: '/admin/audit-log', label: 'Audit log', section: 'System' },
  { to: '/admin/system', label: 'System status', section: 'System' },
];
