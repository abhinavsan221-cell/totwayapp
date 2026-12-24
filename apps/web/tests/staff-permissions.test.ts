import { describe, expect, it } from 'vitest';
import {
  createCleanTotwayState,
  createDemoTotwayState,
  rupeesToPaise,
  type Booking,
  type DemoStoreState,
  type SessionUser,
} from '@totway/shared';
import {
  allowedBookingPatch,
  canAccessSection,
  canDelete,
  canEditBooking,
  canEditHospital,
  canExportExcel,
  canManageStaff,
  canManageWhatsAppConnection,
  canRecordLaterPayment,
  canSendWhatsAppFor,
  canSetStatus,
  canViewBooking,
  canViewWhatsAppLog,
  getDefaultSectionForUser,
  STAFF_ALLOWED_BOOKING_STATUSES,
  STAFF_ALLOWED_SECTIONS,
  type AppNavSection,
} from '../src/utils/permissions';
import {
  applyCreateBooking,
  applyDeleteHospital,
  applyDeletePackage,
  applyDeletePayment,
  applyDeleteStaff,
  applyRecordPayment,
  applyResetStaffPassword,
  applyToggleStaffActive,
  applyUpdateBooking,
  applyUpdateBookingStatus,
  applyUpsertHospital,
  applyUpsertStaff,
  authenticateUser,
  computeStaffActivity,
  migrateCachedStudioState,
} from '../src/store/studioLogic';
import { buildStudioExcelDatasets } from '../src/utils/exportExcel';

const ADMIN_USER: SessionUser = {
  id: 'admin-1',
  email: 'admin@totwaystudios.com',
  name: 'Totway Studios Admin',
  role: 'admin',
  lastLoginAt: '2026-12-24T09:00:00Z',
};

const PRIYA_USER: SessionUser = {
  id: 'staff-priya',
  staffId: 'staff-priya',
  email: 'priya@totwaystudios.com',
  name: 'Priya Nair',
  role: 'staff',
  lastLoginAt: '2026-12-24T09:00:00Z',
};

const KARTHIK_USER: SessionUser = {
  id: 'staff-karthik',
  staffId: 'staff-karthik',
  email: 'karthik@totwaystudios.com',
  name: 'Karthik Rao',
  role: 'staff',
  lastLoginAt: '2026-12-24T09:00:00Z',
};

