/** Sidebar links. Add a page here to show it in the admin sidebar. */
export interface NavItem {
  to: string;
  label: string;
  /** Section heading the link sits under. */
  section: 'Onboarding' | 'Demo tools' | 'System';
}

export const NAV_ITEMS: NavItem[] = [{ to: '/admin/system', label: 'System status', section: 'System' }];
