import {
  buildEditingTaskBundle,
  calculateBookingPricing,
  createDemoTotwayState,
  DEFAULT_DEMO_EDITORS,
  DEFAULT_DEMO_STAFF,
  DEFAULT_EXPENSE_CATEGORIES,
  derivePaymentStatus,
  evaluateDeliveryReminders,
  isValidGmailAddress,
  isValidRecoveryMobile,
  normalizeIndianPhone,
  paiseToRupees,
  validateOfferForBooking,
  type AppSettings,
  type Booking,
  type BookingStatus,
  type Customer,
  type DeliveryReminderSchedule,
  type DemoStoreState,
  type EditingTask,
  type EditingTaskStatus,
  type EditorMember,
  type ExpenseCategoryItem,
  type ExpenseStatus,
  type Hospital,
  type Invoice,
  type NotificationRecipientRole,
  type OtpRelayProvider,
  type Payment,
  type PaymentMethod,
  type PaymentType,
  type SessionUser,
  type StaffMember,
  type StudioExpense,
  type StudioNotification,
  type UserRole,
} from '@totway/shared';
import {
  allowedBookingPatch,
  canAddHospital,
  canAssignBooking,
  canAssignEditorTask,
  canDelete,
  canEditBooking,
  canEditHospital,
  canManageEditors,
  canManageExpenses,
  canRecordPaymentFor,
  canSetStatus,
  canUpdateEditingTask,
  getActorIdentity,
  getBookingOwnerId,
} from '../utils/permissions';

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
  roomNumber?: string;
  babyName?: string;
  babyPhotoUrl?: string;
  driveFolderUrl?: string;
  advancePaymentPaise: number;
  advancePaymentMethod: PaymentMethod;
  advanceReferenceNo?: string;
  /** Optional Admin-only staff assignment at booking creation ('admin' or a staff member id). */
  assignedToId?: string;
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
  expensesRupees: number;
  expensesPaise: number;
  netProfitRupees: number;
  netProfitPaise: number;
  shoots: number;
}

export interface StaffActivitySummary {
  bookingsCount: number;
  createdCount: number;
  assignedCount: number;
  todayCount: number;
  upcomingCount: number;
  completedCount: number;
  revenuePaise: number;
  collectedPaise: number;
  pendingPaise: number;
  salaryPaidPaise: number;
  salaryCurrentMonthPaise: number;
  hospitalsCount: number;
  whatsappSentCount: number;
}

export interface UpsertExpenseInput {
  id?: string;
  title: string;
  categoryId: string;
  categoryLabel?: string;
  amountPaise: number;
  expenseDate: string;
  paymentMethod: PaymentMethod;
  status: ExpenseStatus;
  isRecurringMonthly: boolean;
  staffId?: string;
  staffName?: string;
  billingMonth?: string;
  vendorName?: string;
  referenceNo?: string;
  receiptPhotoUrl?: string;
  notes?: string;
}

export interface RecurringExpenseCandidate {
  sourceExpense: StudioExpense;
  alreadyLoggedInTarget: boolean;
}

export function makeStudioId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Migrates older cached localStorage state cleanly:
 * - Upgrades Totway Photography -> Totway Studios and /assets/ -> ./assets/
 * - Ensures `staff` array exists (seeds default demo staff only when absent on a populated demo)
 * - Stamps default Admin attribution (`createdById: 'admin', createdByName: 'Admin'`)
 *   on legacy hospitals, bookings, and WhatsApp logs missing attribution.
 */
export function migrateCachedStudioState(raw: DemoStoreState): DemoStoreState {
  const replaceBrand = (val?: string) =>
    val ? val.replace(/Totway Photography/gi, 'Totway Studios') : val;
  const fixAssetPath = (val?: string) =>
    val && val.startsWith('/assets/') ? `.${val}` : val;

  const hasStaffKey = Array.isArray((raw as Partial<DemoStoreState>).staff);
  const migratedStaff: StaffMember[] = hasStaffKey
    ? raw.staff
    : raw.bookings.length > 0
      ? structuredClone(DEFAULT_DEMO_STAFF)
      : [];

  const hasEditorsKey = Array.isArray((raw as Partial<DemoStoreState>).editors);
  const migratedEditors: EditorMember[] = hasEditorsKey
    ? raw.editors
    : raw.bookings.length > 0
      ? structuredClone(DEFAULT_DEMO_EDITORS)
      : [];

  const baseBookings = (raw.bookings ?? []).map((b) => {
    const cId = b.createdById || 'admin';
    const cName = b.createdByName || 'Admin';
    return {
      ...b,
      createdById: cId,
      createdByName: cName,
      assignedToId: b.assignedToId || cId,
      assignedToName: b.assignedToName || cName,
    };
  });

  const baseInvoices = (raw.invoices ?? []).map((inv) => ({
    ...inv,
    snapshot: {
      ...inv.snapshot,
      businessName: replaceBrand(inv.snapshot.businessName) || 'Totway Studios',
      businessLogoUrl: fixAssetPath(inv.snapshot.businessLogoUrl),
      showUpiQr: false,
      bankDetails: '',
      paymentInstructions: inv.snapshot.paymentInstructions.includes('Scan the UPI QR')
        ? 'Payments accepted via UPI, Cash, Bank Transfer, or Card. Kindly share your payment confirmation on WhatsApp.'
        : inv.snapshot.paymentInstructions,
      invoiceFooter: replaceBrand(inv.snapshot.invoiceFooter) || '',
    },
  }));

  const defaultEditor = migratedEditors.find((e) => e.isActive) ?? migratedEditors[0] ?? null;
  const evaluated = evaluateDeliveryReminders({
    invoices: baseInvoices,
    bookings: baseBookings,
    customers: raw.customers ?? [],
    editingTasks: Array.isArray((raw as Partial<DemoStoreState>).editingTasks)
      ? raw.editingTasks
      : [],
    deliveryReminders: Array.isArray((raw as Partial<DemoStoreState>).deliveryReminders)
      ? raw.deliveryReminders
      : [],
    notifications: Array.isArray((raw as Partial<DemoStoreState>).notifications)
      ? raw.notifications
      : [],
    defaultEditor: defaultEditor ? { id: defaultEditor.id, name: defaultEditor.name } : null,
    nowISO: new Date().toISOString(),
    idFactory: makeStudioId,
  });

  return {
    ...raw,
    staff: migratedStaff,
    editors: migratedEditors,
    expenses: Array.isArray((raw as Partial<DemoStoreState>).expenses) ? raw.expenses : [],
    editingTasks: evaluated.editingTasks,
    deliveryReminders: evaluated.deliveryReminders,
    notifications: evaluated.notifications,
    settings: {
      ...raw.settings,
      expenses: {
        customCategories: Array.isArray(raw.settings?.expenses?.customCategories)
          ? raw.settings.expenses.customCategories
          : [],
      },
      business: {
        ...raw.settings.business,
        name: replaceBrand(raw.settings.business.name) || 'Totway Studios',
        logoLightUrl:
          fixAssetPath(raw.settings.business.logoLightUrl) || './assets/totway-logo-dark.png',
        logoDarkUrl:
          fixAssetPath(raw.settings.business.logoDarkUrl) || './assets/totway-logo-light.png',
        logoOriginalUrl:
          fixAssetPath(raw.settings.business.logoOriginalUrl) || './assets/totway-logo.png',
      },
      invoice: {
        ...raw.settings.invoice,
        showUpiQr: false,
        footerNote: replaceBrand(raw.settings.invoice.footerNote) || '',
      },
      payments: {
        ...raw.settings.payments,
        upiPayeeName: replaceBrand(raw.settings.payments.upiPayeeName) || 'Totway Studios',
        bankDetails: '',
        paymentInstructions: raw.settings.payments.paymentInstructions.includes('Scan the UPI QR')
          ? 'Payments accepted via UPI, Cash, Bank Transfer, or Card. Kindly share your payment confirmation on WhatsApp.'
          : raw.settings.payments.paymentInstructions,
      },
      security: {
        ...raw.settings.security,
        adminName: replaceBrand(raw.settings.security.adminName) || 'Totway Studios Admin',
        adminPassword: raw.settings.security.adminPassword || 'totway2026',
        recoveryGmail:
          raw.settings.security.recoveryGmail !== undefined
            ? raw.settings.security.recoveryGmail
            : 'totwaystudios@gmail.com',
        recoveryMobile:
          raw.settings.security.recoveryMobile !== undefined
            ? raw.settings.security.recoveryMobile
            : '+91 98450 12345',
        recoveryMobileVerified:
          typeof raw.settings.security.recoveryMobileVerified === 'boolean'
            ? raw.settings.security.recoveryMobileVerified
            : true,
        recoveryMobileVerifiedAt: raw.settings.security.recoveryMobileVerifiedAt,
        otpRelayProvider: raw.settings.security.otpRelayProvider || 'demo_preview',
        otpRelayEndpointUrl: raw.settings.security.otpRelayEndpointUrl ?? '',
        otpRelaySenderId: raw.settings.security.otpRelaySenderId || 'TOTWAY',
      },
    },
    hospitals: (raw.hospitals ?? []).map((h) => ({
      ...h,
      createdById: h.createdById || 'admin',
      createdByName: h.createdByName || 'Admin',
    })),
    packages: (raw.packages ?? []).map((pkg) => ({
      ...pkg,
      description: replaceBrand(pkg.description) || pkg.description,
    })),
    bookings: baseBookings,
    invoices: baseInvoices,
    whatsappLogs: (raw.whatsappLogs ?? []).map((log) => ({
      ...log,
      messageBody: replaceBrand(log.messageBody) || log.messageBody,
      createdById: log.createdById || 'admin',
      createdByName: log.createdByName || 'Admin',
    })),
  };
}

