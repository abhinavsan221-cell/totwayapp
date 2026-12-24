import { describe, expect, it } from 'vitest';
import invoiceModalSource from '../src/features/invoices/InvoicePreviewModal.tsx?raw';
import packagesSource from '../src/features/packages/PackagesPage.tsx?raw';
import {
  createCleanTotwayState,
  createDemoTotwayState,
  paiseToRupees,
  rupeesToPaise,
  validateOfferForBooking,
  type DemoStoreState,
} from '@totway/shared';
import {
  buildStudioExcelDatasets,
  computeMonthlyBreakdown,
  getAvailableReportYears,
} from '../src/utils/exportExcel';
import { compareTimeSlots } from '../src/utils/formatters';
import {
  applyCreateBooking,
  applyDeleteHospital,
  applyDeletePackage,
  applyDeletePayment,
  applyRecordPayment,
  applyUpdateBooking,
  applyUpdateBookingStatus,
  applyUpsertCustomer,
  computeCustomerSummary,
  computeInvoicesSummary,
  computeMonthlyRevenueSeries,
} from '../src/store/studioLogic';

function buildMultiYearTestState(): DemoStoreState {
  let seq = 1;
  const idGen = (prefix: string) => `${prefix}-t${seq++}`;
  let state = createCleanTotwayState();

  // Add 2 hospitals
  const hospA = {
    id: 'hosp-a',
    name: 'Cloudnine Hospital — Old Airport',
    address: '115 HAL Rd',
    areaCity: 'Bengaluru',
    isActive: true,
    createdAt: '2025-01-01T08:00:00Z',
    createdById: 'admin',
    createdByName: 'Admin',
  };
  const hospB = {
    id: 'hosp-b',
    name: 'Motherhood — Indiranagar',
    address: '324 CMH Rd',
    areaCity: 'Bengaluru',
    isActive: true,
    createdAt: '2025-01-01T08:00:00Z',
    createdById: 'admin',
    createdByName: 'Admin',
  };
  state = { ...state, hospitals: [hospA, hospB] };

  // Zero-booking customer added in 2026-06 with Private Drive link
  const zeroBookingCustRes = applyUpsertCustomer(
    state,
    {
      name: 'Kavya & Nikhil Rao',
      whatsappNumber: '+91 98450 99887',
      email: 'kavya@example.com',
      babyName: 'Baby Tara',
      primaryHospitalId: hospA.id,
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_Kavya_ZeroBookings',
      notes: 'Enquiry for newborn home session',
    },
    '2026-06-15T10:00:00Z',
    idGen
  );
  state = zeroBookingCustRes.state;

  const pkgMini = state.packages[0]!; // ₹5,999
  const pkgClassic = state.packages[1]!; // ₹9,999
  const pkgRoyal = state.packages[3]!; // ₹23,999

  // Booking 1: 2027-02-10 03:00 PM (intentionally created out of order to verify sorting!)
  let res = applyCreateBooking(
    state,
    {
      newCustomer: {
        name: 'Future 2027 Family',
        whatsappNumber: '+91 98000 11111',
        babyName: 'Baby Leo',
      },
      hospitalId: hospB.id,
      packageId: pkgClassic.id,
      shootDate: '2027-02-10',
      shootTime: '03:00 PM',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_Future2027',
      advancePaymentPaise: rupeesToPaise(4000),
      advancePaymentMethod: 'upi',
    },
    '2027-02-01T09:00:00Z',
    idGen
  );
  state = res.state;

  // Booking 2: 2025-11-20 01:00 PM (completed, fully paid)
  res = applyCreateBooking(
    state,
    {
      newCustomer: {
        name: 'Aarav 2025 Family',
        whatsappNumber: '+91 98000 22222',
        babyName: 'Baby Aarav',
      },
      hospitalId: hospA.id,
      packageId: pkgMini.id,
      shootDate: '2025-11-20',
      shootTime: '01:00 PM',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_2025Nov',
      advancePaymentPaise: rupeesToPaise(10000), // exceeds total -> clamps balance to 0
      advancePaymentMethod: 'upi',
    },
    '2025-11-15T09:00:00Z',
    idGen
  );
  state = applyUpdateBookingStatus(res.state, res.booking.id, 'completed', '2025-11-25T10:00:00Z');

  // Booking 3: 2026-12-10 03:00 PM (active partial)
  res = applyCreateBooking(
    state,
    {
      newCustomer: {
        name: 'Dec Afternoon Family',
        whatsappNumber: '+91 98000 33333',
        babyName: 'Baby Diya',
      },
      hospitalId: hospA.id,
      packageId: pkgClassic.id,
      shootDate: '2026-12-10',
      shootTime: '03:00 PM',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_DecAfternoon',
      advancePaymentPaise: rupeesToPaise(3000),
      advancePaymentMethod: 'cash',
    },
    '2026-12-01T10:00:00Z',
    idGen
  );
  state = res.state;

  // Booking 4: 2026-12-10 09:30 AM (same day, earlier morning slot to verify chronological sort!)
  res = applyCreateBooking(
    state,
    {
      newCustomer: {
        name: 'Dec Morning Family',
        whatsappNumber: '+91 98000 44444',
        babyName: 'Baby Reyansh',
      },
      hospitalId: hospB.id,
      packageId: pkgRoyal.id,
      offerId: 'off-royal-special', // package-specific ₹2,000 off
      shootDate: '2026-12-10',
      shootTime: '09:30 AM',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_DecMorning',
      advancePaymentPaise: rupeesToPaise(5000),
      advancePaymentMethod: 'bank_transfer',
    },
    '2026-12-02T10:00:00Z',
    idGen
  );
  state = res.state;

  // Booking 5: 2026-03-05 CANCELLED (sole booking in March 2026 -> must NOT create ghost 0 bucket!)
  res = applyCreateBooking(
    state,
    {
      newCustomer: {
        name: 'Cancelled March Family',
        whatsappNumber: '+91 98000 55555',
        babyName: 'Baby Vihaan',
      },
      hospitalId: hospA.id,
      packageId: pkgClassic.id,
      shootDate: '2026-03-05',
      shootTime: '11:00 AM',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_CancelledMar',
      advancePaymentPaise: rupeesToPaise(2000),
      advancePaymentMethod: 'upi',
    },
    '2026-03-01T10:00:00Z',
    idGen
  );
  state = applyUpdateBookingStatus(res.state, res.booking.id, 'cancelled', '2026-03-03T10:00:00Z');

  // Booking 6: 2026-12-18 CANCELLED (cancelled booking inside an active month)
  res = applyCreateBooking(
    state,
    {
      newCustomer: {
        name: 'Cancelled Dec Family',
        whatsappNumber: '+91 98000 66666',
        babyName: 'Baby Ira',
      },
      hospitalId: hospB.id,
      packageId: pkgMini.id,
      shootDate: '2026-12-18',
      shootTime: '11:00 AM',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_CancelledDec',
      advancePaymentPaise: rupeesToPaise(1000),
      advancePaymentMethod: 'upi',
    },
    '2026-12-05T10:00:00Z',
    idGen
  );
  state = applyUpdateBookingStatus(res.state, res.booking.id, 'cancelled', '2026-12-06T10:00:00Z');

  return state;
}

