import * as XLSX from 'xlsx';
import { paiseToRupees, type DemoStoreState } from '@totway/shared';
import {
  BOOKING_STATUS_META,
  compareTimeSlots,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from './formatters';

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export interface ExcelExportFilter {
  year: number | 'all';
  month: number | 'all'; // 1..12 or 'all'
}

export interface MonthlyBucketSummary {
  year: number;
  monthIndex: number; // 0..11
  monthName: string;
  key: string;
  bookingsCount: number;
  completedCount: number;
  billedPaise: number;
  discountPaise: number;
  gstPaise: number;
  collectedPaise: number;
  pendingPaise: number;
  paidExpensesPaise: number;
  pendingExpensesPaise: number;
  netProfitPaise: number;
}

export interface StudioExcelDatasets {
  summaryRows: Record<string, unknown>[];
  customerRows: Record<string, unknown>[];
  bookingRows: Record<string, unknown>[];
  paymentRows: Record<string, unknown>[];
  hospitalRows: Record<string, unknown>[];
  expenseRows: Record<string, unknown>[];
  filename: string;
  bookingsExported: number;
  customersExported: number;
  expensesExported: number;
}

export interface ExpensesExcelDatasets {
  monthlySummaryRows: Record<string, unknown>[];
  categoryRows: Record<string, unknown>[];
  salaryRows: Record<string, unknown>[];
  ledgerRows: Record<string, unknown>[];
  filename: string;
  expensesExported: number;
  totalPaidPaise: number;
  totalPendingPaise: number;
}

function parseYearMonth(isoDate: string): { year: number; monthIndex: number } | null {
  if (!isoDate || isoDate.length < 7) return null;
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return null;
  return { year, monthIndex: month - 1 };
}

function matchesFilter(isoDate: string, filter: ExcelExportFilter): boolean {
  const ym = parseYearMonth(isoDate);
  if (!ym) return false;
  if (filter.year !== 'all' && ym.year !== filter.year) return false;
  if (filter.month !== 'all' && ym.monthIndex + 1 !== filter.month) return false;
  return true;
}

export function getAvailableReportYears(state: DemoStoreState): number[] {
  const years = new Set<number>();
  years.add(new Date().getFullYear());
  for (const b of state.bookings) {
    const ym = parseYearMonth(b.shootDate);
    if (ym) years.add(ym.year);
  }
  for (const c of state.customers) {
    const ym = parseYearMonth(c.createdAt);
    if (ym) years.add(ym.year);
  }
  for (const p of state.payments) {
    const ym = parseYearMonth(p.paidAt);
    if (ym) years.add(ym.year);
  }
  for (const e of state.expenses ?? []) {
    const ym = parseYearMonth(e.expenseDate);
    if (ym) years.add(ym.year);
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function computeMonthlyBreakdown(
  state: DemoStoreState,
  filter: ExcelExportFilter
): {
  buckets: MonthlyBucketSummary[];
  filteredBookingsCount: number;
  filteredCustomersCount: number;
  filteredPaymentsCount: number;
  filteredExpensesCount: number;
  totalBilledPaise: number;
  totalCollectedPaise: number;
  totalPendingPaise: number;
  totalPaidExpensesPaise: number;
  totalPendingExpensesPaise: number;
  totalNetProfitPaise: number;
} {
  const bucketMap = new Map<string, MonthlyBucketSummary>();
  const customerIdSet = new Set(state.customers.map((c) => c.id));
  const filteredBookings = state.bookings.filter((b) => matchesFilter(b.shootDate, filter));
  const filteredPayments = state.payments.filter((p) => matchesFilter(p.paidAt, filter));
  const filteredExpenses = (state.expenses ?? []).filter((e) =>
    matchesFilter(e.expenseDate, filter)
  );

  const matchedCustomerIds = new Set<string>();
  for (const b of filteredBookings) {
    if (customerIdSet.has(b.customerId)) matchedCustomerIds.add(b.customerId);
  }
  for (const c of state.customers) {
    if (filter.year === 'all' && filter.month === 'all') {
      matchedCustomerIds.add(c.id);
    } else if (matchesFilter(c.createdAt, filter)) {
      matchedCustomerIds.add(c.id);
    }
  }

  const ensureBucket = (ym: { year: number; monthIndex: number }): MonthlyBucketSummary => {
    const key = `${ym.year}-${String(ym.monthIndex + 1).padStart(2, '0')}`;
    let existing = bucketMap.get(key);
    if (!existing) {
      existing = {
        year: ym.year,
        monthIndex: ym.monthIndex,
        monthName: MONTH_NAMES[ym.monthIndex]!,
        key,
        bookingsCount: 0,
        completedCount: 0,
        billedPaise: 0,
        discountPaise: 0,
        gstPaise: 0,
        collectedPaise: 0,
        pendingPaise: 0,
        paidExpensesPaise: 0,
        pendingExpensesPaise: 0,
        netProfitPaise: 0,
      };
      bucketMap.set(key, existing);
    }
    return existing;
  };

  for (const b of filteredBookings) {
    if (b.status === 'cancelled') continue;
    const ym = parseYearMonth(b.shootDate);
    if (!ym) continue;
    const existing = ensureBucket(ym);
    existing.bookingsCount += 1;
    if (b.status === 'completed') existing.completedCount += 1;
    existing.billedPaise += b.finalAmountPaise;
    existing.discountPaise += b.discountAmountPaise;
    existing.gstPaise += b.cgstPaise + b.sgstPaise + b.igstPaise;
    existing.collectedPaise += b.amountPaidPaise;
    existing.pendingPaise += b.balanceDuePaise;
  }

  for (const e of filteredExpenses) {
    const ym = parseYearMonth(e.expenseDate);
    if (!ym) continue;
    const existing = ensureBucket(ym);
    if (e.status === 'paid') {
      existing.paidExpensesPaise += e.amountPaise;
    } else {
      existing.pendingExpensesPaise += e.amountPaise;
    }
  }

  // Strictly ordered Year -> Month chronological
  const buckets = Array.from(bucketMap.values())
    .map((b) => ({
      ...b,
      netProfitPaise: b.collectedPaise - b.paidExpensesPaise,
    }))
    .sort((a, b) => (a.year !== b.year ? a.year - b.year : a.monthIndex - b.monthIndex));

  const totalBilledPaise = buckets.reduce((s, r) => s + r.billedPaise, 0);
  const totalCollectedPaise = buckets.reduce((s, r) => s + r.collectedPaise, 0);
  const totalPendingPaise = buckets.reduce((s, r) => s + r.pendingPaise, 0);
  const totalPaidExpensesPaise = buckets.reduce((s, r) => s + r.paidExpensesPaise, 0);
  const totalPendingExpensesPaise = buckets.reduce((s, r) => s + r.pendingExpensesPaise, 0);
  const totalNetProfitPaise = totalCollectedPaise - totalPaidExpensesPaise;

  return {
    buckets,
    filteredBookingsCount: filteredBookings.filter((b) => b.status !== 'cancelled').length,
    filteredCustomersCount: matchedCustomerIds.size,
    filteredPaymentsCount: filteredPayments.length,
    filteredExpensesCount: filteredExpenses.length,
    totalBilledPaise,
    totalCollectedPaise,
    totalPendingPaise,
    totalPaidExpensesPaise,
    totalPendingExpensesPaise,
    totalNetProfitPaise,
  };
}

export function buildStudioExcelDatasets(
  state: DemoStoreState,
  filter: ExcelExportFilter
): StudioExcelDatasets {
  const customerMap = new Map(state.customers.map((c) => [c.id, c]));
  const hospitalMap = new Map(state.hospitals.map((h) => [h.id, h]));
  const packageMap = new Map(state.packages.map((p) => [p.id, p]));
  const invoiceByBookingMap = new Map(state.invoices.map((i) => [i.bookingId, i]));
  const bookingMap = new Map(state.bookings.map((b) => [b.id, b]));

  const summary = computeMonthlyBreakdown(state, filter);

  // Sheet 1: Year & Monthly Summary (with Expenses & Net Profit)
  const summaryRows: Record<string, unknown>[] = summary.buckets.map((row) => ({
    Year: row.year,
    Month: row.monthName,
    'Active Bookings': row.bookingsCount,
    'Completed Shoots': row.completedCount,
    'Total Billed (INR)': paiseToRupees(row.billedPaise),
    'Total Discount (INR)': paiseToRupees(row.discountPaise),
    'Total GST (INR)': paiseToRupees(row.gstPaise),
    'Amount Collected (INR)': paiseToRupees(row.collectedPaise),
    'Pending Balance (INR)': paiseToRupees(row.pendingPaise),
    'Paid Expenses (INR)': paiseToRupees(row.paidExpensesPaise),
    'Pending Expenses (INR)': paiseToRupees(row.pendingExpensesPaise),
    'Net Profit (INR)': paiseToRupees(row.netProfitPaise),
  }));

  if (summaryRows.length > 0) {
    summaryRows.push({
      Year: 'GRAND TOTAL',
      Month: '',
      'Active Bookings': summary.buckets.reduce((s, r) => s + r.bookingsCount, 0),
      'Completed Shoots': summary.buckets.reduce((s, r) => s + r.completedCount, 0),
      'Total Billed (INR)': paiseToRupees(summary.totalBilledPaise),
      'Total Discount (INR)': paiseToRupees(
        summary.buckets.reduce((s, r) => s + r.discountPaise, 0)
      ),
      'Total GST (INR)': paiseToRupees(summary.buckets.reduce((s, r) => s + r.gstPaise, 0)),
      'Amount Collected (INR)': paiseToRupees(summary.totalCollectedPaise),
      'Pending Balance (INR)': paiseToRupees(summary.totalPendingPaise),
      'Paid Expenses (INR)': paiseToRupees(summary.totalPaidExpensesPaise),
      'Pending Expenses (INR)': paiseToRupees(summary.totalPendingExpensesPaise),
      'Net Profit (INR)': paiseToRupees(summary.totalNetProfitPaise),
    });
  } else {
    summaryRows.push({
      Year: filter.year === 'all' ? 'All' : filter.year,
      Month: filter.month === 'all' ? 'All' : MONTH_NAMES[filter.month - 1],
      'Active Bookings': 0,
      'Completed Shoots': 0,
      'Total Billed (INR)': 0,
      'Total Discount (INR)': 0,
      'Total GST (INR)': 0,
      'Amount Collected (INR)': 0,
      'Pending Balance (INR)': 0,
      'Paid Expenses (INR)': 0,
      'Pending Expenses (INR)': 0,
      'Net Profit (INR)': 0,
    });
  }

  // Sheet 2: Complete Customers Directory ordered strictly Year -> Month -> Date
  const sortedBookings = state.bookings
    .filter((b) => matchesFilter(b.shootDate, filter))
    .slice()
    .sort((a, b) =>
      a.shootDate !== b.shootDate
        ? a.shootDate.localeCompare(b.shootDate)
        : compareTimeSlots(a.shootTime, b.shootTime)
    );

  const matchingCustomerIds = new Set<string>();
  for (const b of sortedBookings) matchingCustomerIds.add(b.customerId);
  for (const c of state.customers) {
    if (filter.year === 'all' && filter.month === 'all') {
      matchingCustomerIds.add(c.id);
    } else if (matchesFilter(c.createdAt, filter)) {
      matchingCustomerIds.add(c.id);
    }
  }

  const customerRows: Record<string, unknown>[] = state.customers
    .filter((c) => matchingCustomerIds.has(c.id))
    .map((c) => {
      const custBookings = sortedBookings.filter((b) => b.customerId === c.id);
      const activeCustBookings = custBookings.filter((b) => b.status !== 'cancelled');
      const referenceDate = custBookings[0]?.shootDate || c.createdAt.slice(0, 10);
      const ym = parseYearMonth(referenceDate);
      const hosp =
        (c.primaryHospitalId ? hospitalMap.get(c.primaryHospitalId) : undefined) ??
        custBookings
          .map((b) => hospitalMap.get(b.hospitalId))
          .find((h) => h !== undefined);
      const firstInv = custBookings[0] ? invoiceByBookingMap.get(custBookings[0].id) : undefined;
      const hospitalName = hosp?.name ?? firstInv?.snapshot.hospitalName ?? '—';
      const hospitalAddress = hosp
        ? `${hosp.address}, ${hosp.areaCity}`
        : firstInv?.snapshot.hospitalAddress ?? '';
      const billedPaise = activeCustBookings.reduce((s, b) => s + b.finalAmountPaise, 0);
      const paidPaise = activeCustBookings.reduce((s, b) => s + b.amountPaidPaise, 0);
      const balancePaise = activeCustBookings.reduce((s, b) => s + b.balanceDuePaise, 0);
      const bookingCodes = custBookings.map((b) => b.bookingCode).join(', ');
      const driveLink =
        c.driveFolderUrl?.trim() ||
        custBookings.find((b) => b.driveFolderUrl?.trim())?.driveFolderUrl?.trim() ||
        state.bookings
          .find((b) => b.customerId === c.id && b.driveFolderUrl?.trim())
          ?.driveFolderUrl?.trim() ||
        '';
      return {
        _sortKey: `${referenceDate}_${c.name}`,
        Year: ym?.year ?? '',
        Month: ym ? MONTH_NAMES[ym.monthIndex] : '',
        'Customer Name': c.name,
        'Baby Name': c.babyName ?? '',
        'WhatsApp Number': c.whatsappNumber,
        'Alternate Phone': c.alternatePhone ?? '',
        Email: c.email ?? '',
        Hospital: hospitalName,
        'Hospital Address': hospitalAddress,
        'Booking IDs': bookingCodes,
        'Total Shoots': activeCustBookings.length,
        'Total Billed (INR)': paiseToRupees(billedPaise),
        'Total Paid (INR)': paiseToRupees(paidPaise),
        'Balance Due (INR)': paiseToRupees(balancePaise),
        'External Backup Drive Link (Private)': driveLink,
        'Added Date': c.createdAt.slice(0, 10),
        Notes: c.notes ?? '',
      };
    })
    .sort((a, b) => String(a._sortKey).localeCompare(String(b._sortKey)))
    .map(({ _sortKey: _ignore, ...rest }) => rest);

  // Sheet 3: Bookings & Invoices sorted strictly Year -> Month -> Date -> Time
  const bookingRows: Record<string, unknown>[] = sortedBookings.map((b) => {
    const ym = parseYearMonth(b.shootDate);
    const cust = customerMap.get(b.customerId);
    const hosp = hospitalMap.get(b.hospitalId);
    const pkg = packageMap.get(b.packageId);
    const inv = invoiceByBookingMap.get(b.id);
    const isCancelled = b.status === 'cancelled';
    return {
      Year: ym?.year ?? '',
      Month: ym ? MONTH_NAMES[ym.monthIndex] : '',
      'Shoot Date': b.shootDate,
      'Shoot Time': b.shootTime,
      'Booking ID': b.bookingCode,
      'Invoice Number': inv?.invoiceNumber ?? '',
      'Customer Name': cust?.name ?? inv?.snapshot.customerName ?? '—',
      'Baby Name': b.babyName || cust?.babyName || '',
      'WhatsApp Number': cust?.whatsappNumber ?? inv?.snapshot.customerPhone ?? '',
      Hospital: hosp?.name ?? inv?.snapshot.hospitalName ?? '—',
      'Room No': b.roomNumber ?? '',
      'Area / City': hosp?.areaCity ?? '',
      Package: pkg?.name ?? inv?.snapshot.packageName ?? '—',
      'Original Price (INR)': paiseToRupees(b.originalPricePaise),
      'Discount (INR)': paiseToRupees(b.discountAmountPaise),
      'Taxable Amount (INR)': paiseToRupees(b.taxableAmountPaise),
      'CGST (INR)': paiseToRupees(b.cgstPaise),
      'SGST (INR)': paiseToRupees(b.sgstPaise),
      'IGST (INR)': paiseToRupees(b.igstPaise),
      'Final Amount (INR)': paiseToRupees(b.finalAmountPaise),
      'Amount Paid (INR)': paiseToRupees(b.amountPaidPaise),
      'Balance Due (INR)': isCancelled ? 0 : paiseToRupees(b.balanceDuePaise),
      'Payment Status': isCancelled ? 'Cancelled' : PAYMENT_STATUS_META[b.paymentStatus].label,
      'Booking Status': BOOKING_STATUS_META[b.status].label,
      'Created By': b.createdByName || 'Admin',
      'Assigned To': b.assignedToName || b.createdByName || 'Admin',
      'External Backup Drive Link (Private)':
        b.driveFolderUrl?.trim() || cust?.driveFolderUrl?.trim() || '',
      Notes: b.notes ?? '',
    };
  });

  // Sheet 4: Payments Ledger sorted strictly Year -> Month -> Payment Date
  const sortedPayments = state.payments
    .filter((p) => matchesFilter(p.paidAt, filter))
    .slice()
    .sort((a, b) => a.paidAt.localeCompare(b.paidAt));

  const paymentRows: Record<string, unknown>[] = sortedPayments.map((p) => {
    const ym = parseYearMonth(p.paidAt);
    const cust = customerMap.get(p.customerId);
    const booking = bookingMap.get(p.bookingId);
    const inv = invoiceByBookingMap.get(p.bookingId);
    return {
      Year: ym?.year ?? '',
      Month: ym ? MONTH_NAMES[ym.monthIndex] : '',
      'Payment Date': p.paidAt.slice(0, 10),
      'Booking ID': booking?.bookingCode ?? '',
      'Invoice Number': inv?.invoiceNumber ?? '',
      'Customer Name': cust?.name ?? '',
      'Payment Type': p.paymentType.charAt(0).toUpperCase() + p.paymentType.slice(1),
      Method: PAYMENT_METHOD_LABELS[p.paymentMethod],
      'Reference No': p.referenceNo ?? '',
      'Amount (INR)': paiseToRupees(p.amountPaise),
      Notes: p.notes ?? '',
    };
  });

  // Sheet 5: Hospitals Summary (Admin)
  const hospitalRows: Record<string, unknown>[] = state.hospitals
    .map((h) => {
      const hBookings = sortedBookings.filter(
        (b) => b.hospitalId === h.id && b.status !== 'cancelled'
      );
      const completed = hBookings.filter((b) => b.status === 'completed').length;
      const upcoming = hBookings.filter((b) => b.status === 'booked').length;
      const billed = hBookings.reduce((s, b) => s + b.finalAmountPaise, 0);
      const collected = hBookings.reduce((s, b) => s + b.amountPaidPaise, 0);
      const latestDate =
        hBookings.length > 0 ? hBookings[hBookings.length - 1]!.shootDate : '';
      return {
        'Hospital Name': h.name,
        Address: h.address,
        'Area / City': h.areaCity,
        Contact: h.contactPerson || h.contactPhone || '',
        'Total Shoots': hBookings.length,
        Completed: completed,
        Upcoming: upcoming,
        'Total Billed (INR)': paiseToRupees(billed),
        'Collected (INR)': paiseToRupees(collected),
        'Latest Shoot Date': latestDate,
        'Created By': h.createdByName || 'Admin',
      };
    })
    .filter(
      (row) =>
        (row['Total Shoots'] as number) > 0 || (filter.year === 'all' && filter.month === 'all')
    );

  // Sheet 6: Studio Expenses (Year -> Month -> Date ascending)
  const expenseDatasets = buildExpensesExcelDatasets(state, filter);
  const expenseRows = expenseDatasets.ledgerRows;

  const brandSlug = (state.settings.business.name || 'Totway-Studios')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-');
  const yearSlug = filter.year === 'all' ? 'All-Years' : String(filter.year);
  const monthSlug =
    filter.month === 'all' ? 'All-Months' : MONTH_NAMES[filter.month - 1]!;
  const filename = `${brandSlug}-Report-${yearSlug}-${monthSlug}.xlsx`;

  return {
    summaryRows,
    customerRows,
    bookingRows,
    paymentRows,
    hospitalRows,
    expenseRows,
    filename,
    bookingsExported: sortedBookings.length,
    customersExported: customerRows.length,
    expensesExported: expenseRows.length,
  };
}

/**
 * Dedicated Year & Month-ordered Studio Expenses workbook datasets (4 sheets):
 * 1. Monthly Expense Summary (Year -> Month + GRAND TOTAL)
 * 2. Category Breakdown
 * 3. Staff Salaries
 * 4. Expenses Ledger
 */
export function buildExpensesExcelDatasets(
  state: DemoStoreState,
  filter: ExcelExportFilter
): ExpensesExcelDatasets {
  const sortedExpenses = (state.expenses ?? [])
    .filter((e) => matchesFilter(e.expenseDate, filter))
    .slice()
    .sort((a, b) =>
      a.expenseDate !== b.expenseDate
        ? a.expenseDate.localeCompare(b.expenseDate)
        : a.title.localeCompare(b.title)
    );

  // Sheet 1: Monthly Expense Summary
  const monthMap = new Map<
    string,
    {
      year: number;
      monthIndex: number;
      monthName: string;
      entries: number;
      salariesPaise: number;
      operatingPaise: number;
      paidPaise: number;
      pendingPaise: number;
      totalPaise: number;
    }
  >();

  for (const e of sortedExpenses) {
    const ym = parseYearMonth(e.expenseDate);
    if (!ym) continue;
    const key = `${ym.year}-${String(ym.monthIndex + 1).padStart(2, '0')}`;
    const existing = monthMap.get(key) ?? {
      year: ym.year,
      monthIndex: ym.monthIndex,
      monthName: MONTH_NAMES[ym.monthIndex]!,
      entries: 0,
      salariesPaise: 0,
      operatingPaise: 0,
      paidPaise: 0,
      pendingPaise: 0,
      totalPaise: 0,
    };
    existing.entries += 1;
    if (e.categoryId === 'staff_salaries') existing.salariesPaise += e.amountPaise;
    else existing.operatingPaise += e.amountPaise;
    if (e.status === 'paid') existing.paidPaise += e.amountPaise;
    else existing.pendingPaise += e.amountPaise;
    existing.totalPaise += e.amountPaise;
    monthMap.set(key, existing);
  }

  const orderedMonths = Array.from(monthMap.values()).sort((a, b) =>
    a.year !== b.year ? a.year - b.year : a.monthIndex - b.monthIndex
  );

  const totalPaidPaise = orderedMonths.reduce((s, r) => s + r.paidPaise, 0);
  const totalPendingPaise = orderedMonths.reduce((s, r) => s + r.pendingPaise, 0);
  const totalAllPaise = orderedMonths.reduce((s, r) => s + r.totalPaise, 0);

  const monthlySummaryRows: Record<string, unknown>[] = orderedMonths.map((row) => ({
    Year: row.year,
    Month: row.monthName,
    Entries: row.entries,
    'Staff Salaries (INR)': paiseToRupees(row.salariesPaise),
    'Operating Expenses (INR)': paiseToRupees(row.operatingPaise),
    'Paid Total (INR)': paiseToRupees(row.paidPaise),
    'Pending Bills (INR)': paiseToRupees(row.pendingPaise),
    'Total Expenses (INR)': paiseToRupees(row.totalPaise),
  }));

  if (monthlySummaryRows.length > 0) {
    monthlySummaryRows.push({
      Year: 'GRAND TOTAL',
      Month: '',
      Entries: orderedMonths.reduce((s, r) => s + r.entries, 0),
      'Staff Salaries (INR)': paiseToRupees(
        orderedMonths.reduce((s, r) => s + r.salariesPaise, 0)
      ),
      'Operating Expenses (INR)': paiseToRupees(
        orderedMonths.reduce((s, r) => s + r.operatingPaise, 0)
      ),
      'Paid Total (INR)': paiseToRupees(totalPaidPaise),
      'Pending Bills (INR)': paiseToRupees(totalPendingPaise),
      'Total Expenses (INR)': paiseToRupees(totalAllPaise),
    });
  } else {
    monthlySummaryRows.push({
      Year: filter.year === 'all' ? 'All' : filter.year,
      Month: filter.month === 'all' ? 'All' : MONTH_NAMES[filter.month - 1],
      Entries: 0,
      'Staff Salaries (INR)': 0,
      'Operating Expenses (INR)': 0,
      'Paid Total (INR)': 0,
      'Pending Bills (INR)': 0,
      'Total Expenses (INR)': 0,
    });
  }

  // Sheet 2: Category Breakdown
  const catMap = new Map<
    string,
    { label: string; entries: number; paidPaise: number; pendingPaise: number; totalPaise: number }
  >();
  for (const e of sortedExpenses) {
    const existing = catMap.get(e.categoryId) ?? {
      label: e.categoryLabel,
      entries: 0,
      paidPaise: 0,
      pendingPaise: 0,
      totalPaise: 0,
    };
    existing.entries += 1;
    if (e.status === 'paid') existing.paidPaise += e.amountPaise;
    else existing.pendingPaise += e.amountPaise;
    existing.totalPaise += e.amountPaise;
    catMap.set(e.categoryId, existing);
  }

  const categoryRows: Record<string, unknown>[] = Array.from(catMap.values())
    .sort((a, b) => b.totalPaise - a.totalPaise)
    .map((c) => ({
      Category: c.label,
      Entries: c.entries,
      'Paid (INR)': paiseToRupees(c.paidPaise),
      'Pending (INR)': paiseToRupees(c.pendingPaise),
      'Total (INR)': paiseToRupees(c.totalPaise),
      '% of Total':
        totalAllPaise > 0 ? `${Math.round((c.totalPaise / totalAllPaise) * 1000) / 10}%` : '0%',
    }));

  // Sheet 3: Staff Salaries
  const salaryRows: Record<string, unknown>[] = sortedExpenses
    .filter((e) => e.categoryId === 'staff_salaries' || Boolean(e.staffId))
    .map((e) => {
      const ym = parseYearMonth(e.expenseDate);
      return {
        Year: ym?.year ?? '',
        Month: ym ? MONTH_NAMES[ym.monthIndex] : '',
        'Salary Month': e.billingMonth || e.expenseDate.slice(0, 7),
        Date: e.expenseDate,
        'Staff Member': e.staffName || e.vendorName || e.title,
        Title: e.title,
        'Payment Method': PAYMENT_METHOD_LABELS[e.paymentMethod],
        Status: e.status === 'paid' ? 'Paid' : 'Pending',
        'Reference No': e.referenceNo ?? '',
        'Amount (INR)': paiseToRupees(e.amountPaise),
        Notes: e.notes ?? '',
      };
    });

  // Sheet 4: Full Expenses Ledger
  const ledgerRows: Record<string, unknown>[] = sortedExpenses.map((e) => {
    const ym = parseYearMonth(e.expenseDate);
    return {
      Year: ym?.year ?? '',
      Month: ym ? MONTH_NAMES[ym.monthIndex] : '',
      Date: e.expenseDate,
      Title: e.title,
      Category: e.categoryLabel,
      'Staff / Vendor': e.staffName || e.vendorName || '',
      'Salary / Bill Month': e.billingMonth ?? '',
      'Payment Method': PAYMENT_METHOD_LABELS[e.paymentMethod],
      Status: e.status === 'paid' ? 'Paid' : 'Pending',
      Recurring: e.isRecurringMonthly ? 'Monthly' : 'One-time',
      'Reference No': e.referenceNo ?? '',
      'Amount (INR)': paiseToRupees(e.amountPaise),
      Notes: e.notes ?? '',
    };
  });

  const brandSlug = (state.settings.business.name || 'Totway-Studios')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-');
  const yearSlug = filter.year === 'all' ? 'All-Years' : String(filter.year);
  const monthSlug =
    filter.month === 'all' ? 'All-Months' : MONTH_NAMES[filter.month - 1]!;
  const filename = `${brandSlug}-Expenses-${yearSlug}-${monthSlug}.xlsx`;

  return {
    monthlySummaryRows,
    categoryRows,
    salaryRows,
    ledgerRows,
    filename,
    expensesExported: sortedExpenses.length,
    totalPaidPaise,
    totalPendingPaise,
  };
}

function autoFitColumns(rows: Record<string, unknown>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const headers = Object.keys(rows[0]!);
  return headers.map((header) => {
    let maxLen = header.length;
    for (const row of rows) {
      const val = row[header];
      const len = val == null ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(44, Math.max(11, maxLen + 3)) };
  });
}

export function downloadStudioExcelReport(
  state: DemoStoreState,
  filter: ExcelExportFilter
): { filename: string; bookingsExported: number; customersExported: number } {
  const data = buildStudioExcelDatasets(state, filter);
  const wb = XLSX.utils.book_new();

  const wsSummary = XLSX.utils.json_to_sheet(data.summaryRows);
  wsSummary['!cols'] = autoFitColumns(data.summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Monthly Summary');

  const wsCustomers = XLSX.utils.json_to_sheet(
    data.customerRows.length > 0
      ? data.customerRows
      : [{ Info: 'No customers found for selected period.' }]
  );
  wsCustomers['!cols'] = autoFitColumns(data.customerRows);
  XLSX.utils.book_append_sheet(wb, wsCustomers, 'Customers');

  const wsBookings = XLSX.utils.json_to_sheet(
    data.bookingRows.length > 0
      ? data.bookingRows
      : [{ Info: 'No bookings found for selected period.' }]
  );
  wsBookings['!cols'] = autoFitColumns(data.bookingRows);
  XLSX.utils.book_append_sheet(wb, wsBookings, 'Bookings & Invoices');

  const wsPayments = XLSX.utils.json_to_sheet(
    data.paymentRows.length > 0
      ? data.paymentRows
      : [{ Info: 'No payments found for selected period.' }]
  );
  wsPayments['!cols'] = autoFitColumns(data.paymentRows);
  XLSX.utils.book_append_sheet(wb, wsPayments, 'Payments Ledger');

  const wsHospitals = XLSX.utils.json_to_sheet(
    data.hospitalRows.length > 0
      ? data.hospitalRows
      : [{ Info: 'No hospital shoots found for selected period.' }]
  );
  wsHospitals['!cols'] = autoFitColumns(data.hospitalRows);
  XLSX.utils.book_append_sheet(wb, wsHospitals, 'Hospitals');

  const wsExpenses = XLSX.utils.json_to_sheet(
    data.expenseRows.length > 0
      ? data.expenseRows
      : [{ Info: 'No studio expenses found for selected period.' }]
  );
  wsExpenses['!cols'] = autoFitColumns(data.expenseRows);
  XLSX.utils.book_append_sheet(wb, wsExpenses, 'Expenses');

  XLSX.writeFile(wb, data.filename);
  return {
    filename: data.filename,
    bookingsExported: data.bookingsExported,
    customersExported: data.customersExported,
  };
}

export function downloadExpensesExcelReport(
  state: DemoStoreState,
  filter: ExcelExportFilter
): { filename: string; expensesExported: number } {
  const data = buildExpensesExcelDatasets(state, filter);
  const wb = XLSX.utils.book_new();

  const wsMonthly = XLSX.utils.json_to_sheet(data.monthlySummaryRows);
  wsMonthly['!cols'] = autoFitColumns(data.monthlySummaryRows);
  XLSX.utils.book_append_sheet(wb, wsMonthly, 'Monthly Expense Summary');

  const wsCategories = XLSX.utils.json_to_sheet(
    data.categoryRows.length > 0
      ? data.categoryRows
      : [{ Info: 'No expenses found for selected period.' }]
  );
  wsCategories['!cols'] = autoFitColumns(data.categoryRows);
  XLSX.utils.book_append_sheet(wb, wsCategories, 'Category Breakdown');

  const wsSalaries = XLSX.utils.json_to_sheet(
    data.salaryRows.length > 0
      ? data.salaryRows
      : [{ Info: 'No staff salary entries for selected period.' }]
  );
  wsSalaries['!cols'] = autoFitColumns(data.salaryRows);
  XLSX.utils.book_append_sheet(wb, wsSalaries, 'Staff Salaries');

  const wsLedger = XLSX.utils.json_to_sheet(
    data.ledgerRows.length > 0
      ? data.ledgerRows
      : [{ Info: 'No expenses found for selected period.' }]
  );
  wsLedger['!cols'] = autoFitColumns(data.ledgerRows);
  XLSX.utils.book_append_sheet(wb, wsLedger, 'Expenses Ledger');

  XLSX.writeFile(wb, data.filename);
  return {
    filename: data.filename,
    expensesExported: data.expensesExported,
  };
}
