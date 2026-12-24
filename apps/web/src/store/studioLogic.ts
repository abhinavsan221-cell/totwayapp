import {
  calculateBookingPricing,
  derivePaymentStatus,
  paiseToRupees,
  validateOfferForBooking,
  type Booking,
  type BookingStatus,
  type Customer,
  type DemoStoreState,
  type Hospital,
  type Invoice,
  type Payment,
  type PaymentMethod,
  type PaymentType,
} from '@totway/shared';

export interface CreateBookingPayload {
  customerId?: string;
  newCustomer?: {
    name: string;
    whatsappNumber: string;
    email?: string;
    babyName?: string;
    notes?: string;
  };
  hospitalId?: string;
  newHospital?: {
    name: string;
    address: string;
    areaCity: string;
    contactPerson?: string;
    contactPhone?: string;
  };
  packageId: string;
  offerId?: string | null;
  customPriceOverridePaise?: number | null;
  shootDate: string;
  shootTime: string;
  babyName?: string;
  babyPhotoUrl?: string;
  driveFolderUrl?: string;
  advancePaymentPaise: number;
  advancePaymentMethod: PaymentMethod;
  advanceReferenceNo?: string;
  notes?: string;
}

export interface InvoicesSummary {
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  activeCount: number;
  pendingCount: number;
  paidCount: number;
  cancelledCount: number;
}

export interface MonthlyChartPoint {
  key: string;
  label: string;
  collectedRupees: number;
  collectedPaise: number;
  shoots: number;
}

export function makeStudioId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Pure customer upsert: preserves existing driveFolderUrl whenever input omits it
 * or passes `undefined` (prevents accidental drive-link loss on profile edits).
 */
export function applyUpsertCustomer(
  state: DemoStoreState,
  input: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId
): { state: DemoStoreState; customer: Customer; isNew: boolean } {
  if (input.id) {
    const existing = state.customers.find((c) => c.id === input.id);
    const saved: Customer = {
      ...(existing ?? { id: input.id, createdAt: now }),
      ...input,
      id: input.id,
      driveFolderUrl:
        input.driveFolderUrl !== undefined
          ? input.driveFolderUrl
          : existing?.driveFolderUrl,
      updatedAt: now,
    };
    const nextCustomers = existing
      ? state.customers.map((c) => (c.id === saved.id ? saved : c))
      : [saved, ...state.customers];
    return {
      state: { ...state, customers: nextCustomers },
      customer: saved,
      isNew: !existing,
    };
  }

  const saved: Customer = {
    ...input,
    id: idFactory('cust'),
    createdAt: now,
    updatedAt: now,
  };
  return {
    state: { ...state, customers: [saved, ...state.customers] },
    customer: saved,
    isNew: true,
  };
}

/**
 * Pure booking + immutable invoice snapshot creation:
 * - Clamps negative/non-finite advance payments to 0
 * - Rejects negative/non-finite custom price overrides (falls back cleanly to package offer price)
 * - Clamps balanceDuePaise at 0 and sets paymentStatus = 'paid' when advance >= finalAmount
 * - Never mutates the base StudioPackage record
 * - Never writes driveFolderUrl into InvoiceSnapshot
 */