describe('Excel Export & Multi-Year Reporting', () => {
  it('returns available report years sorted descending including 2025, 2026, 2027', () => {
    const state = buildMultiYearTestState();
    const years = getAvailableReportYears(state);
    expect(years).toContain(2025);
    expect(years).toContain(2026);
    expect(years).toContain(2027);
    for (let i = 1; i < years.length; i++) {
      expect(years[i - 1]!).toBeGreaterThan(years[i]!);
    }
  });

  it('sorts multi-year datasets strictly Year ascending -> Month ascending -> Date -> Time ascending', () => {
    const state = buildMultiYearTestState();
    const datasets = buildStudioExcelDatasets(state, { year: 'all', month: 'all' });

    // Monthly Summary excludes March 2026 (only had cancelled booking -> no ghost 0 row!)
    const monthRows = datasets.summaryRows.filter((r) => r['Year'] !== 'GRAND TOTAL');
    expect(monthRows.map((r) => `${r['Year']}-${r['Month']}`)).toEqual([
      '2025-November',
      '2026-December',
      '2027-February',
    ]);

    // Bookings & Invoices sorted strictly Year -> Month -> Date -> Time (09:30 AM before 03:00 PM!)
    const orderedBookingDatesTimes = datasets.bookingRows.map(
      (r) => `${r['Shoot Date']} ${r['Shoot Time']}`
    );
    expect(orderedBookingDatesTimes).toEqual([
      '2025-11-20 01:00 PM',
      '2026-03-05 11:00 AM',
      '2026-12-10 09:30 AM',
      '2026-12-10 03:00 PM',
      '2026-12-18 11:00 AM',
      '2027-02-10 03:00 PM',
    ]);
  });

  it('filters single year (2026, all months) and single year+month (2026, 12) accurately', () => {
    const state = buildMultiYearTestState();

    const yr2026 = buildStudioExcelDatasets(state, { year: 2026, month: 'all' });
    const yr2026Months = yr2026.summaryRows.filter((r) => r['Year'] !== 'GRAND TOTAL');
    expect(yr2026Months).toHaveLength(1);
    expect(yr2026Months[0]!['Year']).toBe(2026);
    expect(yr2026Months[0]!['Month']).toBe('December');
    expect(yr2026Months[0]!['Active Bookings']).toBe(2);
    // Bookings sheet still preserves the 2 cancelled 2026 bookings labeled Cancelled
    expect(yr2026.bookingRows).toHaveLength(4);
    expect(
      yr2026.bookingRows.filter((r) => r['Booking Status'] === 'Cancelled')
    ).toHaveLength(2);
    // Zero-booking customer created in June 2026 appears in 2026 Customers sheet!
    expect(
      yr2026.customerRows.some((r) => r['Customer Name'] === 'Kavya & Nikhil Rao')
    ).toBe(true);

    const dec2026 = buildStudioExcelDatasets(state, { year: 2026, month: 12 });
    const decMonths = dec2026.summaryRows.filter((r) => r['Year'] !== 'GRAND TOTAL');
    expect(decMonths).toHaveLength(1);
    expect(decMonths[0]!['Month']).toBe('December');
    expect(decMonths[0]!['Active Bookings']).toBe(2);
    // Only December 2026 bookings (2 active + 1 cancelled = 3)
    expect(dec2026.bookingRows).toHaveLength(3);
    expect(dec2026.filename).toContain('2026-December.xlsx');
  });

  it('includes 0-booking customers with contact details and private Drive link in Customers sheet', () => {
    const state = buildMultiYearTestState();
    const datasets = buildStudioExcelDatasets(state, { year: 'all', month: 'all' });
    const breakdown = computeMonthlyBreakdown(state, { year: 'all', month: 'all' });

    expect(datasets.customersExported).toBe(state.customers.length);
    expect(breakdown.filteredCustomersCount).toBe(datasets.customersExported);

    const zeroBookingRow = datasets.customerRows.find(
      (r) => r['Customer Name'] === 'Kavya & Nikhil Rao'
    );
    expect(zeroBookingRow).toBeDefined();
    expect(zeroBookingRow!['WhatsApp Number']).toBe('+91 98450 99887');
    expect(zeroBookingRow!['Email']).toBe('kavya@example.com');
    expect(zeroBookingRow!['Total Shoots']).toBe(0);
    expect(zeroBookingRow!['Total Billed (INR)']).toBe(0);
    expect(zeroBookingRow!['Balance Due (INR)']).toBe(0);
    expect(zeroBookingRow!['External Backup Drive Link (Private)']).toBe(
      'https://drive.google.com/drive/folders/1Totway_Kavya_ZeroBookings'
    );
  });

  it('excludes cancelled bookings from Monthly Summary totals while labeling them Cancelled in Bookings & Invoices', () => {
    const state = buildMultiYearTestState();
    const datasets = buildStudioExcelDatasets(state, { year: 'all', month: 'all' });
    const breakdown = computeMonthlyBreakdown(state, { year: 'all', month: 'all' });

    const activeBookings = state.bookings.filter((b) => b.status !== 'cancelled');
    const expectedBilled = activeBookings.reduce((s, b) => s + b.finalAmountPaise, 0);
    const expectedCollected = activeBookings.reduce((s, b) => s + b.amountPaidPaise, 0);
    const expectedPending = activeBookings.reduce((s, b) => s + b.balanceDuePaise, 0);

    expect(breakdown.filteredBookingsCount).toBe(activeBookings.length);
    expect(breakdown.totalBilledPaise).toBe(expectedBilled);
    expect(breakdown.totalCollectedPaise).toBe(expectedCollected);
    expect(breakdown.totalPendingPaise).toBe(expectedPending);

    // Cancelled rows appear in Bookings & Invoices labeled 'Cancelled' with 0 balance due
    const cancelledRows = datasets.bookingRows.filter((r) => r['Booking Status'] === 'Cancelled');
    expect(cancelledRows).toHaveLength(2);
    for (const row of cancelledRows) {
      expect(row['Payment Status']).toBe('Cancelled');
      expect(row['Balance Due (INR)']).toBe(0);
    }
  });

  it('guarantees GRAND TOTAL row in Monthly Summary exactly equals the sum of all monthly buckets', () => {
    const state = buildMultiYearTestState();
    const datasets = buildStudioExcelDatasets(state, { year: 'all', month: 'all' });

    const monthRows = datasets.summaryRows.filter((r) => r['Year'] !== 'GRAND TOTAL');
    const grandTotal = datasets.summaryRows.find((r) => r['Year'] === 'GRAND TOTAL');
    expect(grandTotal).toBeDefined();

    const sumCol = (col: string) =>
      Math.round(monthRows.reduce((s, r) => s + Number(r[col] ?? 0) * 100, 0)) / 100;

    expect(grandTotal!['Active Bookings']).toBe(
      monthRows.reduce((s, r) => s + Number(r['Active Bookings']), 0)
    );
    expect(grandTotal!['Completed Shoots']).toBe(
      monthRows.reduce((s, r) => s + Number(r['Completed Shoots']), 0)
    );
    expect(grandTotal!['Total Billed (INR)']).toBe(sumCol('Total Billed (INR)'));
    expect(grandTotal!['Total Discount (INR)']).toBe(sumCol('Total Discount (INR)'));
    expect(grandTotal!['Total GST (INR)']).toBe(sumCol('Total GST (INR)'));
    expect(grandTotal!['Amount Collected (INR)']).toBe(sumCol('Amount Collected (INR)'));
    expect(grandTotal!['Pending Balance (INR)']).toBe(sumCol('Pending Balance (INR)'));
  });

  it('preserves every customer External Backup Drive Link accurately in Customers and Bookings sheets', () => {
    const state = buildMultiYearTestState();
    const datasets = buildStudioExcelDatasets(state, { year: 'all', month: 'all' });

    for (const c of state.customers) {
      const row = datasets.customerRows.find((r) => r['Customer Name'] === c.name);
      expect(row).toBeDefined();
      expect(row!['External Backup Drive Link (Private)']).toBe(c.driveFolderUrl);
    }
    for (const b of state.bookings) {
      const row = datasets.bookingRows.find((r) => r['Booking ID'] === b.bookingCode);
      expect(row).toBeDefined();
      expect(row!['External Backup Drive Link (Private)']).toBe(b.driveFolderUrl);
    }
  });
});

