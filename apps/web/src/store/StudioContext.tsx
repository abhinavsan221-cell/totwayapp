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
  type ExpenseCategoryItem,
  type ExpenseStatus,
  type Hospital,
  type Invoice,
  type Offer,
  type Payment,
  type PaymentMethod,
  type PaymentType,
  type SessionUser,
  type StaffMember,
  type StudioExpense,
  type StudioPackage,
  type UserRole,
  type WhatsAppBridgeStatus,
  type WhatsAppEventKey,
  type WhatsAppLog,
  type WhatsAppTemplate,
} from '@totway/shared';
import { formatDateDisplay } from '../utils/formatters';
import {
  canAccessSection,
  canAssignBooking,
  canDelete,
  canEditBooking,
  canManageExpenses,
  canManageStaff,
  canManageWhatsAppConnection,
  canRecordPaymentFor,
  canSendWhatsAppFor,
  canSetStatus,
  canViewBooking,
  getActorIdentity,
  getDefaultSectionForUser,
  type AppNavSection,
} from '../utils/permissions';
import {
  applyAddCustomExpenseCategory,
  applyAssignBooking,
  applyCreateBooking,
  applyDeleteCustomExpenseCategory,
  applyDeleteExpense,
  applyDeleteHospital,
  applyDeletePackage,
  applyDeletePayment,
  applyDeleteStaff,
  applyMarkExpensePaid,
  applyRecordPayment,
  applyRepeatRecurringExpenses,
  applyResetStaffPassword,
  applyToggleStaffActive,
  applyUpdateBooking,
  applyUpdateBookingStatus,
  applyUpsertCustomer,
  applyUpsertExpense,
  applyUpsertHospital,
  applyUpsertStaff,
  authenticateUser,
  makeStudioId,
  migrateCachedStudioState,
  type CreateBookingPayload,
  type UpsertExpenseInput,
} from './studioLogic';

export type { CreateBookingPayload };
export type NavSection = AppNavSection;

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

export type PortalMode = 'admin' | 'staff' | 'chooser';

export interface StudioContextValue {
  /** Which isolated portal page mounted this provider ('admin' | 'staff' | 'chooser'). */
  portalMode: PortalMode;
  /** Active signed-in session (Admin or Staff). Kept as `admin` for backward compatibility + aliased as `currentUser`. */
  admin: SessionUser | null;
  currentUser: SessionUser | null;
  isAdmin: boolean;
  isStaff: boolean;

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

  // Global Modals & Cross-Page Filters
  bookingModalOpen: boolean;
  editingBookingId: string | null;
  openNewBookingModal: (preset?: { customerId?: string; hospitalId?: string; shootDate?: string }) => void;
  openEditBookingModal: (bookingId: string) => void;
  closeBookingModal: () => void;
  bookingModalPreset: { customerId?: string; hospitalId?: string; shootDate?: string } | null;

  /** Trigger counter so Staff Home "+ Add Hospital" opens Add Hospital modal directly */
  hospitalAddRequestSeq: number;
  openAddHospitalFlow: () => void;

  /** Pre-selected staff filter on Admin Bookings (e.g. from Team Hub "View Their Bookings") */
  bookingsStaffFilter: string;
  setBookingsStaffFilter: (staffId: string) => void;
  viewStaffBookings: (staffId: string) => void;

  /** Trigger for Team Hub "Log Salary" -> opens Add Expense pre-filled for that staff member */
  expenseSalaryPreset: { staffId: string; seq: number } | null;
  openLogSalaryFlow: (staffId: string) => void;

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
  login: (email: string, password: string, role?: UserRole) => { ok: boolean; error?: string };
  logout: () => void;

  // Demo Dataset controls (Admin only)
  loadDemoDataset: () => void;
  resetToCleanDefaults: () => void;

  // Staff Management (Admin only)
  upsertStaff: (input: {
    id?: string;
    name: string;
    email: string;
    password?: string;
    isActive?: boolean;
  }) => { ok: boolean; member?: StaffMember; error?: string };
  toggleStaffActive: (staffId: string) => void;
  resetStaffPassword: (staffId: string, newPassword: string) => { ok: boolean; error?: string };
  deleteStaff: (staffId: string) => void;