describe('permissions.ts — Single Source of Truth RBAC', () => {
  it('restricts Staff navigation strictly to bookings, hospitals, and whatsapp while Admin accesses all sections', () => {
    const allSections: AppNavSection[] = [
      'dashboard',
      'bookings',
      'customers',
      'hospitals',
      'packages',
      'offers',
      'invoices',
      'payments',
      'whatsapp',
      'galleries',
      'settings',
    ];

    for (const sec of allSections) {
      expect(canAccessSection(ADMIN_USER, sec)).toBe(true);
      expect(canAccessSection(PRIYA_USER, sec)).toBe(STAFF_ALLOWED_SECTIONS.includes(sec));
      expect(canAccessSection(null, sec)).toBe(false);
    }

    expect(getDefaultSectionForUser(ADMIN_USER)).toBe('dashboard');
    expect(getDefaultSectionForUser(PRIYA_USER)).toBe('bookings');
  });

  it('enforces own-only booking view/edit and blocks Cancelled status for Staff', () => {
    const priyaBooking = { createdById: 'staff-priya' };
    const karthikBooking = { createdById: 'staff-karthik' };
    const adminBooking = { createdById: 'admin' };

    expect(canViewBooking(ADMIN_USER, priyaBooking)).toBe(true);
    expect(canViewBooking(ADMIN_USER, karthikBooking)).toBe(true);
    expect(canViewBooking(PRIYA_USER, priyaBooking)).toBe(true);
    expect(canViewBooking(PRIYA_USER, karthikBooking)).toBe(false);
    expect(canViewBooking(PRIYA_USER, adminBooking)).toBe(false);

    expect(canEditBooking(PRIYA_USER, priyaBooking)).toBe(true);
    expect(canEditBooking(PRIYA_USER, karthikBooking)).toBe(false);

    expect(STAFF_ALLOWED_BOOKING_STATUSES).not.toContain('cancelled');
    expect(canSetStatus(ADMIN_USER, 'cancelled')).toBe(true);
    expect(canSetStatus(PRIYA_USER, 'cancelled')).toBe(false);
    expect(canSetStatus(PRIYA_USER, 'shoot_done')).toBe(true);
    expect(canSetStatus(PRIYA_USER, 'completed')).toBe(true);
  });

  it('strips non-whitelisted fields and Cancelled status in allowedBookingPatch for Staff', () => {
    const maliciousPatch: Partial<Booking> = {
      shootDate: '2026-12-29',
      shootTime: '02:00 PM',
      status: 'cancelled',
      babyName: 'Baby Aarohi',
      notes: 'Updated note',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1StaffDrive',
      packageId: 'pkg-hospital-mini',
      originalPricePaise: 100,
      finalAmountPaise: 100,
      balanceDuePaise: 0,
      gstRate: 0,
      createdById: 'admin',
    };

    const staffFiltered = allowedBookingPatch(PRIYA_USER, maliciousPatch);
    expect(staffFiltered).toEqual({
      shootDate: '2026-12-29',
      shootTime: '02:00 PM',
      babyName: 'Baby Aarohi',
      notes: 'Updated note',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1StaffDrive',
    });
    expect(staffFiltered.status).toBeUndefined();
    expect(staffFiltered.packageId).toBeUndefined();
    expect(staffFiltered.finalAmountPaise).toBeUndefined();
    expect(staffFiltered.createdById).toBeUndefined();

    // Non-cancelled status IS allowed
    expect(allowedBookingPatch(PRIYA_USER, { status: 'editing' })).toEqual({ status: 'editing' });
    // Admin patch passes through intact
    expect(allowedBookingPatch(ADMIN_USER, maliciousPatch)).toEqual(maliciousPatch);
  });

  it('enforces hospital ownership, WhatsApp ownership, and strictly Admin-only privileges', () => {
    expect(canEditHospital(ADMIN_USER, { createdById: 'staff-priya' })).toBe(true);
    expect(canEditHospital(PRIYA_USER, { createdById: 'staff-priya' })).toBe(true);
    expect(canEditHospital(PRIYA_USER, { createdById: 'admin' })).toBe(false);
    expect(canEditHospital(PRIYA_USER, { createdById: 'staff-karthik' })).toBe(false);

    expect(canSendWhatsAppFor(ADMIN_USER, { createdById: 'staff-priya' })).toBe(true);
    expect(canSendWhatsAppFor(PRIYA_USER, { createdById: 'staff-priya' })).toBe(true);
    expect(canSendWhatsAppFor(PRIYA_USER, { createdById: 'staff-karthik' })).toBe(false);
    expect(canSendWhatsAppFor(PRIYA_USER, null)).toBe(false);

    expect(canViewWhatsAppLog(ADMIN_USER, { createdById: 'staff-priya' })).toBe(true);
    expect(canViewWhatsAppLog(PRIYA_USER, { createdById: 'staff-priya' })).toBe(true);
    expect(canViewWhatsAppLog(PRIYA_USER, { createdById: 'admin' })).toBe(false);

    expect(canDelete(ADMIN_USER)).toBe(true);
    expect(canDelete(PRIYA_USER)).toBe(false);
    expect(canRecordLaterPayment(ADMIN_USER)).toBe(true);
    expect(canRecordLaterPayment(PRIYA_USER)).toBe(false);
    expect(canManageWhatsAppConnection(ADMIN_USER)).toBe(true);
    expect(canManageWhatsAppConnection(PRIYA_USER)).toBe(false);
    expect(canManageStaff(ADMIN_USER)).toBe(true);
    expect(canManageStaff(PRIYA_USER)).toBe(false);
    expect(canExportExcel(ADMIN_USER)).toBe(true);
    expect(canExportExcel(PRIYA_USER)).toBe(false);
  });
});

