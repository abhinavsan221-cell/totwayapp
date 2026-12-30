import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  assertNoDriveLinkLeak,
  buildWaMeUrl,
  createAdminOtpChallenge,
  createCleanTotwayState,
  createDemoTotwayState,
  formatINR,
  renderWhatsAppTemplate,
  verifyAdminOtpChallenge,
  type AdminOtpChallenge,
  type AdminUser,
  type AppSettings,
  type Booking,
  type BookingStatus,
  type Customer,
  type DemoStoreState,
  type EditingTask,
  type EditorMember,
  type ExpenseCategoryItem,
  type ExpenseStatus,
  type Hospital,
  type Invoice,
  type NotificationRecipientRole,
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
  canAddHospital,
  canAssignBooking,
  canDelete,
  canEditBooking,
  canManageEditors,
  canManageExpenses,
  canManageStaff,
  canManageWhatsAppConnection,
  canRecordPaymentFor,
  canSendWhatsAppFor,
  canSetStatus,
  canUpdateEditingTask,
  canViewBooking,
  getActorIdentity,
  getDefaultSectionForUser,
  type AppNavSection,
} from '../utils/permissions';
import {
  applyAddCustomExpenseCategory,
  applyAssignBooking,
  applyChangeAdminPassword,
  applyCreateBooking,
  applyDeleteCustomExpenseCategory,
  applyDeleteEditor,
  applyDeleteExpense,
  applyDeleteHospital,
  applyDeletePackage,
  applyDeletePayment,
  applyDeleteStaff,
  applyMarkExpensePaid,
  applyMarkNotificationsRead,
  applyMarkRecoveryMobileVerified,
  applyRecordPayment,
  applyRepeatRecurringExpenses,
  applyResetAdminPasswordViaRecovery,
  applyResetEditorPassword,
  applyResetStaffPassword,
  applyReviseNewBooking,
  applyRunDeliveryReminders,
  applySetBookingPaidStatus,
  applyToggleEditorActive,
  applyToggleStaffActive,
  applyUpdateAdminRecoveryRelay,
  applyUpdateBooking,
  applyUpdateBookingStatus,
  applyUpdateEditingTaskProgress,
  applyUpsertCustomer,
  applyUpsertEditor,
  applyUpsertExpense,
  applyUpsertHospital,
  applyUpsertStaff,
  authenticateUser,
  makeStudioId,
  migrateCachedStudioState,
  type CreateBookingPayload,
  type UpdateAdminRecoveryRelayInput,
  type UpdateEditingTaskInput,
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

export interface StudioContextValue {
  /** Active signed-in session (Admin, Staff, or Editor). Kept as `admin` for backward compatibility + aliased as `currentUser`. */
  admin: SessionUser | null;
  currentUser: SessionUser | null;
  isAdmin: boolean;
  isStaff: boolean;
  isEditor: boolean;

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

  // Auth & Admin Gmail + Mobile OTP Recovery Relay
  login: (email: string, password: string, role?: UserRole) => { ok: boolean; error?: string };
  logout: () => void;
  changeAdminPassword: (
    currentPassword: string,
    newPassword: string
  ) => { ok: boolean; error?: string };
  updateAdminRecoveryRelay: (
    input: UpdateAdminRecoveryRelayInput
  ) => { ok: boolean; mobileChanged?: boolean; error?: string };
  requestAdminRecoveryOtp: (
    gmail: string,
    mobile: string
  ) => { ok: boolean; challenge?: AdminOtpChallenge; error?: string };
  verifyAdminRecoveryOtp: (
    challengeId: string,
    code: string
  ) => { ok: boolean; error?: string; remainingAttempts?: number };
  completeAdminRecoveryReset: (
    challengeId: string,
    newPassword: string
  ) => { ok: boolean; error?: string };
  requestRecoveryMobileVerifyOtp: (
    gmail: string,
    mobile: string
  ) => { ok: boolean; challenge?: AdminOtpChallenge; error?: string };
  confirmRecoveryMobileVerifyOtp: (
    challengeId: string,
    code: string
  ) => { ok: boolean; error?: string; remainingAttempts?: number };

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

  // Editor Management (Admin only)
  upsertEditor: (input: {
    id?: string;
    name: string;
    email: string;
    password?: string;
    isActive?: boolean;
  }) => { ok: boolean; editor?: EditorMember; error?: string };
  toggleEditorActive: (editorId: string) => void;
  resetEditorPassword: (editorId: string, newPassword: string) => { ok: boolean; error?: string };
  deleteEditor: (editorId: string) => void;

  // Editor Workflow & Automatic 3-Day Delivery Reminders
  updateEditingTask: (
    taskId: string,
    input: UpdateEditingTaskInput
  ) => { ok: boolean; task?: EditingTask; error?: string };
  runDeliveryReminders: () => void;
  markNotificationsRead: (
    recipientRole: NotificationRecipientRole,
    notificationId?: string
  ) => void;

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
  reviseBooking: (
    bookingId: string,
    payload: CreateBookingPayload
  ) => { booking: Booking; invoice: Invoice };
  setBookingPaidStatus: (
    bookingId: string,
    paidStatus: 'paid' | 'unpaid',
    paymentMethod?: PaymentMethod
  ) => { booking: Booking; invoice: Invoice } | null;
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
const AUTH_KEY = 'totway_studio_admin_v1';
const THEME_KEY = 'totway_studio_theme_v1';

const StudioContext = createContext<StudioContextValue | null>(null);

const makeId = makeStudioId;

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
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
    try {
      const saved = localStorage.getItem(AUTH_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as SessionUser;
        const normalizedRole: UserRole =
          parsed.role === 'staff' || parsed.role === 'editor' ? parsed.role : 'admin';
        return { ...parsed, role: normalizedRole };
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

  // In-memory OTP challenge store (never persisted to localStorage)
  const otpChallengesRef = useRef<Record<string, AdminOtpChallenge>>({});

  const isAdmin = currentUser?.role === 'admin';
  const isStaff = currentUser?.role === 'staff';
  const isEditor = currentUser?.role === 'editor';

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

  // Auto sign-out if a currently logged-in staff or editor account gets disabled or removed
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'staff') {
      const member = state.staff.find((s) => s.id === (currentUser.staffId || currentUser.id));
      if (!member || !member.isActive) {
        setCurrentUser(null);
        try {
          localStorage.removeItem(AUTH_KEY);
        } catch {
          // ignore
        }
        notify(
          'Session ended',
          'Your staff account is no longer active. Please contact Admin.',
          'warning'
        );
      }
    } else if (currentUser.role === 'editor') {
      const member = (state.editors ?? []).find(
        (e) => e.id === (currentUser.editorId || currentUser.id)
      );
      if (!member || !member.isActive) {
        setCurrentUser(null);
        try {
          localStorage.removeItem(AUTH_KEY);
        } catch {
          // ignore
        }
        notify(
          'Session ended',
          'Your editor account is no longer active. Please contact Admin.',
          'warning'
        );
      }
    }
  }, [currentUser, state.staff, state.editors, notify]);

  // Automatic Background 3-Day Delivery Reminder Engine
  // Runs on boot, every 60s, and on tab focus/visibility — even when NOBODY is logged in!
  useEffect(() => {
    const evaluateNow = () => {
      const nowISO = new Date().toISOString();
      setState((prev) => {
        const res = applyRunDeliveryReminders(prev, nowISO, makeId);
        return res.changed ? res.state : prev;
      });
    };

    evaluateNow();
    const intervalId = window.setInterval(evaluateNow, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') evaluateNow();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = migrateCachedStudioState(JSON.parse(e.newValue) as DemoStoreState);
          setState(parsed);
        } catch {
          // ignore malformed storage sync
        }
      }
    };

    window.addEventListener('focus', evaluateNow);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', evaluateNow);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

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
    (email: string, password: string, role: UserRole = 'admin') => {
      const result = authenticateUser(state, email, password, role);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      setCurrentUser(result.user);
      setActiveNavState(getDefaultSectionForUser(result.user));
      try {
        localStorage.setItem(AUTH_KEY, JSON.stringify(result.user));
      } catch {
        // ignore
      }
      notify(
        result.user.role === 'staff'
          ? `Welcome, ${result.user.name}`
          : result.user.role === 'editor'
            ? `Welcome, ${result.user.name}`
            : 'Welcome back to Totway Studios',
        result.user.role === 'staff'
          ? 'Signed into your Staff workspace.'
          : result.user.role === 'editor'
            ? 'Signed into your Editor Dashboard.'
            : 'Signed into your private studio workspace.'
      );
      return { ok: true };
    },
    [notify, state]
  );

  const logout = useCallback(() => {
    const prevRole = currentUser?.role;
    setCurrentUser(null);
    setBookingModalOpen(false);
    setPreviewInvoiceId(null);
    setWaComposerContext(null);
    try {
      localStorage.removeItem(AUTH_KEY);
    } catch {
      // ignore
    }
    notify(
      'Signed out',
      prevRole === 'staff'
        ? 'Staff session closed.'
        : prevRole === 'editor'
          ? 'Editor session closed.'
          : 'Admin session closed.',
      'info'
    );
  }, [currentUser?.role, notify]);

  const changeAdminPassword = useCallback(
    (currentPassword: string, newPassword: string) => {
      const res = applyChangeAdminPassword(state, currentPassword, newPassword, currentUser);
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      setState((prev) => {
        const applied = applyChangeAdminPassword(prev, currentPassword, newPassword, currentUser);
        return applied.ok ? applied.state : prev;
      });
      notify('Admin password updated', 'Use your new password the next time you sign in.');
      return { ok: true };
    },
    [currentUser, notify, state]
  );

  const updateAdminRecoveryRelay = useCallback(
    (input: UpdateAdminRecoveryRelayInput) => {
      const res = applyUpdateAdminRecoveryRelay(state, input, currentUser);
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      setState((prev) => {
        const applied = applyUpdateAdminRecoveryRelay(prev, input, currentUser);
        return applied.ok ? applied.state : prev;
      });
      notify(
        'Recovery relay saved',
        res.mobileChanged
          ? 'Mobile number changed — tap Verify Mobile with OTP to confirm.'
          : 'Linked Gmail and mobile recovery details updated.'
      );
      return { ok: true, mobileChanged: res.mobileChanged };
    },
    [currentUser, notify, state]
  );

  const requestAdminRecoveryOtp = useCallback(
    (gmail: string, mobile: string) => {
      const nowISO = new Date().toISOString();
      const res = createAdminOtpChallenge({
        security: state.settings.security,
        gmailInput: gmail,
        mobileInput: mobile,
        purpose: 'account_recovery',
        nowISO,
        idFactory: makeId,
      });
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      otpChallengesRef.current[res.challenge.id] = res.challenge;
      return { ok: true, challenge: res.challenge };
    },
    [state.settings.security]
  );

  const verifyAdminRecoveryOtp = useCallback((challengeId: string, code: string) => {
    const existing = otpChallengesRef.current[challengeId];
    if (!existing || existing.purpose !== 'account_recovery') {
      return {
        ok: false,
        error: 'OTP session expired or not found. Please request a fresh OTP.',
      };
    }
    const nowISO = new Date().toISOString();
    const res = verifyAdminOtpChallenge({ challenge: existing, codeInput: code, nowISO });
    otpChallengesRef.current[challengeId] = res.challenge;
    if (!res.ok) {
      return { ok: false, error: res.error, remainingAttempts: res.remainingAttempts };
    }
    return { ok: true };
  }, []);

  const completeAdminRecoveryReset = useCallback(
    (challengeId: string, newPassword: string) => {
      const existing = otpChallengesRef.current[challengeId];
      if (!existing || existing.purpose !== 'account_recovery' || !existing.verifiedAt) {
        return {
          ok: false,
          error: 'Please verify your 6-digit Mobile OTP first.',
        };
      }
      if (existing.consumedAt) {
        return {
          ok: false,
          error: 'This recovery session has already been used. Please request a new OTP.',
        };
      }
      const nowISO = new Date().toISOString();
      if (new Date(nowISO).getTime() > new Date(existing.expiresAt).getTime()) {
        return {
          ok: false,
          error: 'Your OTP verification expired. Please request a fresh OTP.',
        };
      }
      const check = applyResetAdminPasswordViaRecovery(state, newPassword);
      if (!check.ok) {
        return { ok: false, error: check.error };
      }
      setState((prev) => {
        const applied = applyResetAdminPasswordViaRecovery(prev, newPassword);
        return applied.ok ? applied.state : prev;
      });
      otpChallengesRef.current[challengeId] = { ...existing, consumedAt: nowISO };
      notify(
        'Admin password reset',
        'You can now sign in with your new Admin password.',
        'success'
      );
      return { ok: true };
    },
    [notify, state]
  );

  const requestRecoveryMobileVerifyOtp = useCallback(
    (gmail: string, mobile: string) => {
      if (!isAdmin) {
        return { ok: false, error: 'Only Admin can verify recovery details.' };
      }
      const nowISO = new Date().toISOString();
      const res = createAdminOtpChallenge({
        security: state.settings.security,
        gmailInput: gmail,
        mobileInput: mobile,
        purpose: 'verify_mobile',
        nowISO,
        idFactory: makeId,
      });
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      otpChallengesRef.current[res.challenge.id] = res.challenge;
      return { ok: true, challenge: res.challenge };
    },
    [isAdmin, state.settings.security]
  );

  const confirmRecoveryMobileVerifyOtp = useCallback(
    (challengeId: string, code: string) => {
      if (!isAdmin) {
        return { ok: false, error: 'Only Admin can verify recovery details.' };
      }
      const existing = otpChallengesRef.current[challengeId];
      if (!existing || existing.purpose !== 'verify_mobile') {
        return {
          ok: false,
          error: 'Verification OTP not found. Please send a new code.',
        };
      }
      const nowISO = new Date().toISOString();
      const verified = verifyAdminOtpChallenge({ challenge: existing, codeInput: code, nowISO });
      otpChallengesRef.current[challengeId] = verified.challenge;
      if (!verified.ok) {
        return {
          ok: false,
          error: verified.error,
          remainingAttempts: verified.remainingAttempts,
        };
      }
      setState((prev) => {
        const applied = applyMarkRecoveryMobileVerified(
          prev,
          existing.gmail,
          existing.mobileNumber,
          nowISO,
          currentUser
        );
        return applied.ok ? applied.state : prev;
      });
      otpChallengesRef.current[challengeId] = {
        ...verified.challenge,
        consumedAt: nowISO,
      };
      notify('Recovery mobile verified', 'Your Gmail & Mobile OTP relay is active.');
      return { ok: true };
    },
    [currentUser, isAdmin, notify]
  );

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
    if (!canAddHospital(currentUser)) {
      notify('Admin only', 'Only Admin can add new hospitals.', 'warning');
      return;
    }
    setActiveNav('hospitals');
    setHospitalAddRequestSeq((seq) => seq + 1);
  }, [currentUser, notify, setActiveNav]);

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

  // Editor Account Management (Admin only)
  const upsertEditor = useCallback(
    (input: {
      id?: string;
      name: string;
      email: string;
      password?: string;
      isActive?: boolean;
    }) => {
      if (!canManageEditors(currentUser)) {
        return { ok: false, error: 'Only Admin can manage editor accounts.' };
      }
      const now = new Date().toISOString();
      const res = applyUpsertEditor(state, input, now, makeId, currentUser);
      if (!res.editor) {
        return { ok: false, error: res.error || 'Could not save editor account.' };
      }
      setState(res.state);
      notify(res.isNew ? 'Editor account created' : 'Editor account updated', res.editor.name);
      return { ok: true, editor: res.editor };
    },
    [currentUser, notify, state]
  );

  const toggleEditorActive = useCallback(
    (editorId: string) => {
      if (!canManageEditors(currentUser)) return;
      const target = (state.editors ?? []).find((e) => e.id === editorId);
      if (!target) return;
      setState((prev) => applyToggleEditorActive(prev, editorId, currentUser));
      notify(
        target.isActive ? 'Editor account disabled' : 'Editor account enabled',
        target.name,
        'info'
      );
    },
    [currentUser, notify, state.editors]
  );

  const resetEditorPassword = useCallback(
    (editorId: string, newPassword: string) => {
      if (!canManageEditors(currentUser)) {
        return { ok: false, error: 'Only Admin can reset editor passwords.' };
      }
      const res = applyResetEditorPassword(state, editorId, newPassword, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setState(res.state);
      notify('Editor password updated');
      return { ok: true };
    },
    [currentUser, notify, state]
  );

  const deleteEditor = useCallback(
    (editorId: string) => {
      if (!canManageEditors(currentUser)) return;
      const target = (state.editors ?? []).find((e) => e.id === editorId);
      setState((prev) => applyDeleteEditor(prev, editorId, currentUser));
      notify(
        'Editor account removed',
        target ? `${target.name} removed. Existing editing tasks remain saved.` : undefined,
        'info'
      );
    },
    [currentUser, notify, state.editors]
  );

  const updateEditingTask = useCallback(
    (taskId: string, input: UpdateEditingTaskInput) => {
      if (!canUpdateEditingTask(currentUser)) {
        return { ok: false, error: 'Only Admin or Editor can update editing tasks.' };
      }
      const now = new Date().toISOString();
      const res = applyUpdateEditingTaskProgress(state, taskId, input, now, currentUser);
      if (!res.task) {
        return { ok: false, error: res.error || 'Could not update task.' };
      }
      setState(res.state);
      if (input.status === 'delivered') {
        notify(
          'Marked Delivered to Customer',
          `All future 3-day reminders for ${res.task.invoiceNumber} have been stopped.`,
          'success'
        );
      } else if (input.status === 'completed') {
        notify(
          'Editing Marked Completed',
          `Completed photos saved for ${res.task.customerName} (${res.task.invoiceNumber}).`,
          'success'
        );
      } else if (input.status === 'in_progress') {
        notify('Editing Started', `${res.task.customerName} (${res.task.invoiceNumber})`, 'info');
      } else {
        notify('Editing task updated', res.task.invoiceNumber, 'info');
      }
      return { ok: true, task: res.task };
    },
    [currentUser, notify, state]
  );

  const runDeliveryReminders = useCallback(() => {
    const now = new Date().toISOString();
    setState((prev) => {
      const res = applyRunDeliveryReminders(prev, now, makeId);
      return res.changed ? res.state : prev;
    });
  }, []);

  const markNotificationsRead = useCallback(
    (recipientRole: NotificationRecipientRole, notificationId?: string) => {
      setState((prev) => applyMarkNotificationsRead(prev, recipientRole, notificationId));
    },
    []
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
        editingTasks: (prev.editingTasks ?? []).map((t) =>
          (bookingId ? t.bookingId === bookingId : t.customerId === customerId)
            ? { ...t, driveFolderUrl, updatedAt: now }
            : t
        ),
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
        `Booking ${booking.bookingCode} & Invoice ${invoice.invoiceNumber} created`,
        'Automatically sent to Editor Dashboard with a 3-day delivery reminder.'
      );
      return { booking, invoice };
    },
    [currentUser, notify, state]
  );

  const reviseBooking = useCallback(
    (
      bookingId: string,
      payload: CreateBookingPayload
    ): { booking: Booking; invoice: Invoice } => {
      const now = new Date().toISOString();
      const { state: nextState, booking, invoice } = applyReviseNewBooking(
        state,
        bookingId,
        payload,
        now,
        makeId,
        currentUser
      );
      setState(nextState);
      notify(
        `Booking ${booking.bookingCode} updated`,
        `Invoice ${invoice.invoiceNumber} refreshed (${booking.paymentStatus === 'paid' ? 'Paid' : 'Not Paid'}).`
      );
      return { booking, invoice };
    },
    [currentUser, notify, state]
  );

  const setBookingPaidStatus = useCallback(
    (
      bookingId: string,
      paidStatus: 'paid' | 'unpaid',
      paymentMethod: PaymentMethod = 'upi'
    ): { booking: Booking; invoice: Invoice } | null => {
      const target = state.bookings.find((b) => b.id === bookingId);
      if (!canRecordPaymentFor(currentUser, target)) {
        notify('Access restricted', 'You can only update payment status on your own bookings.', 'warning');
        return null;
      }
      const now = new Date().toISOString();
      const preview = applySetBookingPaidStatus(
        state,
        bookingId,
        paidStatus,
        paymentMethod,
        now,
        makeId,
        currentUser
      );
      if (!preview.booking || !preview.invoice) return null;
      setState(
        (prev) =>
          applySetBookingPaidStatus(
            prev,
            bookingId,
            paidStatus,
            paymentMethod,
            now,
            makeId,
            currentUser
          ).state
      );
      notify(
        paidStatus === 'paid' ? 'Marked as Paid' : 'Marked as Not Paid',
        `Invoice ${preview.invoice.invoiceNumber} is now ${paidStatus === 'paid' ? 'Paid' : 'Unpaid'}.`,
        paidStatus === 'paid' ? 'success' : 'info'
      );
      return { booking: preview.booking, invoice: preview.invoice };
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
      const preview = applyAssignBooking(state, bookingId, assigneeId, now, currentUser);
      if (!preview.assignedName) return;
      setState((prev) => applyAssignBooking(prev, bookingId, assigneeId, now, currentUser).state);
      notify('Booking assigned', `Assigned to ${preview.assignedName}.`, 'info');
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
      admin: currentUser,
      currentUser,
      isAdmin,
      isStaff,
      isEditor,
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
      changeAdminPassword,
      updateAdminRecoveryRelay,
      requestAdminRecoveryOtp,
      verifyAdminRecoveryOtp,
      completeAdminRecoveryReset,
      requestRecoveryMobileVerifyOtp,
      confirmRecoveryMobileVerifyOtp,
      loadDemoDataset,
      resetToCleanDefaults,
      upsertStaff,
      toggleStaffActive,
      resetStaffPassword,
      deleteStaff,
      upsertEditor,
      toggleEditorActive,
      resetEditorPassword,
      deleteEditor,
      updateEditingTask,
      runDeliveryReminders,
      markNotificationsRead,
      upsertHospital,
      deleteHospital,
      upsertCustomer,
      updateCustomerDriveLink,
      upsertPackage,
      deletePackage,
      upsertOffer,
      deleteOffer,
      createBooking,
      reviseBooking,
      setBookingPaidStatus,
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
      currentUser,
      isAdmin,
      isStaff,
      isEditor,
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
      changeAdminPassword,
      updateAdminRecoveryRelay,
      requestAdminRecoveryOtp,
      verifyAdminRecoveryOtp,
      completeAdminRecoveryReset,
      requestRecoveryMobileVerifyOtp,
      confirmRecoveryMobileVerifyOtp,
      loadDemoDataset,
      resetToCleanDefaults,
      upsertStaff,
      toggleStaffActive,
      resetStaffPassword,
      deleteStaff,
      upsertEditor,
      toggleEditorActive,
      resetEditorPassword,
      deleteEditor,
      updateEditingTask,
      runDeliveryReminders,
      markNotificationsRead,
      upsertHospital,
      deleteHospital,
      upsertCustomer,
      updateCustomerDriveLink,
      upsertPackage,
      deletePackage,
      upsertOffer,
      deleteOffer,
      createBooking,
      reviseBooking,
      setBookingPaidStatus,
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
