import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  assertNoDriveLinkLeak,
  buildWaMeUrl,
  createCleanTotwayState,
  createDemoTotwayState,
  formatINR,
  renderWhatsAppTemplate,
  type AdminUser,
  type AppSettings,
  type Booking,
  type BookingStatus,
  type Customer,
  type DemoStoreState,
  type Hospital,
  type Invoice,
  type Offer,
  type Payment,
  type PaymentMethod,
  type PaymentType,
  type StudioPackage,
  type WhatsAppBridgeStatus,
  type WhatsAppEventKey,
  type WhatsAppLog,
  type WhatsAppTemplate,
} from '@totway/shared';
import { formatDateDisplay } from '../utils/formatters';
import {
  applyCreateBooking,
  applyDeleteHospital,
  applyDeletePackage,
  applyDeletePayment,
  applyRecordPayment,
  applyUpdateBooking,
  applyUpdateBookingStatus,
  applyUpsertCustomer,
  makeStudioId,
  type CreateBookingPayload,
} from './studioLogic';

export type { CreateBookingPayload };

export type NavSection =
  | 'dashboard'
  | 'bookings'
  | 'customers'
  | 'hospitals'
  | 'packages'
  | 'offers'
  | 'invoices'
  | 'payments'
  | 'whatsapp'
  | 'galleries'
  | 'settings';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

export interface StudioContextValue {
  admin: AdminUser | null;
  isDemoDataLoaded: boolean;
  theme: 'light' | 'dark';
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;

  // Data
  state: DemoStoreState;
  bridgeStatus: WhatsAppBridgeStatus;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  notify: (title: string, description?: string, tone?: ToastItem['tone']) => void;

  // Global Modals
  bookingModalOpen: boolean;
  editingBookingId: string | null;
  openNewBookingModal: (preset?: { customerId?: string; hospitalId?: string; shootDate?: string }) => void;
  openEditBookingModal: (bookingId: string) => void;
  closeBookingModal: () => void;
  bookingModalPreset: { customerId?: string; hospitalId?: string; shootDate?: string } | null;

  previewInvoiceId: string | null;
  openInvoicePreview: (invoiceId: string) => void;
  closeInvoicePreview: () => void;

  waComposerContext: {
    bookingId?: string;
    customerId: string;
    eventKey: WhatsAppEventKey;
  } | null;
  openWhatsAppComposer: (ctx: {
    bookingId?: string;
    customerId: string;
    eventKey: WhatsAppEventKey;
  }) => void;
  closeWhatsAppComposer: () => void;

  // Auth
  login: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;

  // Demo Dataset controls
  loadDemoDataset: () => void;
  resetToCleanDefaults: () => void;

  // Mutations (mirrors Phase-3 Cloudflare Worker REST API)
  upsertHospital: (hospital: Omit<Hospital, 'id' | 'createdAt'> & { id?: string }) => Hospital;
  deleteHospital: (id: string) => void;

