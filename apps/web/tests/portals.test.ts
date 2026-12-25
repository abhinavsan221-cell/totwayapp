import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import staffHtml from '../staff.html?raw';
import adminHtml from '../admin.html?raw';
import staffAppSource from '../src/StaffApp.tsx?raw';
import adminAppSource from '../src/AdminApp.tsx?raw';
import staffMainSource from '../src/staff-main.tsx?raw';
import adminMainSource from '../src/admin-main.tsx?raw';
import portalLandingSource from '../src/features/auth/PortalLandingPage.tsx?raw';

describe('Separate Photographer Staff & Super Admin Portal Pages', () => {
  it('configures all 3 HTML entry pages with full native-app zoom lock and dedicated scripts', () => {
    for (const html of [indexHtml, staffHtml, adminHtml]) {
      expect(html).toContain('user-scalable=no');
      expect(html).toContain('maximum-scale=1.0');
      expect(html).toContain('minimum-scale=1.0');
    }

    expect(staffHtml).toContain('/src/staff-main.tsx');
    expect(staffHtml).toMatch(/Photographer Staff Portal/i);
    expect(adminHtml).toContain('/src/admin-main.tsx');
    expect(adminHtml).toMatch(/Super Admin Portal/i);
    expect(indexHtml).toContain('/src/main.tsx');
  });

  it('strictly isolates Photographer Staff Portal from Super Admin revenue, expenses, and admin modules', () => {
    expect(staffMainSource).toContain('portalMode="staff"');
    expect(staffMainSource).toContain('installZoomLock()');
    expect(staffAppSource).toContain('lockedRole="staff"');

    // Photographer Staff Portal bundle must NEVER import Admin-only financial or management modules
    expect(staffAppSource).not.toContain('ExpensesPage');
    expect(staffAppSource).not.toContain("from './features/dashboard/DashboardPage'");
    expect(staffAppSource).not.toContain('TeamPage');
    expect(staffAppSource).not.toContain('SettingsPage');
    expect(staffAppSource).not.toContain('CustomersPage');
    expect(staffAppSource).not.toContain('PackagesPage');
    expect(staffAppSource).not.toContain('InvoicesPage');
  });

  it('locks Super Admin Portal to admin role with full revenue, expenses, and team modules', () => {
    expect(adminMainSource).toContain('portalMode="admin"');
    expect(adminMainSource).toContain('installZoomLock()');
    expect(adminAppSource).toContain('lockedRole="admin"');
    expect(adminAppSource).toContain('DashboardPage');
    expect(adminAppSource).toContain('ExpensesPage');
    expect(adminAppSource).toContain('TeamPage');
    expect(adminAppSource).toContain('SettingsPage');
  });

  it('links cleanly from the landing chooser to both ./staff.html and ./admin.html', () => {
    expect(portalLandingSource).toContain('href="./staff.html"');
    expect(portalLandingSource).toContain('href="./admin.html"');
  });
});