describe('Authentication & Staff Lifecycle (studioLogic.ts)', () => {
  it('authenticates Admin and active Staff, and rejects wrong passwords and disabled Staff', () => {
    const demo = createDemoTotwayState();

    const adminRes = authenticateUser(demo, 'admin@totwaystudios.com', 'totway2026', 'admin');
    expect(adminRes.ok).toBe(true);
    if (adminRes.ok) {
      expect(adminRes.user.role).toBe('admin');
    }

    const priyaRes = authenticateUser(demo, 'PRIYA@totwaystudios.com', 'priya2026', 'staff');
    expect(priyaRes.ok).toBe(true);
    if (priyaRes.ok) {
      expect(priyaRes.user.role).toBe('staff');
      expect(priyaRes.user.staffId).toBe('staff-priya');
      expect(priyaRes.user.name).toBe('Priya Nair');
    }

    const wrongPw = authenticateUser(demo, 'priya@totwaystudios.com', 'wrongpass', 'staff');
    expect(wrongPw.ok).toBe(false);

    const disabledState = applyToggleStaffActive(demo, 'staff-priya');
    const disabledLogin = authenticateUser(
      disabledState,
      'priya@totwaystudios.com',
      'priya2026',
      'staff'
    );
    expect(disabledLogin.ok).toBe(false);
    if (!disabledLogin.ok) {
      expect(disabledLogin.error.toLowerCase()).toContain('disabled');
    }
  });

  it('manages Staff CRUD, prevents duplicate emails, resets passwords, and preserves past records on removal', () => {
    const demo = createDemoTotwayState();

    // Duplicate email rejected
    const dup = applyUpsertStaff(demo, {
      name: 'Another Priya',
      email: 'priya@totwaystudios.com',
      password: 'password123',
    });
    expect(dup.member).toBeNull();
    expect(dup.error).toMatch(/already exists/i);

    // Short password rejected
    const shortPw = applyUpsertStaff(demo, {
      name: 'Meera Menon',
      email: 'meera@totwaystudios.com',
      password: '123',
    });
    expect(shortPw.member).toBeNull();
    expect(shortPw.error).toMatch(/6 characters/i);

    // Create new staff cleanly
    const created = applyUpsertStaff(demo, {
      name: 'Meera Menon',
      email: 'meera@totwaystudios.com',
      password: 'meera2026',
    });
    expect(created.member).not.toBeNull();
    expect(created.isNew).toBe(true);

    // Reset password works and invalidates old password
    const resetRes = applyResetStaffPassword(created.state, created.member!.id, 'newpass99');
    expect(resetRes.ok).toBe(true);
    expect(
      authenticateUser(resetRes.state, 'meera@totwaystudios.com', 'meera2026', 'staff').ok
    ).toBe(false);
    expect(
      authenticateUser(resetRes.state, 'meera@totwaystudios.com', 'newpass99', 'staff').ok
    ).toBe(true);

    // Activity summary for Priya matches seeded demo records
    const priyaActivity = computeStaffActivity(resetRes.state, 'staff-priya');
    expect(priyaActivity.bookingsCount).toBeGreaterThan(0);
    expect(priyaActivity.hospitalsCount).toBeGreaterThan(0);

    // Removing Priya keeps all her past bookings & hospitals attributed to "Priya Nair"
    const priyaBookingsBefore = resetRes.state.bookings.filter(
      (b) => b.createdById === 'staff-priya'
    );
    const afterDelete = applyDeleteStaff(resetRes.state, 'staff-priya');
    expect(afterDelete.staff.some((s) => s.id === 'staff-priya')).toBe(false);
    const priyaBookingsAfter = afterDelete.bookings.filter(
      (b) => b.createdById === 'staff-priya'
    );
    expect(priyaBookingsAfter).toHaveLength(priyaBookingsBefore.length);
    for (const b of priyaBookingsAfter) {
      expect(b.createdByName).toBe('Priya Nair');
    }
  });
});

