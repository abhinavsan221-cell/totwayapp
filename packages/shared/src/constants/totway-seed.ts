import type {
  AppSettings,
  Booking,
  Customer,
  DeliveryReminderSchedule,
  EditingTask,
  EditorMember,
  ExpenseCategoryItem,
  Hospital,
  Invoice,
  Offer,
  Payment,
  StaffMember,
  StudioExpense,
  StudioNotification,
  StudioPackage,
  WhatsAppLog,
  WhatsAppTemplate,
} from '../types/index.js';
import { calculateBookingPricing } from '../pricing/calculator.js';
import { evaluateDeliveryReminders } from '../editing/reminderEngine.js';

export const DEFAULT_EXPENSE_CATEGORIES: ExpenseCategoryItem[] = [
  { id: 'staff_salaries', label: 'Staff Salaries', isBuiltIn: true },
  { id: 'studio_rent', label: 'Studio Rent & Utilities', isBuiltIn: true },
  { id: 'props_wraps', label: 'Props, Wraps & Costumes', isBuiltIn: true },
  { id: 'camera_gear', label: 'Camera Gear & Equipment', isBuiltIn: true },
  { id: 'printing_albums', label: 'Printing, Albums & Framing', isBuiltIn: true },
  { id: 'hospital_travel', label: 'Hospital Travel & Fuel', isBuiltIn: true },
  { id: 'software_subs', label: 'Software & Subscriptions', isBuiltIn: true },
  { id: 'marketing_ads', label: 'Marketing & Ads', isBuiltIn: true },
  { id: 'editing_outsource', label: 'Editing & Outsourcing', isBuiltIn: true },
  { id: 'hospital_misc', label: 'Hospital Coordination & Misc', isBuiltIn: true },
];

export const DEFAULT_TOTWAY_SETTINGS: AppSettings = {
  business: {
    name: 'Totway Studios',
    tagline: "Capturing Life's Tiniest Miracles",
    logoLightUrl: './assets/totway-logo-dark.png',
    logoDarkUrl: './assets/totway-logo-light.png',
    logoOriginalUrl: './assets/totway-logo.png',
    phone: '+91 98450 12345',
    email: 'hello@totwaystudios.com',
    address: '2nd Floor, Palm Grove Studio, Indiranagar, Bengaluru, Karnataka 560038',
    website: 'https://totwaystudios.com',
    currencySymbol: '₹',
  },
  pricing: {
    allowCustomBookingOverride: true,
    showOriginalStrikePrice: true,
    defaultIncludedServicesPresets: [
      'Hospital Room Newborn Session',
      '20 High-Resolution Retouched Portraits',
      'Sanitized Organic Wraps & Props',
      'Parents & Sibling Frame Inclusion',
      'Fine-Art Printed Keepsake Album',
      'Express Sneak-Peek Within 48 Hours',
    ],
  },
  gst: {
    enabled: true,
    defaultRate: 18,
    mode: 'exclusive',
    type: 'cgst_sgst',
    gstin: '29AABCT1234F1Z5',
    sacCode: '998386',
    stateName: 'Karnataka',
    stateCode: '29',
  },
  invoice: {
    prefix: 'TOT-2026-',
    nextSequenceNumber: 1007,
    accentColor: '#A87C51',
    showHospitalDetails: true,
    showUpiQr: false,
    footerNote: 'Thank you for trusting Totway Studios with your little one’s earliest memories.',
    termsAndConditions:
      '1. Advance confirms your hospital photoshoot slot.\n2. Balance is payable upon final album/gallery handover.\n3. Rescheduling for hospital discharge timing is complimentary with 4 hours notice.',
  },
  whatsapp: {
    providerMode: 'baileys_bridge',
    manualTriggerOnly: true,
    bridgeUrl: 'http://localhost:8788',
    bridgeSecretConfigured: true,
    metaPhoneNumberId: '',
    metaBusinessAccountId: '',
    metaApiVersion: 'v21.0',
    metaAccessTokenConfigured: false,
  },
  booking: {
    bookingCodePrefix: 'BK',
    nextBookingSequence: 107,
    timeSlots: ['09:30 AM', '11:00 AM', '01:00 PM', '03:00 PM', '05:00 PM'],
    softOverlapWarning: true,
    defaultStatus: 'booked',
  },
  payments: {
    acceptedMethods: ['upi', 'cash', 'bank_transfer', 'card'],
    upiId: 'totwaystudios@okhdfcbank',
    upiPayeeName: 'Totway Studios',
    bankDetails: '',
    paymentInstructions:
      'Payments accepted via UPI, Cash, Bank Transfer, or Card. Kindly share your payment confirmation on WhatsApp.',
  },
  storage: {
    r2ImagesOnlyEnforced: true,
    r2MaxImageSizeMb: 5,
    driveRootFolderUrl: 'https://drive.google.com/drive/folders/totway-customers-archive',
    driveFolderNamingPattern: '{customerName} - {bookingCode}',
    driveApiAutoCreateEnabled: false,
  },
  expenses: {
    customCategories: [],
  },
  security: {
    adminEmail: 'admin@totwaystudios.com',
    adminName: 'Totway Studios Admin',
    adminPassword: 'totway2026',
    recoveryGmail: 'totwaystudios@gmail.com',
    recoveryMobile: '+91 98450 12345',
    recoveryMobileVerified: true,
    recoveryMobileVerifiedAt: '2026-01-05T09:00:00Z',
    otpRelayProvider: 'demo_preview',
    otpRelayEndpointUrl: '',
    otpRelaySenderId: 'TOTWAY',
    sessionTimeoutDays: 14,
    themeMode: 'light',
  },
};

