import { describe, expect, it } from 'vitest';
import staffDashboardSource from '../src/features/dashboard/StaffDashboardPage.tsx?raw';
import bookingFormSource from '../src/features/bookings/BookingFormModal.tsx?raw';
import hospitalsPageSource from '../src/features/hospitals/HospitalsPage.tsx?raw';
import invoicePreviewSource from '../src/features/invoices/InvoicePreviewModal.tsx?raw';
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
  canAddHospital,
  canAssignBooking,
  canDelete,
  canEditBooking,
  canEditHospital,
  canExportExcel,
  canManageStaff,
  canManageWhatsAppConnection,
  canRecordPaymentFor,
  canSendWhatsAppFor,
  canSetStatus,
  canViewBooking,
  canViewHospitalRevenue,
  canViewWhatsAppLog,
  getBookingOwnerId,
  getDefaultSectionForUser,
  STAFF_ALLOWED_BOOKING_STATUSES,
  STAFF_ALLOWED_SECTIONS,
  type AppNavSection,
} from '../src/utils/permissions';
import {
  applyAssignBooking,
  applyCreateBooking,
  applyDeleteHospital,
  applyDeletePackage,
  applyDeletePayment,
  applyDeleteStaff,
  applyRecordPayment,
  applyResetStaffPassword,
  applyReviseNewBooking,
  applySetBookingPaidStatus,
  applyToggleStaffActive,
  applyUpdateBooking,
  applyUpdateBookingStatus,
  applyUpsertHospital,
  applyUpsertStaff,
  authenticateUser,
  computeStaffActivity,
  migrateCachedStudioState,
} from '../src/store/studioLogic';
import { formatRoomBadge } from '../src/utils/formatters';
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
  it('restricts Staff navigation strictly to Staff Home (dashboard), bookings, invoices, hospitals, and whatsapp while Admin accesses all sections', () => {
    const allSections: AppNavSection[] = [
      'dashboard',
      'bookings',
      'customers',
      'hospitals',
      'packages',
      'offers',
      'invoices',
      'payments',
      'expenses',
      'editor',
      'whatsapp',
      'galleries',
      'team',
      'settings',
    ];

    for (const sec of allSections) {
      expect(canAccessSection(ADMIN_USER, sec)).toBe(true);
      expect(canAccessSection(PRIYA_USER, sec)).toBe(STAFF_ALLOWED_SECTIONS.includes(sec));
      expect(canAccessSection(null, sec)).toBe(false);
    }

    expect(STAFF_ALLOWED_SECTIONS).toEqual([
      'dashboard',
      'bookings',
      'invoices',
      'hospitals',
      'whatsapp',
    ]);
    expect(getDefaultSectionForUser(ADMIN_USER)).toBe('dashboard');
    expect(getDefaultSectionForUser(PRIYA_USER)).toBe('dashboard');
  });

  it('enforces own & assigned booking view/edit and blocks Cancelled status for Staff', () => {
    const priyaBooking = { createdById: 'staff-priya', assignedToId: 'staff-priya' };
    const adminAssignedToPriya = { createdById: 'admin', assignedToId: 'staff-priya' };
    const karthikBooking = { createdById: 'staff-karthik', assignedToId: 'staff-karthik' };
    const adminBooking = { createdById: 'admin', assignedToId: 'admin' };

    expect(canViewBooking(ADMIN_USER, priyaBooking)).toBe(true);
    expect(canViewBooking(ADMIN_USER, karthikBooking)).toBe(true);
    expect(canViewBooking(PRIYA_USER, priyaBooking)).toBe(true);
    expect(canViewBooking(PRIYA_USER, adminAssignedToPriya)).toBe(true);
    expect(canViewBooking(PRIYA_USER, karthikBooking)).toBe(false);
    expect(canViewBooking(PRIYA_USER, adminBooking)).toBe(false);

    expect(canEditBooking(PRIYA_USER, adminAssignedToPriya)).toBe(true);
    expect(canEditBooking(PRIYA_USER, karthikBooking)).toBe(false);

    expect(STAFF_ALLOWED_BOOKING_STATUSES).not.toContain('cancelled');
    expect(canSetStatus(ADMIN_USER, 'cancelled')).toBe(true);
    expect(canSetStatus(PRIYA_USER, 'cancelled')).toBe(false);
    expect(canSetStatus(PRIYA_USER, 'shoot_done')).toBe(true);
    expect(canSetStatus(PRIYA_USER, 'completed')).toBe(true);
  });

  it('strips non-whitelisted fields (including assignedToId and Cancelled) in allowedBookingPatch for Staff', () => {
    const maliciousPatch: Partial<Booking> = {
      shootDate: '2026-12-29',
      shootTime: '02:00 PM',
      roomNumber: '312',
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
      assignedToId: 'staff-karthik',
    };

    const staffFiltered = allowedBookingPatch(PRIYA_USER, maliciousPatch);
    expect(staffFiltered).toEqual({
      shootDate: '2026-12-29',
      shootTime: '02:00 PM',
      roomNumber: '312',
      babyName: 'Baby Aarohi',
      notes: 'Updated note',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1StaffDrive',
    });
    expect(staffFiltered.status).toBeUndefined();
    expect(staffFiltered.packageId).toBeUndefined();
    expect(staffFiltered.finalAmountPaise).toBeUndefined();
    expect(staffFiltered.createdById).toBeUndefined();
    expect(staffFiltered.assignedToId).toBeUndefined();

    // Non-cancelled status IS allowed
    expect(allowedBookingPatch(PRIYA_USER, { status: 'editing' })).toEqual({ status: 'editing' });
    // Admin patch passes through intact
    expect(allowedBookingPatch(ADMIN_USER, maliciousPatch)).toEqual(maliciousPatch);
  });

  it('enforces hospital revenue hiding, balance collection ownership, WhatsApp ownership, and Admin-only controls', () => {
    const priyaBooking = { createdById: 'staff-priya', assignedToId: 'staff-priya' };
    const karthikBooking = { createdById: 'staff-karthik', assignedToId: 'staff-karthik' };

    expect(canViewHospitalRevenue(ADMIN_USER)).toBe(true);
    expect(canViewHospitalRevenue(PRIYA_USER)).toBe(false);

    expect(canAssignBooking(ADMIN_USER)).toBe(true);
    expect(canAssignBooking(PRIYA_USER)).toBe(false);

    expect(canRecordPaymentFor(ADMIN_USER, karthikBooking)).toBe(true);
    expect(canRecordPaymentFor(PRIYA_USER, priyaBooking)).toBe(true);
    expect(canRecordPaymentFor(PRIYA_USER, karthikBooking)).toBe(false);
    expect(canRecordPaymentFor(PRIYA_USER, null)).toBe(false);

    expect(canAddHospital(ADMIN_USER)).toBe(true);
    expect(canAddHospital(PRIYA_USER)).toBe(false);
    expect(canEditHospital(ADMIN_USER, { createdById: 'staff-priya' })).toBe(true);
    expect(canEditHospital(PRIYA_USER, { createdById: 'staff-priya' })).toBe(false);
    expect(canEditHospital(PRIYA_USER, { createdById: 'admin' })).toBe(false);
    expect(canEditHospital(PRIYA_USER, { createdById: 'staff-karthik' })).toBe(false);

    expect(canSendWhatsAppFor(ADMIN_USER, priyaBooking)).toBe(true);
    expect(canSendWhatsAppFor(PRIYA_USER, priyaBooking)).toBe(true);
    expect(canSendWhatsAppFor(PRIYA_USER, karthikBooking)).toBe(false);
    expect(canSendWhatsAppFor(PRIYA_USER, null)).toBe(false);

    expect(canViewWhatsAppLog(ADMIN_USER, { createdById: 'staff-priya' })).toBe(true);
    expect(canViewWhatsAppLog(PRIYA_USER, { createdById: 'staff-priya' })).toBe(true);
    expect(canViewWhatsAppLog(PRIYA_USER, { createdById: 'admin' })).toBe(false);

    expect(canDelete(ADMIN_USER)).toBe(true);
    expect(canDelete(PRIYA_USER)).toBe(false);
    expect(canManageWhatsAppConnection(ADMIN_USER)).toBe(true);
    expect(canManageWhatsAppConnection(PRIYA_USER)).toBe(false);
    expect(canManageStaff(ADMIN_USER)).toBe(true);
    expect(canManageStaff(PRIYA_USER)).toBe(false);
    expect(canExportExcel(ADMIN_USER)).toBe(true);
    expect(canExportExcel(PRIYA_USER)).toBe(false);
  });
});