describe('Store-Level Staff Ownership & Guard Enforcement', () => {
  it('stamps createdBy on staff-created bookings and inline hospitals, and enforces edit/cancel/payment/delete guards', () => {
    const demo = createDemoTotwayState();

    // Staff creates booking with full wizard features: custom price, coupon, advance, existing customer, inline hospital, Drive link
    const createRes = applyCreateBooking(
      demo,
      {
        customerId: demo.customers[0]!.id,
        newHospital: {
          name: 'Aster CMI Hospital',
          address: 'Hebbal Outer Ring Rd',
          areaCity: 'Bengaluru',
        },
        packageId: demo.packages[1]!.id,
        offerId: demo.offers[0]!.id,
        customPriceOverridePaise: rupeesToPaise(9500),
        shootDate: '2026-12-28',
        shootTime: '11:00 AM',
        babyName: 'Baby Myra',
        driveFolderUrl: 'https://drive.google.com/drive/folders/1StaffMyraBackup',
        advancePaymentPaise: rupeesToPaise(3000),
        advancePaymentMethod: 'upi',
      },
      '2026-12-24T10:00:00Z',
      undefined,
      PRIYA_USER
    );

    const { booking, invoice } = createRes;
    let state = createRes.state;

    // Booking & inline hospital are stamped with Priya Nair
    expect(booking.createdById).toBe('staff-priya');
    expect(booking.createdByName).toBe('Priya Nair');
    const inlineHosp = state.hospitals.find((h) => h.id === booking.hospitalId)!;
    expect(inlineHosp.createdById).toBe('staff-priya');
    expect(inlineHosp.createdByName).toBe('Priya Nair');
    // Drive link is saved on booking but NEVER leaked into InvoiceSnapshot
    expect(booking.driveFolderUrl).toContain('1StaffMyraBackup');
    expect(JSON.stringify(invoice.snapshot)).not.toContain('drive.google.com');

    // Priya CAN edit her own booking's allowed fields, while disallowed fields & Cancelled are stripped
    const origAmount = booking.finalAmountPaise;
    const origPkg = booking.packageId;
    state = applyUpdateBooking(
      state,
      booking.id,
      {
        shootTime: '03:00 PM',
        notes: 'Confirmed with nurse station',
        finalAmountPaise: 100,
        packageId: demo.packages[0]!.id,
        status: 'cancelled',
      },
      '2026-12-24T11:00:00Z',
      PRIYA_USER
    );
    const updatedOwn = state.bookings.find((b) => b.id === booking.id)!;
    expect(updatedOwn.shootTime).toBe('03:00 PM');
    expect(updatedOwn.notes).toBe('Confirmed with nurse station');
    expect(updatedOwn.finalAmountPaise).toBe(origAmount);
    expect(updatedOwn.packageId).toBe(origPkg);
    expect(updatedOwn.status).not.toBe('cancelled');

    // Priya CANNOT cancel even her own booking via status updater
    state = applyUpdateBookingStatus(
      state,
      booking.id,
      'cancelled',
      '2026-12-24T11:10:00Z',
      PRIYA_USER
    );
    expect(state.bookings.find((b) => b.id === booking.id)!.status).not.toBe('cancelled');

    // Priya CAN advance her own booking to shoot_done
    state = applyUpdateBookingStatus(
      state,
      booking.id,
      'shoot_done',
      '2026-12-24T11:15:00Z',
      PRIYA_USER
    );
    expect(state.bookings.find((b) => b.id === booking.id)!.status).toBe('shoot_done');

    // Karthik CANNOT edit Priya's booking or change its status
    const beforeKarthik = state;
    const afterKarthikEdit = applyUpdateBooking(
      state,
      booking.id,
      { shootTime: '09:30 AM', notes: 'Hijacked' },
      '2026-12-24T11:20:00Z',
      KARTHIK_USER
    );
    expect(afterKarthikEdit).toBe(beforeKarthik);
    const afterKarthikStatus = applyUpdateBookingStatus(
      state,
      booking.id,
      'completed',
      '2026-12-24T11:25:00Z',
      KARTHIK_USER
    );
    expect(afterKarthikStatus).toBe(beforeKarthik);

    // Staff CANNOT record later payments or delete payments/hospitals/packages
    const staffPayAttempt = applyRecordPayment(
      state,
      {
        bookingId: booking.id,
        amountPaise: rupeesToPaise(1000),
        paymentMethod: 'cash',
        paymentType: 'installment',
      },
      '2026-12-24T12:00:00Z',
      undefined,
      PRIYA_USER
    );
    expect(staffPayAttempt.payment).toBeNull();
    expect(staffPayAttempt.state).toBe(state);

    const anyPaymentId = state.payments[0]!.id;
    expect(applyDeletePayment(state, anyPaymentId, undefined, PRIYA_USER)).toBe(state);
    expect(applyDeleteHospital(state, inlineHosp.id, PRIYA_USER)).toBe(state);
    expect(applyDeletePackage(state, state.packages[0]!.id, PRIYA_USER)).toBe(state);

    // Priya CAN edit her own hospital, but CANNOT edit Admin's hospital
    const ownHospEdit = applyUpsertHospital(
      state,
      {
        id: inlineHosp.id,
        name: 'Aster CMI Hospital — Maternity Wing',
        address: inlineHosp.address,
        areaCity: inlineHosp.areaCity,
        isActive: true,
      },
      PRIYA_USER
    );
    expect(ownHospEdit.hospital?.name).toBe('Aster CMI Hospital — Maternity Wing');

    const adminHosp = state.hospitals.find((h) => h.createdById === 'admin')!;
    const otherHospEdit = applyUpsertHospital(
      ownHospEdit.state,
      {
        id: adminHosp.id,
        name: 'Unauthorized Rename',
        address: adminHosp.address,
        areaCity: adminHosp.areaCity,
        isActive: true,
      },
      PRIYA_USER
    );
    expect(otherHospEdit.hospital).toBeNull();
    expect(otherHospEdit.error).toBeTruthy();

    // Admin CAN cancel and edit Priya's booking and delete Priya's hospital
    const adminCancelled = applyUpdateBookingStatus(
      ownHospEdit.state,
      booking.id,
      'cancelled',
      '2026-12-24T13:00:00Z',
      ADMIN_USER
    );
    expect(adminCancelled.bookings.find((b) => b.id === booking.id)!.status).toBe('cancelled');
    const adminDeletedHosp = applyDeleteHospital(adminCancelled, inlineHosp.id, ADMIN_USER);
    expect(adminDeletedHosp.hospitals.some((h) => h.id === inlineHosp.id)).toBe(false);
  });
});

