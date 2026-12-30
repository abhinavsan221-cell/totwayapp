export type BookingStatus =
  | 'booked'
  | 'shoot_done'
  | 'editing'
  | 'delivered'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export type PaymentMethod = 'upi' | 'cash' | 'bank_transfer' | 'card';

export type PaymentType = 'advance' | 'installment' | 'final';

export type GstMode = 'exclusive' | 'inclusive';

export type GstType = 'cgst_sgst' | 'igst';

export type OfferType = 'coupon' | 'seasonal' | 'package_specific' | 'general';

export type DiscountType = 'fixed' | 'percentage';

export type WhatsAppProviderMode =
  | 'baileys_bridge'
  | 'meta_cloud_api'
  | 'wa_me_fallback';

export type WhatsAppEventKey =
  | 'booking_confirmation'
  | 'invoice_delivery'
  | 'payment_confirmation'
  | 'shoot_reminder'
  | 'gallery_ready'
  | 'payment_reminder';

export type UserRole = 'admin' | 'staff' | 'editor';

export type EditingTaskStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'delivered'
  | 'overdue';

export type ReminderStage = 'day_0' | 'day_1' | 'day_2' | 'day_3' | 'overdue';

export type NotificationRecipientRole = 'editor' | 'admin';

export type OtpRelayProvider = 'demo_preview' | 'msg91_sms' | 'twilio_sms' | 'firebase_auth';

export interface AdminOtpChallenge {
  id: string;
  purpose: 'account_recovery' | 'verify_mobile';
  gmail: string;
  mobileNumber: string;
  code: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: string;
  resendAvailableAt: string;
  verifiedAt?: string;
  consumedAt?: string;
  createdAt: string;
}

export type ExpenseStatus = 'paid' | 'pending';

export interface ExpenseCategoryItem {
  id: string;
  label: string;
  isBuiltIn: boolean;
}

export interface StudioExpense {
  id: string;
  title: string;
  categoryId: string;
  categoryLabel: string;
  amountPaise: number;
  expenseDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  status: ExpenseStatus;
  isRecurringMonthly: boolean;
  /** Optional link to a staff member (primarily for Staff Salaries) */
  staffId?: string;
  staffName?: string;
  /** Optional YYYY-MM tag for salaries or monthly bills */
  billingMonth?: string;
  vendorName?: string;
  referenceNo?: string;
  receiptPhotoUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  staffId?: string;
  editorId?: string;
  lastLoginAt: string;
}

export type SessionUser = AdminUser;

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  /** Plain text in local frontend demo only; Phase 3 backend uses PBKDF2-SHA256 hashing. */
  password: string;
  isActive: boolean;
  createdAt: string;
}

export interface EditorMember {
  id: string;
  name: string;
  email: string;
  /** Plain text in local frontend demo only; Phase 3 backend uses PBKDF2-SHA256 hashing. */
  password: string;
  isActive: boolean;
  createdAt: string;
}