  // Mutations (mirrors Phase-3 Cloudflare Worker REST API)
  upsertHospital: (
    hospital: Omit<Hospital, 'id' | 'createdAt' | 'createdById' | 'createdByName'> & {
      id?: string;
    }
  ) => Hospital | null;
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
  assignBooking: (bookingId: string, assigneeId: string) => void;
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

  // Admin-Only Studio Expense Tracker
  upsertExpense: (input: UpsertExpenseInput) => {
    ok: boolean;
    expense?: StudioExpense;
    error?: string;
  };
  markExpensePaid: (expenseId: string) => void;
  deleteExpense: (expenseId: string) => void;
  repeatRecurringExpenses: (
    items: Array<{ sourceExpenseId: string; amountPaise: number }>,
    targetMonth: string,
    status?: ExpenseStatus
  ) => StudioExpense[];
  addExpenseCategory: (label: string) => {
    ok: boolean;
    category?: ExpenseCategoryItem;
    error?: string;
  };
  deleteExpenseCategory: (categoryId: string) => void;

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
const LEGACY_AUTH_KEY = 'totway_studio_admin_v1';
const ADMIN_AUTH_KEY = 'totway_studio_admin_session_v1';
const STAFF_AUTH_KEY = 'totway_studio_staff_session_v1';
const THEME_KEY = 'totway_studio_theme_v1';

const StudioContext = createContext<StudioContextValue | null>(null);

const makeId = makeStudioId;

function getAuthStorageKey(portalMode: PortalMode): string {
  return portalMode === 'staff' ? STAFF_AUTH_KEY : ADMIN_AUTH_KEY;
}

export const StudioProvider: React.FC<{
  children: React.ReactNode;
  portalMode?: PortalMode;
}> = ({ children, portalMode = 'admin' }) => {
  const authStorageKey = getAuthStorageKey(portalMode);
  const skipNextPersistRef = React.useRef(false);

  const [state, setState] = useState<DemoStoreState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return migrateCachedStudioState(JSON.parse(saved) as DemoStoreState);
    } catch {
      // Fallback to fresh demo seed
    }
    return createDemoTotwayState();
  });

  const [currentUser, setCurrentUser] = useState<SessionUser | null>(() => {
    if (portalMode === 'chooser') return null;
    const expectedRole: UserRole = portalMode === 'staff' ? 'staff' : 'admin';
    try {
      const saved =
        localStorage.getItem(authStorageKey) ||
        (portalMode === 'admin' ? localStorage.getItem(LEGACY_AUTH_KEY) : null);
      if (saved) {
        const parsed = JSON.parse(saved) as SessionUser;
        const normalizedRole: UserRole = parsed.role === 'staff' ? 'staff' : 'admin';
        if (normalizedRole === expectedRole) {
          return { ...parsed, role: normalizedRole };
        }
      }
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

  const [activeNavState, setActiveNavState] = useState<NavSection>(() =>
    getDefaultSectionForUser(currentUser)
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [bookingModalPreset, setBookingModalPreset] = useState<{
    customerId?: string;
    hospitalId?: string;
    shootDate?: string;
  } | null>(null);
  const [hospitalAddRequestSeq, setHospitalAddRequestSeq] = useState(0);
  const [bookingsStaffFilter, setBookingsStaffFilter] = useState<string>('all');
  const [expenseSalaryPreset, setExpenseSalaryPreset] = useState<{
    staffId: string;
    seq: number;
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

  const isAdmin = currentUser?.role === 'admin';
  const isStaff = currentUser?.role === 'staff';

  useEffect(() => {
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded on large base64 photos in localStorage demo
    }
  }, [state]);

  // Real-time cross-tab sync so Photographer Staff (staff.html) & Super Admin (admin.html)
  // stay instantly synchronized when open side-by-side in separate tabs/windows.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = migrateCachedStudioState(JSON.parse(e.newValue) as DemoStoreState);
          skipNextPersistRef.current = true;
          setState(parsed);
        } catch {
          // ignore corrupted storage payload
        }
      } else if (e.key === THEME_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        setThemeState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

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

  // Auto sign-out if a currently logged-in staff account gets disabled or removed
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'staff') return;
    const member = state.staff.find((s) => s.id === (currentUser.staffId || currentUser.id));
    if (!member || !member.isActive) {
      setCurrentUser(null);
      try {
        localStorage.removeItem(authStorageKey);
      } catch {
        // ignore
      }
      notify(
        'Session ended',
        'Your staff account is no longer active. Please contact Admin.',
        'warning'
      );
    }
  }, [authStorageKey, currentUser, state.staff, notify]);

  // Clamp activeNav whenever user changes (e.g., staff can only visit Bookings, Hospitals, WhatsApp)
  const setActiveNav = useCallback(
    (nav: NavSection) => {
      if (currentUser && !canAccessSection(currentUser, nav)) {
        setActiveNavState(getDefaultSectionForUser(currentUser));
        return;
      }
      setActiveNavState(nav);
    },
    [currentUser]
  );

  useEffect(() => {
    if (currentUser && !canAccessSection(currentUser, activeNavState)) {
      setActiveNavState(getDefaultSectionForUser(currentUser));
    }
  }, [currentUser, activeNavState]);

  const setTheme = useCallback((next: 'light' | 'dark') => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const login = useCallback(
    (email: string, password: string, requestedRole?: UserRole) => {
      // Strictly enforce portal role boundary on separate Staff / Super Admin portals
      const effectiveRole: UserRole =
        portalMode === 'staff'
          ? 'staff'
          : portalMode === 'admin'
            ? 'admin'
            : requestedRole ?? 'admin';

      if (portalMode === 'staff' && requestedRole === 'admin') {
        return {
          ok: false,
          error: 'This page is for Photographer Staff only. Super Admin must sign in on the Admin portal.',
        };
      }
      if (portalMode === 'admin' && requestedRole === 'staff') {
        return {
          ok: false,
          error: 'This page is for Super Admin only. Photographers must sign in on the Staff portal.',
        };
      }

      const result = authenticateUser(state, email, password, effectiveRole);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      setCurrentUser(result.user);
      setActiveNavState(getDefaultSectionForUser(result.user));
      try {
        localStorage.setItem(authStorageKey, JSON.stringify(result.user));
      } catch {
        // ignore
      }
      notify(
        result.user.role === 'staff'
          ? `Welcome, ${result.user.name}`
          : 'Welcome back, Super Admin',
        result.user.role === 'staff'
          ? 'Signed into the Photographer Staff Portal.'
          : 'Signed into the Totway Studios Super Admin Portal.'
      );
      return { ok: true };
    },
    [authStorageKey, notify, portalMode, state]
  );

  const logout = useCallback(() => {
    const wasStaff = currentUser?.role === 'staff';
    setCurrentUser(null);
    setBookingModalOpen(false);
    setPreviewInvoiceId(null);
    setWaComposerContext(null);
    try {
      localStorage.removeItem(authStorageKey);
      if (portalMode === 'admin') localStorage.removeItem(LEGACY_AUTH_KEY);
    } catch {
      // ignore
    }
    notify('Signed out', wasStaff ? 'Staff session closed.' : 'Super Admin session closed.', 'info');
  }, [authStorageKey, currentUser?.role, notify, portalMode]);

  const loadDemoDataset = useCallback(() => {
    if (!isAdmin) return;
    setState(createDemoTotwayState());
    notify('Sample data loaded', 'Restored sample bookings, hospitals, staff & invoices.', 'info');
  }, [isAdmin, notify]);

  const resetToCleanDefaults = useCallback(() => {
    if (!isAdmin) return;
    setState(createCleanTotwayState());
    notify(
      'Reset to Clean Defaults',
      'Kept your 6 starter packages, WhatsApp templates & studio settings.',
      'info'
    );
  }, [isAdmin, notify]);

  const openNewBookingModal = useCallback(
    (preset?: { customerId?: string; hospitalId?: string; shootDate?: string }) => {
      setEditingBookingId(null);
      setBookingModalPreset(preset ?? null);
      setBookingModalOpen(true);
    },
    []
  );

  const openEditBookingModal = useCallback(
    (bookingId: string) => {
      const target = state.bookings.find((b) => b.id === bookingId);
      if (target && currentUser && !canEditBooking(currentUser, target)) {
        notify('Access restricted', 'You can only edit your own bookings.', 'warning');
        return;
      }
      setBookingModalPreset(null);
      setEditingBookingId(bookingId);
      setBookingModalOpen(true);
    },
    [currentUser, notify, state.bookings]
  );

  const closeBookingModal = useCallback(() => {
    setBookingModalOpen(false);
    setEditingBookingId(null);
    setBookingModalPreset(null);
  }, []);

  const openAddHospitalFlow = useCallback(() => {
    setActiveNav('hospitals');
    setHospitalAddRequestSeq((seq) => seq + 1);
  }, [setActiveNav]);

  const viewStaffBookings = useCallback(
    (staffId: string) => {
      setBookingsStaffFilter(staffId);
      setActiveNav('bookings');
    },
    [setActiveNav]
  );

  const openLogSalaryFlow = useCallback(
    (staffId: string) => {
      if (!canManageExpenses(currentUser)) return;
      setExpenseSalaryPreset((prev) => ({ staffId, seq: (prev?.seq ?? 0) + 1 }));
      setActiveNav('expenses');
    },
    [currentUser, setActiveNav]
  );

  const openInvoicePreview = useCallback(
    (invoiceId: string) => {
      if (currentUser?.role === 'staff') {
        const inv = state.invoices.find((i) => i.id === invoiceId);
        const booking = inv ? state.bookings.find((b) => b.id === inv.bookingId) : undefined;
        if (!booking || !canViewBooking(currentUser, booking)) {
          notify('Access restricted', 'You can only view invoices for your own bookings.', 'warning');
          return;
        }
      }
      setPreviewInvoiceId(invoiceId);
    },
    [currentUser, notify, state.bookings, state.invoices]
  );

  const closeInvoicePreview = useCallback(() => {
    setPreviewInvoiceId(null);
  }, []);

  const openWhatsAppComposer = useCallback(
    (ctx: { bookingId?: string; customerId: string; eventKey: WhatsAppEventKey }) => {
      if (currentUser?.role === 'staff') {
        const booking = ctx.bookingId
          ? state.bookings.find((b) => b.id === ctx.bookingId)
          : state.bookings.find(
              (b) => b.customerId === ctx.customerId && canViewBooking(currentUser, b)
            );
        if (!canSendWhatsAppFor(currentUser, booking)) {
          notify('Access restricted', 'You can only send messages for your own bookings.', 'warning');
          return;
        }
        setWaComposerContext({ ...ctx, bookingId: booking?.id });
        return;
      }
      setWaComposerContext(ctx);
    },
    [currentUser, notify, state.bookings]
  );

  const closeWhatsAppComposer = useCallback(() => {
    setWaComposerContext(null);
  }, []);

  // Staff Account Management (Admin only)
  const upsertStaff = useCallback(
    (input: {
      id?: string;
      name: string;
      email: string;
      password?: string;
      isActive?: boolean;
    }) => {
      if (!canManageStaff(currentUser)) {
        return { ok: false, error: 'Only Admin can manage staff accounts.' };
      }
      const now = new Date().toISOString();
      const res = applyUpsertStaff(state, input, now, makeId);
      if (!res.member) {
        return { ok: false, error: res.error || 'Could not save staff account.' };
      }
      setState(res.state);
      notify(res.isNew ? 'Staff account created' : 'Staff account updated', res.member.name);
      return { ok: true, member: res.member };
    },
    [currentUser, notify, state]
  );

  const toggleStaffActive = useCallback(
    (staffId: string) => {
      if (!canManageStaff(currentUser)) return;
      const target = state.staff.find((s) => s.id === staffId);
      if (!target) return;
      setState((prev) => applyToggleStaffActive(prev, staffId));
      notify(
        target.isActive ? 'Staff account disabled' : 'Staff account enabled',
        target.name,
        'info'
      );
    },
    [currentUser, notify, state.staff]
  );

  const resetStaffPassword = useCallback(
    (staffId: string, newPassword: string) => {
      if (!canManageStaff(currentUser)) {
        return { ok: false, error: 'Only Admin can reset staff passwords.' };
      }
      const res = applyResetStaffPassword(state, staffId, newPassword);
      if (!res.ok) return { ok: false, error: res.error };
      setState(res.state);
      notify('Staff password updated');
      return { ok: true };
    },
    [currentUser, notify, state]
  );

  const deleteStaff = useCallback(
    (staffId: string) => {
      if (!canManageStaff(currentUser)) return;
      const target = state.staff.find((s) => s.id === staffId);
      setState((prev) => applyDeleteStaff(prev, staffId));
      notify(
        'Staff account removed',
        target ? `${target.name} removed. Their past entries remain saved.` : undefined,
        'info'
      );
    },
    [currentUser, notify, state.staff]
  );

  const upsertHospital = useCallback(
    (
      input: Omit<Hospital, 'id' | 'createdAt' | 'createdById' | 'createdByName'> & {
        id?: string;
      }
    ): Hospital | null => {
      const now = new Date().toISOString();
      const res = applyUpsertHospital(state, input, currentUser, now, makeId);
      if (!res.hospital) {
        notify('Cannot edit hospital', res.error || 'Permission denied.', 'warning');
        return null;
      }
      setState(res.state);
      notify(res.isNew ? 'Hospital added' : 'Hospital updated', res.hospital.name);
      return res.hospital;
    },
    [currentUser, notify, state]
  );

  const deleteHospital = useCallback(
    (id: string) => {
      if (!canDelete(currentUser)) {
        notify('Admin only', 'Staff members cannot delete hospitals.', 'warning');
        return;
      }
      setState((prev) => applyDeleteHospital(prev, id, currentUser));
      notify('Hospital removed', undefined, 'info');
    },
    [currentUser, notify]
  );

  const upsertCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Customer => {
      const now = new Date().toISOString();
      const result = applyUpsertCustomer(state, input, now, makeId);
      setState((prev) =>
        applyUpsertCustomer(prev, { ...input, id: result.customer.id }, now, makeId).state
      );
      notify(result.isNew ? 'Customer added' : 'Customer profile updated', result.customer.name);
      return result.customer;
    },
    [notify, state]
  );

  const updateCustomerDriveLink = useCallback(
    (customerId: string, driveFolderUrl: string, bookingId?: string) => {
      if (currentUser?.role === 'staff') {
        const booking = bookingId
          ? state.bookings.find((b) => b.id === bookingId)
          : state.bookings.find(
              (b) => b.customerId === customerId && canEditBooking(currentUser, b)
            );
        if (!booking || !canEditBooking(currentUser, booking)) {
          notify('Access restricted', 'You can only update Drive links on your own bookings.', 'warning');
          return;
        }
      }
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
      notify('Drive link saved', 'Kept private — never printed on invoices or WhatsApp.');
    },
    [currentUser, notify, state.bookings]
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
        if (isAdmin) {
          setState((prev) => ({
            ...prev,
            packages: prev.packages.map((p) => (p.id === saved.id ? saved : p)),
          }));
          notify('Package updated', `${saved.name} changes are live immediately.`);
        }
      } else {
        saved = { ...input, id: makeId('pkg'), createdAt: now, updatedAt: now };
        if (isAdmin) {
          setState((prev) => ({ ...prev, packages: [...prev.packages, saved] }));
          notify('Package created', saved.name);
        }
      }
      return saved;
    },
    [isAdmin, notify, state.packages]
  );

  const deletePackage = useCallback(
    (id: string) => {
      if (!canDelete(currentUser)) return;
      setState((prev) => applyDeletePackage(prev, id, currentUser));
      notify('Package deleted', undefined, 'info');
    },
    [currentUser, notify]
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
        if (isAdmin) {
          setState((prev) => ({
            ...prev,
            offers: prev.offers.map((o) => (o.id === saved.id ? saved : o)),
          }));
          notify('Offer updated', saved.title);
        }
      } else {
        saved = { ...input, id: makeId('off'), currentUses: 0, createdAt: now };
        if (isAdmin) {
          setState((prev) => ({ ...prev, offers: [saved, ...prev.offers] }));
          notify('Offer created', saved.title);
        }
      }
      return saved;
    },
    [isAdmin, notify, state.offers]
  );

  const deleteOffer = useCallback(
    (id: string) => {
      if (!canDelete(currentUser)) return;
      setState((prev) => ({ ...prev, offers: prev.offers.filter((o) => o.id !== id) }));
      notify('Offer removed', undefined, 'info');
    },
    [currentUser, notify]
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
      const { state: nextState, booking, invoice } = applyCreateBooking(
        state,
        payload,
        now,
        makeId,
        currentUser
      );
      setState(nextState);
      notify(
        `Booking ${booking.bookingCode} created`,
        `Invoice ${invoice.invoiceNumber} is ready to view or send on WhatsApp.`
      );
      return { booking, invoice };
    },
    [currentUser, notify, state]
  );

  const updateBooking = useCallback(
    (bookingId: string, patch: Partial<Booking>) => {
      const target = state.bookings.find((b) => b.id === bookingId);
      if (target && currentUser && !canEditBooking(currentUser, target)) {
        notify('Access restricted', 'You can only edit your own bookings.', 'warning');
        return;
      }
      const now = new Date().toISOString();
      setState((prev) => applyUpdateBooking(prev, bookingId, patch, now, currentUser));
      notify('Booking updated');
    },
    [currentUser, notify, state.bookings]
  );

  const updateBookingStatus = useCallback(
    (bookingId: string, status: BookingStatus) => {
      const target = state.bookings.find((b) => b.id === bookingId);
      if (
        target &&
        currentUser &&
        (!canEditBooking(currentUser, target) || !canSetStatus(currentUser, status))
      ) {
        notify(
          'Action restricted',
          status === 'cancelled'
            ? 'Only Admin can cancel bookings.'
            : 'You can only update your own bookings.',
          'warning'
        );
        return;
      }
      const now = new Date().toISOString();
      setState((prev) => applyUpdateBookingStatus(prev, bookingId, status, now, currentUser));
      notify('Booking status updated', `Marked as ${status.replace('_', ' ')}.`, 'info');
    },
    [currentUser, notify, state.bookings]
  );

  const assignBooking = useCallback(
    (bookingId: string, assigneeId: string) => {
      if (!canAssignBooking(currentUser)) {
        notify('Admin only', 'Only Admin can assign bookings to staff.', 'warning');
        return;
      }
      const now = new Date().toISOString();
      const res = applyAssignBooking(state, bookingId, assigneeId, now, currentUser);
      if (!res.assignedName) return;
      setState(res.state);
      notify('Booking assigned', `Assigned to ${res.assignedName}.`, 'info');
    },
    [currentUser, notify, state]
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
      const booking = state.bookings.find((b) => b.id === input.bookingId);
      if (!canRecordPaymentFor(currentUser, booking)) {
        notify('Access restricted', 'You can only collect payments on your own bookings.', 'warning');
        return null;
      }
      const now = new Date().toISOString();
      const { state: nextState, payment } = applyRecordPayment(
        state,
        input,
        now,
        makeId,
        currentUser
      );
      if (!payment || !booking) return null;

      setState(nextState);
      notify(
        'Payment collected',
        `${formatINR(payment.amountPaise)} logged against ${booking.bookingCode}.`
      );
      return payment;
    },
    [currentUser, notify, state]
  );

  const deletePayment = useCallback(
    (paymentId: string) => {
      if (!canDelete(currentUser)) return;
      if (!state.payments.some((p) => p.id === paymentId)) return;
      const now = new Date().toISOString();
      setState((prev) => applyDeletePayment(prev, paymentId, now, currentUser));
      notify('Payment entry deleted', 'Booking and invoice balances recalculated.', 'info');
    },
    [currentUser, notify, state.payments]
  );

  const upsertExpense = useCallback(
    (input: UpsertExpenseInput) => {
      if (!canManageExpenses(currentUser)) {
        return { ok: false, error: 'Only Admin can manage studio expenses.' };
      }
      const now = new Date().toISOString();
      const res = applyUpsertExpense(state, input, now, makeId, currentUser);
      if (!res.expense) {
        return { ok: false, error: res.error || 'Could not save expense.' };
      }
      setState(res.state);
      notify(
        res.isNew ? 'Expense logged' : 'Expense updated',
        `${res.expense.title} · ${formatINR(res.expense.amountPaise)}`
      );
      return { ok: true, expense: res.expense };
    },
    [currentUser, notify, state]
  );

  const markExpensePaid = useCallback(
    (expenseId: string) => {
      if (!canManageExpenses(currentUser)) return;
      const target = (state.expenses ?? []).find((e) => e.id === expenseId);
      const now = new Date().toISOString();
      setState((prev) => applyMarkExpensePaid(prev, expenseId, now, currentUser));
      if (target) {
        notify('Marked as paid', `${target.title} (${formatINR(target.amountPaise)})`);
      }
    },
    [currentUser, notify, state.expenses]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      if (!canManageExpenses(currentUser)) return;
      setState((prev) => applyDeleteExpense(prev, expenseId, currentUser));
      notify('Expense deleted', undefined, 'info');
    },
    [currentUser, notify]
  );

  const repeatRecurringExpenses = useCallback(
    (
      items: Array<{ sourceExpenseId: string; amountPaise: number }>,
      targetMonth: string,
      status: ExpenseStatus = 'pending'
    ): StudioExpense[] => {
      if (!canManageExpenses(currentUser)) return [];
      const now = new Date().toISOString();
      const res = applyRepeatRecurringExpenses(
        state,
        items,
        targetMonth,
        status,
        now,
        makeId,
        currentUser
      );
      if (res.created.length > 0) {
        setState(res.state);
        notify(
          `Logged ${res.created.length} recurring bill${res.created.length === 1 ? '' : 's'}`,
          `Added for ${targetMonth} (${status === 'paid' ? 'Paid' : 'Pending'}).`
        );
      }
      return res.created;
    },
    [currentUser, notify, state]
  );

  const addExpenseCategory = useCallback(
    (label: string) => {
      if (!canManageExpenses(currentUser)) {
        return { ok: false, error: 'Only Admin can add categories.' };
      }
      const res = applyAddCustomExpenseCategory(state, label, currentUser);
      if (!res.category) {
        return { ok: false, error: res.error || 'Could not add category.' };
      }
      setState(res.state);
      notify('Category added', res.category.label);
      return { ok: true, category: res.category };
    },
    [currentUser, notify, state]
  );

  const deleteExpenseCategory = useCallback(
    (categoryId: string) => {
      if (!canManageExpenses(currentUser)) return;
      setState((prev) => applyDeleteCustomExpenseCategory(prev, categoryId, currentUser));
      notify('Custom category removed', undefined, 'info');
    },
    [currentUser, notify]
  );

  const updateTemplate = useCallback(
    (template: WhatsAppTemplate) => {
      if (!isAdmin) return;
      const updated = { ...template, updatedAt: new Date().toISOString() };
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((t) => (t.id === updated.id ? updated : t)),
      }));
      notify('WhatsApp template saved', updated.title);
    },
    [isAdmin, notify]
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

      if (currentUser && !canSendWhatsAppFor(currentUser, booking)) {
        const msg = 'You can only send WhatsApp messages for your own bookings.';
        notify('Access restricted', msg, 'warning');
        return { ok: false, error: msg };
      }

      // Hard Privacy Guard: block any internal Google Drive link from leaving the studio
      const guard = assertNoDriveLinkLeak(params.messageBody, [
        customer.driveFolderUrl,
        booking?.driveFolderUrl,
        state.settings.storage.driveRootFolderUrl,
      ]);
      if (!guard.safe) {
        notify('Blocked', guard.reason, 'danger');
        return { ok: false, error: guard.reason };
      }

      const mode = state.settings.whatsapp.providerMode;
      const now = new Date().toISOString();
      const actor = getActorIdentity(currentUser);

      if (mode === 'baileys_bridge' && bridgeStatus.state !== 'connected') {
        notify(
          'WhatsApp Disconnected',
          isAdmin
            ? 'Scan QR in WhatsApp to reconnect, or open in WhatsApp App.'
            : 'WhatsApp is currently disconnected. Please ask Admin to reconnect, or use Open in WhatsApp App.',
          'warning'
        );
        return {
          ok: false,
          error: 'WhatsApp is currently disconnected.',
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
        createdById: actor.id,
        createdByName: actor.name,
        sentAt: now,
      };

      setState((prev) => ({
        ...prev,
        whatsappLogs: [log, ...prev.whatsappLogs],
      }));

      if (waMeUrl) {
        window.open(waMeUrl, '_blank', 'noopener,noreferrer');
        notify('Opened in WhatsApp', `Message ready for ${customer.name}.`, 'info');
      } else {
        notify(
          'WhatsApp message sent',
          params.attachInvoicePdf && invoice
            ? `Sent to ${customer.name} with Invoice ${invoice.invoiceNumber}.`
            : `Sent to ${customer.name}.`
        );
      }

      return { ok: true, log, waMeUrl };
    },
    [bridgeStatus.state, currentUser, isAdmin, notify, state]
  );

  const simulateBridgePair = useCallback(() => {
    if (!canManageWhatsAppConnection(currentUser)) return;
    setBridgeStatus({
      state: 'connected',
      connectedPhone: state.settings.business.phone,
      pushName: state.settings.business.name,
      lastCheckedAt: new Date().toISOString(),
    });
    notify('WhatsApp connected', 'Ready to send messages and PDF invoices.');
  }, [currentUser, notify, state.settings.business.name, state.settings.business.phone]);

  const simulateBridgeDisconnect = useCallback(() => {
    if (!canManageWhatsAppConnection(currentUser)) return;
    setBridgeStatus({
      state: 'qr_ready',
      qrDataUrl: `totway-wa-bridge-demo-session-${Date.now()}`,
      lastCheckedAt: new Date().toISOString(),
    });
    notify('WhatsApp disconnected', 'Scan QR code to reconnect.', 'warning');
  }, [currentUser, notify]);

  const updateSettings = useCallback(
    (updater: (prev: AppSettings) => AppSettings) => {
      if (!isAdmin) return;
      setState((prev) => ({
        ...prev,
        settings: updater(prev.settings),
      }));
    },
    [isAdmin]
  );

  const isDemoDataLoaded = state.bookings.length > 0;

  const value = useMemo<StudioContextValue>(
    () => ({
      portalMode,
      admin: currentUser,
      currentUser,
      isAdmin,
      isStaff,
      isDemoDataLoaded,
      theme,
      activeNav: activeNavState,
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
      hospitalAddRequestSeq,
      openAddHospitalFlow,
      bookingsStaffFilter,
      setBookingsStaffFilter,
      viewStaffBookings,
      expenseSalaryPreset,
      openLogSalaryFlow,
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
      upsertStaff,
      toggleStaffActive,
      resetStaffPassword,
      deleteStaff,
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
      assignBooking,
      findSlotConflicts,
      recordPayment,
      deletePayment,
      upsertExpense,
      markExpensePaid,
      deleteExpense,
      repeatRecurringExpenses,
      addExpenseCategory,
      deleteExpenseCategory,
      updateTemplate,
      buildRenderedWhatsAppMessage,
      sendWhatsAppManual,
      simulateBridgePair,
      simulateBridgeDisconnect,
      updateSettings,
    }),
    [
      portalMode,
      currentUser,
      isAdmin,
      isStaff,
      isDemoDataLoaded,
      theme,
      activeNavState,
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
      hospitalAddRequestSeq,
      openAddHospitalFlow,
      bookingsStaffFilter,
      setBookingsStaffFilter,
      viewStaffBookings,
      expenseSalaryPreset,
      openLogSalaryFlow,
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
      upsertStaff,
      toggleStaffActive,
      resetStaffPassword,
      deleteStaff,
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
      assignBooking,
      findSlotConflicts,
      recordPayment,
      deletePayment,
      upsertExpense,
      markExpensePaid,
      deleteExpense,
      repeatRecurringExpenses,
      addExpenseCategory,
      deleteExpenseCategory,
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