export function applyCreateBooking(
  state: DemoStoreState,
  payload: CreateBookingPayload,
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId
): { state: DemoStoreState; booking: Booking; invoice: Invoice } {
  const { settings } = state;

  // Resolve or create hospital
  let hospital = state.hospitals.find((h) => h.id === payload.hospitalId);
  let createdHospital: Hospital | null = null;
  if (!hospital && payload.newHospital) {
    createdHospital = {
      id: idFactory('hosp'),
      name: payload.newHospital.name.trim(),
      address: payload.newHospital.address.trim(),
      areaCity: payload.newHospital.areaCity.trim() || 'Bengaluru',
      contactPerson: payload.newHospital.contactPerson?.trim(),
      contactPhone: payload.newHospital.contactPhone?.trim(),
      isActive: true,
      createdAt: now,
    };
    hospital = createdHospital;
  }
  if (!hospital) {
    createdHospital = {
      id: idFactory('hosp'),
      name: 'Home / Studio Session',
      address: settings.business.address,
      areaCity: 'Local',
      isActive: true,
      createdAt: now,
    };
    hospital = createdHospital;
  }

  // Resolve or create customer
  let customer = state.customers.find((c) => c.id === payload.customerId);
  let createdCustomer: Customer | null = null;
  if (!customer && payload.newCustomer) {
    createdCustomer = {
      id: idFactory('cust'),
      name: payload.newCustomer.name.trim(),
      whatsappNumber: payload.newCustomer.whatsappNumber.trim(),
      email: payload.newCustomer.email?.trim() || undefined,
      babyName: payload.babyName?.trim() || payload.newCustomer.babyName?.trim() || undefined,
      babyPhotoUrl: payload.babyPhotoUrl,
      primaryHospitalId: hospital.id,
      driveFolderUrl: payload.driveFolderUrl?.trim() || '',
      notes: payload.newCustomer.notes?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };
    customer = createdCustomer;
  }
  if (!customer) {
    throw new Error('Customer details are required.');
  }

  const pkg = state.packages.find((p) => p.id === payload.packageId);
  if (!pkg) {
    throw new Error('Selected package not found.');
  }

  const rawOffer = payload.offerId
    ? state.offers.find((o) => o.id === payload.offerId) ?? null
    : null;
  const validOffer =
    rawOffer && validateOfferForBooking(rawOffer, pkg.id, payload.shootDate).valid
      ? rawOffer
      : null;

  const safeAdvancePaise = Number.isFinite(payload.advancePaymentPaise)
    ? Math.max(0, Math.round(payload.advancePaymentPaise))
    : 0;

  const safeCustomOverridePaise =
    payload.customPriceOverridePaise != null &&
    Number.isFinite(payload.customPriceOverridePaise) &&
    payload.customPriceOverridePaise >= 0
      ? Math.round(payload.customPriceOverridePaise)
      : null;

  const gstRate = pkg.gstRateOverride ?? settings.gst.defaultRate;
  const pricing = calculateBookingPricing({
    originalPricePaise: pkg.originalPricePaise,
    packageOfferPricePaise: pkg.offerPricePaise,
    customPriceOverridePaise: safeCustomOverridePaise,
    offer: validOffer,
    gstEnabled: settings.gst.enabled,
    gstRate,
    gstMode: settings.gst.mode,
    gstType: settings.gst.type,
    amountPaidPaise: safeAdvancePaise,
  });

  const bookingCode = `${settings.booking.bookingCodePrefix}${settings.booking.nextBookingSequence}`;
  const invoiceNumber = `${settings.invoice.prefix}${settings.invoice.nextSequenceNumber}`;
  const bookingId = idFactory('bk');
  const invoiceId = idFactory('inv');

  const booking: Booking = {
    id: bookingId,
    bookingCode,
    customerId: customer.id,
    hospitalId: hospital.id,
    packageId: pkg.id,
    offerId: validOffer?.id ?? null,
    offerCodeApplied: validOffer?.code,
    shootDate: payload.shootDate,
    shootTime: payload.shootTime,
    status: settings.booking.defaultStatus,
    babyName: payload.babyName?.trim() || customer.babyName,
    babyPhotoUrl: payload.babyPhotoUrl || customer.babyPhotoUrl,
    driveFolderUrl: payload.driveFolderUrl?.trim() || customer.driveFolderUrl || '',
    originalPricePaise: pricing.originalPricePaise,
    packageOfferPricePaise: pricing.packageOfferPricePaise,
    customPriceOverridePaise: safeCustomOverridePaise,
    discountAmountPaise: pricing.totalDiscountPaise,
    taxableAmountPaise: pricing.taxableAmountPaise,
    gstEnabled: pricing.gstEnabled,
    gstMode: pricing.gstMode,
    gstType: pricing.gstType,
    gstRate: pricing.gstRate,
    cgstPaise: pricing.cgstPaise,
    sgstPaise: pricing.sgstPaise,
    igstPaise: pricing.igstPaise,
    finalAmountPaise: pricing.finalAmountPaise,
    amountPaidPaise: pricing.amountPaidPaise,
    balanceDuePaise: pricing.balanceDuePaise,
    paymentStatus: pricing.paymentStatus,
    notes: payload.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  const invoice: Invoice = {
    id: invoiceId,
    invoiceNumber,
    bookingId: booking.id,
    customerId: customer.id,
    issuedAt: now,
    snapshot: {
      businessName: settings.business.name,
      businessTagline: settings.business.tagline,
      businessLogoUrl: settings.business.logoLightUrl,
      businessAddress: settings.business.address,
      businessPhone: settings.business.phone,
      businessEmail: settings.business.email,
      businessWebsite: settings.business.website,
      gstin: settings.gst.gstin,
      sacCode: settings.gst.sacCode,
      stateName: settings.gst.stateName,
      stateCode: settings.gst.stateCode,
      customerName: customer.name,
      customerPhone: customer.whatsappNumber,
      customerEmail: customer.email,
      babyName: booking.babyName,
      showHospitalOnInvoice: settings.invoice.showHospitalDetails,
      hospitalName: hospital.name,
      hospitalAddress: `${hospital.address}, ${hospital.areaCity}`,
      bookingCode: booking.bookingCode,
      shootDate: booking.shootDate,
      shootTime: booking.shootTime,
      packageName: pkg.name,
      packageDescription: pkg.description,
      includedServices: [...pkg.includedServices],
      originalPricePaise: booking.originalPricePaise,
      packageOfferPricePaise: booking.packageOfferPricePaise,
      customPriceOverridePaise: booking.customPriceOverridePaise,
      offerLabel: validOffer?.title,
      discountAmountPaise: booking.discountAmountPaise,
      taxableAmountPaise: booking.taxableAmountPaise,
      gstEnabled: booking.gstEnabled,
      gstMode: booking.gstMode,
      gstType: booking.gstType,
      gstRate: booking.gstRate,
      cgstPaise: booking.cgstPaise,
      sgstPaise: booking.sgstPaise,
      igstPaise: booking.igstPaise,
      finalAmountPaise: booking.finalAmountPaise,
      paymentInstructions: settings.payments.paymentInstructions,
      upiId: settings.payments.upiId,
      upiPayeeName: settings.payments.upiPayeeName,
      showUpiQr: false,
      bankDetails: '',
      invoiceFooter: settings.invoice.footerNote,
      termsAndConditions: settings.invoice.termsAndConditions,
      accentColor: settings.invoice.accentColor,
    },
    finalAmountPaise: booking.finalAmountPaise,
    amountPaidPaise: booking.amountPaidPaise,
    balanceDuePaise: booking.balanceDuePaise,
    status: booking.paymentStatus,
    createdAt: now,
    updatedAt: now,
  };

  const newPayments: Payment[] =
    safeAdvancePaise > 0
      ? [
          {
            id: idFactory('pay'),
            bookingId: booking.id,
            invoiceId: invoice.id,
            customerId: customer.id,
            amountPaise: safeAdvancePaise,
            paymentMethod: payload.advancePaymentMethod,
            referenceNo: payload.advanceReferenceNo?.trim() || undefined,
            paymentType: safeAdvancePaise >= booking.finalAmountPaise ? 'final' : 'advance',
            paidAt: now,
            createdAt: now,
          },
        ]
      : [];

  const nextState: DemoStoreState = {
    ...state,
    hospitals: createdHospital ? [createdHospital, ...state.hospitals] : state.hospitals,
    customers: createdCustomer
      ? [createdCustomer, ...state.customers]
      : state.customers.map((c) =>
          c.id === customer!.id
            ? {
                ...c,
                babyPhotoUrl: payload.babyPhotoUrl || c.babyPhotoUrl,
                babyName: payload.babyName?.trim() || c.babyName,
                driveFolderUrl: payload.driveFolderUrl?.trim() || c.driveFolderUrl,
                updatedAt: now,
              }
            : c
        ),
    offers: validOffer
      ? state.offers.map((o) =>
          o.id === validOffer.id ? { ...o, currentUses: o.currentUses + 1 } : o
        )
      : state.offers,
    bookings: [booking, ...state.bookings],
    invoices: [invoice, ...state.invoices],
    payments: [...newPayments, ...state.payments],
    settings: {
      ...state.settings,
      booking: {
        ...state.settings.booking,
        nextBookingSequence: state.settings.booking.nextBookingSequence + 1,
      },
      invoice: {
        ...state.settings.invoice,
        nextSequenceNumber: state.settings.invoice.nextSequenceNumber + 1,
      },
    },
  };

  return { state: nextState, booking, invoice };
}

/**
 * Pure booking update: keeps shootDate, shootTime, and babyName synced onto
 * the corresponding invoice snapshot while preserving all financial totals
 * strictly immutable and never leaking driveFolderUrl onto the invoice.
 */
export function applyUpdateBooking(
  state: DemoStoreState,
  bookingId: string,
  patch: Partial<Booking>,
  now: string = new Date().toISOString()
): DemoStoreState {
  const hasSnapshotSyncField =
    'shootDate' in patch || 'shootTime' in patch || 'babyName' in patch;

  const nextBookings = state.bookings.map((b) =>
    b.id === bookingId ? { ...b, ...patch, updatedAt: now } : b
  );

  const nextInvoices = hasSnapshotSyncField
    ? state.invoices.map((inv) => {
        if (inv.bookingId !== bookingId) return inv;
        return {
          ...inv,
          snapshot: {
            ...inv.snapshot,
            shootDate:
              patch.shootDate !== undefined ? patch.shootDate : inv.snapshot.shootDate,
            shootTime:
              patch.shootTime !== undefined ? patch.shootTime : inv.snapshot.shootTime,
            babyName: 'babyName' in patch ? patch.babyName : inv.snapshot.babyName,
          },
          updatedAt: now,
        };
      })
    : state.invoices;

  return {
    ...state,
    bookings: nextBookings,
    invoices: nextInvoices,
  };
}

export function applyUpdateBookingStatus(
  state: DemoStoreState,
  bookingId: string,
  status: BookingStatus,
  now: string = new Date().toISOString()
): DemoStoreState {
  return {
    ...state,
    bookings: state.bookings.map((b) =>
      b.id === bookingId ? { ...b, status, updatedAt: now } : b
    ),
  };
}

/**
 * Pure payment recording: rejects cancelled bookings and non-positive/non-finite amounts;
 * recalculates integer-paise amountPaidPaise, clamps balanceDuePaise >= 0, and syncs
 * paymentStatus across both Booking and Invoice.
 */
export function applyRecordPayment(
  state: DemoStoreState,
  input: {
    bookingId: string;
    amountPaise: number;
    paymentMethod: PaymentMethod;
    paymentType: PaymentType;
    referenceNo?: string;
    paidAt?: string;
    notes?: string;
  },
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId
): { state: DemoStoreState; payment: Payment | null } {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  const invoice = state.invoices.find((i) => i.bookingId === input.bookingId);
  const safeAmount = Number.isFinite(input.amountPaise) ? Math.round(input.amountPaise) : 0;

  if (!booking || !invoice || booking.status === 'cancelled' || safeAmount <= 0) {
    return { state, payment: null };
  }

  const payment: Payment = {
    id: idFactory('pay'),
    bookingId: booking.id,
    invoiceId: invoice.id,
    customerId: booking.customerId,
    amountPaise: safeAmount,
    paymentMethod: input.paymentMethod,
    referenceNo: input.referenceNo?.trim() || undefined,
    paymentType: input.paymentType,
    paidAt: input.paidAt || now,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
  };

  const nextPayments = [payment, ...state.payments];
  const totalPaid = nextPayments
    .filter((p) => p.bookingId === booking.id)
    .reduce((sum, p) => sum + p.amountPaise, 0);
  const balanceDue = Math.max(0, booking.finalAmountPaise - totalPaid);
  const paymentStatus = derivePaymentStatus(booking.finalAmountPaise, totalPaid);

  return {
    payment,
    state: {
      ...state,
      payments: nextPayments,
      bookings: state.bookings.map((b) =>
        b.id === booking.id
          ? {
              ...b,
              amountPaidPaise: totalPaid,
              balanceDuePaise: balanceDue,
              paymentStatus,
              updatedAt: now,
            }
          : b
      ),
      invoices: state.invoices.map((inv) =>
        inv.id === invoice.id
          ? {
              ...inv,
              amountPaidPaise: totalPaid,
              balanceDuePaise: balanceDue,
              status: paymentStatus,
              updatedAt: now,
            }
          : inv
      ),
    },
  };
}

export function applyDeletePayment(
  state: DemoStoreState,
  paymentId: string,
  now: string = new Date().toISOString()
): DemoStoreState {
  const target = state.payments.find((p) => p.id === paymentId);
  if (!target) return state;

  const nextPayments = state.payments.filter((p) => p.id !== paymentId);
  const booking = state.bookings.find((b) => b.id === target.bookingId);
  if (!booking) {
    return { ...state, payments: nextPayments };
  }

  const totalPaid = nextPayments
    .filter((p) => p.bookingId === booking.id)
    .reduce((sum, p) => sum + p.amountPaise, 0);
  const balanceDue = Math.max(0, booking.finalAmountPaise - totalPaid);
  const paymentStatus = derivePaymentStatus(booking.finalAmountPaise, totalPaid);

  return {
    ...state,
    payments: nextPayments,
    bookings: state.bookings.map((b) =>
      b.id === booking.id
        ? {
            ...b,
            amountPaidPaise: totalPaid,
            balanceDuePaise: balanceDue,
            paymentStatus,
            updatedAt: now,
          }
        : b
    ),
    invoices: state.invoices.map((inv) =>
      inv.bookingId === booking.id
        ? {
            ...inv,
            amountPaidPaise: totalPaid,
            balanceDuePaise: balanceDue,
            status: paymentStatus,
            updatedAt: now,
          }
        : inv
    ),
  };
}

/**
 * Removes hospital from active directory and clears dangling primaryHospitalId on customers.
 * Historical bookings & invoice snapshots remain intact without crashing.
 */
export function applyDeleteHospital(state: DemoStoreState, hospitalId: string): DemoStoreState {
  return {
    ...state,
    hospitals: state.hospitals.filter((h) => h.id !== hospitalId),
    customers: state.customers.map((c) =>
      c.primaryHospitalId === hospitalId ? { ...c, primaryHospitalId: undefined } : c
    ),
  };
}

/**
 * Removes package from catalog and deactivates any package-specific offers bound exclusively to it.
 * Historical bookings & invoice snapshots remain intact without crashing.
 */
export function applyDeletePackage(state: DemoStoreState, packageId: string): DemoStoreState {
  return {
    ...state,
    packages: state.packages.filter((p) => p.id !== packageId),
    offers: state.offers.map((o) =>
      o.applicablePackageId === packageId ? { ...o, isActive: false } : o
    ),
  };
}

/**
 * Computes InvoicesPage summary strictly excluding cancelled bookings from
 * Total Billed, Collected, Pending, Paid count, and Pending count.
 */
export function computeInvoicesSummary(
  invoices: Invoice[],
  bookings: Booking[]
): InvoicesSummary {
  const bookingMap = new Map(bookings.map((b) => [b.id, b]));
  let totalBilled = 0;
  let totalCollected = 0;
  let totalPending = 0;
  let activeCount = 0;
  let pendingCount = 0;
  let paidCount = 0;
  let cancelledCount = 0;

  for (const inv of invoices) {
    const booking = bookingMap.get(inv.bookingId);
    if (booking?.status === 'cancelled') {
      cancelledCount += 1;
      continue;
    }
    activeCount += 1;
    totalBilled += inv.finalAmountPaise;
    totalCollected += inv.amountPaidPaise;
    totalPending += inv.balanceDuePaise;
    if (inv.status === 'paid') paidCount += 1;
    else pendingCount += 1;
  }

  return {
    totalBilled,
    totalCollected,
    totalPending,
    activeCount,
    pendingCount,
    paidCount,
    cancelledCount,
  };
}

/**
 * Computes 6-month Dashboard Monthly Revenue chart data cleanly from active bookings:
 * excludes cancelled bookings and avoids double counting payments.
 */
export function computeMonthlyRevenueSeries(
  bookings: Booking[],
  referenceDate: Date = new Date()
): MonthlyChartPoint[] {
  const months: MonthlyChartPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { month: 'short' });
    months.push({
      key,
      label,
      collectedRupees: 0,
      collectedPaise: 0,
      shoots: 0,
    });
  }

  const bucketMap = new Map(months.map((m) => [m.key, m]));
  for (const b of bookings) {
    if (b.status === 'cancelled') continue;
    const bucket = bucketMap.get(b.shootDate.slice(0, 7));
    if (bucket) {
      bucket.collectedPaise += b.amountPaidPaise;
      bucket.shoots += 1;
    }
  }

  return months.map((m) => ({
    ...m,
    collectedRupees: Math.round(paiseToRupees(m.collectedPaise)),
  }));
}

/**
 * Computes per-customer summary excluding cancelled bookings from shoot count and pending balance,
 * with graceful fallback if primaryHospitalId references a deleted hospital.
 */
export function computeCustomerSummary(
  customer: Customer,
  bookings: Booking[],
  hospitalMap: Map<string, Hospital>
): {
  customer: Customer;
  bookings: Booking[];
  shootsCount: number;
  pendingBalancePaise: number;
  primaryHospital: Hospital | undefined;
} {
  const custBookings = bookings
    .filter((b) => b.customerId === customer.id)
    .sort((a, b) => b.shootDate.localeCompare(a.shootDate));
  const activeBookings = custBookings.filter((b) => b.status !== 'cancelled');
  const pendingBalancePaise = activeBookings.reduce((sum, b) => sum + b.balanceDuePaise, 0);

  const primaryHospital =
    (customer.primaryHospitalId ? hospitalMap.get(customer.primaryHospitalId) : undefined) ??
    custBookings
      .map((b) => hospitalMap.get(b.hospitalId))
      .find((h): h is Hospital => h !== undefined);

  return {
    customer,
    bookings: custBookings,
    shootsCount: activeBookings.length,
    pendingBalancePaise,
    primaryHospital,
  };
}