export interface EditingTask {
  id: string;
  /** Unique 1:1 link to invoice — guarantees every invoice creates exactly one editing task. */
  invoiceId: string;
  bookingId: string;
  customerId: string;
  invoiceNumber: string;
  invoiceCreatedAt: string;
  customerName: string;
  customerPhone: string;
  packageName: string;
  shootDate: string; // YYYY-MM-DD
  shootTime: string;
  roomNumber?: string;
  /** Customer's Google Drive folder link (source shoot photos). */
  driveFolderUrl?: string;
  /** Optional completed/edited Drive folder link uploaded by Editor. */
  editedDriveFolderUrl?: string;
  editedPhotosNote?: string;
  editedPhotosUploadedAt?: string;
  /** Expected 3-day delivery deadline date (YYYY-MM-DD). */
  deliveryDeadline: string;
  status: EditingTaskStatus;
  assignedEditorId?: string;
  assignedEditorName?: string;
  completedAt?: string;
  deliveredAt?: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryReminderSchedule {
  id: string;
  taskId: string;
  invoiceId: string;
  bookingId: string;
  invoiceCreatedAt: string;
  deliveryDeadline: string; // YYYY-MM-DD
  firedStages: ReminderStage[];
  stopped: boolean;
  stoppedAt?: string;
  stopReason?: 'delivered' | 'cancelled';
  lastEvaluatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudioNotification {
  id: string;
  /** Unique idempotency key `${invoiceId}:${stage}:${recipientRole}` preventing duplicates. */
  dedupeKey: string;
  taskId: string;
  invoiceId: string;
  bookingId: string;
  invoiceNumber: string;
  customerName: string;
  stage: ReminderStage;
  recipientRole: NotificationRecipientRole;
  title: string;
  message: string;
  deliveryDeadline: string;
  isRead: boolean;
  createdAt: string;
}

export interface Hospital {
  id: string;
  name: string;
  address: string;
  areaCity: string;
  contactPerson?: string;
  contactPhone?: string;
  notes?: string;
  isActive: boolean;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  whatsappNumber: string;
  alternatePhone?: string;
  email?: string;
  babyName?: string;
  babyPhotoUrl?: string;
  primaryHospitalId?: string;
  /** STRICTLY INTERNAL ADMIN-ONLY. Never rendered on PDFs or WhatsApp messages. */
  driveFolderUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudioPackage {
  id: string;
  name: string;
  slug: string;
  description: string;
  originalPricePaise: number;
  offerPricePaise: number;
  gstRateOverride?: number | null;
  includedServices: string[];
  imageUrl?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Offer {
  id: string;
  title: string;
  code?: string;
  offerType: OfferType;
  discountType: DiscountType;
  /** Paise when discountType === 'fixed'; whole/decimal percentage (0-100) when 'percentage' */
  discountValue: number;
  applicablePackageId?: string | null;
  startsAt?: string;
  expiresAt?: string;
  maxUses?: number | null;
  currentUses: number;
  isActive: boolean;
  createdAt: string;
}

export interface Booking {
  id: string;
  bookingCode: string;
  customerId: string;
  hospitalId: string;
  packageId: string;
  offerId?: string | null;
  offerCodeApplied?: string;
  shootDate: string; // YYYY-MM-DD
  shootTime: string; // e.g. "10:00 AM"
  /** Optional hospital room / ward / suite number (e.g. "312" or "Suite 4B"). */
  roomNumber?: string;
  status: BookingStatus;
  babyName?: string;
  babyPhotoUrl?: string;
  /** STRICTLY INTERNAL ADMIN-ONLY. Never exposed to client, PDF, or WhatsApp. */
  driveFolderUrl?: string;
  originalPricePaise: number;
  packageOfferPricePaise: number;
  customPriceOverridePaise?: number | null;
  discountAmountPaise: number;
  taxableAmountPaise: number;
  gstEnabled: boolean;
  gstMode: GstMode;
  gstType: GstType;
  gstRate: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  finalAmountPaise: number;
  amountPaidPaise: number;
  balanceDuePaise: number;
  paymentStatus: PaymentStatus;
  notes?: string;
  createdById: string;
  createdByName: string;
  /** Photographer/staff assigned to handle this shoot (defaults to creator; Admin can reassign). */
  assignedToId?: string;
  assignedToName?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Immutable client-safe invoice snapshot saved in D1 (no PDF stored in R2).
 * Notice: driveFolderUrl is intentionally absent from this type by design.
 */
export interface InvoiceSnapshot {
  businessName: string;
  businessTagline?: string;
  businessLogoUrl?: string;
  businessAddress: string;
  businessPhone: string;
  businessEmail?: string;
  businessWebsite?: string;
  gstin?: string;
  sacCode?: string;
  stateName?: string;
  stateCode?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  babyName?: string;
  showHospitalOnInvoice: boolean;
  hospitalName: string;
  hospitalAddress: string;
  /** Optional room / ward number printed next to hospital when entered. */
  roomNumber?: string;
  bookingCode: string;
  shootDate: string;
  shootTime: string;
  packageName: string;
  packageDescription: string;
  includedServices: string[];
  originalPricePaise: number;
  packageOfferPricePaise: number;
  customPriceOverridePaise?: number | null;
  offerLabel?: string;
  discountAmountPaise: number;
  taxableAmountPaise: number;
  gstEnabled: boolean;
  gstMode: GstMode;
  gstType: GstType;
  gstRate: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  finalAmountPaise: number;
  paymentInstructions: string;
  upiId?: string;
  upiPayeeName?: string;
  showUpiQr: boolean;
  bankDetails?: string;
  invoiceFooter: string;
  termsAndConditions: string;
  accentColor: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  bookingId: string;
  customerId: string;
  issuedAt: string;
  snapshot: InvoiceSnapshot;
  finalAmountPaise: number;
  amountPaidPaise: number;
  balanceDuePaise: number;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  bookingId: string;
  invoiceId: string;
  customerId: string;
  amountPaise: number;
  paymentMethod: PaymentMethod;
  referenceNo?: string;
  paymentType: PaymentType;
  paidAt: string;
  notes?: string;
  collectedById?: string;
  collectedByName?: string;
  createdAt: string;
}

export interface WhatsAppTemplate {
  id: string;
  eventKey: WhatsAppEventKey;
  title: string;
  description: string;
  bodyTemplate: string;
  attachInvoicePdf: boolean;
  isActive: boolean;
  updatedAt: string;
}

export interface WhatsAppLog {
  id: string;
  bookingId?: string;
  customerId: string;
  eventKey: WhatsAppEventKey;
  recipientPhone: string;
  messageBody: string;
  attachedPdf: boolean;
  invoiceNumber?: string;
  providerMode: WhatsAppProviderMode;
  status: 'sent' | 'opened_wa_me' | 'failed';
  providerMessageId?: string;
  errorMessage?: string;
  createdById: string;
  createdByName: string;
  sentAt: string;
}

export interface WhatsAppBridgeStatus {
  state: 'connected' | 'qr_ready' | 'connecting' | 'disconnected';
  connectedPhone?: string;
  pushName?: string;
  qrDataUrl?: string;
  lastCheckedAt: string;
}

export interface AppSettings {
  business: {
    name: string;
    tagline: string;
    logoLightUrl: string;
    logoDarkUrl: string;
    logoOriginalUrl: string;
    phone: string;
    email: string;
    address: string;
    website: string;
    currencySymbol: string;
  };
  pricing: {
    allowCustomBookingOverride: boolean;
    showOriginalStrikePrice: boolean;
    defaultIncludedServicesPresets: string[];
  };
  gst: {
    enabled: boolean;
    defaultRate: number;
    mode: GstMode;
    type: GstType;
    gstin: string;
    sacCode: string;
    stateName: string;
    stateCode: string;
  };
  invoice: {
    prefix: string;
    nextSequenceNumber: number;
    accentColor: string;
    showHospitalDetails: boolean;
    showUpiQr: boolean;
    footerNote: string;
    termsAndConditions: string;
  };
  whatsapp: {
    providerMode: WhatsAppProviderMode;
    manualTriggerOnly: true;
    bridgeUrl: string;
    bridgeSecretConfigured: boolean;
    metaPhoneNumberId: string;
    metaBusinessAccountId: string;
    metaApiVersion: string;
    metaAccessTokenConfigured: boolean;
  };
  booking: {
    bookingCodePrefix: string;
    nextBookingSequence: number;
    timeSlots: string[];
    softOverlapWarning: boolean;
    defaultStatus: BookingStatus;
  };
  payments: {
    acceptedMethods: PaymentMethod[];
    upiId: string;
    upiPayeeName: string;
    bankDetails: string;
    paymentInstructions: string;
  };
  storage: {
    r2ImagesOnlyEnforced: true;
    r2MaxImageSizeMb: number;
    driveRootFolderUrl: string;
    driveFolderNamingPattern: string;
    driveApiAutoCreateEnabled: boolean;
  };
  expenses: {
    customCategories: ExpenseCategoryItem[];
  };
  security: {
    adminEmail: string;
    adminName: string;
    /** Persisted admin password (demo localStorage only; Phase 3 uses PBKDF2-SHA256 in D1). */
    adminPassword: string;
    /** Linked Gmail account for Admin identity & recovery relay */
    recoveryGmail: string;
    /** Linked mobile number for OTP account recovery */
    recoveryMobile: string;
    recoveryMobileVerified: boolean;
    recoveryMobileVerifiedAt?: string;
    /** Live SMS / OTP relay provider config (defaults to demo_preview in frontend demo) */
    otpRelayProvider: OtpRelayProvider;
    otpRelayEndpointUrl?: string;
    otpRelaySenderId?: string;
    sessionTimeoutDays: number;
    themeMode: 'light' | 'dark' | 'system';
  };
}