describe('Authentication, Staff Lifecycle & Performance Metrics (studioLogic.ts)', () => {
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

  it('manages Staff CRUD, tracks rich performance metrics, and preserves past records on removal', () => {
    const demo = createDemoTotwayState();

    const dup = applyUpsertStaff(demo, {
      name: 'Another Priya',
      email: 'priya@totwaystudios.com',
      password: 'password123',
    });
    expect(dup.member).toBeNull();
    expect(dup.error).toMatch(/already exists/i);

    const shortPw = applyUpsertStaff(demo, {
      name: 'Meera Menon',
      email: 'meera@totwaystudios.com',
      password: '123',
    });
    expect(shortPw.member).toBeNull();
    expect(shortPw.error).toMatch(/6 characters/i);

    const created = applyUpsertStaff(demo, {
      name: 'Meera Menon',
      email: 'meera@totwaystudios.com',
      password: 'meera2026',
    });
    expect(created.member).not.toBeNull();
    expect(created.isNew).toBe(true);

    const resetRes = applyResetStaffPassword(created.state, created.member!.id, 'newpass99');
    expect(resetRes.ok).toBe(true);
    expect(
      authenticateUser(resetRes.state, 'meera@totwaystudios.com', 'meera2026', 'staff').ok
    ).toBe(false);
    expect(
      authenticateUser(resetRes.state, 'meera@totwaystudios.com', 'newpass99', 'staff').ok
    ).toBe(true);

    const todayISO = new Date().toISOString().slice(0, 10);
    const priyaActivity = computeStaffActivity(resetRes.state, 'staff-priya', todayISO);
    expect(priyaActivity.bookingsCount).toBeGreaterThan(0);
    expect(priyaActivity.todayCount).toBeGreaterThan(0);
    expect(priyaActivity.revenuePaise).toBeGreaterThan(0);
    expect(priyaActivity.hospitalsCount).toBeGreaterThan(0);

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

describe('Booking Assignment, Hospital Balance Collection & Guard Enforcement', () => {
  it('allows Admin to assign/reassign bookings to staff, transfers ownership cleanly, and blocks Staff reassignment', () => {
    const demo = createDemoTotwayState();
    const adminOwned = demo.bookings.find((b) => getBookingOwnerId(b) === 'admin')!;
    expect(canViewBooking(PRIYA_USER, adminOwned)).toBe(false);

    // Staff cannot reassign bookings
    const staffAssignAttempt = applyAssignBooking(
      demo,
      adminOwned.id,
      'staff-priya',
      '2026-12-25T08:00:00Z',
      PRIYA_USER
    );
    expect(staffAssignAttempt.assignedName).toBeNull();
    expect(staffAssignAttempt.state).toBe(demo);

    // Admin assigns booking to Priya -> Priya can now view/edit it while createdById stays 'admin'
    const assigned = applyAssignBooking(
      demo,
      adminOwned.id,
      'staff-priya',
      '2026-12-25T08:05:00Z',
      ADMIN_USER
    );
    expect(assigned.assignedName).toBe('Priya Nair');
    const updatedBk = assigned.state.bookings.find((b) => b.id === adminOwned.id)!;
    expect(updatedBk.createdById).toBe('admin');
    expect(updatedBk.assignedToId).toBe('staff-priya');
    expect(updatedBk.assignedToName).toBe('Priya Nair');
    expect(canViewBooking(PRIYA_USER, updatedBk)).toBe(true);
    expect(canViewBooking(KARTHIK_USER, updatedBk)).toBe(false);

    // Admin reassigns booking to Karthik -> transfers smoothly from Priya to Karthik
    const reassigned = applyAssignBooking(
      assigned.state,
      adminOwned.id,
      'staff-karthik',
      '2026-12-25T08:10:00Z',
      ADMIN_USER
    );
    const nextBk = reassigned.state.bookings.find((b) => b.id === adminOwned.id)!;
    expect(canViewBooking(KARTHIK_USER, nextBk)).toBe(true);
    expect(canViewBooking(PRIYA_USER, nextBk)).toBe(false);
  });

  it('stamps createdBy & assignedTo, blocks Staff from adding/editing hospitals, supports roomNumber, and enforces ownership guards', () => {
    const demo = createDemoTotwayState();

    // Staff CANNOT create an inline new hospital during booking creation
    expect(() =>
      applyCreateBooking(
        demo,
        {
          customerId: demo.customers[0]!.id,
          newHospital: {
            name: 'Aster CMI Hospital',
            address: 'Hebbal Outer Ring Rd',
            areaCity: 'Bengaluru',
          },
          packageId: demo.packages[1]!.id,
          shootDate: '2026-12-28',
          shootTime: '11:00 AM',
          advancePaymentPaise: 0,
          advancePaymentMethod: 'upi',
        },
        '2026-12-24T10:00:00Z',
        undefined,
        PRIYA_USER
      )
    ).toThrow(/only admin can add new hospitals/i);

    // Staff chooses an existing hospital and sets an optional roomNumber
    const existingHosp = demo.hospitals[0]!;
    const createRes = applyCreateBooking(
      demo,
      {
        customerId: demo.customers[0]!.id,
        hospitalId: existingHosp.id,
        packageId: demo.packages[1]!.id,
        offerId: demo.offers[0]!.id,
        customPriceOverridePaise: rupeesToPaise(9500),
        shootDate: '2026-12-28',
        shootTime: '11:00 AM',
        roomNumber: '412',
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

    expect(booking.createdById).toBe('staff-priya');
    expect(booking.assignedToId).toBe('staff-priya');
    expect(booking.assignedToName).toBe('Priya Nair');
    expect(booking.roomNumber).toBe('412');
    expect(invoice.snapshot.roomNumber).toBe('412');
    expect(JSON.stringify(invoice.snapshot)).not.toContain('drive.google.com');

    // Priya CAN edit allowed fields (including roomNumber & babyPhotoUrl), while disallowed fields & Cancelled are stripped
    const origAmount = booking.finalAmountPaise;
    state = applyUpdateBooking(
      state,
      booking.id,
      {
        shootTime: '03:00 PM',
        roomNumber: 'Suite 5A',
        babyPhotoUrl: 'data:image/jpeg;base64,TESTPHOTO',
        notes: 'Confirmed with nurse station',
        finalAmountPaise: 100,
        packageId: demo.packages[0]!.id,
        status: 'cancelled',
      },
      '2026-12-24T11:00:00Z',
      PRIYA_USER
    );
    const updatedOwn = state.bookings.find((b) => b.id === booking.id)!;
    const syncedInv = state.invoices.find((i) => i.bookingId === booking.id)!;
    expect(updatedOwn.shootTime).toBe('03:00 PM');
    expect(updatedOwn.roomNumber).toBe('Suite 5A');
    expect(syncedInv.snapshot.roomNumber).toBe('Suite 5A');
    expect(updatedOwn.babyPhotoUrl).toBe('data:image/jpeg;base64,TESTPHOTO');
    expect(updatedOwn.finalAmountPaise).toBe(origAmount);
    expect(updatedOwn.status).not.toBe('cancelled');

    // Priya CANNOT cancel even her own booking
    state = applyUpdateBookingStatus(
      state,
      booking.id,
      'cancelled',
      '2026-12-24T11:10:00Z',
      PRIYA_USER
    );
    expect(state.bookings.find((b) => b.id === booking.id)!.status).not.toBe('cancelled');

    // Priya CAN collect a balance payment on her OWN booking!
    const priyaCollect = applyRecordPayment(
      state,
      {
        bookingId: booking.id,
        amountPaise: rupeesToPaise(2000),
        paymentMethod: 'upi',
        paymentType: 'installment',
        referenceNo: 'UPI-FIELD-01',
      },
      '2026-12-24T12:00:00Z',
      undefined,
      PRIYA_USER
    );
    expect(priyaCollect.payment).not.toBeNull();
    expect(priyaCollect.payment!.collectedById).toBe('staff-priya');
    expect(priyaCollect.payment!.collectedByName).toBe('Priya Nair');
    state = priyaCollect.state;
    const afterCollect = state.bookings.find((b) => b.id === booking.id)!;
    expect(afterCollect.amountPaidPaise).toBe(rupeesToPaise(5000));
    expect(afterCollect.balanceDuePaise).toBe(booking.finalAmountPaise - rupeesToPaise(5000));

    // Karthik CANNOT collect a payment on Priya's booking!
    const karthikCollectAttempt = applyRecordPayment(
      state,
      {
        bookingId: booking.id,
        amountPaise: rupeesToPaise(1000),
        paymentMethod: 'cash',
        paymentType: 'installment',
      },
      '2026-12-24T12:15:00Z',
      undefined,
      KARTHIK_USER
    );
    expect(karthikCollectAttempt.payment).toBeNull();
    expect(karthikCollectAttempt.state).toBe(state);

    // Staff STILL CANNOT delete payments, hospitals, or packages
    const collectedPaymentId = priyaCollect.payment!.id;
    expect(applyDeletePayment(state, collectedPaymentId, undefined, PRIYA_USER)).toBe(state);
    expect(applyDeleteHospital(state, existingHosp.id, PRIYA_USER)).toBe(state);
    expect(applyDeletePackage(state, state.packages[0]!.id, PRIYA_USER)).toBe(state);

    // Staff CANNOT add a new hospital OR edit any hospital (Admin only!)
    const staffAddHosp = applyUpsertHospital(
      state,
      {
        name: 'Unauthorized Staff Hospital',
        address: 'Main Rd',
        areaCity: 'Bengaluru',
        isActive: true,
      },
      PRIYA_USER
    );
    expect(staffAddHosp.hospital).toBeNull();
    expect(staffAddHosp.error).toMatch(/only admin/i);

    const priyaCreatedHosp = state.hospitals.find((h) => h.createdById === 'staff-priya')!;
    const staffEditOwnHosp = applyUpsertHospital(
      state,
      {
        id: priyaCreatedHosp.id,
        name: 'Unauthorized Rename',
        address: priyaCreatedHosp.address,
        areaCity: priyaCreatedHosp.areaCity,
        isActive: true,
      },
      PRIYA_USER
    );
    expect(staffEditOwnHosp.hospital).toBeNull();
    expect(staffEditOwnHosp.error).toMatch(/only admin/i);

    // Admin CAN add and edit hospitals cleanly
    const adminAddHosp = applyUpsertHospital(
      state,
      {
        name: 'Aster CMI Hospital',
        address: 'Hebbal Outer Ring Rd',
        areaCity: 'Bengaluru',
        isActive: true,
      },
      ADMIN_USER
    );
    expect(adminAddHosp.hospital?.name).toBe('Aster CMI Hospital');
    expect(adminAddHosp.isNew).toBe(true);
  });

  it('supports Paid/Not Paid invoice toggling and Back-to-Edit booking revision without duplicates', () => {
    const demo = createDemoTotwayState();
    const initialBookingsCount = demo.bookings.length;
    const initialCustomersCount = demo.customers.length;
    const hospA = demo.hospitals[0]!;
    const hospB = demo.hospitals[1]!;
    const pkgMini = demo.packages[0]!;
    const pkgClassic = demo.packages[1]!;

    // 1. Staff creates a new booking marked PAID by default with Room Number 309
    const paidFirst = applyCreateBooking(
      demo,
      {
        newCustomer: {
          name: 'Deepak & Swathi Rao',
          whatsappNumber: '+91 98450 77889',
          babyName: 'Baby Kiaan',
        },
        hospitalId: hospA.id,
        packageId: pkgMini.id,
        shootDate: '2026-12-29',
        shootTime: '11:00 AM',
        roomNumber: '309',
        advancePaymentPaise: rupeesToPaise(100000), // full paid
        advancePaymentMethod: 'upi',
      },
      '2026-12-28T09:00:00Z',
      undefined,
      PRIYA_USER
    );
    expect(paidFirst.booking.paymentStatus).toBe('paid');
    expect(paidFirst.booking.balanceDuePaise).toBe(0);
    expect(paidFirst.invoice.status).toBe('paid');
    expect(paidFirst.booking.roomNumber).toBe('309');

    // 2. Toggle Paid -> Not Paid right on the invoice (for own booking)
    const toggledUnpaid = applySetBookingPaidStatus(
      paidFirst.state,
      paidFirst.booking.id,
      'unpaid',
      'upi',
      '2026-12-28T09:02:00Z',
      undefined,
      PRIYA_USER
    );
    expect(toggledUnpaid.booking?.paymentStatus).toBe('unpaid');
    expect(toggledUnpaid.booking?.amountPaidPaise).toBe(0);
    expect(toggledUnpaid.invoice?.status).toBe('unpaid');
    expect(
      toggledUnpaid.state.payments.filter((p) => p.bookingId === paidFirst.booking.id)
    ).toHaveLength(0);

    // Another staff member CANNOT toggle Priya's invoice Paid/Not Paid
    const karthikToggle = applySetBookingPaidStatus(
      toggledUnpaid.state,
      paidFirst.booking.id,
      'paid',
      'cash',
      '2026-12-28T09:03:00Z',
      undefined,
      KARTHIK_USER
    );
    expect(karthikToggle.booking).toBeNull();
    expect(karthikToggle.state).toBe(toggledUnpaid.state);

    // 3. Step Back from Step 4 and revise Room Number, Customer Name, Hospital, Package & Paid status in place
    const revised = applyReviseNewBooking(
      toggledUnpaid.state,
      paidFirst.booking.id,
      {
        customerId: paidFirst.booking.customerId,
        newCustomer: {
          name: 'Deepak & Swathi Menon',
          whatsappNumber: '+91 98450 77889',
          babyName: 'Baby Kiaan',
        },
        hospitalId: hospB.id,
        packageId: pkgClassic.id,
        shootDate: '2026-12-30',
        shootTime: '03:00 PM',
        roomNumber: 'Suite 4B',
        advancePaymentPaise: rupeesToPaise(50000), // full paid
        advancePaymentMethod: 'cash',
      },
      '2026-12-28T09:05:00Z',
      undefined,
      PRIYA_USER
    );

    // Zero duplicate bookings, zero duplicate customers, same bookingCode & invoiceNumber!
    expect(revised.state.bookings).toHaveLength(initialBookingsCount + 1);
    expect(revised.state.customers).toHaveLength(initialCustomersCount + 1);
    expect(revised.booking.id).toBe(paidFirst.booking.id);
    expect(revised.booking.bookingCode).toBe(paidFirst.booking.bookingCode);
    expect(revised.invoice.invoiceNumber).toBe(paidFirst.invoice.invoiceNumber);
    expect(revised.booking.hospitalId).toBe(hospB.id);
    expect(revised.booking.roomNumber).toBe('Suite 4B');
    expect(revised.invoice.snapshot.roomNumber).toBe('Suite 4B');
    expect(revised.invoice.snapshot.customerName).toBe('Deepak & Swathi Menon');
    expect(revised.booking.packageId).toBe(pkgClassic.id);
    expect(revised.booking.paymentStatus).toBe('paid');
    expect(revised.invoice.status).toBe('paid');
  });

  it('formats room numbers cleanly and enforces Staff UX simplification invariants in source', () => {
    expect(formatRoomBadge('312')).toBe('Room 312');
    expect(formatRoomBadge('Room 312')).toBe('Room 312');
    expect(formatRoomBadge('Suite 4B')).toBe('Suite 4B');
    expect(formatRoomBadge('   ')).toBeNull();
    expect(formatRoomBadge(undefined)).toBeNull();

    // Staff Home must NOT show To Collect, CollectBalanceModal, Add Hospital, or rupee formatINR
    expect(staffDashboardSource).not.toContain('To Collect');
    expect(staffDashboardSource).not.toContain('CollectBalanceModal');
    expect(staffDashboardSource).not.toContain('Add Hospital');
    expect(staffDashboardSource).not.toContain('formatINR');

    // Booking wizard puts Room Number (Optional) BEFORE Customer Name, defaults to Paid, and has Back to Edit
    const roomIdx = bookingFormSource.indexOf('Room Number (Optional)');
    const custIdx = bookingFormSource.indexOf('Customer Name');
    expect(roomIdx).toBeGreaterThan(-1);
    expect(custIdx).toBeGreaterThan(roomIdx);
    expect(bookingFormSource).toContain("useState<'paid' | 'unpaid'>('paid')");
    expect(bookingFormSource).toContain('Back to Edit');
    expect(bookingFormSource).toContain('allowAddHospital');

    // HospitalsPage restricts Add Hospital via allowAddHospital; InvoicePreviewModal has Paid / Not Paid switch
    expect(hospitalsPageSource).toContain('allowAddHospital');
    expect(invoicePreviewSource).toContain('setBookingPaidStatus');
    expect(invoicePreviewSource).toContain('Back to Booking');
  });
});

describe('Cached State Migration & Excel Created By / Assigned To Attribution', () => {
  it('migrates legacy cached state cleanly with Admin default attribution and assignedTo fallback', () => {
    const clean = createCleanTotwayState();
    const demo = createDemoTotwayState();

    const legacy = {
      ...demo,
      hospitals: demo.hospitals.map(({ createdById: _a, createdByName: _b, ...rest }) => rest),
      bookings: demo.bookings.map(
        ({ createdById: _a, createdByName: _b, assignedToId: _c, assignedToName: _d, ...rest }) =>
          rest
      ),
      whatsappLogs: demo.whatsappLogs.map(
        ({ createdById: _a, createdByName: _b, ...rest }) => rest
      ),
    } as unknown as DemoStoreState;
    delete (legacy as Partial<DemoStoreState>).staff;

    const migrated = migrateCachedStudioState(legacy);
    expect(migrated.staff.length).toBeGreaterThan(0);
    for (const b of migrated.bookings) {
      expect(b.createdById).toBe('admin');
      expect(b.createdByName).toBe('Admin');
      expect(b.assignedToId).toBe('admin');
      expect(b.assignedToName).toBe('Admin');
    }

    const legacyEmpty = { ...clean } as unknown as DemoStoreState;
    delete (legacyEmpty as Partial<DemoStoreState>).staff;
    expect(migrateCachedStudioState(legacyEmpty).staff).toEqual([]);
  });

  it('includes Created By and Assigned To columns on Bookings & Invoices and Created By on Hospitals', () => {
    const demo = createDemoTotwayState();
    const datasets = buildStudioExcelDatasets(demo, { year: 'all', month: 'all' });

    const bk102Row = datasets.bookingRows.find((r) => r['Booking ID'] === 'BK102')!;
    expect(bk102Row['Created By']).toBe('Admin');
    expect(bk102Row['Assigned To']).toBe('Karthik Rao');

    const bk101Row = datasets.bookingRows.find((r) => r['Booking ID'] === 'BK101')!;
    expect(bk101Row['Created By']).toBe('Priya Nair');
    expect(bk101Row['Assigned To']).toBe('Priya Nair');
    expect(bk101Row['Room No']).toBe('312');

    expect(datasets.hospitalRows.some((r) => r['Created By'] === 'Priya Nair')).toBe(true);
    expect(datasets.hospitalRows.some((r) => r['Created By'] === 'Admin')).toBe(true);
  });
});