  upsertCustomer: (
    customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Customer;
  updateCustomerDriveLink: (customerId: string, driveFolderUrl: string, bookingId?: string) => void;

  upsertPackage: (
    pkg: Omit<StudioPackage, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => StudioPackage;
  deletePackage: (id: string) => void;

  upsertOffer: (
    offer: Omit<Offer, 'id' | 'createdAt' | 'currentUses'> & { id?: string; currentUses?: number }
  ) => Offer;
  deleteOffer: (id: string) => void;

  createBooking: (payload: CreateBookingPayload) => { booking: Booking; invoice: Invoice };
  updateBooking: (bookingId: string, patch: Partial<Booking>) => void;
  updateBookingStatus: (bookingId: string, status: BookingStatus) => void;
  findSlotConflicts: (shootDate: string, shootTime: string, excludeBookingId?: string) => Booking[];

  recordPayment: (input: {
    bookingId: string;
    amountPaise: number;
    paymentMethod: PaymentMethod;
    paymentType: PaymentType;
    referenceNo?: string;
    paidAt?: string;
    notes?: string;
  }) => Payment | null;
  deletePayment: (paymentId: string) => void;

  updateTemplate: (template: WhatsAppTemplate) => void;
  buildRenderedWhatsAppMessage: (params: {
    customerId: string;
    bookingId?: string;
    eventKey: WhatsAppEventKey;
  }) => { message: string; attachInvoicePdf: boolean; invoiceNumber?: string };
  sendWhatsAppManual: (params: {
    customerId: string;
    bookingId?: string;
    eventKey: WhatsAppEventKey;
    messageBody: string;
    attachInvoicePdf: boolean;
  }) => { ok: boolean; error?: string; log?: WhatsAppLog; waMeUrl?: string };

  simulateBridgePair: () => void;
  simulateBridgeDisconnect: () => void;

  updateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
}

const STORAGE_KEY = 'totway_studio_demo_v1';
const AUTH_KEY = 'totway_studio_admin_v1';
const THEME_KEY = 'totway_studio_theme_v1';

const StudioContext = createContext<StudioContextValue | null>(null);

const makeId = makeStudioId;

function migrateCachedDemoState(raw: DemoStoreState): DemoStoreState {
  const replaceBrand = (val?: string) =>
    val ? val.replace(/Totway Photography/gi, 'Totway Studios') : val;
  const fixAssetPath = (val?: string) =>
    val && val.startsWith('/assets/') ? `.${val}` : val;
  return {
    ...raw,
    settings: {
      ...raw.settings,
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
      },
    },
    packages: raw.packages.map((pkg) => ({
      ...pkg,
      description: replaceBrand(pkg.description) || pkg.description,
    })),
    invoices: raw.invoices.map((inv) => ({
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
    })),
    whatsappLogs: raw.whatsappLogs.map((log) => ({
      ...log,
      messageBody: replaceBrand(log.messageBody) || log.messageBody,
    })),
  };
}

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<DemoStoreState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return migrateCachedDemoState(JSON.parse(saved) as DemoStoreState);
    } catch {
      // Fallback to fresh demo seed
    }
    return createDemoTotwayState();
  });

  const [admin, setAdmin] = useState<AdminUser | null>(() => {
    try {
      const saved = localStorage.getItem(AUTH_KEY);
      if (saved) return JSON.parse(saved) as AdminUser;
    } catch {
      // ignore
    }
    return null;
  });

  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [bookingModalPreset, setBookingModalPreset] = useState<{
    customerId?: string;
    hospitalId?: string;
    shootDate?: string;
  } | null>(null);

  const [previewInvoiceId, setPreviewInvoiceId] = useState<string | null>(null);
  const [waComposerContext, setWaComposerContext] = useState<{
    bookingId?: string;
    customerId: string;
    eventKey: WhatsAppEventKey;
  } | null>(null);

  const [bridgeStatus, setBridgeStatus] = useState<WhatsAppBridgeStatus>({
    state: 'connected',
    connectedPhone: '+91 98450 12345',
    pushName: 'Totway Studios',
    lastCheckedAt: new Date().toISOString(),
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded on large base64 photos in localStorage demo
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const notify = useCallback(
    (title: string, description?: string, tone: ToastItem['tone'] = 'success') => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setTheme = useCallback((next: 'light' | 'dark') => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const login = useCallback(
    (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password.trim()) {
        return { ok: false, error: 'Please enter both admin email and password.' };
      }
      const user: AdminUser = {
        id: 'admin-1',
        email: cleanEmail,
        name: state.settings.security.adminName || 'Totway Studios Admin',
        role: 'admin',
        lastLoginAt: new Date().toISOString(),
      };
      setAdmin(user);
      try {
        localStorage.setItem(AUTH_KEY, JSON.stringify(user));
      } catch {
        // ignore
      }
      notify('Welcome back to Totway Studios', 'Signed into your private studio workspace.');
      return { ok: true };
    },
    [notify, state.settings.security.adminName]
  );

  const logout = useCallback(() => {
    setAdmin(null);
    try {
      localStorage.removeItem(AUTH_KEY);
    } catch {
      // ignore
    }
    notify('Signed out', 'Admin session closed securely.', 'info');
  }, [notify]);

  const loadDemoDataset = useCallback(() => {
    setState(createDemoTotwayState());
    notify('Demo sample data loaded', 'Explore all charts, bookings, hospitals & invoices.', 'info');
  }, [notify]);

  const resetToCleanDefaults = useCallback(() => {
    setState(createCleanTotwayState());
    notify(
      'Reset to Clean Totway Defaults',
      'Kept your 6 starter packages, WhatsApp templates & studio settings.',
      'info'
    );
  }, [notify]);

  const openNewBookingModal = useCallback(
    (preset?: { customerId?: string; hospitalId?: string; shootDate?: string }) => {
      setEditingBookingId(null);
      setBookingModalPreset(preset ?? null);
      setBookingModalOpen(true);
    },
    []
  );

  const openEditBookingModal = useCallback((bookingId: string) => {
    setBookingModalPreset(null);
    setEditingBookingId(bookingId);
    setBookingModalOpen(true);
  }, []);

  const closeBookingModal = useCallback(() => {
    setBookingModalOpen(false);
    setEditingBookingId(null);
    setBookingModalPreset(null);
  }, []);

  const openInvoicePreview = useCallback((invoiceId: string) => {
    setPreviewInvoiceId(invoiceId);
  }, []);

  const closeInvoicePreview = useCallback(() => {
    setPreviewInvoiceId(null);
  }, []);

  const openWhatsAppComposer = useCallback(
    (ctx: { bookingId?: string; customerId: string; eventKey: WhatsAppEventKey }) => {
      setWaComposerContext(ctx);
    },
    []
  );

  const closeWhatsAppComposer = useCallback(() => {
    setWaComposerContext(null);
  }, []);

  const upsertHospital = useCallback(
    (input: Omit<Hospital, 'id' | 'createdAt'> & { id?: string }): Hospital => {
      const now = new Date().toISOString();
      let saved: Hospital;
      if (input.id) {
        const existing = state.hospitals.find((h) => h.id === input.id);
        saved = {
          ...(existing ?? { id: input.id, createdAt: now }),
          ...input,
          id: input.id,
        };
        setState((prev) => ({
          ...prev,
          hospitals: prev.hospitals.map((h) => (h.id === saved.id ? saved : h)),
        }));
        notify('Hospital updated', saved.name);
      } else {
        saved = { ...input, id: makeId('hosp'), createdAt: now };
        setState((prev) => ({ ...prev, hospitals: [saved, ...prev.hospitals] }));
        notify('Hospital added', `${saved.name} saved to Admin Directory.`);
      }
      return saved;
    },
    [notify, state.hospitals]
  );

  const deleteHospital = useCallback(
    (id: string) => {
      setState((prev) => applyDeleteHospital(prev, id));
      notify('Hospital removed', undefined, 'info');
    },
    [notify]
  );

  const upsertCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Customer => {
      const now = new Date().toISOString();
      const result = applyUpsertCustomer(state, input, now, makeId);
      setState((prev) => applyUpsertCustomer(prev, { ...input, id: result.customer.id }, now, makeId).state);
      notify(result.isNew ? 'Customer added' : 'Customer profile updated', result.customer.name);
      return result.customer;
    },
    [notify, state]
  );

  const updateCustomerDriveLink = useCallback(
    (customerId: string, driveFolderUrl: string, bookingId?: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === customerId ? { ...c, driveFolderUrl, updatedAt: now } : c
        ),
        bookings: bookingId
          ? prev.bookings.map((b) =>
              b.id === bookingId ? { ...b, driveFolderUrl, updatedAt: now } : b
            )
          : prev.bookings,
      }));
      notify(
        'Internal Drive link saved',
        'Strictly admin-only — hidden from client invoices and WhatsApp.'
      );
    },
    [notify]
  );

  const upsertPackage = useCallback(
    (
      input: Omit<StudioPackage, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ): StudioPackage => {
      const now = new Date().toISOString();
      let saved: StudioPackage;
      if (input.id) {
        const existing = state.packages.find((p) => p.id === input.id);
        saved = {
          ...(existing ?? { id: input.id, createdAt: now }),
          ...input,
          id: input.id,
          updatedAt: now,
        };
        setState((prev) => ({
          ...prev,
          packages: prev.packages.map((p) => (p.id === saved.id ? saved : p)),
        }));
        notify('Package updated', `${saved.name} changes are live immediately.`);
      } else {
        saved = { ...input, id: makeId('pkg'), createdAt: now, updatedAt: now };
        setState((prev) => ({ ...prev, packages: [...prev.packages, saved] }));
        notify('Package created', saved.name);
      }
      return saved;
    },
    [notify, state.packages]
  );

  const deletePackage = useCallback(
    (id: string) => {
      setState((prev) => applyDeletePackage(prev, id));
      notify('Package deleted', undefined, 'info');
    },
    [notify]
  );

  const upsertOffer = useCallback(
    (
      input: Omit<Offer, 'id' | 'createdAt' | 'currentUses'> & {
        id?: string;
        currentUses?: number;
      }
    ): Offer => {
      const now = new Date().toISOString();
      let saved: Offer;
      if (input.id) {
        const existing = state.offers.find((o) => o.id === input.id);
        saved = {
          ...(existing ?? { id: input.id, createdAt: now, currentUses: 0 }),
          ...input,
          id: input.id,
          currentUses: input.currentUses ?? existing?.currentUses ?? 0,
        };
        setState((prev) => ({
          ...prev,
          offers: prev.offers.map((o) => (o.id === saved.id ? saved : o)),
        }));
        notify('Offer updated', saved.title);
      } else {
        saved = { ...input, id: makeId('off'), currentUses: 0, createdAt: now };
        setState((prev) => ({ ...prev, offers: [saved, ...prev.offers] }));
        notify('Offer created', saved.title);
      }
      return saved;
    },
    [notify, state.offers]
  );

  const deleteOffer = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, offers: prev.offers.filter((o) => o.id !== id) }));
      notify('Offer removed', undefined, 'info');
    },
    [notify]
  );

  const findSlotConflicts = useCallback(
    (shootDate: string, shootTime: string, excludeBookingId?: string): Booking[] => {
      return state.bookings.filter(
        (b) =>
          b.status !== 'cancelled' &&
          b.shootDate === shootDate &&
          b.shootTime === shootTime &&
          b.id !== excludeBookingId
      );
    },
    [state.bookings]
  );

  const createBooking = useCallback(
    (payload: CreateBookingPayload): { booking: Booking; invoice: Invoice } => {
      const now = new Date().toISOString();
      const { state: nextState, booking, invoice } = applyCreateBooking(state, payload, now, makeId);
      setState(nextState);
      notify(
        `Booking ${booking.bookingCode} created`,
        `Invoice ${invoice.invoiceNumber} is ready to view or send on WhatsApp.`
      );
      return { booking, invoice };
    },
    [notify, state]
  );

  const updateBooking = useCallback(
    (bookingId: string, patch: Partial<Booking>) => {
      const now = new Date().toISOString();
      setState((prev) => applyUpdateBooking(prev, bookingId, patch, now));
      notify('Booking updated');
    },
    [notify]
  );

  const updateBookingStatus = useCallback(
    (bookingId: string, status: BookingStatus) => {
      const now = new Date().toISOString();
      setState((prev) => applyUpdateBookingStatus(prev, bookingId, status, now));
      notify('Booking status updated', `Marked as ${status.replace('_', ' ')}.`, 'info');
    },
    [notify]
  );

  const recordPayment = useCallback(
    (input: {
      bookingId: string;
      amountPaise: number;
      paymentMethod: PaymentMethod;
      paymentType: PaymentType;
      referenceNo?: string;
      paidAt?: string;
      notes?: string;
    }): Payment | null => {
      const now = new Date().toISOString();
      const booking = state.bookings.find((b) => b.id === input.bookingId);
      const { state: nextState, payment } = applyRecordPayment(state, input, now, makeId);
      if (!payment || !booking) return null;

      setState(nextState);
      notify(
        'Payment recorded',
        `${formatINR(payment.amountPaise)} logged against ${booking.bookingCode}.`
      );
      return payment;
    },
    [notify, state]
  );

  const deletePayment = useCallback(
    (paymentId: string) => {
      if (!state.payments.some((p) => p.id === paymentId)) return;
      const now = new Date().toISOString();
      setState((prev) => applyDeletePayment(prev, paymentId, now));
      notify('Payment entry deleted', 'Booking and invoice balances recalculated.', 'info');
    },
    [notify, state.payments]
  );

  const updateTemplate = useCallback(
    (template: WhatsAppTemplate) => {
      const updated = { ...template, updatedAt: new Date().toISOString() };
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((t) => (t.id === updated.id ? updated : t)),
      }));
      notify('WhatsApp template saved', updated.title);
    },
    [notify]
  );

  const buildRenderedWhatsAppMessage = useCallback(
    (params: { customerId: string; bookingId?: string; eventKey: WhatsAppEventKey }) => {
      const customer = state.customers.find((c) => c.id === params.customerId);
      const booking = params.bookingId
        ? state.bookings.find((b) => b.id === params.bookingId)
        : state.bookings.find((b) => b.customerId === params.customerId);
      const hospital = booking
        ? state.hospitals.find((h) => h.id === booking.hospitalId)
        : undefined;
      const pkg = booking ? state.packages.find((p) => p.id === booking.packageId) : undefined;
      const invoice = booking
        ? state.invoices.find((i) => i.bookingId === booking.id)
        : undefined;
      const template = state.templates.find((t) => t.eventKey === params.eventKey);

      const message = renderWhatsAppTemplate(template?.bodyTemplate ?? '', {
        customerName: customer?.name ?? 'Valued Parent',
        babyName: booking?.babyName || customer?.babyName || 'Baby',
        bookingCode: booking?.bookingCode ?? '—',
        packageName: pkg?.name ?? invoice?.snapshot.packageName ?? 'Photoshoot Package',
        hospitalName: hospital?.name ?? invoice?.snapshot.hospitalName ?? 'Studio / Hospital',
        shootDate: booking ? formatDateDisplay(booking.shootDate) : '—',
        shootTime: booking?.shootTime ?? '—',
        originalPrice: booking ? formatINR(booking.originalPricePaise) : '—',
        discountAmount: booking ? formatINR(booking.discountAmountPaise) : '₹0',
        gstAmount: booking
          ? formatINR(booking.cgstPaise + booking.sgstPaise + booking.igstPaise)
          : '₹0',
        finalAmount: booking ? formatINR(booking.finalAmountPaise) : '—',
        advancePaid: booking ? formatINR(booking.amountPaidPaise) : '₹0',
        amountPaid: booking ? formatINR(booking.amountPaidPaise) : '₹0',
        balanceDue: booking ? formatINR(booking.balanceDuePaise) : '₹0',
        invoiceNumber: invoice?.invoiceNumber ?? '—',
        businessName: state.settings.business.name,
        businessPhone: state.settings.business.phone,
        upiId: state.settings.payments.upiId,
      });

      return {
        message,
        attachInvoicePdf: Boolean(template?.attachInvoicePdf && invoice),
        invoiceNumber: invoice?.invoiceNumber,
      };
    },
    [state]
  );

  const sendWhatsAppManual = useCallback(
    (params: {
      customerId: string;
      bookingId?: string;
      eventKey: WhatsAppEventKey;
      messageBody: string;
      attachInvoicePdf: boolean;
    }) => {
      const customer = state.customers.find((c) => c.id === params.customerId);
      const booking = params.bookingId
        ? state.bookings.find((b) => b.id === params.bookingId)
        : undefined;
      const invoice = booking
        ? state.invoices.find((i) => i.bookingId === booking.id)
        : undefined;

      if (!customer) {
        return { ok: false, error: 'Customer not found.' };
      }

      // Hard Privacy Guard: block any internal Google Drive link from leaving the studio
      const guard = assertNoDriveLinkLeak(params.messageBody, [
        customer.driveFolderUrl,
        booking?.driveFolderUrl,
        state.settings.storage.driveRootFolderUrl,
      ]);
      if (!guard.safe) {
        notify('Blocked by Privacy Guard', guard.reason, 'danger');
        return { ok: false, error: guard.reason };
      }

      const mode = state.settings.whatsapp.providerMode;
      const now = new Date().toISOString();

      if (mode === 'baileys_bridge' && bridgeStatus.state !== 'connected') {
        notify(
          'WhatsApp Bridge Disconnected',
          'Scan QR in WhatsApp Hub or switch to 1-Click wa.me fallback.',
          'warning'
        );
        return {
          ok: false,
          error: 'WhatsApp Web Bridge is not paired. Scan QR or use wa.me fallback.',
        };
      }

      const waMeUrl =
        mode === 'wa_me_fallback'
          ? buildWaMeUrl(customer.whatsappNumber, params.messageBody)
          : undefined;

      const log: WhatsAppLog = {
        id: makeId('walog'),
        bookingId: booking?.id,
        customerId: customer.id,
        eventKey: params.eventKey,
        recipientPhone: customer.whatsappNumber,
        messageBody: params.messageBody,
        attachedPdf: Boolean(params.attachInvoicePdf && invoice && mode !== 'wa_me_fallback'),
        invoiceNumber: invoice?.invoiceNumber,
        providerMode: mode,
        status: mode === 'wa_me_fallback' ? 'opened_wa_me' : 'sent',
        providerMessageId:
          mode === 'wa_me_fallback' ? undefined : `DEMO_${Date.now().toString(36).toUpperCase()}`,
        sentAt: now,
      };

      setState((prev) => ({
        ...prev,
        whatsappLogs: [log, ...prev.whatsappLogs],
      }));

      if (waMeUrl) {
        window.open(waMeUrl, '_blank', 'noopener,noreferrer');
        notify('Opened in WhatsApp (wa.me)', `Pre-filled message ready for ${customer.name}.`, 'info');
      } else {
        notify(
          'WhatsApp message sent (Demo)',
          params.attachInvoicePdf && invoice
            ? `Delivered to ${customer.name} with dynamic PDF ${invoice.invoiceNumber}.`
            : `Delivered to ${customer.name} via ${
                mode === 'baileys_bridge' ? 'Unofficial Baileys Bridge' : 'Meta Cloud API'
              }.`
        );
      }

      return { ok: true, log, waMeUrl };
    },
    [bridgeStatus.state, notify, state]
  );

  const simulateBridgePair = useCallback(() => {
    setBridgeStatus({
      state: 'connected',
      connectedPhone: state.settings.business.phone,
      pushName: state.settings.business.name,
      lastCheckedAt: new Date().toISOString(),
    });
    notify('WhatsApp Bridge paired', 'Unofficial WhatsApp Web session is active (Demo).');
  }, [notify, state.settings.business.name, state.settings.business.phone]);

  const simulateBridgeDisconnect = useCallback(() => {
    setBridgeStatus({
      state: 'qr_ready',
      qrDataUrl: `totway-wa-bridge-demo-session-${Date.now()}`,
      lastCheckedAt: new Date().toISOString(),
    });
    notify('WhatsApp Bridge disconnected', 'Scan QR code to reconnect session.', 'warning');
  }, [notify]);

  const updateSettings = useCallback(
    (updater: (prev: AppSettings) => AppSettings) => {
      setState((prev) => ({
        ...prev,
        settings: updater(prev.settings),
      }));
    },
    []
  );

  const isDemoDataLoaded = state.bookings.length > 0;

  const value = useMemo<StudioContextValue>(
    () => ({
      admin,
      isDemoDataLoaded,
      theme,
      activeNav,
      setActiveNav,
      setTheme,
      toggleTheme,
      state,
      bridgeStatus,
      toasts,
      dismissToast,
      notify,
      bookingModalOpen,
      editingBookingId,
      openNewBookingModal,
      openEditBookingModal,
      closeBookingModal,
      bookingModalPreset,
      previewInvoiceId,
      openInvoicePreview,
      closeInvoicePreview,
      waComposerContext,
      openWhatsAppComposer,
      closeWhatsAppComposer,
      login,
      logout,
      loadDemoDataset,
      resetToCleanDefaults,
      upsertHospital,
      deleteHospital,
      upsertCustomer,
      updateCustomerDriveLink,
      upsertPackage,
      deletePackage,
      upsertOffer,
      deleteOffer,
      createBooking,
      updateBooking,
      updateBookingStatus,
      findSlotConflicts,
      recordPayment,
      deletePayment,
      updateTemplate,
      buildRenderedWhatsAppMessage,
      sendWhatsAppManual,
      simulateBridgePair,
      simulateBridgeDisconnect,
      updateSettings,
    }),
    [
      admin,
      isDemoDataLoaded,
      theme,
      activeNav,
      setTheme,
      toggleTheme,
      state,
      bridgeStatus,
      toasts,
      dismissToast,
      notify,
      bookingModalOpen,
      editingBookingId,
      openNewBookingModal,
      openEditBookingModal,
      closeBookingModal,
      bookingModalPreset,
      previewInvoiceId,
      openInvoicePreview,
      closeInvoicePreview,
      waComposerContext,
      openWhatsAppComposer,
      closeWhatsAppComposer,
      login,
      logout,
      loadDemoDataset,
      resetToCleanDefaults,
      upsertHospital,
      deleteHospital,
      upsertCustomer,
      updateCustomerDriveLink,
      upsertPackage,
      deletePackage,
      upsertOffer,
      deleteOffer,
      createBooking,
      updateBooking,
      updateBookingStatus,
      findSlotConflicts,
      recordPayment,
      deletePayment,
      updateTemplate,
      buildRenderedWhatsAppMessage,
      sendWhatsAppManual,
      simulateBridgePair,
      simulateBridgeDisconnect,
      updateSettings,
    ]
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
};

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio must be used inside StudioProvider');
  }
  return ctx;
}