/**
 * Pure authentication helper supporting Admin, active Staff, and active Editor logins.
 */
export function authenticateUser(
  state: DemoStoreState,
  email: string,
  password: string,
  role: UserRole = 'admin',
  now: string = new Date().toISOString()
): { ok: true; user: SessionUser } | { ok: false; error: string } {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPass = password.trim();

  if (!cleanEmail || !cleanPass) {
    const roleLabel = role === 'staff' ? 'photographer' : role;
    return {
      ok: false,
      error: `Please enter both ${roleLabel} email and password.`,
    };
  }

  if (role === 'staff') {
    const member = state.staff.find((s) => s.email.trim().toLowerCase() === cleanEmail);
    if (!member) {
      return { ok: false, error: 'Invalid photographer email or password.' };
    }
    if (!member.isActive) {
      return {
        ok: false,
        error:
          'This photographer account has been disabled by Admin. Please contact your studio admin.',
      };
    }
    if (member.password !== cleanPass) {
      return { ok: false, error: 'Invalid photographer email or password.' };
    }
    return {
      ok: true,
      user: {
        id: member.id,
        staffId: member.id,
        email: member.email,
        name: member.name,
        role: 'staff',
        lastLoginAt: now,
      },
    };
  }

  if (role === 'editor') {
    const editorList = state.editors ?? [];
    const member = editorList.find((e) => e.email.trim().toLowerCase() === cleanEmail);
    if (!member) {
      return { ok: false, error: 'Invalid editor email or password.' };
    }
    if (!member.isActive) {
      return {
        ok: false,
        error: 'This editor account has been disabled by Admin. Please contact your studio admin.',
      };
    }
    if (member.password !== cleanPass) {
      return { ok: false, error: 'Invalid editor email or password.' };
    }
    return {
      ok: true,
      user: {
        id: member.id,
        editorId: member.id,
        email: member.email,
        name: member.name,
        role: 'editor',
        lastLoginAt: now,
      },
    };
  }

  const adminEmail = (state.settings.security.adminEmail || 'admin@totwaystudios.com')
    .trim()
    .toLowerCase();
  const linkedGmail = (state.settings.security.recoveryGmail || '').trim().toLowerCase();
  const expectedPassword = (state.settings.security.adminPassword || 'totway2026').trim();

  const emailMatches =
    cleanEmail === adminEmail || (Boolean(linkedGmail) && cleanEmail === linkedGmail);

  if (!emailMatches || cleanPass !== expectedPassword) {
    return {
      ok: false,
      error:
        'Invalid admin email or password. Use "Forgot password?" to recover access via Mobile OTP.',
    };
  }

  return {
    ok: true,
    user: {
      id: 'admin-1',
      email: cleanEmail,
      name: state.settings.security.adminName || 'Totway Studios Admin',
      role: 'admin',
      lastLoginAt: now,
    },
  };
}

/**
 * Pure hospital upsert with Admin-only guard:
 * - Only Admin can add or edit hospitals; Staff selects from existing hospitals.
 */