export const DEFAULT_TOTWAY_PACKAGES: StudioPackage[] = [
  {
    id: 'pkg-hospital-mini',
    name: 'Hospital First Moments',
    slug: 'hospital-first-moments',
    description:
      'Gentle 45-minute bedside newborn session at the hospital capturing your baby’s very first 48 hours.',
    originalPricePaise: 750000,
    offerPricePaise: 599900,
    gstRateOverride: null,
    includedServices: [
      '45-min Hospital Room Session',
      '15 Professionally Retouched Photos',
      '2 Sanitized Organic Swaddle Wraps',
      'Baby + Parents Portrait Frames',
      '48-Hour Express Sneak-Peek (3 Photos)',
    ],
    isActive: true,
    sortOrder: 1,
    createdAt: '2026-01-05T09:00:00Z',
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'pkg-newborn-classic',
    name: 'Newborn Essential Classic',
    slug: 'newborn-essential-classic',
    description:
      'Our most-loved newborn session featuring timeless natural lighting, curated props, and family frames.',
    originalPricePaise: 1200000,
    offerPricePaise: 999900,
    gstRateOverride: null,
    includedServices: [
      '90-min Hospital or Home Session',
      '25 Signature Retouched Portraits',
      '3 Handcrafted Knit & Linen Wraps',
      'Parents & Sibling Family Portraits',
      '8x8 Linen Keepsake Photo Book (12 Pages)',
    ],
    isActive: true,
    sortOrder: 2,
    createdAt: '2026-01-05T09:00:00Z',
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'pkg-signature-wrapped',
    name: 'Newborn Signature Wrapped',
    slug: 'newborn-signature-wrapped',
    description:
      'Editorial fine-art newborn portraiture with bespoke props, macro detail shots, and archival print box.',
    originalPricePaise: 1800000,
    offerPricePaise: 1499900,
    gstRateOverride: null,
    includedServices: [
      '2.5-Hour Unhurried Session (Baby-Led)',
      '40 Fine-Art Retouched Portraits',
      '4 Styling Themes + Macro Tiny Details',
      '10x10 Handbound Archival Album (20 Pages)',
      '2 Framed Matte Wall Prints (8x12)',
    ],
    isActive: true,
    sortOrder: 3,
    createdAt: '2026-01-05T09:00:00Z',
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'pkg-royal-deluxe',
    name: 'Totway Royal Heirloom',
    slug: 'totway-royal-heirloom',
    description:
      'Complete heirloom experience with hospital welcome + 14-day studio newborn session and bespoke wall art.',
    originalPricePaise: 2800000,
    offerPricePaise: 2399900,
    gstRateOverride: null,
    includedServices: [
      'Dual Shoot: Hospital Welcome + Studio Portrait',
      '65 Master Retouched Portraits',
      '5 Editorial Setups & Custom Floral Styling',
      '12x12 Luxury Italian Leatherette Album',
      '16x24 Canvas Wall Masterpiece + Highlight Reel',
    ],
    isActive: true,
    sortOrder: 4,
    createdAt: '2026-01-05T09:00:00Z',
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'pkg-milestone-magic',
    name: 'Milestone Magic (3–12M)',
    slug: 'milestone-magic',
    description:
      'Celebrate tummy-time smiles, sitter stages, and first-birthday cake smashes in warm studio light.',
    originalPricePaise: 1100000,
    offerPricePaise: 899900,
    gstRateOverride: null,
    includedServices: [
      '75-min Milestone Studio or Home Shoot',
      '25 Retouched High-Resolution Images',
      '2 Curated Outfits & Wooden Props',
      'Parents Inclusion Frames',
      'Mini 6x6 Accordion Keepsake Book',
    ],
    isActive: true,
    sortOrder: 5,
    createdAt: '2026-01-05T09:00:00Z',
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'pkg-maternity-combo',
    name: 'Bump to Baby Story',
    slug: 'bump-to-baby-story',
    description:
      'Two unforgettable chapters — maternity editorial portraiture paired with hospital newborn photography.',
    originalPricePaise: 2400000,
    offerPricePaise: 1999900,
    gstRateOverride: null,
    includedServices: [
      'Maternity Studio Session (28–34 Weeks)',
      'Hospital Newborn Welcome Session',
      '50 Combined Fine-Art Retouched Portraits',
      '2 Designer Maternity Gowns Included',
      'Storybook Dual-Chapter Printed Album',
    ],
    isActive: true,
    sortOrder: 6,
    createdAt: '2026-01-05T09:00:00Z',
    updatedAt: '2026-01-05T09:00:00Z',
  },
];

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'tpl-booking-confirmation',
    eventKey: 'booking_confirmation',
    title: 'Booking Confirmation',
    description: 'Warm greeting sent after confirming a hospital or studio photoshoot booking.',
    bodyTemplate:
      'Warm congratulations {{customerName}}! 🤍\n\nYour photoshoot with *{{businessName}}* is confirmed.\n\n• Booking ID: *{{bookingCode}}*\n• Package: *{{packageName}}*\n• Hospital / Venue: {{hospitalName}}\n• Date & Time: {{shootDate}} at {{shootTime}}\n• Total Amount: {{finalAmount}}\n• Advance Received: {{advancePaid}}\n• Balance Due: {{balanceDue}}\n\nWe look forward to capturing your little one’s precious moments! ✨',
    attachInvoicePdf: true,
    isActive: true,
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'tpl-invoice-delivery',
    eventKey: 'invoice_delivery',
    title: 'Invoice Delivery',
    description: 'Sends the dynamically generated PDF invoice directly to the client on WhatsApp.',
    bodyTemplate:
      'Hello {{customerName}},\n\nPlease find attached your invoice *{{invoiceNumber}}* from *{{businessName}}* for your *{{packageName}}* session ({{bookingCode}}).\n\n• Final Amount: {{finalAmount}}\n• Paid So Far: {{amountPaid}}\n• Remaining Balance: {{balanceDue}}\n\nUPI ID: {{upiId}}\nThank you for choosing us! 🤍',
    attachInvoicePdf: true,
    isActive: true,
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'tpl-payment-confirmation',
    eventKey: 'payment_confirmation',
    title: 'Payment Confirmation',
    description: 'Acknowledges an advance, partial installment, or final settlement payment.',
    bodyTemplate:
      'Thank you {{customerName}}! ✅\n\nWe have received your payment for Booking *{{bookingCode}}* (Invoice {{invoiceNumber}}).\n\n• Total Paid: {{amountPaid}}\n• Remaining Balance: {{balanceDue}}\n\nAn updated PDF invoice is attached for your records. — *{{businessName}}*',
    attachInvoicePdf: true,
    isActive: true,
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'tpl-shoot-reminder',
    eventKey: 'shoot_reminder',
    title: 'Photoshoot Reminder',
    description: 'Gentle reminder before the scheduled hospital or studio shoot time.',
    bodyTemplate:
      'Hi {{customerName}} 🌿\n\nJust a gentle reminder for your *{{packageName}}* photoshoot with *{{businessName}}*:\n\n• Date: *{{shootDate}}*\n• Time: *{{shootTime}}*\n• Venue: {{hospitalName}}\n\nTip: Feeding baby 20 minutes before we arrive helps capture the calmest sleepy portraits. See you soon!',
    attachInvoicePdf: false,
    isActive: true,
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'tpl-gallery-ready',
    eventKey: 'gallery_ready',
    title: 'Photoshoot Ready / Delivery Notice',
    description:
      'Notifies the client that their retouched photoshoot is ready for delivery or collection (never exposes internal Drive link).',
    bodyTemplate:
      'Exciting news {{customerName}}! ✨\n\nYour retouched *{{packageName}}* portraits for Booking *{{bookingCode}}* are ready from *{{businessName}}*!\n\nPlease reply with your preferred delivery/handover time so we can share your curated keepsakes. 🤍',
    attachInvoicePdf: false,
    isActive: true,
    updatedAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'tpl-payment-reminder',
    eventKey: 'payment_reminder',
    title: 'Pending Payment Reminder',
    description: 'Polite balance reminder with updated invoice PDF and UPI ID.',
    bodyTemplate:
      'Hello {{customerName}},\n\nHope you and baby are doing wonderfully! 🤍\n\nThis is a polite reminder regarding the remaining balance of *{{balanceDue}}* for Booking *{{bookingCode}}* (Invoice {{invoiceNumber}}).\n\n• UPI ID: {{upiId}}\n\nWe have re-attached your invoice for convenience. Thank you! — *{{businessName}}*',
    attachInvoicePdf: true,
    isActive: true,
    updatedAt: '2026-01-05T09:00:00Z',
  },
];