describe('Cached State Migration & Excel Created By Attribution', () => {
  it('migrates legacy cached state lacking staff array and createdBy fields cleanly to Admin defaults', () => {
    const clean = createCleanTotwayState();
    const demo = createDemoTotwayState();

    // Simulate legacy state stripped of staff & createdBy metadata
    const legacy = {
      ...demo,
      hospitals: demo.hospitals.map(({ createdById: _a, createdByName: _b, ...rest }) => rest),
      bookings: demo.bookings.map(({ createdById: _a, createdByName: _b, ...rest }) => rest),
      whatsappLogs: demo.whatsappLogs.map(
        ({ createdById: _a, createdByName: _b, ...rest }) => rest
      ),
    } as unknown as DemoStoreState;
    delete (legacy as Partial<DemoStoreState>).staff;

    const migrated = migrateCachedStudioState(legacy);
    expect(migrated.staff.length).toBeGreaterThan(0);
    for (const h of migrated.hospitals) {
      expect(h.createdById).toBe('admin');
      expect(h.createdByName).toBe('Admin');
    }
    for (const b of migrated.bookings) {
      expect(b.createdById).toBe('admin');
      expect(b.createdByName).toBe('Admin');
    }
    for (const l of migrated.whatsappLogs) {
      expect(l.createdById).toBe('admin');
      expect(l.createdByName).toBe('Admin');
    }

    // Empty clean legacy state stays empty staff
    const legacyEmpty = { ...clean } as unknown as DemoStoreState;
    delete (legacyEmpty as Partial<DemoStoreState>).staff;
    expect(migrateCachedStudioState(legacyEmpty).staff).toEqual([]);
  });

  it('includes Created By column in both Bookings & Invoices and Hospitals Excel sheets', () => {
    const demo = createDemoTotwayState();
    const datasets = buildStudioExcelDatasets(demo, { year: 'all', month: 'all' });

    expect(datasets.bookingRows.length).toBeGreaterThan(0);
    for (const row of datasets.bookingRows) {
      expect(typeof row['Created By']).toBe('string');
      expect(String(row['Created By']).length).toBeGreaterThan(0);
    }
    expect(datasets.bookingRows.some((r) => r['Created By'] === 'Priya Nair')).toBe(true);
    expect(datasets.bookingRows.some((r) => r['Created By'] === 'Karthik Rao')).toBe(true);
    expect(datasets.bookingRows.some((r) => r['Created By'] === 'Admin')).toBe(true);

    expect(datasets.hospitalRows.length).toBeGreaterThan(0);
    for (const row of datasets.hospitalRows) {
      expect(typeof row['Created By']).toBe('string');
      expect(String(row['Created By']).length).toBeGreaterThan(0);
    }
    expect(datasets.hospitalRows.some((r) => r['Created By'] === 'Priya Nair')).toBe(true);
    expect(datasets.hospitalRows.some((r) => r['Created By'] === 'Admin')).toBe(true);
  });
});