export function applyUpsertHospital(
  state: DemoStoreState,
  input: Omit<Hospital, 'id' | 'createdAt' | 'createdById' | 'createdByName'> & {
    id?: string;
    createdById?: string;
    createdByName?: string;
  },
  actorUser?: SessionUser | null,
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId
): { state: DemoStoreState; hospital: Hospital | null; isNew: boolean; error?: string } {
  const actor = getActorIdentity(actorUser);

  if (input.id) {
    const existing = state.hospitals.find((h) => h.id === input.id);
    if (actorUser && !canEditHospital(actorUser, existing)) {
      return {
        state,
        hospital: null,
        isNew: false,
        error: 'Only Admin can edit hospitals.',
      };
    }
    const saved: Hospital = {
      ...(existing ?? {
        id: input.id,
        createdAt: now,
        createdById: input.createdById ?? actor.id,
        createdByName: input.createdByName ?? actor.name,
      }),
      ...input,
      id: input.id,
      createdById: existing?.createdById ?? input.createdById ?? actor.id,
      createdByName: existing?.createdByName ?? input.createdByName ?? actor.name,
    };
    const nextHospitals = existing
      ? state.hospitals.map((h) => (h.id === saved.id ? saved : h))
      : [saved, ...state.hospitals];
    return {
      state: { ...state, hospitals: nextHospitals },
      hospital: saved,
      isNew: !existing,
    };
  }

  if (actorUser && !canAddHospital(actorUser)) {
    return {
      state,
      hospital: null,
      isNew: false,
      error: 'Only Admin can add new hospitals. Please select an existing hospital.',
    };
  }

  const saved: Hospital = {
    ...input,
    id: idFactory('hosp'),
    createdById: input.createdById ?? actor.id,
    createdByName: input.createdByName ?? actor.name,
    createdAt: now,
  };
  return {
    state: { ...state, hospitals: [saved, ...state.hospitals] },
    hospital: saved,
    isNew: true,
  };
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
 * - Stamps createdById & createdByName from active actor (Admin or Staff)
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
  idFactory: (prefix: string) => string = makeStudioId,
  actorUser?: SessionUser | null
): { state: DemoStoreState; booking: Booking; invoice: Invoice } {
  const { settings } = state;
  const actor = getActorIdentity(actorUser);

  // Resolve or create hospital (Staff may ONLY pick from existing hospitals)
  let hospital = state.hospitals.find((h) => h.id === payload.hospitalId);
  let createdHospital: Hospital | null = null;
  if (!hospital && payload.newHospital) {
    if (actorUser && !canAddHospital(actorUser)) {
      throw new Error(
        'Only Admin can add new hospitals. Please select an existing hospital from the list.'
      );
    }
    createdHospital = {
      id: idFactory('hosp'),
      name: payload.newHospital.name.trim(),
      address: payload.newHospital.address.trim(),
      areaCity: payload.newHospital.areaCity.trim() || 'Bengaluru',
      contactPerson: payload.newHospital.contactPerson?.trim(),
      contactPhone: payload.newHospital.contactPhone?.trim(),
      isActive: true,
      createdById: actor.id,
      createdByName: actor.name,
      createdAt: now,
    };
    hospital = createdHospital;
  }
  if (!hospital) {
    if (actorUser && !canAddHospital(actorUser)) {
      throw new Error('Please select an existing hospital from the list.');
    }
    createdHospital = {
      id: idFactory('hosp'),
      name: 'Home / Studio Session',
      address: settings.business.address,
      areaCity: 'Local',
      isActive: true,
      createdById: actor.id,
      createdByName: actor.name,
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

  // Resolve assignee: Admin can assign to any staff member or Admin; Staff always assigns to self
  let resolvedAssignedId = actor.id;
  let resolvedAssignedName = actor.name;
  if (actor.role === 'admin' && payload.assignedToId) {
    if (payload.assignedToId === 'admin') {
      resolvedAssignedId = 'admin';
      resolvedAssignedName = 'Admin';
    } else {
      const assignedStaff = state.staff.find((s) => s.id === payload.assignedToId);
      if (assignedStaff) {
        resolvedAssignedId = assignedStaff.id;
        resolvedAssignedName = assignedStaff.name;
      }
    }
  }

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
    roomNumber: payload.roomNumber?.trim() || undefined,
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
    createdById: actor.id,
    createdByName: actor.name,
    assignedToId: resolvedAssignedId,
    assignedToName: resolvedAssignedName,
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
      roomNumber: booking.roomNumber,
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
            collectedById: actor.id,
            collectedByName: actor.name,
            createdAt: now,
          },
        ]
      : [];

  // Automatically create 1:1 EditingTask + 3-Day DeliveryReminder + Day 0 Editor Notification
  const existingTasks = state.editingTasks ?? [];
  const existingReminders = state.deliveryReminders ?? [];
  const existingNotifications = state.notifications ?? [];
  const defaultEditor = (state.editors ?? []).find((e) => e.isActive) ?? (state.editors ?? [])[0];
  const alreadyHasTask = existingTasks.some((t) => t.invoiceId === invoice.id);
  const editBundle = alreadyHasTask
    ? null
    : buildEditingTaskBundle({
        invoice,
        booking,
        customer,
        assignedEditorId: defaultEditor?.id,
        assignedEditorName: defaultEditor?.name,
        nowISO: now,
        idFactory,
      });

  const existingNotifKeys = new Set(existingNotifications.map((n) => n.dedupeKey));
  const freshNotifs = (editBundle?.notifications ?? []).filter(
    (n) => !existingNotifKeys.has(n.dedupeKey)
  );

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
    editingTasks: editBundle ? [editBundle.task, ...existingTasks] : existingTasks,
    deliveryReminders: editBundle
      ? [editBundle.reminder, ...existingReminders]
      : existingReminders,
    notifications: [...freshNotifs, ...existingNotifications],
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
 * Pure booking update with role & ownership guard:
 * - Staff can only update their own bookings, only whitelisted fields, and never Cancelled
 * - Syncs shootDate, shootTime, and babyName onto invoice snapshot while keeping financials immutable
 */
export function applyUpdateBooking(
  state: DemoStoreState,
  bookingId: string,
  patch: Partial<Booking>,
  now: string = new Date().toISOString(),
  actorUser?: SessionUser | null
): DemoStoreState {
  const existing = state.bookings.find((b) => b.id === bookingId);
  if (!existing) return state;
  if (actorUser && !canEditBooking(actorUser, existing)) {
    return state;
  }

  const safePatch = actorUser ? allowedBookingPatch(actorUser, patch) : patch;
  if (Object.keys(safePatch).length === 0) {
    return state;
  }

  const hasSnapshotSyncField =
    'shootDate' in safePatch ||
    'shootTime' in safePatch ||
    'roomNumber' in safePatch ||
    'babyName' in safePatch;

  const nextBookings = state.bookings.map((b) =>
    b.id === bookingId ? { ...b, ...safePatch, updatedAt: now } : b
  );

  const nextInvoices = hasSnapshotSyncField
    ? state.invoices.map((inv) => {
        if (inv.bookingId !== bookingId) return inv;
        return {
          ...inv,
          snapshot: {
            ...inv.snapshot,
            shootDate:
              safePatch.shootDate !== undefined ? safePatch.shootDate : inv.snapshot.shootDate,
            shootTime:
              safePatch.shootTime !== undefined ? safePatch.shootTime : inv.snapshot.shootTime,
            roomNumber:
              'roomNumber' in safePatch
                ? safePatch.roomNumber?.trim() || undefined
                : inv.snapshot.roomNumber,
            babyName: 'babyName' in safePatch ? safePatch.babyName : inv.snapshot.babyName,
          },
          updatedAt: now,
        };
      })
    : state.invoices;

  const nextEditingTasks = (state.editingTasks ?? []).map((t) => {
    if (t.bookingId !== bookingId) return t;
    const isNowDelivered =
      safePatch.status === 'delivered' || safePatch.status === 'completed';
    return {
      ...t,
      shootDate: safePatch.shootDate !== undefined ? safePatch.shootDate : t.shootDate,
      shootTime: safePatch.shootTime !== undefined ? safePatch.shootTime : t.shootTime,
      roomNumber:
        'roomNumber' in safePatch ? safePatch.roomNumber?.trim() || undefined : t.roomNumber,
      driveFolderUrl:
        'driveFolderUrl' in safePatch
          ? safePatch.driveFolderUrl?.trim() || ''
          : t.driveFolderUrl,
      status: isNowDelivered ? ('delivered' as const) : t.status,
      deliveredAt: isNowDelivered ? t.deliveredAt || now : t.deliveredAt,
      completedAt: isNowDelivered ? t.completedAt || now : t.completedAt,
      updatedAt: now,
    };
  });

  const nextReminders =
    safePatch.status === 'delivered' ||
    safePatch.status === 'completed' ||
    safePatch.status === 'cancelled'
      ? (state.deliveryReminders ?? []).map((r) =>
          r.bookingId === bookingId && !r.stopped
            ? {
                ...r,
                stopped: true,
                stoppedAt: now,
                stopReason:
                  safePatch.status === 'cancelled'
                    ? ('cancelled' as const)
                    : ('delivered' as const),
                updatedAt: now,
              }
            : r
        )
      : state.deliveryReminders ?? [];

  return {
    ...state,
    bookings: nextBookings,
    invoices: nextInvoices,
    editingTasks: nextEditingTasks,
    deliveryReminders: nextReminders,
  };
}

/**
 * Updates a just-created booking & its existing invoice in place (e.g. when the user
 * presses Back from Step 4 to edit details, package, room number, or Paid/Not Paid)
 * without creating a duplicate booking or burning a new booking/invoice sequence number.
 */
export function applyReviseNewBooking(
  state: DemoStoreState,
  bookingId: string,
  payload: CreateBookingPayload,
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId,
  actorUser?: SessionUser | null
): { state: DemoStoreState; booking: Booking; invoice: Invoice } {
  const existingBooking = state.bookings.find((b) => b.id === bookingId);
  const existingInvoice = state.invoices.find((inv) => inv.bookingId === bookingId);
  if (!existingBooking || !existingInvoice) {
    throw new Error('Booking not found.');
  }
  if (actorUser && !canEditBooking(actorUser, existingBooking)) {
    throw new Error('You can only edit your own bookings.');
  }

  const { settings } = state;
  const actor = getActorIdentity(actorUser);

  // Resolve hospital (Staff can ONLY choose existing hospitals)
  let hospital = state.hospitals.find((h) => h.id === payload.hospitalId);
  let createdHospital: Hospital | null = null;
  if (!hospital && payload.newHospital) {
    if (actorUser && !canAddHospital(actorUser)) {
      throw new Error(
        'Only Admin can add new hospitals. Please select an existing hospital from the list.'
      );
    }
    createdHospital = {
      id: idFactory('hosp'),
      name: payload.newHospital.name.trim(),
      address: payload.newHospital.address.trim(),
      areaCity: payload.newHospital.areaCity.trim() || 'Bengaluru',
      contactPerson: payload.newHospital.contactPerson?.trim(),
      contactPhone: payload.newHospital.contactPhone?.trim(),
      isActive: true,
      createdById: actor.id,
      createdByName: actor.name,
      createdAt: now,
    };
    hospital = createdHospital;
  }
  if (!hospital) {
    hospital = state.hospitals.find((h) => h.id === existingBooking.hospitalId);
  }
  if (!hospital) {
    throw new Error('Please select an existing hospital from the list.');
  }

  // Resolve or update customer in place
  let nextCustomers = state.customers;
  let customer: Customer | undefined;
  if (payload.customerId && payload.newCustomer) {
    const existingCust = state.customers.find((c) => c.id === payload.customerId);
    if (existingCust) {
      const updatedCust: Customer = {
        ...existingCust,
        name: payload.newCustomer.name.trim(),
        whatsappNumber: payload.newCustomer.whatsappNumber.trim(),
        email: payload.newCustomer.email?.trim() || undefined,
        babyName: payload.babyName?.trim() || payload.newCustomer.babyName?.trim() || undefined,
        babyPhotoUrl: payload.babyPhotoUrl ?? existingCust.babyPhotoUrl,
        primaryHospitalId: hospital.id,
        driveFolderUrl:
          payload.driveFolderUrl !== undefined
            ? payload.driveFolderUrl.trim()
            : existingCust.driveFolderUrl,
        updatedAt: now,
      };
      customer = updatedCust;
      nextCustomers = state.customers.map((c) => (c.id === updatedCust.id ? updatedCust : c));
    }
  } else if (payload.customerId) {
    const existingCust = state.customers.find((c) => c.id === payload.customerId);
    if (existingCust) {
      const updatedCust: Customer = {
        ...existingCust,
        babyPhotoUrl: payload.babyPhotoUrl || existingCust.babyPhotoUrl,
        babyName: payload.babyName?.trim() || existingCust.babyName,
        driveFolderUrl: payload.driveFolderUrl?.trim() || existingCust.driveFolderUrl,
        updatedAt: now,
      };
      customer = updatedCust;
      nextCustomers = state.customers.map((c) => (c.id === updatedCust.id ? updatedCust : c));
    }
  } else if (payload.newCustomer) {
    const createdCust: Customer = {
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
    customer = createdCust;
    nextCustomers = [createdCust, ...state.customers];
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
    rawOffer &&
    (rawOffer.id === existingBooking.offerId ||
      validateOfferForBooking(rawOffer, pkg.id, payload.shootDate).valid)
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

  let resolvedAssignedId = existingBooking.assignedToId || existingBooking.createdById;
  let resolvedAssignedName = existingBooking.assignedToName || existingBooking.createdByName;
  if (actor.role === 'admin' && payload.assignedToId) {
    if (payload.assignedToId === 'admin') {
      resolvedAssignedId = 'admin';
      resolvedAssignedName = 'Admin';
    } else {
      const assignedStaff = state.staff.find((s) => s.id === payload.assignedToId);
      if (assignedStaff) {
        resolvedAssignedId = assignedStaff.id;
        resolvedAssignedName = assignedStaff.name;
      }
    }
  }

  const cleanRoom = payload.roomNumber?.trim() || undefined;

  const updatedBooking: Booking = {
    ...existingBooking,
    customerId: customer.id,
    hospitalId: hospital.id,
    packageId: pkg.id,
    offerId: validOffer?.id ?? null,
    offerCodeApplied: validOffer?.code,
    shootDate: payload.shootDate,
    shootTime: payload.shootTime,
    roomNumber: cleanRoom,
    babyName: payload.babyName?.trim() || customer.babyName,
    babyPhotoUrl: payload.babyPhotoUrl || customer.babyPhotoUrl,
    driveFolderUrl:
      payload.driveFolderUrl !== undefined
        ? payload.driveFolderUrl.trim()
        : existingBooking.driveFolderUrl,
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
    assignedToId: resolvedAssignedId,
    assignedToName: resolvedAssignedName,
    updatedAt: now,
  };

  const updatedInvoice: Invoice = {
    ...existingInvoice,
    customerId: customer.id,
    snapshot: {
      ...existingInvoice.snapshot,
      customerName: customer.name,
      customerPhone: customer.whatsappNumber,
      customerEmail: customer.email,
      babyName: updatedBooking.babyName,
      hospitalName: hospital.name,
      hospitalAddress: `${hospital.address}, ${hospital.areaCity}`,
      roomNumber: updatedBooking.roomNumber,
      shootDate: updatedBooking.shootDate,
      shootTime: updatedBooking.shootTime,
      packageName: pkg.name,
      packageDescription: pkg.description,
      includedServices: [...pkg.includedServices],
      originalPricePaise: updatedBooking.originalPricePaise,
      packageOfferPricePaise: updatedBooking.packageOfferPricePaise,
      customPriceOverridePaise: updatedBooking.customPriceOverridePaise,
      offerLabel: validOffer?.title,
      discountAmountPaise: updatedBooking.discountAmountPaise,
      taxableAmountPaise: updatedBooking.taxableAmountPaise,
      gstEnabled: updatedBooking.gstEnabled,
      gstMode: updatedBooking.gstMode,
      gstType: updatedBooking.gstType,
      gstRate: updatedBooking.gstRate,
      cgstPaise: updatedBooking.cgstPaise,
      sgstPaise: updatedBooking.sgstPaise,
      igstPaise: updatedBooking.igstPaise,
      finalAmountPaise: updatedBooking.finalAmountPaise,
    },
    finalAmountPaise: updatedBooking.finalAmountPaise,
    amountPaidPaise: updatedBooking.amountPaidPaise,
    balanceDuePaise: updatedBooking.balanceDuePaise,
    status: updatedBooking.paymentStatus,
    updatedAt: now,
  };

  // Replace payments for this booking cleanly so Paid / Not Paid matches exact state
  const otherPayments = state.payments.filter((p) => p.bookingId !== bookingId);
  const replacementPayments: Payment[] =
    pricing.amountPaidPaise > 0
      ? [
          {
            id: idFactory('pay'),
            bookingId: updatedBooking.id,
            invoiceId: updatedInvoice.id,
            customerId: customer.id,
            amountPaise: pricing.amountPaidPaise,
            paymentMethod: payload.advancePaymentMethod,
            referenceNo: payload.advanceReferenceNo?.trim() || undefined,
            paymentType:
              pricing.amountPaidPaise >= updatedBooking.finalAmountPaise ? 'final' : 'advance',
            paidAt: now,
            collectedById: actor.id,
            collectedByName: actor.name,
            createdAt: now,
          },
        ]
      : [];

  // Reconcile offer usage counts if the applied offer changed
  const oldOfferId = existingBooking.offerId ?? null;
  const newOfferId = validOffer?.id ?? null;
  const nextOffers =
    oldOfferId === newOfferId
      ? state.offers
      : state.offers.map((o) => {
          if (o.id === oldOfferId) {
            return { ...o, currentUses: Math.max(0, o.currentUses - 1) };
          }
          if (o.id === newOfferId) {
            return { ...o, currentUses: o.currentUses + 1 };
          }
          return o;
        });

  // Keep the linked 1:1 EditingTask synchronized in place (never create a duplicate)
  const nextEditingTasks = (state.editingTasks ?? []).map((t) =>
    t.bookingId === bookingId
      ? {
          ...t,
          customerId: customer!.id,
          customerName: customer!.name,
          customerPhone: customer!.whatsappNumber,
          packageName: pkg.name,
          shootDate: updatedBooking.shootDate,
          shootTime: updatedBooking.shootTime,
          roomNumber: updatedBooking.roomNumber,
          driveFolderUrl: updatedBooking.driveFolderUrl || customer!.driveFolderUrl || '',
          updatedAt: now,
        }
      : t
  );

  const nextState: DemoStoreState = {
    ...state,
    hospitals: createdHospital ? [createdHospital, ...state.hospitals] : state.hospitals,
    customers: nextCustomers,
    offers: nextOffers,
    bookings: state.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
    invoices: state.invoices.map((inv) => (inv.id === updatedInvoice.id ? updatedInvoice : inv)),
    payments: [...replacementPayments, ...otherPayments],
    editingTasks: nextEditingTasks,
  };

  return { state: nextState, booking: updatedBooking, invoice: updatedInvoice };
}

/**
 * Atomically switches a non-cancelled booking & its invoice between Paid and Not Paid.
 * Allowed for Admin (all bookings) and Staff (their own/assigned bookings).
 */
export function applySetBookingPaidStatus(
  state: DemoStoreState,
  bookingId: string,
  paidStatus: 'paid' | 'unpaid',
  paymentMethod: PaymentMethod = 'upi',
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId,
  actorUser?: SessionUser | null
): { state: DemoStoreState; booking: Booking | null; invoice: Invoice | null } {
  const booking = state.bookings.find((b) => b.id === bookingId);
  const invoice = state.invoices.find((i) => i.bookingId === bookingId);
  if (!booking || !invoice || booking.status === 'cancelled') {
    return { state, booking: null, invoice: null };
  }
  if (actorUser && !canRecordPaymentFor(actorUser, booking)) {
    return { state, booking: null, invoice: null };
  }

  const actor = getActorIdentity(actorUser);
  let nextPayments = state.payments;

  if (paidStatus === 'paid') {
    const existingPaid = state.payments
      .filter((p) => p.bookingId === bookingId)
      .reduce((sum, p) => sum + p.amountPaise, 0);
    const remaining = Math.max(0, booking.finalAmountPaise - existingPaid);
    if (remaining > 0) {
      const payment: Payment = {
        id: idFactory('pay'),
        bookingId: booking.id,
        invoiceId: invoice.id,
        customerId: booking.customerId,
        amountPaise: remaining,
        paymentMethod,
        paymentType: 'final',
        paidAt: now,
        collectedById: actor.id,
        collectedByName: actor.name,
        createdAt: now,
      };
      nextPayments = [payment, ...state.payments];
    }
  } else {
    nextPayments = state.payments.filter((p) => p.bookingId !== bookingId);
  }

  const totalPaid =
    paidStatus === 'paid'
      ? Math.max(
          booking.finalAmountPaise,
          nextPayments
            .filter((p) => p.bookingId === bookingId)
            .reduce((sum, p) => sum + p.amountPaise, 0)
        )
      : 0;
  const balanceDue = paidStatus === 'paid' ? 0 : booking.finalAmountPaise;
  const nextStatus = paidStatus === 'paid' ? 'paid' : 'unpaid';

  const updatedBooking: Booking = {
    ...booking,
    amountPaidPaise: totalPaid,
    balanceDuePaise: balanceDue,
    paymentStatus: nextStatus,
    updatedAt: now,
  };
  const updatedInvoice: Invoice = {
    ...invoice,
    amountPaidPaise: totalPaid,
    balanceDuePaise: balanceDue,
    status: nextStatus,
    updatedAt: now,
  };

  return {
    booking: updatedBooking,
    invoice: updatedInvoice,
    state: {
      ...state,
      payments: nextPayments,
      bookings: state.bookings.map((b) => (b.id === booking.id ? updatedBooking : b)),
      invoices: state.invoices.map((inv) => (inv.id === invoice.id ? updatedInvoice : inv)),
    },
  };
}

export function applyUpdateBookingStatus(
  state: DemoStoreState,
  bookingId: string,
  status: BookingStatus,
  now: string = new Date().toISOString(),
  actorUser?: SessionUser | null
): DemoStoreState {
  const existing = state.bookings.find((b) => b.id === bookingId);
  if (!existing) return state;
  if (actorUser && (!canEditBooking(actorUser, existing) || !canSetStatus(actorUser, status))) {
    return state;
  }

  const isDelivered = status === 'delivered' || status === 'completed';
  const isCancelled = status === 'cancelled';

  return {
    ...state,
    bookings: state.bookings.map((b) =>
      b.id === bookingId ? { ...b, status, updatedAt: now } : b
    ),
    editingTasks: isDelivered
      ? (state.editingTasks ?? []).map((t) =>
          t.bookingId === bookingId
            ? {
                ...t,
                status: 'delivered' as const,
                completedAt: t.completedAt || now,
                deliveredAt: t.deliveredAt || now,
                updatedAt: now,
              }
            : t
        )
      : state.editingTasks ?? [],
    deliveryReminders:
      isDelivered || isCancelled
        ? (state.deliveryReminders ?? []).map((r) =>
            r.bookingId === bookingId && !r.stopped
              ? {
                  ...r,
                  stopped: true,
                  stoppedAt: now,
                  stopReason: isCancelled ? ('cancelled' as const) : ('delivered' as const),
                  updatedAt: now,
                }
              : r
          )
        : state.deliveryReminders ?? [],
  };
}

export function applyAssignBooking(
  state: DemoStoreState,
  bookingId: string,
  assigneeId: string,
  now: string = new Date().toISOString(),
  actorUser?: SessionUser | null
): { state: DemoStoreState; assignedName: string | null } {
  if (actorUser && !canAssignBooking(actorUser)) {
    return { state, assignedName: null };
  }
  const existing = state.bookings.find((b) => b.id === bookingId);
  if (!existing) return { state, assignedName: null };

  let nextId = 'admin';
  let nextName = 'Admin';
  if (assigneeId !== 'admin') {
    const member = state.staff.find((s) => s.id === assigneeId);
    if (!member) return { state, assignedName: null };
    nextId = member.id;
    nextName = member.name;
  }

  return {
    assignedName: nextName,
    state: {
      ...state,
      bookings: state.bookings.map((b) =>
        b.id === bookingId
          ? { ...b, assignedToId: nextId, assignedToName: nextName, updatedAt: now }
          : b
      ),
    },
  };
}

/**
 * Pure payment recording:
 * - Admin can record payments on any booking
 * - Staff can collect balance payments on their own/assigned non-cancelled bookings
 * - Rejects cancelled bookings and non-positive/non-finite amounts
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
  idFactory: (prefix: string) => string = makeStudioId,
  actorUser?: SessionUser | null
): { state: DemoStoreState; payment: Payment | null } {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  const invoice = state.invoices.find((i) => i.bookingId === input.bookingId);
  const safeAmount = Number.isFinite(input.amountPaise) ? Math.round(input.amountPaise) : 0;

  if (!booking || !invoice || booking.status === 'cancelled' || safeAmount <= 0) {
    return { state, payment: null };
  }

  if (actorUser && !canRecordPaymentFor(actorUser, booking)) {
    return { state, payment: null };
  }

  const actor = getActorIdentity(actorUser);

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
    collectedById: actor.id,
    collectedByName: actor.name,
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
  now: string = new Date().toISOString(),
  actorUser?: SessionUser | null
): DemoStoreState {
  if (actorUser && !canDelete(actorUser)) return state;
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
 * Removes hospital from active directory (Admin-only) and clears dangling primaryHospitalId on customers.
 */
export function applyDeleteHospital(
  state: DemoStoreState,
  hospitalId: string,
  actorUser?: SessionUser | null
): DemoStoreState {
  if (actorUser && !canDelete(actorUser)) return state;
  return {
    ...state,
    hospitals: state.hospitals.filter((h) => h.id !== hospitalId),
    customers: state.customers.map((c) =>
      c.primaryHospitalId === hospitalId ? { ...c, primaryHospitalId: undefined } : c
    ),
  };
}

/**
 * Removes package from catalog (Admin-only) and deactivates package-specific offers targeting it.
 */
export function applyDeletePackage(
  state: DemoStoreState,
  packageId: string,
  actorUser?: SessionUser | null
): DemoStoreState {
  if (actorUser && !canDelete(actorUser)) return state;
  return {
    ...state,
    packages: state.packages.filter((p) => p.id !== packageId),
    offers: state.offers.map((o) =>
      o.applicablePackageId === packageId ? { ...o, isActive: false } : o
    ),
  };
}

/* -------------------------------------------------------------------------- */
/* Staff Account Management (Admin-Only)                                       */
/* -------------------------------------------------------------------------- */

export function applyUpsertStaff(
  state: DemoStoreState,
  input: {
    id?: string;
    name: string;
    email: string;
    password?: string;
    isActive?: boolean;
  },
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId
): { state: DemoStoreState; member: StaffMember | null; isNew: boolean; error?: string } {
  const cleanName = input.name.trim();
  const cleanEmail = input.email.trim().toLowerCase();

  if (!cleanName) {
    return { state, member: null, isNew: false, error: 'Please enter the staff member name.' };
  }
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { state, member: null, isNew: false, error: 'Please enter a valid email address.' };
  }

  const duplicate = state.staff.find(
    (s) => s.email.trim().toLowerCase() === cleanEmail && s.id !== input.id
  );
  if (duplicate) {
    return {
      state,
      member: null,
      isNew: false,
      error: 'A staff account with this email already exists.',
    };
  }

  if (input.id) {
    const existing = state.staff.find((s) => s.id === input.id);
    if (!existing) {
      return { state, member: null, isNew: false, error: 'Staff member not found.' };
    }
    const nextPassword =
      input.password && input.password.trim().length > 0
        ? input.password.trim()
        : existing.password;
    const saved: StaffMember = {
      ...existing,
      name: cleanName,
      email: cleanEmail,
      password: nextPassword,
      isActive: input.isActive ?? existing.isActive,
    };
    const nameChanged = saved.name !== existing.name;
    return {
      state: {
        ...state,
        staff: state.staff.map((s) => (s.id === saved.id ? saved : s)),
        bookings: nameChanged
          ? state.bookings.map((b) => ({
              ...b,
              createdByName: b.createdById === saved.id ? saved.name : b.createdByName,
              assignedToName: b.assignedToId === saved.id ? saved.name : b.assignedToName,
            }))
          : state.bookings,
        hospitals: nameChanged
          ? state.hospitals.map((h) =>
              h.createdById === saved.id ? { ...h, createdByName: saved.name } : h
            )
          : state.hospitals,
        whatsappLogs: nameChanged
          ? state.whatsappLogs.map((l) =>
              l.createdById === saved.id ? { ...l, createdByName: saved.name } : l
            )
          : state.whatsappLogs,
        expenses: nameChanged
          ? (state.expenses ?? []).map((e) =>
              e.staffId === saved.id ? { ...e, staffName: saved.name } : e
            )
          : state.expenses,
      },
      member: saved,
      isNew: false,
    };
  }

  const cleanPassword = input.password?.trim() ?? '';
  if (cleanPassword.length < 6) {
    return {
      state,
      member: null,
      isNew: true,
      error: 'Please set a password of at least 6 characters.',
    };
  }

  const saved: StaffMember = {
    id: idFactory('staff'),
    name: cleanName,
    email: cleanEmail,
    password: cleanPassword,
    isActive: input.isActive ?? true,
    createdAt: now,
  };
  return {
    state: {
      ...state,
      staff: [...state.staff, saved],
    },
    member: saved,
    isNew: true,
  };
}

export function applyToggleStaffActive(
  state: DemoStoreState,
  staffId: string
): DemoStoreState {
  return {
    ...state,
    staff: state.staff.map((s) =>
      s.id === staffId ? { ...s, isActive: !s.isActive } : s
    ),
  };
}

export function applyResetStaffPassword(
  state: DemoStoreState,
  staffId: string,
  newPassword: string
): { state: DemoStoreState; ok: boolean; error?: string } {
  const clean = newPassword.trim();
  if (clean.length < 6) {
    return { state, ok: false, error: 'Password must be at least 6 characters.' };
  }
  if (!state.staff.some((s) => s.id === staffId)) {
    return { state, ok: false, error: 'Staff account not found.' };
  }
  return {
    ok: true,
    state: {
      ...state,
      staff: state.staff.map((s) =>
        s.id === staffId ? { ...s, password: clean } : s
      ),
    },
  };
}

/**
 * Removes a staff account while keeping all their historical bookings, hospitals,
 * and WhatsApp logs preserved with their `createdByName` attribution intact.
 */
export function applyDeleteStaff(
  state: DemoStoreState,
  staffId: string
): DemoStoreState {
  return {
    ...state,
    staff: state.staff.filter((s) => s.id !== staffId),
  };
}

export function computeStaffActivity(
  state: DemoStoreState,
  staffId: string,
  todayISO: string = new Date().toISOString().slice(0, 10)
): StaffActivitySummary {
  const createdCount = state.bookings.filter((b) => b.createdById === staffId).length;
  const ownedBookings = state.bookings.filter((b) => getBookingOwnerId(b) === staffId);
  const activeOwned = ownedBookings.filter((b) => b.status !== 'cancelled');
  const todayCount = activeOwned.filter((b) => b.shootDate === todayISO).length;
  const upcomingCount = activeOwned.filter((b) => b.shootDate > todayISO).length;
  const completedCount = activeOwned.filter((b) => b.status === 'completed').length;
  const revenuePaise = activeOwned.reduce((sum, b) => sum + b.finalAmountPaise, 0);
  const collectedPaise = activeOwned.reduce((sum, b) => sum + b.amountPaidPaise, 0);
  const pendingPaise = activeOwned.reduce((sum, b) => sum + b.balanceDuePaise, 0);
  const hospitalsCount = state.hospitals.filter((h) => h.createdById === staffId).length;
  const whatsappSentCount = state.whatsappLogs.filter((l) => l.createdById === staffId).length;
  const currentMonth = todayISO.slice(0, 7);
  const staffSalaries = (state.expenses ?? []).filter(
    (e) => e.status === 'paid' && e.staffId === staffId
  );
  const salaryPaidPaise = staffSalaries.reduce((sum, e) => sum + e.amountPaise, 0);
  const salaryCurrentMonthPaise = staffSalaries
    .filter((e) => (e.billingMonth || e.expenseDate.slice(0, 7)) === currentMonth)
    .reduce((sum, e) => sum + e.amountPaise, 0);
  return {
    bookingsCount: ownedBookings.length,
    createdCount,
    assignedCount: activeOwned.length,
    todayCount,
    upcomingCount,
    completedCount,
    revenuePaise,
    collectedPaise,
    pendingPaise,
    salaryPaidPaise,
    salaryCurrentMonthPaise,
    hospitalsCount,
    whatsappSentCount,
  };
}

/* -------------------------------------------------------------------------- */
/* Admin-Only Studio Expense Tracker Logic                                     */
/* -------------------------------------------------------------------------- */

export function getAllExpenseCategories(settings: AppSettings): ExpenseCategoryItem[] {
  const custom = settings.expenses?.customCategories ?? [];
  const seen = new Set(DEFAULT_EXPENSE_CATEGORIES.map((c) => c.id));
  return [
    ...DEFAULT_EXPENSE_CATEGORIES,
    ...custom.filter((c) => c.id && !seen.has(c.id)),
  ];
}

export function applyUpsertExpense(
  state: DemoStoreState,
  input: UpsertExpenseInput,
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId,
  actorUser?: SessionUser | null
): { state: DemoStoreState; expense: StudioExpense | null; isNew: boolean; error?: string } {
  if (actorUser && !canManageExpenses(actorUser)) {
    return { state, expense: null, isNew: false, error: 'Only Admin can manage studio expenses.' };
  }

  const cleanTitle = input.title.trim();
  const safeAmount = Number.isFinite(input.amountPaise) ? Math.round(input.amountPaise) : 0;
  if (!cleanTitle) {
    return { state, expense: null, isNew: false, error: 'Please enter an expense title.' };
  }
  if (safeAmount <= 0) {
    return { state, expense: null, isNew: false, error: 'Amount must be greater than ₹0.' };
  }
  if (!input.expenseDate || input.expenseDate.length < 10) {
    return { state, expense: null, isNew: false, error: 'Please choose an expense date.' };
  }

  const allCats = getAllExpenseCategories(state.settings);
  const matchedCat = allCats.find((c) => c.id === input.categoryId);
  const categoryId = matchedCat?.id || input.categoryId || 'hospital_misc';
  const categoryLabel =
    matchedCat?.label || input.categoryLabel?.trim() || 'Hospital Coordination & Misc';

  const linkedStaff = input.staffId
    ? state.staff.find((s) => s.id === input.staffId)
    : undefined;
  const resolvedStaffId = input.staffId?.trim() || undefined;
  const resolvedStaffName = linkedStaff?.name || input.staffName?.trim() || undefined;
  const billingMonth =
    input.billingMonth?.trim() ||
    (categoryId === 'staff_salaries' || input.isRecurringMonthly
      ? input.expenseDate.slice(0, 7)
      : undefined);

  const existingExpenses = state.expenses ?? [];
  if (input.id) {
    const existing = existingExpenses.find((e) => e.id === input.id);
    if (!existing) {
      return { state, expense: null, isNew: false, error: 'Expense entry not found.' };
    }
    const saved: StudioExpense = {
      ...existing,
      title: cleanTitle,
      categoryId,
      categoryLabel,
      amountPaise: safeAmount,
      expenseDate: input.expenseDate,
      paymentMethod: input.paymentMethod,
      status: input.status,
      isRecurringMonthly: Boolean(input.isRecurringMonthly),
      staffId: resolvedStaffId,
      staffName: resolvedStaffName,
      billingMonth,
      vendorName: input.vendorName?.trim() || undefined,
      referenceNo: input.referenceNo?.trim() || undefined,
      receiptPhotoUrl:
        input.receiptPhotoUrl !== undefined ? input.receiptPhotoUrl : existing.receiptPhotoUrl,
      notes: input.notes?.trim() || undefined,
      updatedAt: now,
    };
    return {
      state: {
        ...state,
        expenses: existingExpenses.map((e) => (e.id === saved.id ? saved : e)),
      },
      expense: saved,
      isNew: false,
    };
  }

  const saved: StudioExpense = {
    id: idFactory('exp'),
    title: cleanTitle,
    categoryId,
    categoryLabel,
    amountPaise: safeAmount,
    expenseDate: input.expenseDate,
    paymentMethod: input.paymentMethod,
    status: input.status,
    isRecurringMonthly: Boolean(input.isRecurringMonthly),
    staffId: resolvedStaffId,
    staffName: resolvedStaffName,
    billingMonth,
    vendorName: input.vendorName?.trim() || undefined,
    referenceNo: input.referenceNo?.trim() || undefined,
    receiptPhotoUrl: input.receiptPhotoUrl || undefined,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  return {
    state: {
      ...state,
      expenses: [saved, ...existingExpenses],
    },
    expense: saved,
    isNew: true,
  };
}

export function applyMarkExpensePaid(
  state: DemoStoreState,
  expenseId: string,
  now: string = new Date().toISOString(),
  actorUser?: SessionUser | null
): DemoStoreState {
  if (actorUser && !canManageExpenses(actorUser)) return state;
  return {
    ...state,
    expenses: (state.expenses ?? []).map((e) =>
      e.id === expenseId ? { ...e, status: 'paid', updatedAt: now } : e
    ),
  };
}

export function applyDeleteExpense(
  state: DemoStoreState,
  expenseId: string,
  actorUser?: SessionUser | null
): DemoStoreState {
  if (actorUser && !canManageExpenses(actorUser)) return state;
  return {
    ...state,
    expenses: (state.expenses ?? []).filter((e) => e.id !== expenseId),
  };
}

export function getPreviousMonthYYYYMM(targetMonth: string): string {
  const [yStr, mStr] = targetMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return targetMonth;
  const d = new Date(year, month - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function recurringMatchKey(e: Pick<StudioExpense, 'title' | 'categoryId' | 'staffId'>): string {
  return `${e.categoryId}::${(e.staffId || '').toLowerCase()}::${e.title.trim().toLowerCase()}`;
}

/**
 * Finds recurring monthly expenses from the previous month (falling back to latest recurring items
 * if previous month is empty) and marks whether each one is already logged in `targetMonth` (YYYY-MM).
 */
export function getRecurringCandidatesForMonth(
  expenses: StudioExpense[],
  targetMonth: string
): RecurringExpenseCandidate[] {
  const prevMonth = getPreviousMonthYYYYMM(targetMonth);
  const targetKeys = new Set(
    expenses
      .filter((e) => (e.billingMonth || e.expenseDate.slice(0, 7)) === targetMonth)
      .map((e) => recurringMatchKey(e))
  );

  const prevRecurring = expenses.filter(
    (e) =>
      e.isRecurringMonthly &&
      (e.billingMonth || e.expenseDate.slice(0, 7)) === prevMonth
  );

  // Deduplicate by match key (keeping most recent)
  const pool =
    prevRecurring.length > 0
      ? prevRecurring
      : expenses.filter(
          (e) =>
            e.isRecurringMonthly &&
            (e.billingMonth || e.expenseDate.slice(0, 7)) < targetMonth
        );

  const deduped = new Map<string, StudioExpense>();
  for (const item of pool.slice().sort((a, b) => b.expenseDate.localeCompare(a.expenseDate))) {
    const key = recurringMatchKey(item);
    if (!deduped.has(key)) deduped.set(key, item);
  }

  return Array.from(deduped.values()).map((sourceExpense) => ({
    sourceExpense,
    alreadyLoggedInTarget: targetKeys.has(recurringMatchKey(sourceExpense)),
  }));
}

export function applyRepeatRecurringExpenses(
  state: DemoStoreState,
  items: Array<{ sourceExpenseId: string; amountPaise: number }>,
  targetMonth: string,
  status: ExpenseStatus = 'pending',
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId,
  actorUser?: SessionUser | null
): { state: DemoStoreState; created: StudioExpense[] } {
  if (actorUser && !canManageExpenses(actorUser)) {
    return { state, created: [] };
  }

  const existingExpenses = state.expenses ?? [];
  const targetKeys = new Set(
    existingExpenses
      .filter((e) => (e.billingMonth || e.expenseDate.slice(0, 7)) === targetMonth)
      .map((e) => recurringMatchKey(e))
  );

  const [yStr, mStr] = targetMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const daysInTargetMonth =
    Number.isFinite(year) && Number.isFinite(month)
      ? new Date(year, month, 0).getDate()
      : 28;

  const created: StudioExpense[] = [];
  for (const entry of items) {
    const src = existingExpenses.find((e) => e.id === entry.sourceExpenseId);
    if (!src) continue;
    const key = recurringMatchKey(src);
    if (targetKeys.has(key)) continue; // Duplicate-safe guard
    const safeAmount = Number.isFinite(entry.amountPaise) ? Math.round(entry.amountPaise) : 0;
    if (safeAmount <= 0) continue;

    const origDay = Number(src.expenseDate.slice(8, 10)) || 1;
    const clampedDay = Math.min(origDay, daysInTargetMonth);
    const expenseDate = `${targetMonth}-${String(clampedDay).padStart(2, '0')}`;

    const nextExp: StudioExpense = {
      id: idFactory('exp'),
      title: src.title,
      categoryId: src.categoryId,
      categoryLabel: src.categoryLabel,
      amountPaise: safeAmount,
      expenseDate,
      paymentMethod: src.paymentMethod,
      status,
      isRecurringMonthly: true,
      staffId: src.staffId,
      staffName: src.staffName,
      billingMonth: targetMonth,
      vendorName: src.vendorName,
      notes: src.notes,
      createdAt: now,
      updatedAt: now,
    };
    created.push(nextExp);
    targetKeys.add(key);
  }

  if (created.length === 0) {
    return { state, created: [] };
  }

  return {
    created,
    state: {
      ...state,
      expenses: [...created, ...existingExpenses],
    },
  };
}

export function applyAddCustomExpenseCategory(
  state: DemoStoreState,
  label: string,
  actorUser?: SessionUser | null
): { state: DemoStoreState; category: ExpenseCategoryItem | null; error?: string } {
  if (actorUser && !canManageExpenses(actorUser)) {
    return { state, category: null, error: 'Only Admin can add expense categories.' };
  }
  const cleanLabel = label.trim();
  if (!cleanLabel) {
    return { state, category: null, error: 'Please enter a category name.' };
  }
  const all = getAllExpenseCategories(state.settings);
  if (all.some((c) => c.label.toLowerCase() === cleanLabel.toLowerCase())) {
    return { state, category: null, error: 'This category already exists.' };
  }
  const slugBase = cleanLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const id = `custom_${slugBase || 'cat'}_${Date.now().toString(36).slice(-4)}`;
  const category: ExpenseCategoryItem = { id, label: cleanLabel, isBuiltIn: false };
  const prevCustom = state.settings.expenses?.customCategories ?? [];
  return {
    category,
    state: {
      ...state,
      settings: {
        ...state.settings,
        expenses: {
          customCategories: [...prevCustom, category],
        },
      },
    },
  };
}

export function applyDeleteCustomExpenseCategory(
  state: DemoStoreState,
  categoryId: string,
  actorUser?: SessionUser | null
): DemoStoreState {
  if (actorUser && !canManageExpenses(actorUser)) return state;
  const prevCustom = state.settings.expenses?.customCategories ?? [];
  return {
    ...state,
    settings: {
      ...state.settings,
      expenses: {
        customCategories: prevCustom.filter((c) => c.id !== categoryId),
      },
    },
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
 * Computes 6-month Dashboard Revenue vs. Paid Expenses & Net Profit chart series.
 */
export function computeMonthlyRevenueSeries(
  bookings: Booking[],
  expenses: StudioExpense[] = [],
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
      expensesRupees: 0,
      expensesPaise: 0,
      netProfitRupees: 0,
      netProfitPaise: 0,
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

  for (const e of expenses) {
    if (e.status !== 'paid') continue;
    const bucket = bucketMap.get(e.expenseDate.slice(0, 7));
    if (bucket) {
      bucket.expensesPaise += e.amountPaise;
    }
  }

  return months.map((m) => {
    const netProfitPaise = m.collectedPaise - m.expensesPaise;
    return {
      ...m,
      collectedRupees: Math.round(paiseToRupees(m.collectedPaise)),
      expensesRupees: Math.round(paiseToRupees(m.expensesPaise)),
      netProfitPaise,
      netProfitRupees: Math.round(paiseToRupees(netProfitPaise)),
    };
  });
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

/* -------------------------------------------------------------------------- */
/* Editor Account Management (Admin-Only)                                      */
/* -------------------------------------------------------------------------- */

export function applyUpsertEditor(
  state: DemoStoreState,
  input: {
    id?: string;
    name: string;
    email: string;
    password?: string;
    isActive?: boolean;
  },
  now: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId,
  actorUser?: SessionUser | null
): { state: DemoStoreState; editor: EditorMember | null; isNew: boolean; error?: string } {
  if (actorUser && !canManageEditors(actorUser)) {
    return { state, editor: null, isNew: false, error: 'Only Admin can manage editor accounts.' };
  }

  const cleanName = input.name.trim();
  const cleanEmail = input.email.trim().toLowerCase();
  const editors = state.editors ?? [];

  if (!cleanName) {
    return { state, editor: null, isNew: false, error: 'Please enter the editor name.' };
  }
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { state, editor: null, isNew: false, error: 'Please enter a valid email address.' };
  }

  const duplicate = editors.find(
    (e) => e.email.trim().toLowerCase() === cleanEmail && e.id !== input.id
  );
  if (duplicate) {
    return {
      state,
      editor: null,
      isNew: false,
      error: 'An editor account with this email already exists.',
    };
  }

  if (input.id) {
    const existing = editors.find((e) => e.id === input.id);
    if (!existing) {
      return { state, editor: null, isNew: false, error: 'Editor account not found.' };
    }
    const nextPassword =
      input.password && input.password.trim().length > 0
        ? input.password.trim()
        : existing.password;
    if (nextPassword.length < 6) {
      return {
        state,
        editor: null,
        isNew: false,
        error: 'Password must be at least 6 characters.',
      };
    }
    const saved: EditorMember = {
      ...existing,
      name: cleanName,
      email: cleanEmail,
      password: nextPassword,
      isActive: input.isActive ?? existing.isActive,
    };
    const nameChanged = saved.name !== existing.name;
    return {
      editor: saved,
      isNew: false,
      state: {
        ...state,
        editors: editors.map((e) => (e.id === saved.id ? saved : e)),
        editingTasks: nameChanged
          ? (state.editingTasks ?? []).map((t) =>
              t.assignedEditorId === saved.id ? { ...t, assignedEditorName: saved.name } : t
            )
          : state.editingTasks ?? [],
      },
    };
  }

  const cleanPass = (input.password || '').trim();
  if (cleanPass.length < 6) {
    return {
      state,
      editor: null,
      isNew: false,
      error: 'Please set a password of at least 6 characters.',
    };
  }

  const saved: EditorMember = {
    id: idFactory('editor'),
    name: cleanName,
    email: cleanEmail,
    password: cleanPass,
    isActive: input.isActive ?? true,
    createdAt: now,
  };
  return {
    editor: saved,
    isNew: true,
    state: {
      ...state,
      editors: [...editors, saved],
    },
  };
}

export function applyToggleEditorActive(
  state: DemoStoreState,
  editorId: string,
  actorUser?: SessionUser | null
): DemoStoreState {
  if (actorUser && !canManageEditors(actorUser)) return state;
  return {
    ...state,
    editors: (state.editors ?? []).map((e) =>
      e.id === editorId ? { ...e, isActive: !e.isActive } : e
    ),
  };
}

export function applyResetEditorPassword(
  state: DemoStoreState,
  editorId: string,
  newPassword: string,
  actorUser?: SessionUser | null
): { state: DemoStoreState; ok: boolean; error?: string } {
  if (actorUser && !canManageEditors(actorUser)) {
    return { state, ok: false, error: 'Only Admin can reset editor passwords.' };
  }
  const clean = newPassword.trim();
  if (clean.length < 6) {
    return { state, ok: false, error: 'Password must be at least 6 characters.' };
  }
  return {
    ok: true,
    state: {
      ...state,
      editors: (state.editors ?? []).map((e) =>
        e.id === editorId ? { ...e, password: clean } : e
      ),
    },
  };
}

export function applyDeleteEditor(
  state: DemoStoreState,
  editorId: string,
  actorUser?: SessionUser | null
): DemoStoreState {
  if (actorUser && !canManageEditors(actorUser)) return state;
  return {
    ...state,
    editors: (state.editors ?? []).filter((e) => e.id !== editorId),
  };
}

/* -------------------------------------------------------------------------- */
/* Editor Tasks & Automatic 3-Day Delivery Reminders                           */
/* -------------------------------------------------------------------------- */

export function applyRunDeliveryReminders(
  state: DemoStoreState,
  nowISO: string = new Date().toISOString(),
  idFactory: (prefix: string) => string = makeStudioId
): { state: DemoStoreState; changed: boolean; newNotifications: StudioNotification[] } {
  const defaultEditor =
    (state.editors ?? []).find((e) => e.isActive) ?? (state.editors ?? [])[0] ?? null;

  const result = evaluateDeliveryReminders({
    invoices: state.invoices,
    bookings: state.bookings,
    customers: state.customers,
    editingTasks: state.editingTasks ?? [],
    deliveryReminders: state.deliveryReminders ?? [],
    notifications: state.notifications ?? [],
    defaultEditor: defaultEditor ? { id: defaultEditor.id, name: defaultEditor.name } : null,
    nowISO,
    idFactory,
  });

  if (!result.changed) {
    return { state, changed: false, newNotifications: [] };
  }

  return {
    changed: true,
    newNotifications: result.newNotifications,
    state: {
      ...state,
      editingTasks: result.editingTasks,
      deliveryReminders: result.deliveryReminders,
      notifications: result.notifications,
    },
  };
}

export interface UpdateEditingTaskInput {
  status?: EditingTaskStatus;
  driveFolderUrl?: string;
  editedDriveFolderUrl?: string;
  editedPhotosNote?: string;
  assignedEditorId?: string;
}

/**
 * Updates an editing task (Admin or Editor only).
 * - Marking 'completed' records edited photo upload & completion timestamps.
 * - Marking 'delivered' stops all future 3-day reminders immediately and syncs booking status to 'delivered'.
 * - Only Admin can reassign assignedEditorId.
 */
export function applyUpdateEditingTaskProgress(
  state: DemoStoreState,
  taskId: string,
  input: UpdateEditingTaskInput,
  nowISO: string = new Date().toISOString(),
  actorUser?: SessionUser | null
): { state: DemoStoreState; task: EditingTask | null; error?: string } {
  if (actorUser && !canUpdateEditingTask(actorUser)) {
    return { state, task: null, error: 'Only Admin or Editor can update editing tasks.' };
  }

  const tasks = state.editingTasks ?? [];
  const existing = tasks.find((t) => t.id === taskId);
  if (!existing) {
    return { state, task: null, error: 'Editing task not found.' };
  }

  let assignedEditorId = existing.assignedEditorId;
  let assignedEditorName = existing.assignedEditorName;
  if (input.assignedEditorId !== undefined && (!actorUser || canAssignEditorTask(actorUser))) {
    if (!input.assignedEditorId) {
      assignedEditorId = undefined;
      assignedEditorName = undefined;
    } else {
      const editor = (state.editors ?? []).find((e) => e.id === input.assignedEditorId);
      if (editor) {
        assignedEditorId = editor.id;
        assignedEditorName = editor.name;
      }
    }
  }

  const nextStatus: EditingTaskStatus = input.status ?? existing.status;
  const isCompleted = nextStatus === 'completed';
  const isDelivered = nextStatus === 'delivered';
  const nextDriveUrl =
    input.driveFolderUrl !== undefined ? input.driveFolderUrl.trim() : existing.driveFolderUrl;
  const nextEditedDriveUrl =
    input.editedDriveFolderUrl !== undefined
      ? input.editedDriveFolderUrl.trim()
      : existing.editedDriveFolderUrl;
  const nextEditedNote =
    input.editedPhotosNote !== undefined
      ? input.editedPhotosNote.trim()
      : existing.editedPhotosNote;

  const updatedTask: EditingTask = {
    ...existing,
    status: nextStatus,
    driveFolderUrl: nextDriveUrl,
    editedDriveFolderUrl: nextEditedDriveUrl || undefined,
    editedPhotosNote: nextEditedNote || undefined,
    editedPhotosUploadedAt:
      isCompleted || isDelivered || nextEditedDriveUrl
        ? existing.editedPhotosUploadedAt || nowISO
        : existing.editedPhotosUploadedAt,
    completedAt:
      isCompleted || isDelivered ? existing.completedAt || nowISO : existing.completedAt,
    deliveredAt: isDelivered ? existing.deliveredAt || nowISO : existing.deliveredAt,
    assignedEditorId,
    assignedEditorName,
    updatedAt: nowISO,
  };

  // Stop all future 3-day reminders permanently once photos are delivered
  const nextReminders: DeliveryReminderSchedule[] = isDelivered
    ? (state.deliveryReminders ?? []).map((r) =>
        r.invoiceId === existing.invoiceId && !r.stopped
          ? {
              ...r,
              stopped: true,
              stoppedAt: nowISO,
              stopReason: 'delivered' as const,
              updatedAt: nowISO,
            }
          : r
      )
    : state.deliveryReminders ?? [];

  // Sync Drive link & booking progression cleanly
  const nextBookings = state.bookings.map((b) => {
    if (b.id !== existing.bookingId) return b;
    let nextBookingStatus = b.status;
    if (isDelivered && b.status !== 'completed' && b.status !== 'cancelled') {
      nextBookingStatus = 'delivered';
    } else if (
      nextStatus === 'in_progress' &&
      (b.status === 'booked' || b.status === 'shoot_done')
    ) {
      nextBookingStatus = 'editing';
    }
    return {
      ...b,
      status: nextBookingStatus,
      driveFolderUrl:
        input.driveFolderUrl !== undefined ? nextDriveUrl : b.driveFolderUrl,
      updatedAt: nowISO,
    };
  });

  const nextCustomers =
    input.driveFolderUrl !== undefined
      ? state.customers.map((c) =>
          c.id === existing.customerId
            ? { ...c, driveFolderUrl: nextDriveUrl, updatedAt: nowISO }
            : c
        )
      : state.customers;

  return {
    task: updatedTask,
    state: {
      ...state,
      editingTasks: tasks.map((t) => (t.id === updatedTask.id ? updatedTask : t)),
      deliveryReminders: nextReminders,
      bookings: nextBookings,
      customers: nextCustomers,
    },
  };
}

export function applyMarkNotificationsRead(
  state: DemoStoreState,
  recipientRole: NotificationRecipientRole,
  notificationId?: string
): DemoStoreState {
  return {
    ...state,
    notifications: (state.notifications ?? []).map((n) => {
      if (n.recipientRole !== recipientRole) return n;
      if (notificationId && n.id !== notificationId) return n;
      return n.isRead ? n : { ...n, isRead: true };
    }),
  };
}

export interface UpdateAdminRecoveryRelayInput {
  recoveryGmail: string;
  recoveryMobile: string;
  otpRelayProvider?: OtpRelayProvider;
  otpRelayEndpointUrl?: string;
  otpRelaySenderId?: string;
}

/**
 * Persists a new Admin password after validating the current Admin password.
 */
export function applyChangeAdminPassword(
  state: DemoStoreState,
  currentPassword: string,
  newPassword: string,
  actorUser?: SessionUser | null
): { state: DemoStoreState; ok: boolean; error?: string } {
  if (actorUser && actorUser.role !== 'admin') {
    return { state, ok: false, error: 'Only Admin can change the Admin password.' };
  }
  const expectedCurrent = (state.settings.security.adminPassword || 'totway2026').trim();
  const cleanCurrent = (currentPassword || '').trim();
  const cleanNew = (newPassword || '').trim();

  if (!cleanCurrent || !cleanNew) {
    return { state, ok: false, error: 'Please enter your current and new password.' };
  }
  if (cleanCurrent !== expectedCurrent) {
    return { state, ok: false, error: 'Current password is incorrect.' };
  }
  if (cleanNew.length < 8) {
    return { state, ok: false, error: 'New password must be at least 8 characters.' };
  }

  return {
    ok: true,
    state: {
      ...state,
      settings: {
        ...state.settings,
        security: {
          ...state.settings.security,
          adminPassword: cleanNew,
        },
      },
    },
  };
}

/**
 * Saves Admin Recovery Gmail + Mobile Number + SMS OTP Relay provider settings.
 * Automatically resets `recoveryMobileVerified` if the normalized mobile number changed.
 */
export function applyUpdateAdminRecoveryRelay(
  state: DemoStoreState,
  input: UpdateAdminRecoveryRelayInput,
  actorUser?: SessionUser | null
): { state: DemoStoreState; ok: boolean; mobileChanged: boolean; error?: string } {
  if (actorUser && actorUser.role !== 'admin') {
    return {
      state,
      ok: false,
      mobileChanged: false,
      error: 'Only Admin can update recovery relay settings.',
    };
  }

  const cleanGmail = (input.recoveryGmail || '').trim().toLowerCase();
  const cleanMobile = (input.recoveryMobile || '').trim();

  if (!cleanGmail || !isValidGmailAddress(cleanGmail)) {
    return {
      state,
      ok: false,
      mobileChanged: false,
      error: 'Please enter a valid Gmail address ending with @gmail.com.',
    };
  }
  if (!cleanMobile || !isValidRecoveryMobile(cleanMobile)) {
    return {
      state,
      ok: false,
      mobileChanged: false,
      error: 'Please enter a valid 10-digit mobile number for OTP recovery.',
    };
  }

  const prevNorm = normalizeIndianPhone(state.settings.security.recoveryMobile || '');
  const nextNorm = normalizeIndianPhone(cleanMobile);
  const mobileChanged = prevNorm !== nextNorm;

  return {
    ok: true,
    mobileChanged,
    state: {
      ...state,
      settings: {
        ...state.settings,
        security: {
          ...state.settings.security,
          recoveryGmail: cleanGmail,
          recoveryMobile: cleanMobile,
          recoveryMobileVerified: mobileChanged
            ? false
            : state.settings.security.recoveryMobileVerified,
          recoveryMobileVerifiedAt: mobileChanged
            ? undefined
            : state.settings.security.recoveryMobileVerifiedAt,
          otpRelayProvider: input.otpRelayProvider ?? state.settings.security.otpRelayProvider,
          otpRelayEndpointUrl:
            input.otpRelayEndpointUrl !== undefined
              ? input.otpRelayEndpointUrl.trim()
              : state.settings.security.otpRelayEndpointUrl,
          otpRelaySenderId:
            input.otpRelaySenderId !== undefined
              ? input.otpRelaySenderId.trim().toUpperCase().slice(0, 11)
              : state.settings.security.otpRelaySenderId,
        },
      },
    },
  };
}

/**
 * Marks the linked Admin recovery mobile number as verified after a successful OTP check.
 */
export function applyMarkRecoveryMobileVerified(
  state: DemoStoreState,
  gmail: string,
  mobile: string,
  nowISO: string = new Date().toISOString(),
  actorUser?: SessionUser | null
): { state: DemoStoreState; ok: boolean; error?: string } {
  if (actorUser && actorUser.role !== 'admin') {
    return { state, ok: false, error: 'Only Admin can verify recovery details.' };
  }
  const cleanGmail = (gmail || '').trim().toLowerCase();
  const cleanMobile = (mobile || '').trim();
  if (!isValidGmailAddress(cleanGmail)) {
    return { state, ok: false, error: 'Please enter a valid Gmail address.' };
  }
  if (!isValidRecoveryMobile(cleanMobile)) {
    return { state, ok: false, error: 'Please enter a valid 10-digit mobile number.' };
  }

  return {
    ok: true,
    state: {
      ...state,
      settings: {
        ...state.settings,
        security: {
          ...state.settings.security,
          recoveryGmail: cleanGmail,
          recoveryMobile: cleanMobile,
          recoveryMobileVerified: true,
          recoveryMobileVerifiedAt: nowISO,
        },
      },
    },
  };
}

/**
 * Resets the Admin password after Mobile OTP recovery has been verified.
 */
export function applyResetAdminPasswordViaRecovery(
  state: DemoStoreState,
  newPassword: string
): { state: DemoStoreState; ok: boolean; error?: string } {
  const cleanNew = (newPassword || '').trim();
  if (cleanNew.length < 8) {
    return { state, ok: false, error: 'New password must be at least 8 characters.' };
  }
  return {
    ok: true,
    state: {
      ...state,
      settings: {
        ...state.settings,
        security: {
          ...state.settings.security,
          adminPassword: cleanNew,
        },
      },
    },
  };
}

export { createDemoTotwayState };