export const DEFAULT_DEMO_OFFERS: Offer[] = [
  {
    id: 'off-welcome1000',
    title: 'Hospital Welcome ₹1,000 Off',
    code: 'WELCOME1000',
    offerType: 'coupon',
    discountType: 'fixed',
    discountValue: 100000, // ₹1,000 in paise
    applicablePackageId: null,
    startsAt: '2026-01-01',
    expiresAt: '2027-03-31',
    maxUses: 100,
    currentUses: 14,
    isActive: true,
    createdAt: '2026-01-10T09:00:00Z',
  },
  {
    id: 'off-winter-fest',
    title: 'Festive Season 10% Off',
    code: 'TOTWAY10',
    offerType: 'seasonal',
    discountType: 'percentage',
    discountValue: 10,
    applicablePackageId: null,
    startsAt: '2026-10-01',
    expiresAt: '2027-01-31',
    maxUses: 50,
    currentUses: 8,
    isActive: true,
    createdAt: '2026-10-01T09:00:00Z',
  },
  {
    id: 'off-royal-special',
    title: 'Royal Heirloom ₹2,000 Referral Privilege',
    code: 'HEIRLOOM2K',
    offerType: 'package_specific',
    discountType: 'fixed',
    discountValue: 200000,
    applicablePackageId: 'pkg-royal-deluxe',
    startsAt: '2026-01-01',
    expiresAt: '2027-06-30',
    maxUses: 25,
    currentUses: 3,
    isActive: true,
    createdAt: '2026-02-15T09:00:00Z',
  },
];

export const DEFAULT_DEMO_STAFF: StaffMember[] = [
  {
    id: 'staff-priya',
    name: 'Priya Nair',
    email: 'priya@totwaystudios.com',
    password: 'priya2026',
    isActive: true,
    createdAt: '2026-06-15T09:00:00Z',
  },
  {
    id: 'staff-karthik',
    name: 'Karthik Rao',
    email: 'karthik@totwaystudios.com',
    password: 'karthik2026',
    isActive: true,
    createdAt: '2026-07-01T09:00:00Z',
  },
];

export const DEFAULT_DEMO_EDITORS: EditorMember[] = [
  {
    id: 'editor-arjun',
    name: 'Arjun Verma',
    email: 'arjun@totwaystudios.com',
    password: 'arjun2026',
    isActive: true,
    createdAt: '2026-06-20T09:00:00Z',
  },
  {
    id: 'editor-meera',
    name: 'Meera Krishnan',
    email: 'meera@totwaystudios.com',
    password: 'meera2026',
    isActive: true,
    createdAt: '2026-08-10T09:00:00Z',
  },
];

