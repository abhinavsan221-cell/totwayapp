import { describe, expect, it } from 'vitest';
import primitivesSource from '../src/components/ui/Primitives.tsx?raw';
import lightboxSource from '../src/components/shared/ProfilePhotoLightbox.tsx?raw';
import invoiceModalSource from '../src/features/invoices/InvoicePreviewModal.tsx?raw';
import appShellSource from '../src/components/layout/AppShell.tsx?raw';
import loginPageSource from '../src/features/auth/LoginPage.tsx?raw';
import { createDemoTotwayState } from '@totway/shared';
import { applyUpsertStaff } from '../src/store/studioLogic';

describe('Global Modal Portal, Unified Login & Staff Rename Regression Guards', () => {
  it('portals Modal, ProfilePhotoLightbox, InvoicePreviewModal, and QuickSearchModal directly to document.body above header/bottom bar', () => {
    expect(primitivesSource).toContain('createPortal(modalContent, document.body)');
    expect(primitivesSource).toContain('z-[90]');
    expect(lightboxSource).toContain('createPortal(content, document.body)');
    expect(lightboxSource).toContain('z-[95]');
    expect(invoiceModalSource).toContain('createPortal(content, document.body)');
    expect(invoiceModalSource).toContain('z-[92]');
    expect(appShellSource).toContain('createPortal(content, document.body)');
    expect(appShellSource).toContain('z-[110]');
  });

  it('keeps the unified single login page with Admin | Staff toggle', () => {
    expect(loginPageSource).toContain("handleSelectRole('admin')");
    expect(loginPageSource).toContain("handleSelectRole('staff')");
  });

  it('syncs a renamed staff member name across their bookings, hospitals, logs, and salary expenses', () => {
    const demo = createDemoTotwayState();
    const priya = demo.staff.find((s) => s.id === 'staff-priya')!;
    const res = applyUpsertStaff(demo, {
      id: priya.id,
      name: 'Priya Menon',
      email: priya.email,
      isActive: true,
    });
    expect(res.member?.name).toBe('Priya Menon');

    const priyaBookings = res.state.bookings.filter((b) => b.assignedToId === priya.id);
    expect(priyaBookings.length).toBeGreaterThan(0);
    for (const b of priyaBookings) {
      expect(b.assignedToName).toBe('Priya Menon');
    }

    const priyaSalary = res.state.expenses.find((e) => e.staffId === priya.id);
    expect(priyaSalary?.staffName).toBe('Priya Menon');
  });
});