describe('Cancelled Booking Consistency & Studio Logic', () => {
  it('excludes cancelled bookings from InvoicesPage summary, Dashboard revenue chart, and Customer summaries', () => {
    const demo = createDemoTotwayState();
    const target = demo.bookings.find((b) => b.balanceDuePaise > 0)!;
    const beforeInv = computeInvoicesSummary(demo.invoices, demo.bookings);

    const cancelledState = applyUpdateBookingStatus(demo, target.id, 'cancelled');
    const afterInv = computeInvoicesSummary(cancelledState.invoices, cancelledState.bookings);

    expect(afterInv.cancelledCount).toBe(beforeInv.cancelledCount + 1);
    expect(afterInv.totalBilled).toBe(beforeInv.totalBilled - target.finalAmountPaise);
    expect(afterInv.totalCollected).toBe(beforeInv.totalCollected - target.amountPaidPaise);
    expect(afterInv.totalPending).toBe(beforeInv.totalPending - target.balanceDuePaise);
    expect(afterInv.pendingCount).toBe(beforeInv.pendingCount - 1);

    // Dashboard monthly revenue chart excludes cancelled booking with zero double counting
    const beforeChart = computeMonthlyRevenueSeries(demo.bookings);
    const afterChart = computeMonthlyRevenueSeries(cancelledState.bookings);
    const sumBefore = beforeChart.reduce((s, p) => s + p.collectedPaise, 0);
    const sumAfter = afterChart.reduce((s, p) => s + p.collectedPaise, 0);
    expect(sumBefore - sumAfter).toBe(target.amountPaidPaise);

    // Customer summary excludes cancelled booking from shootsCount & pendingBalancePaise
    const cust = cancelledState.customers.find((c) => c.id === target.customerId)!;
    const hospMap = new Map(cancelledState.hospitals.map((h) => [h.id, h]));
    const beforeCustSummary = computeCustomerSummary(cust, demo.bookings, hospMap);
    const afterCustSummary = computeCustomerSummary(cust, cancelledState.bookings, hospMap);
    expect(afterCustSummary.shootsCount).toBe(beforeCustSummary.shootsCount - 1);
    expect(afterCustSummary.pendingBalancePaise).toBe(
      beforeCustSummary.pendingBalancePaise - target.balanceDuePaise
    );
  });

  it('syncs shootDate, shootTime, and babyName to InvoiceSnapshot in updateBooking while keeping financials immutable', () => {
    const demo = createDemoTotwayState();
    const bk = demo.bookings[0]!;
    const origInv = demo.invoices.find((i) => i.bookingId === bk.id)!;

    const updated = applyUpdateBooking(demo, bk.id, {
      shootDate: '2026-12-30',
      shootTime: '05:00 PM',
      babyName: 'Baby Advait',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1PrivateAdminFolder',
    });

    const nextInv = updated.invoices.find((i) => i.bookingId === bk.id)!;
    expect(nextInv.snapshot.shootDate).toBe('2026-12-30');
    expect(nextInv.snapshot.shootTime).toBe('05:00 PM');
    expect(nextInv.snapshot.babyName).toBe('Baby Advait');

    // Financials strictly immutable
    expect(nextInv.finalAmountPaise).toBe(origInv.finalAmountPaise);
    expect(nextInv.snapshot.taxableAmountPaise).toBe(origInv.snapshot.taxableAmountPaise);
    expect(nextInv.snapshot.cgstPaise).toBe(origInv.snapshot.cgstPaise);
    expect(nextInv.snapshot.sgstPaise).toBe(origInv.snapshot.sgstPaise);
    expect(nextInv.snapshot.finalAmountPaise).toBe(origInv.snapshot.finalAmountPaise);

    // Zero Google Drive leak into InvoiceSnapshot
    expect(JSON.stringify(nextInv.snapshot)).not.toContain('drive.google.com');
    expect(JSON.stringify(nextInv.snapshot)).not.toContain('driveFolderUrl');
  });

  it('never overwrites customer driveFolderUrl with undefined during upsertCustomer', () => {
    const demo = createDemoTotwayState();
    const target = demo.customers.find((c) => Boolean(c.driveFolderUrl))!;
    const originalDrive = target.driveFolderUrl!;

    const { customer } = applyUpsertCustomer(demo, {
      id: target.id,
      name: 'Updated Parent Name',
      whatsappNumber: target.whatsappNumber,
      driveFolderUrl: undefined,
    });

    expect(customer.name).toBe('Updated Parent Name');
    expect(customer.driveFolderUrl).toBe(originalDrive);
  });

  it('clamps advance > finalAmount, rejects negative inputs, never mutates base package, and validates package offers', () => {
    const demo = createDemoTotwayState();
    const pkgMini = demo.packages.find((p) => p.id === 'pkg-hospital-mini')!;
    const originalPkgSnapshot = structuredClone(pkgMini);

    // Package-specific offer off-royal-special must NOT apply to pkg-hospital-mini
    expect(validateOfferForBooking(demo.offers[2]!, pkgMini.id, '2026-12-24').valid).toBe(false);

    // Booking with custom negotiated price + advance > finalAmount + invalid package offer
    const { state: s1, booking: b1, invoice: i1 } = applyCreateBooking(demo, {
      customerId: demo.customers[0]!.id,
      hospitalId: demo.hospitals[0]!.id,
      packageId: pkgMini.id,
      offerId: 'off-royal-special', // invalid for pkgMini -> ignored!
      customPriceOverridePaise: rupeesToPaise(5000),
      shootDate: '2026-12-26',
      shootTime: '11:00 AM',
      advancePaymentPaise: rupeesToPaise(99999),
      advancePaymentMethod: 'upi',
    });

    expect(b1.offerId).toBeNull();
    expect(b1.balanceDuePaise).toBe(0);
    expect(b1.paymentStatus).toBe('paid');
    expect(i1.balanceDuePaise).toBe(0);
    expect(i1.status).toBe('paid');
    // Base package never mutated
    expect(s1.packages.find((p) => p.id === pkgMini.id)).toEqual(originalPkgSnapshot);

    // Negative advance and negative custom override clamped/ignored safely
    const { booking: b2 } = applyCreateBooking(demo, {
      customerId: demo.customers[0]!.id,
      hospitalId: demo.hospitals[0]!.id,
      packageId: pkgMini.id,
      customPriceOverridePaise: -100000,
      shootDate: '2026-12-27',
      shootTime: '01:00 PM',
      advancePaymentPaise: -50000,
      advancePaymentMethod: 'cash',
    });
    expect(b2.customPriceOverridePaise).toBeNull();
    expect(b2.amountPaidPaise).toBe(0);
    expect(b2.balanceDuePaise).toBe(b2.finalAmountPaise);
    expect(b2.paymentStatus).toBe('unpaid');
  });

  it('syncs multi-payment balances across booking and invoice and blocks invalid or cancelled payments', () => {
    const demo = createDemoTotwayState();
    const { state: s0, booking } = applyCreateBooking(demo, {
      customerId: demo.customers[0]!.id,
      hospitalId: demo.hospitals[0]!.id,
      packageId: demo.packages[0]!.id,
      shootDate: '2026-12-28',
      shootTime: '09:30 AM',
      advancePaymentPaise: 0,
      advancePaymentMethod: 'upi',
    });
    expect(booking.paymentStatus).toBe('unpaid');

    // Negative & NaN payments rejected
    expect(
      applyRecordPayment(s0, {
        bookingId: booking.id,
        amountPaise: -1000,
        paymentMethod: 'upi',
        paymentType: 'advance',
      }).payment
    ).toBeNull();
    expect(
      applyRecordPayment(s0, {
        bookingId: booking.id,
        amountPaise: Number.NaN,
        paymentMethod: 'upi',
        paymentType: 'advance',
      }).payment
    ).toBeNull();

    // Partial payment
    const p1 = applyRecordPayment(s0, {
      bookingId: booking.id,
      amountPaise: rupeesToPaise(2000),
      paymentMethod: 'upi',
      paymentType: 'advance',
    });
    expect(p1.payment).not.toBeNull();
    let bk = p1.state.bookings.find((b) => b.id === booking.id)!;
    let inv = p1.state.invoices.find((i) => i.bookingId === booking.id)!;
    expect(bk.paymentStatus).toBe('partial');
    expect(inv.status).toBe('partial');
    expect(bk.balanceDuePaise).toBe(booking.finalAmountPaise - rupeesToPaise(2000));

    // Final settlement
    const p2 = applyRecordPayment(p1.state, {
      bookingId: booking.id,
      amountPaise: bk.balanceDuePaise,
      paymentMethod: 'cash',
      paymentType: 'final',
    });
    bk = p2.state.bookings.find((b) => b.id === booking.id)!;
    inv = p2.state.invoices.find((i) => i.bookingId === booking.id)!;
    expect(bk.balanceDuePaise).toBe(0);
    expect(bk.paymentStatus).toBe('paid');
    expect(inv.status).toBe('paid');

    // Deleting final payment rolls back to partial cleanly
    const sAfterDel = applyDeletePayment(p2.state, p2.payment!.id);
    bk = sAfterDel.bookings.find((b) => b.id === booking.id)!;
    expect(bk.paymentStatus).toBe('partial');
    expect(bk.amountPaidPaise).toBe(rupeesToPaise(2000));

    // Cancelled booking rejects new payments
    const cancelled = applyUpdateBookingStatus(sAfterDel, booking.id, 'cancelled');
    expect(
      applyRecordPayment(cancelled, {
        bookingId: booking.id,
        amountPaise: rupeesToPaise(500),
        paymentMethod: 'upi',
        paymentType: 'installment',
      }).payment
    ).toBeNull();
  });

  it('handles deleting hospitals and packages gracefully without crashing Excel or customer/booking views', () => {
    const demo = createDemoTotwayState();
    const deletedHospitalId = demo.hospitals[0]!.id;
    const deletedPackageId = 'pkg-royal-deluxe';

    let next = applyDeleteHospital(demo, deletedHospitalId);
    next = applyDeletePackage(next, deletedPackageId);

    // Customers no longer hold dangling primaryHospitalId
    expect(next.customers.some((c) => c.primaryHospitalId === deletedHospitalId)).toBe(false);
    // Package-specific offer for deleted package is deactivated safely
    const royalOffer = next.offers.find((o) => o.id === 'off-royal-special')!;
    expect(royalOffer.isActive).toBe(false);

    // Excel export still runs cleanly and recovers hospital/package names from invoice snapshots
    const datasets = buildStudioExcelDatasets(next, { year: 'all', month: 'all' });
    const royalBookingRow = datasets.bookingRows.find((r) => r['Booking ID'] === 'BK105')!;
    expect(royalBookingRow['Hospital']).toBe('Cloudnine Hospital — Old Airport Road');
    expect(royalBookingRow['Package']).toBe('Totway Royal Heirloom');
    expect(paiseToRupees(next.bookings.find((b) => b.bookingCode === 'BK105')!.finalAmountPaise)).toBe(
      royalBookingRow['Final Amount (INR)']
    );
  });

  it('sorts 12-hour time slots in true chronological order', () => {
    const slots = ['03:00 PM', '11:00 AM', '01:00 PM', '09:30 AM', '12:00 PM', '05:00 PM'];
    expect([...slots].sort(compareTimeSlots)).toEqual([
      '09:30 AM',
      '11:00 AM',
      '12:00 PM',
      '01:00 PM',
      '03:00 PM',
      '05:00 PM',
    ]);
  });
});

describe('Privacy & Brand Cleanliness Invariants', () => {
  it('ensures InvoicePreviewModal has zero QR code, zero bank/IFSC details, zero Drive links, and uses Totway Studios', () => {
    expect(invoiceModalSource).not.toMatch(/QRCode|qrcode\.react|Scan to Pay|Scan-to-Pay/i);
    expect(invoiceModalSource).not.toMatch(/bankDetails|IFSC|Bank Account/i);
    expect(invoiceModalSource).not.toMatch(/driveFolderUrl|drive\.google\.com/i);
    expect(invoiceModalSource).not.toMatch(/Totway Photography/i);
    expect(packagesSource).not.toMatch(/Totway Photography/i);
  });
});