export interface DemoStoreState {
  settings: AppSettings;
  staff: StaffMember[];
  editors: EditorMember[];
  hospitals: Hospital[];
  customers: Customer[];
  packages: StudioPackage[];
  offers: Offer[];
  bookings: Booking[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: StudioExpense[];
  editingTasks: EditingTask[];
  deliveryReminders: DeliveryReminderSchedule[];
  notifications: StudioNotification[];
  templates: WhatsAppTemplate[];
  whatsappLogs: WhatsAppLog[];
}

function getRelativeDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function makeSeedBooking(params: {
  id: string;
  bookingCode: string;
  invoiceNumber: string;
  customer: Customer;
  hospital: Hospital;
  pkg: StudioPackage;
  offer?: Offer | null;
  customPriceOverridePaise?: number | null;
  shootDate: string;
  shootTime: string;
  roomNumber?: string;
  status: Booking['status'];
  paymentsInput: Array<{
    id: string;
    amountPaise: number;
    method: Payment['paymentMethod'];
    type: Payment['paymentType'];
    referenceNo?: string;
    paidAt: string;
  }>;
  driveFolderUrl?: string;
  notes?: string;
  createdById?: string;
  createdByName?: string;
  assignedToId?: string;
  assignedToName?: string;
  createdAt: string;
}): { booking: Booking; invoice: Invoice; payments: Payment[] } {
  const totalPaid = params.paymentsInput.reduce((sum, p) => sum + p.amountPaise, 0);
  const pricing = calculateBookingPricing({
    originalPricePaise: params.pkg.originalPricePaise,
    packageOfferPricePaise: params.pkg.offerPricePaise,
    customPriceOverridePaise: params.customPriceOverridePaise,
    offer: params.offer,
    gstEnabled: DEFAULT_TOTWAY_SETTINGS.gst.enabled,
    gstRate: params.pkg.gstRateOverride ?? DEFAULT_TOTWAY_SETTINGS.gst.defaultRate,
    gstMode: DEFAULT_TOTWAY_SETTINGS.gst.mode,
    gstType: DEFAULT_TOTWAY_SETTINGS.gst.type,
    amountPaidPaise: totalPaid,
  });

  const booking: Booking = {
    id: params.id,
    bookingCode: params.bookingCode,
    customerId: params.customer.id,
    hospitalId: params.hospital.id,
    packageId: params.pkg.id,
    offerId: params.offer?.id ?? null,
    offerCodeApplied: params.offer?.code,
    shootDate: params.shootDate,
    shootTime: params.shootTime,
    roomNumber: params.roomNumber?.trim() || undefined,
    status: params.status,
    babyName: params.customer.babyName,
    babyPhotoUrl: params.customer.babyPhotoUrl,
    driveFolderUrl: params.driveFolderUrl ?? params.customer.driveFolderUrl,
    originalPricePaise: pricing.originalPricePaise,
    packageOfferPricePaise: pricing.packageOfferPricePaise,
    customPriceOverridePaise: params.customPriceOverridePaise ?? null,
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
    notes: params.notes,
    createdById: params.createdById ?? 'admin',
    createdByName: params.createdByName ?? 'Admin',
    assignedToId: params.assignedToId ?? params.createdById ?? 'admin',
    assignedToName: params.assignedToName ?? params.createdByName ?? 'Admin',
    createdAt: params.createdAt,
    updatedAt: params.createdAt,
  };

  const invoiceId = `inv-${params.id}`;
  const invoice: Invoice = {
    id: invoiceId,
    invoiceNumber: params.invoiceNumber,
    bookingId: booking.id,
    customerId: params.customer.id,
    issuedAt: params.createdAt,
    snapshot: {
      businessName: DEFAULT_TOTWAY_SETTINGS.business.name,
      businessTagline: DEFAULT_TOTWAY_SETTINGS.business.tagline,
      businessLogoUrl: DEFAULT_TOTWAY_SETTINGS.business.logoLightUrl,
      businessAddress: DEFAULT_TOTWAY_SETTINGS.business.address,
      businessPhone: DEFAULT_TOTWAY_SETTINGS.business.phone,
      businessEmail: DEFAULT_TOTWAY_SETTINGS.business.email,
      businessWebsite: DEFAULT_TOTWAY_SETTINGS.business.website,
      gstin: DEFAULT_TOTWAY_SETTINGS.gst.gstin,
      sacCode: DEFAULT_TOTWAY_SETTINGS.gst.sacCode,
      stateName: DEFAULT_TOTWAY_SETTINGS.gst.stateName,
      stateCode: DEFAULT_TOTWAY_SETTINGS.gst.stateCode,
      customerName: params.customer.name,
      customerPhone: params.customer.whatsappNumber,
      customerEmail: params.customer.email,
      babyName: params.customer.babyName,
      showHospitalOnInvoice: DEFAULT_TOTWAY_SETTINGS.invoice.showHospitalDetails,
      hospitalName: params.hospital.name,
      hospitalAddress: `${params.hospital.address}, ${params.hospital.areaCity}`,
      roomNumber: booking.roomNumber,
      bookingCode: booking.bookingCode,
      shootDate: booking.shootDate,
      shootTime: booking.shootTime,
      packageName: params.pkg.name,
      packageDescription: params.pkg.description,
      includedServices: [...params.pkg.includedServices],
      originalPricePaise: booking.originalPricePaise,
      packageOfferPricePaise: booking.packageOfferPricePaise,
      customPriceOverridePaise: booking.customPriceOverridePaise,
      offerLabel: params.offer?.title,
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
      paymentInstructions: DEFAULT_TOTWAY_SETTINGS.payments.paymentInstructions,
      upiId: DEFAULT_TOTWAY_SETTINGS.payments.upiId,
      upiPayeeName: DEFAULT_TOTWAY_SETTINGS.payments.upiPayeeName,
      showUpiQr: DEFAULT_TOTWAY_SETTINGS.invoice.showUpiQr,
      bankDetails: DEFAULT_TOTWAY_SETTINGS.payments.bankDetails,
      invoiceFooter: DEFAULT_TOTWAY_SETTINGS.invoice.footerNote,
      termsAndConditions: DEFAULT_TOTWAY_SETTINGS.invoice.termsAndConditions,
      accentColor: DEFAULT_TOTWAY_SETTINGS.invoice.accentColor,
    },
    finalAmountPaise: booking.finalAmountPaise,
    amountPaidPaise: booking.amountPaidPaise,
    balanceDuePaise: booking.balanceDuePaise,
    status: booking.paymentStatus,
    createdAt: params.createdAt,
    updatedAt: params.createdAt,
  };

  const payments: Payment[] = params.paymentsInput.map((p) => ({
    id: p.id,
    bookingId: booking.id,
    invoiceId: invoice.id,
    customerId: params.customer.id,
    amountPaise: p.amountPaise,
    paymentMethod: p.method,
    referenceNo: p.referenceNo,
    paymentType: p.type,
    paidAt: p.paidAt,
    createdAt: p.paidAt,
  }));

  return { booking, invoice, payments };
}

export function createCleanTotwayState(): DemoStoreState {
  return {
    settings: structuredClone(DEFAULT_TOTWAY_SETTINGS),
    staff: [],
    editors: [],
    hospitals: [],
    customers: [],
    packages: structuredClone(DEFAULT_TOTWAY_PACKAGES),
    offers: structuredClone(DEFAULT_DEMO_OFFERS),
    bookings: [],
    invoices: [],
    payments: [],
    expenses: [],
    editingTasks: [],
    deliveryReminders: [],
    notifications: [],
    templates: structuredClone(DEFAULT_WHATSAPP_TEMPLATES),
    whatsappLogs: [],
  };
}

export function createDemoTotwayState(): DemoStoreState {
  const staff = structuredClone(DEFAULT_DEMO_STAFF);
  const editors = structuredClone(DEFAULT_DEMO_EDITORS);
  const priya = staff[0]!;
  const karthik = staff[1]!;
  const arjun = editors[0]!;

  const hospitals: Hospital[] = [
    {
      id: 'hosp-cloudnine-oldairport',
      name: 'Cloudnine Hospital — Old Airport Road',
      address: '115, HAL Old Airport Rd, Kodihalli',
      areaCity: 'Bengaluru',
      contactPerson: 'Sr. Nurse Meera (Maternity Wing 3F)',
      contactPhone: '+91 80 6799 9999',
      notes: 'Natural daylight best in East Wing rooms between 9:30 AM and 12:30 PM.',
      isActive: true,
      createdById: 'admin',
      createdByName: 'Admin',
      createdAt: '2026-07-01T08:00:00Z',
    },
    {
      id: 'hosp-motherhood-indiranagar',
      name: 'Motherhood Hospital — Indiranagar',
      address: '324, Chinmaya Mission Hospital Rd, Stage 1',
      areaCity: 'Bengaluru',
      contactPerson: 'Front Desk — Priya',
      contactPhone: '+91 80 6723 8900',
      notes: 'Carry visitor pass ID at Level 2 Maternity Reception.',
      isActive: true,
      createdById: 'admin',
      createdByName: 'Admin',
      createdAt: '2026-07-10T08:00:00Z',
    },
    {
      id: 'hosp-rainbow-marathahalli',
      name: 'Rainbow Children’s Hospital — Marathahalli',
      address: 'Doddanekundi, Outer Ring Road',
      areaCity: 'Bengaluru',
      contactPerson: 'Duty Coordinator — Kavitha',
      contactPhone: '+91 80 4241 2345',
      notes: 'Parking available at Basement B2 near Maternity Elevator.',
      isActive: true,
      createdById: priya.id,
      createdByName: priya.name,
      createdAt: '2026-08-05T08:00:00Z',
    },
    {
      id: 'hosp-manipal-whitefield',
      name: 'Manipal Hospital — Whitefield',
      address: '143, 212-2015, EPIP Industrial Area',
      areaCity: 'Bengaluru',
      contactPerson: 'Suite Floor Desk',
      contactPhone: '+91 80 6691 4000',
      notes: 'Premium delivery suites have wide window ledges ideal for wrapped poses.',
      isActive: true,
      createdById: karthik.id,
      createdByName: karthik.name,
      createdAt: '2026-09-12T08:00:00Z',
    },
  ];

  const customers: Customer[] = [
    {
      id: 'cust-rahul',
      name: 'Rahul & Sneha Menon',
      whatsappNumber: '+91 98451 22310',
      email: 'rahul.menon@example.com',
      babyName: 'Baby Aarav',
      primaryHospitalId: 'hosp-cloudnine-oldairport',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_Rahul_BK101_Complete',
      notes: 'Requested warm cream wraps and parent-hands macro shot.',
      createdAt: '2026-12-22T10:15:00Z',
      updatedAt: '2026-12-22T10:15:00Z',
    },
    {
      id: 'cust-anjali',
      name: 'Anjali & Karthik Nair',
      whatsappNumber: '+91 99002 44189',
      email: 'anjali.nair@example.com',
      babyName: 'Baby Myra',
      primaryHospitalId: 'hosp-motherhood-indiranagar',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_Anjali_BK102_Complete',
      notes: 'Room 408 — prefer pastel peach blanket + grandmother portrait.',
      createdAt: '2026-12-20T14:30:00Z',
      updatedAt: '2026-12-20T14:30:00Z',
    },
    {
      id: 'cust-arun',
      name: 'Arun & Divya Krishnan',
      whatsappNumber: '+91 97410 88214',
      email: 'arun.k@example.com',
      babyName: 'Baby Vihaan',
      primaryHospitalId: 'hosp-rainbow-marathahalli',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_Arun_BK103_Complete',
      notes: 'Returning client from maternity session.',
      createdAt: '2026-11-18T11:00:00Z',
      updatedAt: '2026-11-28T16:00:00Z',
    },
    {
      id: 'cust-megha',
      name: 'Megha & Rohan Kulkarni',
      whatsappNumber: '+91 98860 33109',
      email: 'megha.kulkarni@example.com',
      babyName: 'Baby Anaya',
      primaryHospitalId: 'hosp-manipal-whitefield',
      driveFolderUrl: '',
      notes: 'Scheduled for tomorrow morning before hospital discharge.',
      createdAt: '2026-12-23T09:00:00Z',
      updatedAt: '2026-12-23T09:00:00Z',
    },
    {
      id: 'cust-vikram',
      name: 'Vikram & Pooja Shetty',
      whatsappNumber: '+91 96112 77045',
      email: 'vikram.shetty@example.com',
      babyName: 'Baby Reyansh',
      primaryHospitalId: 'hosp-cloudnine-oldairport',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_Vikram_BK105_Complete',
      notes: 'Completed Royal Heirloom album handover.',
      createdAt: '2026-10-14T10:00:00Z',
      updatedAt: '2026-10-25T15:00:00Z',
    },
    {
      id: 'cust-nisha',
      name: 'Nisha & Siddharth Rao',
      whatsappNumber: '+91 98455 61908',
      babyName: 'Baby Ira',
      primaryHospitalId: 'hosp-motherhood-indiranagar',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1Totway_Nisha_BK106_Complete',
      notes: 'Negotiated special sibling add-on price.',
      createdAt: '2026-09-12T12:00:00Z',
      updatedAt: '2026-09-22T12:00:00Z',
    },
  ];

  const [pkgMini, pkgClassic, pkgWrapped, pkgRoyal, pkgMilestone, pkgCombo] =
    DEFAULT_TOTWAY_PACKAGES;
  const [offWelcome, offFestive, offRoyal] = DEFAULT_DEMO_OFFERS;

  const built = [
    // Today's booking #1 (Rahul - Classic + Advance ₹3,000 -> Pending Balance)
    makeSeedBooking({
      id: 'bk-101',
      bookingCode: 'BK101',
      invoiceNumber: 'TOT-2026-1001',
      customer: customers[0]!,
      hospital: hospitals[0]!,
      pkg: pkgClassic!,
      offer: offWelcome,
      shootDate: getRelativeDate(0),
      shootTime: '11:00 AM',
      roomNumber: '312',
      status: 'booked',
      paymentsInput: [
        {
          id: 'pay-101-1',
          amountPaise: 300000,
          method: 'upi',
          type: 'advance',
          referenceNo: 'UPI6351908842',
          paidAt: getRelativeDate(-2) + 'T11:30:00Z',
        },
      ],
      notes: 'Room 312 — Natural morning light window side.',
      createdById: priya.id,
      createdByName: priya.name,
      createdAt: getRelativeDate(-2) + 'T10:15:00Z',
    }),
    // Today's booking #2 (Anjali - Signature Wrapped - Shoot Done, Editing, partial payment)
    makeSeedBooking({
      id: 'bk-102',
      bookingCode: 'BK102',
      invoiceNumber: 'TOT-2026-1002',
      customer: customers[1]!,
      hospital: hospitals[1]!,
      pkg: pkgWrapped!,
      offer: offFestive,
      shootDate: getRelativeDate(0),
      shootTime: '03:00 PM',
      roomNumber: '408',
      status: 'shoot_done',
      paymentsInput: [
        {
          id: 'pay-102-1',
          amountPaise: 500000,
          method: 'upi',
          type: 'advance',
          referenceNo: 'UPI6351220911',
          paidAt: getRelativeDate(-4) + 'T14:40:00Z',
        },
        {
          id: 'pay-102-2',
          amountPaise: 500000,
          method: 'cash',
          type: 'installment',
          paidAt: getRelativeDate(0) + 'T09:15:00Z',
        },
      ],
      notes: 'Baby slept peacefully through all 4 wrap changes!',
      assignedToId: karthik.id,
      assignedToName: karthik.name,
      createdAt: getRelativeDate(-4) + 'T14:30:00Z',
    }),
    // Upcoming booking (Megha - Hospital First Moments - Missing Drive Link!)
    makeSeedBooking({
      id: 'bk-104',
      bookingCode: 'BK104',
      invoiceNumber: 'TOT-2026-1004',
      customer: customers[3]!,
      hospital: hospitals[3]!,
      pkg: pkgMini!,
      shootDate: getRelativeDate(2),
      shootTime: '09:30 AM',
      roomNumber: '205',
      status: 'booked',
      paymentsInput: [
        {
          id: 'pay-104-1',
          amountPaise: 200000,
          method: 'upi',
          type: 'advance',
          referenceNo: 'UPI6359981204',
          paidAt: getRelativeDate(-1) + 'T09:20:00Z',
        },
      ],
      driveFolderUrl: '',
      notes: 'Discharge planned at 1:00 PM; arrive promptly at 9:30 AM.',
      createdById: karthik.id,
      createdByName: karthik.name,
      createdAt: getRelativeDate(-1) + 'T09:00:00Z',
    }),
    // Upcoming next week (Rahul repeat Milestone booking!)
    makeSeedBooking({
      id: 'bk-107',
      bookingCode: 'BK107',
      invoiceNumber: 'TOT-2026-1007',
      customer: customers[0]!,
      hospital: hospitals[0]!,
      pkg: pkgMilestone!,
      shootDate: getRelativeDate(6),
      shootTime: '01:00 PM',
      roomNumber: '514',
      status: 'booked',
      paymentsInput: [
        {
          id: 'pay-107-1',
          amountPaise: 250000,
          method: 'bank_transfer',
          type: 'advance',
          referenceNo: 'IMPS99120411',
          paidAt: getRelativeDate(-1) + 'T15:00:00Z',
        },
      ],
      driveFolderUrl: '',
      notes: 'Follow-up homecoming portraits for extended family.',
      createdById: priya.id,
      createdByName: priya.name,
      createdAt: getRelativeDate(0) + 'T09:15:00Z',
    }),
    // Completed last month (Arun - Bump to Baby Combo - Fully Paid)
    makeSeedBooking({
      id: 'bk-103',
      bookingCode: 'BK103',
      invoiceNumber: 'TOT-2026-1003',
      customer: customers[2]!,
      hospital: hospitals[2]!,
      pkg: pkgCombo!,
      shootDate: getRelativeDate(-28),
      shootTime: '11:00 AM',
      status: 'completed',
      paymentsInput: [
        {
          id: 'pay-103-1',
          amountPaise: 1000000,
          method: 'upi',
          type: 'advance',
          referenceNo: 'UPI5981204411',
          paidAt: getRelativeDate(-34) + 'T11:15:00Z',
        },
        {
          id: 'pay-103-2',
          amountPaise: 1359882,
          method: 'bank_transfer',
          type: 'final',
          referenceNo: 'NEFT220984122',
          paidAt: getRelativeDate(-22) + 'T16:45:00Z',
        },
      ],
      notes: 'Album delivered and loved by the family.',
      assignedToId: priya.id,
      assignedToName: priya.name,
      createdAt: getRelativeDate(-34) + 'T11:00:00Z',
    }),
    // Completed 2 months ago (Vikram - Royal Heirloom - Fully Paid)
    makeSeedBooking({
      id: 'bk-105',
      bookingCode: 'BK105',
      invoiceNumber: 'TOT-2026-1005',
      customer: customers[4]!,
      hospital: hospitals[0]!,
      pkg: pkgRoyal!,
      offer: offRoyal,
      shootDate: getRelativeDate(-62),
      shootTime: '01:00 PM',
      status: 'completed',
      paymentsInput: [
        {
          id: 'pay-105-1',
          amountPaise: 1000000,
          method: 'card',
          type: 'advance',
          referenceNo: 'POS881920',
          paidAt: getRelativeDate(-68) + 'T10:15:00Z',
        },
        {
          id: 'pay-105-2',
          amountPaise: 1595882,
          method: 'upi',
          type: 'final',
          referenceNo: 'UPI550192884',
          paidAt: getRelativeDate(-55) + 'T17:10:00Z',
        },
      ],
      notes: 'Hospital + Studio combo completed seamlessly.',
      createdAt: getRelativeDate(-68) + 'T10:00:00Z',
    }),
    // Completed 3 months ago (Nisha - Custom Negotiated Price ₹13,500 - Fully Paid)
    makeSeedBooking({
      id: 'bk-106',
      bookingCode: 'BK106',
      invoiceNumber: 'TOT-2026-1006',
      customer: customers[5]!,
      hospital: hospitals[1]!,
      pkg: pkgWrapped!,
      customPriceOverridePaise: 1350000,
      shootDate: getRelativeDate(-92),
      shootTime: '05:00 PM',
      status: 'completed',
      paymentsInput: [
        {
          id: 'pay-106-1',
          amountPaise: 500000,
          method: 'upi',
          type: 'advance',
          referenceNo: 'UPI510922310',
          paidAt: getRelativeDate(-98) + 'T12:15:00Z',
        },
        {
          id: 'pay-106-2',
          amountPaise: 1093000,
          method: 'upi',
          type: 'final',
          referenceNo: 'UPI512900412',
          paidAt: getRelativeDate(-88) + 'T18:00:00Z',
        },
      ],
      notes: 'Custom negotiated package price without modifying base package.',
      createdAt: getRelativeDate(-98) + 'T12:00:00Z',
    }),
  ];

  const bookings = built.map((b) => b.booking);
  const invoices = built.map((b) => b.invoice);
  const payments = built.flatMap((b) => b.payments);

  const whatsappLogs: WhatsAppLog[] = [
    {
      id: 'walog-1',
      bookingId: 'bk-101',
      customerId: 'cust-rahul',
      eventKey: 'booking_confirmation',
      recipientPhone: '+91 98451 22310',
      messageBody:
        'Warm congratulations Rahul & Sneha Menon! 🤍 Your photoshoot with *Totway Studios* is confirmed (BK101 • Newborn Essential Classic). Invoice TOT-2026-1001 attached.',
      attachedPdf: true,
      invoiceNumber: 'TOT-2026-1001',
      providerMode: 'baileys_bridge',
      status: 'sent',
      providerMessageId: 'BAE5F9128AC1',
      createdById: priya.id,
      createdByName: priya.name,
      sentAt: getRelativeDate(-2) + 'T10:25:00Z',
    },
    {
      id: 'walog-2',
      bookingId: 'bk-102',
      customerId: 'cust-anjali',
      eventKey: 'payment_confirmation',
      recipientPhone: '+91 99002 44189',
      messageBody:
        'Thank you Anjali & Karthik Nair! ✅ We have received your installment payment for Booking BK102 (Invoice TOT-2026-1002). Updated PDF invoice attached.',
      attachedPdf: true,
      invoiceNumber: 'TOT-2026-1002',
      providerMode: 'baileys_bridge',
      status: 'sent',
      providerMessageId: 'BAE5F9981DE4',
      createdById: 'admin',
      createdByName: 'Admin',
      sentAt: getRelativeDate(0) + 'T09:20:00Z',
    },
    {
      id: 'walog-3',
      bookingId: 'bk-104',
      customerId: 'cust-megha',
      eventKey: 'shoot_reminder',
      recipientPhone: '+91 98860 33109',
      messageBody:
        'Hi Megha & Rohan Kulkarni 🌿 Gentle reminder for your Hospital First Moments session at Manipal Hospital — Whitefield at 09:30 AM.',
      attachedPdf: false,
      providerMode: 'baileys_bridge',
      status: 'sent',
      providerMessageId: 'BAE5FA012BB9',
      createdById: karthik.id,
      createdByName: karthik.name,
      sentAt: getRelativeDate(-1) + 'T18:00:00Z',
    },
  ];

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const expenses: StudioExpense[] = [
    {
      id: 'exp-1',
      title: 'Studio Rent — Indiranagar Palm Grove',
      categoryId: 'studio_rent',
      categoryLabel: 'Studio Rent & Utilities',
      amountPaise: 2200000,
      expenseDate: `${currentMonth}-02`,
      paymentMethod: 'bank_transfer',
      status: 'paid',
      isRecurringMonthly: true,
      billingMonth: currentMonth,
      vendorName: 'Palm Grove Properties',
      referenceNo: 'NEFT8821044',
      notes: 'Monthly studio floor rent + maintenance.',
      createdAt: `${currentMonth}-02T10:00:00Z`,
      updatedAt: `${currentMonth}-02T10:00:00Z`,
    },
    {
      id: 'exp-2',
      title: 'Priya Nair — Monthly Salary',
      categoryId: 'staff_salaries',
      categoryLabel: 'Staff Salaries',
      amountPaise: 2500000,
      expenseDate: `${currentMonth}-05`,
      paymentMethod: 'bank_transfer',
      status: 'paid',
      isRecurringMonthly: true,
      staffId: priya.id,
      staffName: priya.name,
      billingMonth: currentMonth,
      referenceNo: 'IMPS9102201',
      notes: 'Base monthly salary + hospital shoot incentive.',
      createdAt: `${currentMonth}-05T11:00:00Z`,
      updatedAt: `${currentMonth}-05T11:00:00Z`,
    },
    {
      id: 'exp-3',
      title: 'Organic Newborn Swaddle Wraps & Cane Baskets',
      categoryId: 'props_wraps',
      categoryLabel: 'Props, Wraps & Costumes',
      amountPaise: 485000,
      expenseDate: getRelativeDate(-6),
      paymentMethod: 'upi',
      status: 'paid',
      isRecurringMonthly: false,
      vendorName: 'Little Loom Props Bengaluru',
      referenceNo: 'UPI641029331',
      notes: '6 sanitized neutral linen wraps + woven Moses basket.',
      createdAt: getRelativeDate(-6) + 'T14:20:00Z',
      updatedAt: getRelativeDate(-6) + 'T14:20:00Z',
    },
    {
      id: 'exp-4',
      title: 'Adobe Creative Cloud & Google One 2TB',
      categoryId: 'software_subs',
      categoryLabel: 'Software & Subscriptions',
      amountPaise: 249900,
      expenseDate: `${currentMonth}-04`,
      paymentMethod: 'card',
      status: 'paid',
      isRecurringMonthly: true,
      billingMonth: currentMonth,
      vendorName: 'Adobe / Google Cloud',
      notes: 'Lightroom, Photoshop & Drive archive plan.',
      createdAt: `${currentMonth}-04T09:15:00Z`,
      updatedAt: `${currentMonth}-04T09:15:00Z`,
    },
    {
      id: 'exp-5',
      title: 'Hospital Shoots Fuel & Parking Allowance',
      categoryId: 'hospital_travel',
      categoryLabel: 'Hospital Travel & Fuel',
      amountPaise: 320000,
      expenseDate: getRelativeDate(-3),
      paymentMethod: 'cash',
      status: 'paid',
      isRecurringMonthly: false,
      notes: 'Cloudnine, Motherhood & Manipal parking + petrol.',
      createdAt: getRelativeDate(-3) + 'T18:30:00Z',
      updatedAt: getRelativeDate(-3) + 'T18:30:00Z',
    },
    {
      id: 'exp-6',
      title: 'Fine-Art Heirloom Albums Batch (3 Families)',
      categoryId: 'printing_albums',
      categoryLabel: 'Printing, Albums & Framing',
      amountPaise: 780000,
      expenseDate: getRelativeDate(-1),
      paymentMethod: 'upi',
      status: 'pending',
      isRecurringMonthly: false,
      vendorName: 'Canvera Fine Prints',
      notes: 'Due on album delivery pickup this Friday.',
      createdAt: getRelativeDate(-1) + 'T16:00:00Z',
      updatedAt: getRelativeDate(-1) + 'T16:00:00Z',
    },
    // Previous Month Recurring & Operating Expenses (Karthik salary intentionally unlogged in current month for 1-tap Repeat Monthly Bills!)
    {
      id: 'exp-7',
      title: 'Studio Rent — Indiranagar Palm Grove',
      categoryId: 'studio_rent',
      categoryLabel: 'Studio Rent & Utilities',
      amountPaise: 2200000,
      expenseDate: `${prevMonth}-02`,
      paymentMethod: 'bank_transfer',
      status: 'paid',
      isRecurringMonthly: true,
      billingMonth: prevMonth,
      vendorName: 'Palm Grove Properties',
      referenceNo: 'NEFT8710011',
      createdAt: `${prevMonth}-02T10:00:00Z`,
      updatedAt: `${prevMonth}-02T10:00:00Z`,
    },
    {
      id: 'exp-8',
      title: 'Priya Nair — Monthly Salary',
      categoryId: 'staff_salaries',
      categoryLabel: 'Staff Salaries',
      amountPaise: 2500000,
      expenseDate: `${prevMonth}-05`,
      paymentMethod: 'bank_transfer',
      status: 'paid',
      isRecurringMonthly: true,
      staffId: priya.id,
      staffName: priya.name,
      billingMonth: prevMonth,
      referenceNo: 'IMPS8901220',
      createdAt: `${prevMonth}-05T11:00:00Z`,
      updatedAt: `${prevMonth}-05T11:00:00Z`,
    },
    {
      id: 'exp-9',
      title: 'Karthik Rao — Monthly Salary',
      categoryId: 'staff_salaries',
      categoryLabel: 'Staff Salaries',
      amountPaise: 2200000,
      expenseDate: `${prevMonth}-05`,
      paymentMethod: 'bank_transfer',
      status: 'paid',
      isRecurringMonthly: true,
      staffId: karthik.id,
      staffName: karthik.name,
      billingMonth: prevMonth,
      referenceNo: 'IMPS8901225',
      notes: 'Monthly photographer salary.',
      createdAt: `${prevMonth}-05T11:10:00Z`,
      updatedAt: `${prevMonth}-05T11:10:00Z`,
    },
    {
      id: 'exp-10',
      title: 'Studio Wi-Fi & Electricity Bill',
      categoryId: 'studio_rent',
      categoryLabel: 'Studio Rent & Utilities',
      amountPaise: 365000,
      expenseDate: `${prevMonth}-12`,
      paymentMethod: 'upi',
      status: 'paid',
      isRecurringMonthly: true,
      billingMonth: prevMonth,
      vendorName: 'BESCOM & ACT Fibernet',
      createdAt: `${prevMonth}-12T12:00:00Z`,
      updatedAt: `${prevMonth}-12T12:00:00Z`,
    },
    {
      id: 'exp-11',
      title: 'Instagram Newborn Reels Promotion',
      categoryId: 'marketing_ads',
      categoryLabel: 'Marketing & Ads',
      amountPaise: 450000,
      expenseDate: `${prevMonth}-18`,
      paymentMethod: 'card',
      status: 'paid',
      isRecurringMonthly: false,
      vendorName: 'Meta Ads India',
      createdAt: `${prevMonth}-18T15:00:00Z`,
      updatedAt: `${prevMonth}-18T15:00:00Z`,
    },
  ];

  const settings = structuredClone(DEFAULT_TOTWAY_SETTINGS);
  settings.invoice.nextSequenceNumber = 1008;
  settings.booking.nextBookingSequence = 108;

  // Automatically generate 1:1 Editing Tasks & 3-Day Delivery Reminders for all demo invoices
  let seedSeq = 1;
  const seedIdFactory = (prefix: string) => `${prefix}-seed-${seedSeq++}`;
  const evaluated = evaluateDeliveryReminders({
    invoices,
    bookings,
    customers,
    editingTasks: [],
    deliveryReminders: [],
    notifications: [],
    defaultEditor: { id: arjun.id, name: arjun.name },
    nowISO: new Date().toISOString(),
    idFactory: seedIdFactory,
  });

  // Set BK101 (2 days old) to in_progress to showcase active editing work
  const seededTasks = evaluated.editingTasks.map((t) =>
    t.bookingId === 'bk-101' && t.status === 'pending'
      ? { ...t, status: 'in_progress' as const }
      : t
  );

  return {
    settings,
    staff,
    editors,
    hospitals,
    customers,
    packages: structuredClone(DEFAULT_TOTWAY_PACKAGES),
    offers: structuredClone(DEFAULT_DEMO_OFFERS),
    bookings,
    invoices,
    payments,
    expenses,
    editingTasks: seededTasks,
    deliveryReminders: evaluated.deliveryReminders,
    notifications: evaluated.notifications,
    templates: structuredClone(DEFAULT_WHATSAPP_TEMPLATES),
    whatsappLogs,
  };
}
