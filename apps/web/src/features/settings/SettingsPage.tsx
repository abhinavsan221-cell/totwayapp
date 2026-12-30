import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileText,
  FolderOpen,
  KeyRound,
  Mail,
  MessageCircle,
  Moon,
  Palette,
  Percent,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  assertNoDriveLinkLeak,
  calculateBookingPricing,
  DEFAULT_TOTWAY_SETTINGS,
  formatINR,
  type AdminOtpChallenge,
  type GstMode,
  type GstType,
  type OtpRelayProvider,
  type PaymentMethod,
  type StaffMember,
  type WhatsAppEventKey,
  type WhatsAppProviderMode,
  type WhatsAppTemplate,
} from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { computeStaffActivity } from '../../store/studioLogic';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Switch,
  Textarea,
} from '../../components/ui/Primitives';
import { BabyPhotoUploader } from '../../components/shared/BabyPhotoUploader';
import { PAYMENT_METHOD_LABELS } from '../../utils/formatters';

export interface SettingsPageProps {
  onReplayIntro?: () => void;
}

type SettingsTabId =
  | 'business'
  | 'pricing_gst'
  | 'invoice'
  | 'whatsapp'
  | 'booking_payments'
  | 'staff'
  | 'account';

const SETTINGS_TABS: Array<{
  id: SettingsTabId;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'business',
    label: 'Business & Logo',
    shortLabel: 'Business',
    icon: <Building className="w-4 h-4" />,
  },
  {
    id: 'pricing_gst',
    label: 'Pricing & GST',
    shortLabel: 'Pricing & GST',
    icon: <Percent className="w-4 h-4" />,
  },
  {
    id: 'invoice',
    label: 'Invoice',
    shortLabel: 'Invoice',
    icon: <FileText className="w-4 h-4" />,
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp & Templates',
    shortLabel: 'WhatsApp',
    icon: <MessageCircle className="w-4 h-4" />,
  },
  {
    id: 'booking_payments',
    label: 'Booking & Payments',
    shortLabel: 'Booking',
    icon: <CalendarClock className="w-4 h-4" />,
  },
  {
    id: 'account',
    label: 'Account & Appearance',
    shortLabel: 'Account',
    icon: <User className="w-4 h-4" />,
  },
];

const INVOICE_ACCENT_SWATCHES = [
  { name: 'Caramel', hex: '#A87C51' },
  { name: 'Bronze', hex: '#8F6740' },
  { name: 'Espresso', hex: '#190F0A' },
  { name: 'Sage', hex: '#3F5D50' },
  { name: 'Mauve', hex: '#6B4E57' },
  { name: 'Slate', hex: '#1E5F74' },
];

const MESSAGE_TYPE_LABELS: Record<WhatsAppEventKey, string> = {
  booking_confirmation: 'Booking Confirmation',
  invoice_delivery: 'Invoice Delivery',
  payment_confirmation: 'Payment Confirmation',
  shoot_reminder: 'Photoshoot Reminder',
  gallery_ready: 'Photos Ready',
  payment_reminder: 'Payment Reminder',
};

const TEMPLATE_VARIABLES: Array<{ key: string; label: string }> = [
  { key: 'customerName', label: 'Customer Name' },
  { key: 'babyName', label: 'Baby Name' },
  { key: 'bookingCode', label: 'Booking ID' },
  { key: 'packageName', label: 'Package' },
  { key: 'hospitalName', label: 'Hospital' },
  { key: 'shootDate', label: 'Date' },
  { key: 'shootTime', label: 'Time' },
  { key: 'finalAmount', label: 'Total' },
  { key: 'balanceDue', label: 'Balance' },
  { key: 'upiId', label: 'UPI ID' },
];

const ALL_PAYMENT_METHODS: PaymentMethod[] = ['upi', 'cash', 'bank_transfer', 'card'];

export const SettingsPage: React.FC<SettingsPageProps> = ({ onReplayIntro }) => {
  const {
    state,
    theme,
    setTheme,
    setActiveNav,
    updateSettings,
    changeAdminPassword,
    updateAdminRecoveryRelay,
    requestRecoveryMobileVerifyOtp,
    confirmRecoveryMobileVerifyOtp,
    updateTemplate,
    upsertStaff,
    toggleStaffActive,
    resetStaffPassword,
    deleteStaff,
    loadDemoDataset,
    resetToCleanDefaults,
    notify,
  } = useStudio();

  const { settings } = state;
  const [activeTab, setActiveTab] = useState<SettingsTabId>('business');

  // Staff Account Management state
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffActive, setStaffActive] = useState(true);
  const [staffError, setStaffError] = useState('');

  const [resetPwdStaff, setResetPwdStaff] = useState<StaffMember | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState('');
  const [resetPwdError, setResetPwdError] = useState('');
  const [confirmDeleteStaffId, setConfirmDeleteStaffId] = useState<string | null>(null);

  // Time slot input
  const [newSlotInput, setNewSlotInput] = useState('');

  // WhatsApp template editor
  const [selectedTemplateKey, setSelectedTemplateKey] =
    useState<WhatsAppEventKey>('booking_confirmation');
  const [templateDraft, setTemplateDraft] = useState<WhatsAppTemplate | null>(null);
  const templateTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Change password inputs
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState('');

  // Admin Gmail + Mobile OTP Recovery Relay inputs
  const [recoveryGmailDraft, setRecoveryGmailDraft] = useState(
    settings.security.recoveryGmail || ''
  );
  const [recoveryMobileDraft, setRecoveryMobileDraft] = useState(
    settings.security.recoveryMobile || ''
  );
  const [relayProviderDraft, setRelayProviderDraft] = useState<OtpRelayProvider>(
    settings.security.otpRelayProvider || 'demo_preview'
  );
  const [relayEndpointDraft, setRelayEndpointDraft] = useState(
    settings.security.otpRelayEndpointUrl || ''
  );
  const [relaySenderDraft, setRelaySenderDraft] = useState(
    settings.security.otpRelaySenderId || 'TOTWAY'
  );
  const [showRelayAdvanced, setShowRelayAdvanced] = useState(false);
  const [recoveryRelayError, setRecoveryRelayError] = useState('');
  const [verifyOtpChallenge, setVerifyOtpChallenge] = useState<AdminOtpChallenge | null>(null);
  const [verifyOtpInput, setVerifyOtpInput] = useState('');
  const [verifyOtpError, setVerifyOtpError] = useState('');
  const [verifyNowTick, setVerifyNowTick] = useState(() => Date.now());

  useEffect(() => {
    setRecoveryGmailDraft(settings.security.recoveryGmail || '');
    setRecoveryMobileDraft(settings.security.recoveryMobile || '');
    setRelayProviderDraft(settings.security.otpRelayProvider || 'demo_preview');
    setRelayEndpointDraft(settings.security.otpRelayEndpointUrl || '');
    setRelaySenderDraft(settings.security.otpRelaySenderId || 'TOTWAY');
  }, [
    settings.security.recoveryGmail,
    settings.security.recoveryMobile,
    settings.security.otpRelayProvider,
    settings.security.otpRelayEndpointUrl,
    settings.security.otpRelaySenderId,
  ]);

  useEffect(() => {
    if (!verifyOtpChallenge) return;
    setVerifyNowTick(Date.now());
    const id = window.setInterval(() => setVerifyNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [verifyOtpChallenge]);

  const verifyResendSec = verifyOtpChallenge
    ? Math.max(
        0,
        Math.ceil((new Date(verifyOtpChallenge.resendAvailableAt).getTime() - verifyNowTick) / 1000)
      )
    : 0;
  const isSettingsDemoOtpPreview =
    relayProviderDraft === 'demo_preview' || !relayEndpointDraft.trim();

  // Confirm reset
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const found =
      state.templates.find((t) => t.eventKey === selectedTemplateKey) ??
      state.templates[0] ??
      null;
    setTemplateDraft(found ? { ...found } : null);
  }, [selectedTemplateKey, state.templates]);

  // Live ₹10,000 GST preview
  const liveGstExample = useMemo(
    () =>
      calculateBookingPricing({
        originalPricePaise: 1000000,
        packageOfferPricePaise: 1000000,
        gstEnabled: settings.gst.enabled,
        gstRate: settings.gst.defaultRate,
        gstMode: settings.gst.mode,
        gstType: settings.gst.type,
      }),
    [settings.gst.enabled, settings.gst.defaultRate, settings.gst.mode, settings.gst.type]
  );

  const templateDriveCheck = useMemo(() => {
    if (!templateDraft) return { safe: true };
    return assertNoDriveLinkLeak(templateDraft.bodyTemplate, [
      settings.storage.driveRootFolderUrl,
    ]);
  }, [templateDraft, settings.storage.driveRootFolderUrl]);

  const sampleFolderPreview = useMemo(() => {
    const pattern =
      settings.storage.driveFolderNamingPattern.trim() || '{customerName} - {bookingCode}';
    return pattern
      .replace(/\{customerName\}/gi, 'Rahul & Sneha Menon')
      .replace(/\{bookingCode\}/gi, `${settings.booking.bookingCodePrefix}101`)
      .replace(/\{babyName\}/gi, 'Baby Aarav')
      .replace(/\{shootDate\}/gi, '2026-12-24');
  }, [settings.storage.driveFolderNamingPattern, settings.booking.bookingCodePrefix]);

  const handleAddTimeSlot = () => {
    const clean = newSlotInput.trim().toUpperCase();
    if (!clean) return;
    if (settings.booking.timeSlots.includes(clean)) {
      setNewSlotInput('');
      return;
    }
    updateSettings((prev) => ({
      ...prev,
      booking: {
        ...prev.booking,
        timeSlots: [...prev.booking.timeSlots, clean],
      },
    }));
    setNewSlotInput('');
    notify('Time slot added', clean);
  };

  const handleRemoveTimeSlot = (slot: string) => {
    if (settings.booking.timeSlots.length <= 1) {
      notify('Keep at least one time slot', undefined, 'warning');
      return;
    }
    updateSettings((prev) => ({
      ...prev,
      booking: {
        ...prev.booking,
        timeSlots: prev.booking.timeSlots.filter((s) => s !== slot),
      },
    }));
  };

  const handleTogglePaymentMethod = (method: PaymentMethod) => {
    const exists = settings.payments.acceptedMethods.includes(method);
    if (exists && settings.payments.acceptedMethods.length <= 1) {
      notify('Keep at least one payment method enabled', undefined, 'warning');
      return;
    }
    updateSettings((prev) => ({
      ...prev,
      payments: {
        ...prev.payments,
        acceptedMethods: exists
          ? prev.payments.acceptedMethods.filter((m) => m !== method)
          : [...prev.payments.acceptedMethods, method],
      },
    }));
  };

  const handleInsertVariable = (variableKey: string) => {
    if (!templateDraft) return;
    const token = `{{${variableKey}}}`;
    const el = templateTextareaRef.current;
    if (el) {
      const start = el.selectionStart ?? templateDraft.bodyTemplate.length;
      const end = el.selectionEnd ?? templateDraft.bodyTemplate.length;
      const nextBody =
        templateDraft.bodyTemplate.slice(0, start) +
        token +
        templateDraft.bodyTemplate.slice(end);
      setTemplateDraft({ ...templateDraft, bodyTemplate: nextBody });
      window.requestAnimationFrame(() => {
        el.focus();
        const cursor = start + token.length;
        el.setSelectionRange(cursor, cursor);
      });
    } else {
      setTemplateDraft({
        ...templateDraft,
        bodyTemplate: `${templateDraft.bodyTemplate}${token}`,
      });
    }
  };

  const handleSaveTemplate = () => {
    if (!templateDraft || !templateDriveCheck.safe) return;
    updateTemplate(templateDraft);
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (!currentPwd.trim() || !newPwd.trim()) {
      setPwdError('Please enter your current and new password.');
      return;
    }
    if (newPwd.length < 8) {
      setPwdError('New password must be at least 8 characters.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('New passwords do not match.');
      return;
    }
    const res = changeAdminPassword(currentPwd, newPwd);
    if (!res.ok) {
      setPwdError(res.error || 'Could not update password.');
      return;
    }
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
  };

  const handleSaveRecoveryRelay = (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryRelayError('');
    const res = updateAdminRecoveryRelay({
      recoveryGmail: recoveryGmailDraft,
      recoveryMobile: recoveryMobileDraft,
      otpRelayProvider: relayProviderDraft,
      otpRelayEndpointUrl: relayEndpointDraft,
      otpRelaySenderId: relaySenderDraft,
    });
    if (!res.ok) {
      setRecoveryRelayError(res.error || 'Could not save recovery relay.');
      return;
    }
    if (res.mobileChanged) {
      setVerifyOtpChallenge(null);
      setVerifyOtpInput('');
      setVerifyOtpError('');
    }
  };

  const handleStartVerifyMobileOtp = () => {
    setRecoveryRelayError('');
    setVerifyOtpError('');
    const res = requestRecoveryMobileVerifyOtp(recoveryGmailDraft, recoveryMobileDraft);
    if (!res.ok || !res.challenge) {
      setRecoveryRelayError(res.error || 'Enter a valid Gmail and mobile number first.');
      return;
    }
    setVerifyOtpChallenge(res.challenge);
    setVerifyOtpInput('');
    setVerifyNowTick(Date.now());
  };

  const handleConfirmVerifyMobileOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyOtpChallenge) return;
    setVerifyOtpError('');
    const res = confirmRecoveryMobileVerifyOtp(verifyOtpChallenge.id, verifyOtpInput);
    if (!res.ok) {
      setVerifyOtpError(res.error || 'Incorrect OTP. Please try again.');
      return;
    }
    setVerifyOtpChallenge(null);
    setVerifyOtpInput('');
    setVerifyOtpError('');
  };

  return (
    <div className="space-y-6">
      {/* Calm Header */}
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl text-[var(--fg)] tracking-tight leading-tight">
          Settings
        </h1>
        <p className="text-sm text-[var(--fg-muted)] mt-1">
          Update your studio details, GST, invoices, WhatsApp, and schedule.
        </p>
      </div>

      {/* Mobile Horizontal Pill Tabs */}
      <div className="lg:hidden -mx-1 px-1 overflow-x-auto pb-1">
        <div className="flex items-center gap-1.5 w-max">
          {SETTINGS_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                    : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--secondary)]'
                }`}
              >
                {tab.icon}
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Left Rail + Spacious Content Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 sticky top-6">
          <Card className="p-2 space-y-1">
            {SETTINGS_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-[var(--primary)]/12 text-[var(--primary)]'
                      : 'text-[var(--fg-muted)] hover:bg-[var(--secondary)] hover:text-[var(--fg)]'
                  }`}
                >
                  <span className="shrink-0">{tab.icon}</span>
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </Card>
        </aside>

        <div key={`settings-tab-${activeTab}`} className="lg:col-span-9 min-w-0 space-y-6 totway-tab-enter">
          {/* ================ 1. BUSINESS & LOGO ================ */}
          {activeTab === 'business' && (
            <Card className="p-5 sm:p-7 space-y-6">
              <div>
                <h2 className="font-heading text-2xl text-[var(--fg)]">Business &amp; Logo</h2>
                <p className="text-xs text-[var(--fg-muted)] mt-1">
                  Shown on your invoices and WhatsApp messages.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Studio Name" required>
                  <Input
                    value={settings.business.name}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        business: { ...prev.business, name: e.target.value },
                      }))
                    }
                  />
                </Field>
                <Field label="Tagline">
                  <Input
                    value={settings.business.tagline}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        business: { ...prev.business, tagline: e.target.value },
                      }))
                    }
                  />
                </Field>
                <Field label="Phone">
                  <Input
                    value={settings.business.phone}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        business: { ...prev.business, phone: e.target.value },
                      }))
                    }
                  />
                </Field>
                <Field label="Email">
                  <Input
                    type="email"
                    value={settings.business.email}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        business: { ...prev.business, email: e.target.value },
                      }))
                    }
                  />
                </Field>
                <Field label="Website" className="sm:col-span-2">
                  <Input
                    type="url"
                    value={settings.business.website}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        business: { ...prev.business, website: e.target.value },
                      }))
                    }
                  />
                </Field>
                <Field label="Studio Address" className="sm:col-span-2">
                  <Textarea
                    rows={2}
                    value={settings.business.address}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        business: { ...prev.business, address: e.target.value },
                      }))
                    }
                  />
                </Field>
              </div>

              {/* Studio Logo */}
              <div className="pt-6 border-t border-[var(--border-subtle)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--fg)]">Studio Logo</h3>
                    <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                      Appears at the top of your invoices and sidebar.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      updateSettings((prev) => ({
                        ...prev,
                        business: {
                          ...prev.business,
                          logoLightUrl: DEFAULT_TOTWAY_SETTINGS.business.logoLightUrl,
                          logoDarkUrl: DEFAULT_TOTWAY_SETTINGS.business.logoDarkUrl,
                          logoOriginalUrl: DEFAULT_TOTWAY_SETTINGS.business.logoOriginalUrl,
                        },
                      }));
                      notify('Default Totway logo restored');
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore Default
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-white border border-[#E0D9D2] p-4 flex flex-col items-center justify-center gap-2">
                      <img
                        src={settings.business.logoLightUrl || './assets/totway-logo-dark.png'}
                        alt="Light logo preview"
                        className="h-12 w-auto max-w-full object-contain"
                      />
                      <span className="text-[11px] text-[#6D6059]">Invoices &amp; Light</span>
                    </div>
                    <div className="rounded-xl bg-[#1A1511] border border-[#332922] p-4 flex flex-col items-center justify-center gap-2">
                      <img
                        src={settings.business.logoDarkUrl || './assets/totway-logo-light.png'}
                        alt="Dark logo preview"
                        className="h-12 w-auto max-w-full object-contain"
                      />
                      <span className="text-[11px] text-[#B0A39A]">Dark Mode</span>
                    </div>
                  </div>

                  <BabyPhotoUploader
                    value={
                      settings.business.logoLightUrl.startsWith('data:')
                        ? settings.business.logoLightUrl
                        : undefined
                    }
                    onChange={(dataUrl) => {
                      updateSettings((prev) => ({
                        ...prev,
                        business: {
                          ...prev.business,
                          logoLightUrl:
                            dataUrl ?? DEFAULT_TOTWAY_SETTINGS.business.logoLightUrl,
                          logoOriginalUrl:
                            dataUrl ?? DEFAULT_TOTWAY_SETTINGS.business.logoOriginalUrl,
                        },
                      }));
                      notify(dataUrl ? 'Studio logo updated' : 'Studio logo reset');
                    }}
                    label="Upload Studio Logo"
                    helperText="PNG with transparent background works best."
                    compact
                  />
                </div>
              </div>
            </Card>
          )}

          {/* ================ 2. PRICING & GST ================ */}
          {activeTab === 'pricing_gst' && (
            <div className="space-y-6">
              <Card className="p-5 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-heading text-2xl text-[var(--fg)]">Pricing &amp; GST</h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">
                    Choose whether to charge GST on bookings and invoices.
                  </p>
                </div>

                {/* Master Enable GST Switch */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/55 px-4 py-3">
                  <Switch
                    checked={settings.gst.enabled}
                    onChange={(checked) =>
                      updateSettings((prev) => ({
                        ...prev,
                        gst: { ...prev.gst, enabled: checked },
                      }))
                    }
                    label="Enable GST"
                    description={
                      settings.gst.enabled
                        ? 'GST will be calculated and shown on new invoices.'
                        : 'Turned off — invoices will be created cleanly with 0% GST.'
                    }
                  />
                </div>

                {settings.gst.enabled && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="GST Rate (%)">
                        <div className="space-y-2">
                          <Input
                            type="number"
                            min={0}
                            max={28}
                            step={0.5}
                            value={settings.gst.defaultRate}
                            onChange={(e) =>
                              updateSettings((prev) => ({
                                ...prev,
                                gst: {
                                  ...prev.gst,
                                  defaultRate: Math.max(
                                    0,
                                    Math.min(28, Number(e.target.value) || 0)
                                  ),
                                },
                              }))
                            }
                            className="tabular-nums"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {[5, 12, 18].map((rate) => (
                              <button
                                key={rate}
                                type="button"
                                onClick={() =>
                                  updateSettings((prev) => ({
                                    ...prev,
                                    gst: { ...prev.gst, defaultRate: rate },
                                  }))
                                }
                                className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer tabular-nums ${
                                  settings.gst.defaultRate === rate
                                    ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                                    : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--secondary)]'
                                }`}
                              >
                                {rate}%
                              </button>
                            ))}
                          </div>
                        </div>
                      </Field>

                      <Field label="Tax Mode">
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              { value: 'exclusive', title: 'Add GST on top' },
                              { value: 'inclusive', title: 'Included in price' },
                            ] as Array<{ value: GstMode; title: string }>
                          ).map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                updateSettings((prev) => ({
                                  ...prev,
                                  gst: { ...prev.gst, mode: opt.value },
                                }))
                              }
                              className={`px-3 py-3 rounded-xl border text-xs font-medium text-center transition-colors cursor-pointer ${
                                settings.gst.mode === opt.value
                                  ? 'bg-[var(--primary)]/12 border-[var(--primary)] text-[var(--fg)]'
                                  : 'bg-[var(--card)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--secondary)]'
                              }`}
                            >
                              {opt.title}
                            </button>
                          ))}
                        </div>
                      </Field>
                    </div>

                    <Field label="Tax Split">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {(
                          [
                            {
                              value: 'cgst_sgst',
                              title: 'CGST + SGST',
                              sub: 'Same state (split 50 / 50)',
                            },
                            {
                              value: 'igst',
                              title: 'IGST',
                              sub: 'Other states (single tax)',
                            },
                          ] as Array<{ value: GstType; title: string; sub: string }>
                        ).map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              updateSettings((prev) => ({
                                ...prev,
                                gst: { ...prev.gst, type: opt.value },
                              }))
                            }
                            className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              settings.gst.type === opt.value
                                ? 'bg-[var(--primary)]/12 border-[var(--primary)] text-[var(--fg)]'
                                : 'bg-[var(--card)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--secondary)]'
                            }`}
                          >
                            <div className="text-xs font-semibold">{opt.title}</div>
                            <div className="text-[11px] opacity-80 mt-0.5">{opt.sub}</div>
                          </button>
                        ))}
                      </div>
                    </Field>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="GSTIN">
                        <Input
                          value={settings.gst.gstin}
                          onChange={(e) =>
                            updateSettings((prev) => ({
                              ...prev,
                              gst: { ...prev.gst, gstin: e.target.value.toUpperCase() },
                            }))
                          }
                          placeholder="29AABCT1234F1Z5"
                          className="font-mono uppercase"
                        />
                      </Field>
                      <Field label="SAC Code" hint="Photography standard is 998386">
                        <Input
                          value={settings.gst.sacCode}
                          onChange={(e) =>
                            updateSettings((prev) => ({
                              ...prev,
                              gst: { ...prev.gst, sacCode: e.target.value },
                            }))
                          }
                          className="font-mono"
                        />
                      </Field>
                      <Field label="State">
                        <Input
                          value={settings.gst.stateName}
                          onChange={(e) =>
                            updateSettings((prev) => ({
                              ...prev,
                              gst: { ...prev.gst, stateName: e.target.value },
                            }))
                          }
                        />
                      </Field>
                      <Field label="State Code">
                        <Input
                          value={settings.gst.stateCode}
                          onChange={(e) =>
                            updateSettings((prev) => ({
                              ...prev,
                              gst: { ...prev.gst, stateCode: e.target.value },
                            }))
                          }
                          className="font-mono"
                        />
                      </Field>
                    </div>
                  </div>
                )}

                {/* Live ₹10,000 Example */}
                <div className="rounded-2xl bg-[var(--secondary)]/55 border border-[var(--border)] p-4 sm:p-5 space-y-2.5 max-w-md">
                  <div className="text-xs font-semibold text-[var(--fg)]">
                    Example on a ₹10,000 Package
                  </div>
                  <div className="space-y-1.5 text-xs text-[var(--fg-muted)]">
                    <div className="flex items-center justify-between">
                      <span>Base Amount</span>
                      <span className="tabular-nums font-medium text-[var(--fg)]">
                        {formatINR(liveGstExample.taxableAmountPaise)}
                      </span>
                    </div>
                    {liveGstExample.gstEnabled ? (
                      liveGstExample.gstType === 'cgst_sgst' ? (
                        <>
                          <div className="flex items-center justify-between">
                            <span>
                              CGST ({Number((liveGstExample.gstRate / 2).toFixed(2))}%)
                            </span>
                            <span className="tabular-nums text-[var(--fg)]">
                              {formatINR(liveGstExample.cgstPaise)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>
                              SGST ({Number((liveGstExample.gstRate / 2).toFixed(2))}%)
                            </span>
                            <span className="tabular-nums text-[var(--fg)]">
                              {formatINR(liveGstExample.sgstPaise)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center justify-between">
                          <span>IGST ({liveGstExample.gstRate}%)</span>
                          <span className="tabular-nums text-[var(--fg)]">
                            {formatINR(liveGstExample.igstPaise)}
                          </span>
                        </div>
                      )
                    ) : (
                      <div className="flex items-center justify-between">
                        <span>GST</span>
                        <span className="tabular-nums text-[var(--fg)]">₹0</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-[var(--border)] flex items-baseline justify-between text-sm">
                      <span className="font-semibold text-[var(--fg)]">Invoice Total</span>
                      <span className="font-heading text-lg font-bold text-[var(--primary)] tabular-nums">
                        {formatINR(liveGstExample.finalAmountPaise)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Custom Price Per Booking */}
                <div className="pt-5 border-t border-[var(--border-subtle)]">
                  <Switch
                    checked={settings.pricing.allowCustomBookingOverride}
                    onChange={(checked) =>
                      updateSettings((prev) => ({
                        ...prev,
                        pricing: { ...prev.pricing, allowCustomBookingOverride: checked },
                      }))
                    }
                    label="Allow custom price per booking"
                    description="Lets you enter a custom negotiated amount when adding a booking."
                  />
                </div>
              </Card>
            </div>
          )}

          {/* ================ 3. INVOICE ================ */}
          {activeTab === 'invoice' && (
            <Card className="p-5 sm:p-7 space-y-6">
              <div>
                <h2 className="font-heading text-2xl text-[var(--fg)]">Invoice</h2>
                <p className="text-xs text-[var(--fg-muted)] mt-1">
                  Customize numbering, accent color, and notes shown on your PDF invoices.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label="Invoice Prefix"
                  hint={`Next invoice: ${settings.invoice.prefix}${settings.invoice.nextSequenceNumber}`}
                >
                  <Input
                    value={settings.invoice.prefix}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        invoice: { ...prev.invoice, prefix: e.target.value },
                      }))
                    }
                    className="font-mono"
                  />
                </Field>
                <Field label="Next Number">
                  <Input
                    type="number"
                    min={1}
                    value={settings.invoice.nextSequenceNumber}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        invoice: {
                          ...prev.invoice,
                          nextSequenceNumber: Math.max(1, Number(e.target.value) || 1),
                        },
                      }))
                    }
                    className="font-mono tabular-nums"
                  />
                </Field>
              </div>

              <Field label="Accent Color">
                <div className="flex flex-wrap items-center gap-2">
                  {INVOICE_ACCENT_SWATCHES.map((swatch) => {
                    const selected =
                      settings.invoice.accentColor.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() =>
                          updateSettings((prev) => ({
                            ...prev,
                            invoice: { ...prev.invoice, accentColor: swatch.hex },
                          }))
                        }
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[var(--fg)] bg-[var(--secondary)] text-[var(--fg)]'
                            : 'border-[var(--border)] bg-[var(--card)] text-[var(--fg-muted)] hover:bg-[var(--secondary)]'
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-black/15 flex items-center justify-center shrink-0"
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {selected && <Check className="w-2.5 h-2.5 text-white" />}
                        </span>
                        <span>{swatch.name}</span>
                      </button>
                    );
                  })}

                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--border)] bg-[var(--card)] text-[var(--fg)] cursor-pointer">
                    <Palette className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <input
                      type="color"
                      value={settings.invoice.accentColor}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          invoice: { ...prev.invoice, accentColor: e.target.value },
                        }))
                      }
                      className="h-4 w-5 border-0 bg-transparent p-0 cursor-pointer"
                    />
                    <span className="font-mono uppercase">{settings.invoice.accentColor}</span>
                  </label>
                </div>
              </Field>

              <div className="rounded-2xl border border-[var(--border)] px-4 py-3">
                <Switch
                  checked={settings.invoice.showHospitalDetails}
                  onChange={(checked) =>
                    updateSettings((prev) => ({
                      ...prev,
                      invoice: { ...prev.invoice, showHospitalDetails: checked },
                    }))
                  }
                  label="Show Hospital on Invoice"
                  description="Prints the hospital name and address in the photoshoot details section."
                />
              </div>

              <Field label="Footer Note">
                <Input
                  value={settings.invoice.footerNote}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      invoice: { ...prev.invoice, footerNote: e.target.value },
                    }))
                  }
                />
              </Field>

              <Field label="Terms & Conditions">
                <Textarea
                  rows={4}
                  value={settings.invoice.termsAndConditions}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      invoice: { ...prev.invoice, termsAndConditions: e.target.value },
                    }))
                  }
                />
              </Field>
            </Card>
          )}

          {/* ================ 4. WHATSAPP & TEMPLATES ================ */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-6">
              <Card className="p-5 sm:p-7 space-y-5">
                <div>
                  <h2 className="font-heading text-2xl text-[var(--fg)]">
                    WhatsApp Connection
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">
                    Choose how you want to send WhatsApp messages to customers.
                  </p>
                </div>

                {/* Clean 3-Option Connection Selector */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        mode: 'baileys_bridge',
                        title: 'WhatsApp Web (QR Scan)',
                        desc: 'Scan a QR code once to send messages and PDF invoices directly.',
                      },
                      {
                        mode: 'meta_cloud_api',
                        title: 'Official WhatsApp Cloud API',
                        desc: 'Send from your verified WhatsApp Business API account.',
                      },
                      {
                        mode: 'wa_me_fallback',
                        title: 'Open in WhatsApp Link',
                        desc: 'Opens pre-filled messages directly in WhatsApp with no setup.',
                      },
                    ] as Array<{
                      mode: WhatsAppProviderMode;
                      title: string;
                      desc: string;
                    }>
                  ).map((opt) => {
                    const active = settings.whatsapp.providerMode === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => {
                          updateSettings((prev) => ({
                            ...prev,
                            whatsapp: { ...prev.whatsapp, providerMode: opt.mode },
                          }));
                          notify('WhatsApp connection updated', opt.title, 'info');
                        }}
                        className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer space-y-2 ${
                          active
                            ? 'bg-[var(--primary)]/10 border-[var(--primary)]'
                            : 'bg-[var(--card)] border-[var(--border)] hover:bg-[var(--secondary)]/60'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              active ? 'border-[var(--primary)]' : 'border-[var(--border)]'
                            }`}
                          >
                            {active && (
                              <span className="h-2 w-2 rounded-full bg-[var(--primary)]" />
                            )}
                          </span>
                          <span className="text-sm font-semibold text-[var(--fg)]">
                            {opt.title}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Contextual Inputs Only for Selected Connection */}
                {settings.whatsapp.providerMode === 'baileys_bridge' && (
                  <div className="rounded-2xl bg-[var(--secondary)]/55 border border-[var(--border)] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-8">
                      <Field label="WhatsApp Web Server URL">
                        <Input
                          value={settings.whatsapp.bridgeUrl}
                          onChange={(e) =>
                            updateSettings((prev) => ({
                              ...prev,
                              whatsapp: { ...prev.whatsapp, bridgeUrl: e.target.value },
                            }))
                          }
                          placeholder="http://localhost:8788"
                          className="font-mono text-xs"
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-4">
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => setActiveNav('whatsapp')}
                      >
                        <QrCode className="w-4 h-4" />
                        Open QR Scan Page
                      </Button>
                    </div>
                  </div>
                )}

                {settings.whatsapp.providerMode === 'meta_cloud_api' && (
                  <div className="rounded-2xl bg-[var(--secondary)]/55 border border-[var(--border)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Phone Number ID">
                      <Input
                        value={settings.whatsapp.metaPhoneNumberId}
                        onChange={(e) =>
                          updateSettings((prev) => ({
                            ...prev,
                            whatsapp: {
                              ...prev.whatsapp,
                              metaPhoneNumberId: e.target.value,
                            },
                          }))
                        }
                        placeholder="412980345612901"
                        className="font-mono text-xs"
                      />
                    </Field>
                    <Field label="Business Account ID">
                      <Input
                        value={settings.whatsapp.metaBusinessAccountId}
                        onChange={(e) =>
                          updateSettings((prev) => ({
                            ...prev,
                            whatsapp: {
                              ...prev.whatsapp,
                              metaBusinessAccountId: e.target.value,
                            },
                          }))
                        }
                        placeholder="109823451234567"
                        className="font-mono text-xs"
                      />
                    </Field>
                    <Field label="API Version">
                      <Input
                        value={settings.whatsapp.metaApiVersion}
                        onChange={(e) =>
                          updateSettings((prev) => ({
                            ...prev,
                            whatsapp: { ...prev.whatsapp, metaApiVersion: e.target.value },
                          }))
                        }
                        placeholder="v21.0"
                        className="font-mono text-xs"
                      />
                    </Field>
                  </div>
                )}

                {settings.whatsapp.providerMode === 'wa_me_fallback' && (
                  <div className="rounded-xl bg-[var(--secondary)]/55 border border-[var(--border)] px-4 py-3 text-xs text-[var(--fg-muted)]">
                    No setup needed — messages will open pre-filled in WhatsApp whenever you tap
                    Send.
                  </div>
                )}
              </Card>

              {/* 6 Message Templates Editor */}
              <Card className="p-5 sm:p-7 space-y-5">
                <div>
                  <h3 className="font-heading text-xl text-[var(--fg)]">Message Templates</h3>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">
                    Personalize the text pre-filled when sending messages to customers.
                  </p>
                </div>

                {/* Template Selector Pills */}
                <div className="flex flex-wrap gap-2">
                  {state.templates.map((tpl) => {
                    const active = tpl.eventKey === selectedTemplateKey;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplateKey(tpl.eventKey)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
                            : 'bg-[var(--card)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--secondary)]'
                        }`}
                      >
                        {MESSAGE_TYPE_LABELS[tpl.eventKey] ?? tpl.title}
                      </button>
                    );
                  })}
                </div>

                {templateDraft && (
                  <div className="space-y-4 pt-3 border-t border-[var(--border-subtle)]">
                    {/* Clickable Friendly Variable Chips */}
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-[var(--fg-muted)]">
                        Insert details automatically
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {TEMPLATE_VARIABLES.map((v) => (
                          <button
                            key={v.key}
                            type="button"
                            onClick={() => handleInsertVariable(v.key)}
                            className="px-2.5 py-1 rounded-full text-xs bg-[var(--secondary)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors cursor-pointer"
                          >
                            + {v.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <Field label="Message Text">
                      <Textarea
                        ref={templateTextareaRef}
                        rows={7}
                        value={templateDraft.bodyTemplate}
                        onChange={(e) =>
                          setTemplateDraft({
                            ...templateDraft,
                            bodyTemplate: e.target.value,
                          })
                        }
                        className={
                          !templateDriveCheck.safe
                            ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                            : ''
                        }
                      />
                    </Field>

                    {!templateDriveCheck.safe && (
                      <div className="flex items-center gap-2 text-xs text-[var(--danger)]">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>
                          Google Drive links are kept private and cannot be added to customer
                          templates.
                        </span>
                      </div>
                    )}

                    <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/50 px-4 py-2.5">
                      <Switch
                        checked={templateDraft.attachInvoicePdf}
                        onChange={(checked) =>
                          setTemplateDraft({
                            ...templateDraft,
                            attachInvoicePdf: checked,
                          })
                        }
                        label="Attach Invoice PDF"
                        description="Pre-select invoice PDF attachment when using this template."
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button
                        variant="primary"
                        disabled={!templateDriveCheck.safe}
                        onClick={handleSaveTemplate}
                      >
                        <Save className="w-4 h-4" />
                        Save Template
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* ================ 5. BOOKING & PAYMENTS ================ */}
          {activeTab === 'booking_payments' && (
            <div className="space-y-6">
              {/* Booking Settings */}
              <Card className="p-5 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-heading text-2xl text-[var(--fg)]">Booking Schedule</h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">
                    Set booking ID format and daily photoshoot time slots.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field
                    label="Booking Code Prefix"
                    hint={`Next booking: ${settings.booking.bookingCodePrefix}${settings.booking.nextBookingSequence}`}
                  >
                    <Input
                      value={settings.booking.bookingCodePrefix}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          booking: { ...prev.booking, bookingCodePrefix: e.target.value },
                        }))
                      }
                      className="font-mono"
                    />
                  </Field>
                  <Field label="Next Number">
                    <Input
                      type="number"
                      min={1}
                      value={settings.booking.nextBookingSequence}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          booking: {
                            ...prev.booking,
                            nextBookingSequence: Math.max(1, Number(e.target.value) || 1),
                          },
                        }))
                      }
                      className="font-mono tabular-nums"
                    />
                  </Field>
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/50 px-4 py-3">
                  <Switch
                    checked={settings.booking.softOverlapWarning}
                    onChange={(checked) =>
                      updateSettings((prev) => ({
                        ...prev,
                        booking: { ...prev.booking, softOverlapWarning: checked },
                      }))
                    }
                    label="Overlap Warning"
                    description="Show a gentle heads-up when another shoot is already booked at the same time."
                  />
                </div>

                {/* Daily Time Slots */}
                <div className="space-y-3">
                  <div className="text-xs font-medium text-[var(--fg-muted)]">
                    Daily Time Slots
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {settings.booking.timeSlots.map((slot) => (
                      <span
                        key={slot}
                        className="inline-flex items-center gap-2 pl-3.5 pr-2 py-1.5 rounded-full text-xs font-medium bg-[var(--secondary)] text-[var(--fg)] border border-[var(--border)] tabular-nums"
                      >
                        <span>{slot}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTimeSlot(slot)}
                          aria-label={`Remove ${slot}`}
                          className="h-4 w-4 rounded-full flex items-center justify-center text-[var(--fg-subtle)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 max-w-sm pt-1">
                    <Input
                      placeholder="e.g. 09:30 AM"
                      value={newSlotInput}
                      onChange={(e) => setNewSlotInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTimeSlot();
                        }
                      }}
                    />
                    <Button variant="secondary" onClick={handleAddTimeSlot} className="shrink-0">
                      <Plus className="w-4 h-4" />
                      Add Slot
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Payments */}
              <Card className="p-5 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-heading text-2xl text-[var(--fg)]">Payments</h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">
                    Manage accepted payment methods, UPI ID, and short invoice payment note.
                  </p>
                </div>

                <Field label="Accepted Payment Methods">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {ALL_PAYMENT_METHODS.map((method) => {
                      const checked = settings.payments.acceptedMethods.includes(method);
                      return (
                        <label
                          key={method}
                          className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[var(--primary)]/12 border-[var(--primary)] text-[var(--fg)]'
                              : 'bg-[var(--card)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--secondary)]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleTogglePaymentMethod(method)}
                            className="h-4 w-4 accent-[var(--primary)] rounded cursor-pointer"
                          />
                          <span className="text-xs font-medium">
                            {PAYMENT_METHOD_LABELS[method]}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="UPI ID (Optional)">
                    <Input
                      value={settings.payments.upiId}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          payments: { ...prev.payments, upiId: e.target.value },
                        }))
                      }
                      placeholder="totwaystudios@okhdfcbank"
                      className="font-mono"
                    />
                  </Field>
                  <Field label="Payee Name">
                    <Input
                      value={settings.payments.upiPayeeName}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          payments: { ...prev.payments, upiPayeeName: e.target.value },
                        }))
                      }
                    />
                  </Field>
                </div>

                <Field label="Invoice Payment Note">
                  <Textarea
                    rows={2}
                    value={settings.payments.paymentInstructions}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        payments: { ...prev.payments, paymentInstructions: e.target.value },
                      }))
                    }
                  />
                </Field>
              </Card>
            </div>
          )}

          {/* ================ 6. STAFF ACCOUNTS ================ */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              <Card className="p-5 sm:p-7 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-heading text-2xl text-[var(--fg)]">Staff Accounts</h2>
                    <p className="text-xs text-[var(--fg-muted)] mt-1">
                      Staff can add bookings, hospitals &amp; send WhatsApp for their own bookings.
                      They cannot delete entries or access revenue, settings, or other staff&apos;s bookings.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingStaff(null);
                      setStaffName('');
                      setStaffEmail('');
                      setStaffPassword('');
                      setStaffActive(true);
                      setStaffError('');
                      setStaffModalOpen(true);
                    }}
                    className="self-start sm:self-auto shrink-0"
                  >
                    <UserPlus className="w-4 h-4" />
                    Add Staff
                  </Button>
                </div>

                {state.staff.length === 0 ? (
                  <EmptyState
                    icon={<Users className="w-5 h-5" />}
                    title="No staff accounts yet"
                    description="Create a login for your photographers or assistants so they can add bookings and hospitals from their own sign-in."
                    action={
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditingStaff(null);
                          setStaffName('');
                          setStaffEmail('');
                          setStaffPassword('');
                          setStaffActive(true);
                          setStaffError('');
                          setStaffModalOpen(true);
                        }}
                      >
                        <UserPlus className="w-4 h-4" />
                        Add First Staff Member
                      </Button>
                    }
                  />
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border)] overflow-hidden">
                    {state.staff.map((member) => {
                      const activity = computeStaffActivity(state, member.id);
                      const isConfirmingRemove = confirmDeleteStaffId === member.id;
                      return (
                        <div
                          key={member.id}
                          className={`p-4 sm:p-5 flex flex-col gap-3.5 bg-[var(--card)] ${
                            !member.isActive ? 'opacity-70' : ''
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-[var(--fg)]">
                                  {member.name}
                                </span>
                                <Badge tone={member.isActive ? 'success' : 'neutral'}>
                                  {member.isActive ? 'Active' : 'Disabled'}
                                </Badge>
                              </div>
                              <div className="text-xs text-[var(--fg-muted)] truncate">
                                {member.email}
                              </div>
                              <div className="text-[11px] text-[var(--fg-subtle)] tabular-nums">
                                {activity.bookingsCount} booking{activity.bookingsCount === 1 ? '' : 's'} ·{' '}
                                {activity.hospitalsCount} hospital{activity.hospitalsCount === 1 ? '' : 's'} ·{' '}
                                {activity.whatsappSentCount} WhatsApp sent
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <div className="w-auto">
                                <Switch
                                  checked={member.isActive}
                                  onChange={() => toggleStaffActive(member.id)}
                                />
                              </div>

                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditingStaff(member);
                                  setStaffName(member.name);
                                  setStaffEmail(member.email);
                                  setStaffPassword('');
                                  setStaffActive(member.isActive);
                                  setStaffError('');
                                  setStaffModalOpen(true);
                                }}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit
                              </Button>

                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setResetPwdStaff(member);
                                  setResetPwdValue('');
                                  setResetPwdError('');
                                }}
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                Reset Password
                              </Button>

                              {isConfirmingRemove ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    onClick={() => {
                                      deleteStaff(member.id);
                                      setConfirmDeleteStaffId(null);
                                    }}
                                  >
                                    Confirm
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setConfirmDeleteStaffId(null)}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteStaffId(member.id)}
                                  aria-label={`Remove ${member.name}`}
                                  title="Remove staff (keeps past bookings & hospitals)"
                                  className="h-9 w-9 rounded-lg flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* ================ 7. ACCOUNT & APPEARANCE ================ */}
          {activeTab === 'account' && (
            <div className="space-y-6">
              {/* Theme & Intro Animation */}
              <Card className="p-5 sm:p-7 space-y-5">
                <div>
                  <h2 className="font-heading text-2xl text-[var(--fg)]">Appearance</h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">
                    Pick the look you prefer for your studio workspace.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('light');
                      updateSettings((prev) => ({
                        ...prev,
                        security: { ...prev.security, themeMode: 'light' },
                      }));
                    }}
                    className={`flex items-center gap-3 p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                      theme === 'light'
                        ? 'bg-[var(--primary)]/12 border-[var(--primary)] text-[var(--fg)]'
                        : 'bg-[var(--card)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--secondary)]'
                    }`}
                  >
                    <Sun className="w-5 h-5 text-[var(--primary)] shrink-0" />
                    <div>
                      <div className="text-sm font-semibold">Light</div>
                      <div className="text-xs opacity-75">Warm ivory studio look</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTheme('dark');
                      updateSettings((prev) => ({
                        ...prev,
                        security: { ...prev.security, themeMode: 'dark' },
                      }));
                    }}
                    className={`flex items-center gap-3 p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                      theme === 'dark'
                        ? 'bg-[var(--primary)]/12 border-[var(--primary)] text-[var(--fg)]'
                        : 'bg-[var(--card)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--secondary)]'
                    }`}
                  >
                    <Moon className="w-5 h-5 text-[var(--primary)] shrink-0" />
                    <div>
                      <div className="text-sm font-semibold">Warm Dark</div>
                      <div className="text-xs opacity-75">Calm evening editing look</div>
                    </div>
                  </button>
                </div>

                {onReplayIntro && (
                  <div className="pt-2">
                    <Button variant="outline" size="sm" onClick={() => onReplayIntro?.()}>
                      <Play className="w-3.5 h-3.5" />
                      Replay Logo Intro Animation
                    </Button>
                  </div>
                )}
              </Card>

              {/* Admin Profile & Password */}
              <Card className="p-5 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-heading text-2xl text-[var(--fg)]">Admin Account</h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">
                    Manage your name, sign-in email, and password.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Admin Name">
                    <Input
                      value={settings.security.adminName}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          security: { ...prev.security, adminName: e.target.value },
                        }))
                      }
                    />
                  </Field>
                  <Field
                    label="Admin Email"
                    hint="You can sign in with this email or your linked Recovery Gmail."
                  >
                    <Input
                      type="email"
                      value={settings.security.adminEmail}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          security: { ...prev.security, adminEmail: e.target.value },
                        }))
                      }
                    />
                  </Field>
                </div>

                {/* Gmail & Mobile OTP Account Recovery Relay */}
                <form
                  onSubmit={handleSaveRecoveryRelay}
                  className="pt-5 border-t border-[var(--border-subtle)] space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
                      <h3 className="text-sm font-semibold text-[var(--fg)]">
                        Gmail & Mobile OTP Recovery Relay
                      </h3>
                    </div>
                    <Badge tone={settings.security.recoveryMobileVerified ? 'success' : 'warning'}>
                      {settings.security.recoveryMobileVerified
                        ? 'Mobile Verified'
                        : 'Verify Mobile Pending'}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Link your Gmail account and mobile number so you can recover Admin access with
                    a 6-digit Mobile OTP from the Login page.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Recovery Gmail Account" required>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <Input
                          type="email"
                          value={recoveryGmailDraft}
                          onChange={(e) => {
                            setRecoveryGmailDraft(e.target.value);
                            setRecoveryRelayError('');
                          }}
                          placeholder="yourname@gmail.com"
                          className="pl-9"
                        />
                      </div>
                    </Field>
                    <Field label="Recovery Mobile Number" required>
                      <div className="relative">
                        <Smartphone className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <Input
                          type="tel"
                          value={recoveryMobileDraft}
                          onChange={(e) => {
                            setRecoveryMobileDraft(e.target.value);
                            setRecoveryRelayError('');
                          }}
                          placeholder="+91 98450 12345"
                          className="pl-9"
                        />
                      </div>
                    </Field>
                  </div>

                  {recoveryRelayError && (
                    <p className="text-xs text-[var(--danger)]">{recoveryRelayError}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button variant="secondary" size="sm" type="submit">
                      <Save className="w-3.5 h-3.5" />
                      Save Recovery Details
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      type="button"
                      onClick={handleStartVerifyMobileOtp}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      Verify Mobile with OTP
                    </Button>
                  </div>

                  {/* Inline 6-Digit Mobile OTP Verification Box */}
                  {verifyOtpChallenge && (
                    <div className="p-4 rounded-2xl bg-[var(--secondary)]/60 border border-[var(--border)] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--fg)]">
                          Verify {verifyOtpChallenge.mobileNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyOtpChallenge(null);
                            setVerifyOtpInput('');
                            setVerifyOtpError('');
                          }}
                          className="text-xs text-[var(--fg-subtle)] hover:text-[var(--fg)] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>

                      {isSettingsDemoOtpPreview && (
                        <div className="p-3 rounded-xl bg-[var(--primary)]/8 border border-[var(--primary)]/25 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-[var(--fg)]">
                            Demo SMS OTP:{' '}
                            <strong className="font-mono tracking-widest px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)]">
                              {verifyOtpChallenge.code}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyOtpInput(verifyOtpChallenge.code);
                              setVerifyOtpError('');
                            }}
                            className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--card)] border border-[var(--primary)]/30 text-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-fg)] transition-colors cursor-pointer"
                          >
                            Auto-fill
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={verifyOtpInput}
                          onChange={(e) => {
                            setVerifyOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                            setVerifyOtpError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && verifyOtpInput.length === 6) {
                              e.preventDefault();
                              handleConfirmVerifyMobileOtp(e);
                            }
                          }}
                          placeholder="6-digit OTP"
                          className="w-36 text-center font-mono tracking-widest"
                        />
                        <Button
                          size="sm"
                          type="button"
                          disabled={verifyOtpInput.length !== 6}
                          onClick={handleConfirmVerifyMobileOtp}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Confirm OTP
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          type="button"
                          disabled={verifyResendSec > 0}
                          onClick={handleStartVerifyMobileOtp}
                        >
                          {verifyResendSec > 0 ? `Resend in ${verifyResendSec}s` : 'Resend'}
                        </Button>
                      </div>
                      {verifyOtpError && (
                        <p className="text-xs text-[var(--danger)]">{verifyOtpError}</p>
                      )}
                    </div>
                  )}

                  {/* Collapsible Live SMS / OTP Relay Config (Phase 3 ready) */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowRelayAdvanced((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors cursor-pointer"
                    >
                      {showRelayAdvanced ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      Live SMS / OTP Relay Config (Phase 3)
                    </button>

                    {showRelayAdvanced && (
                      <div className="mt-3 p-4 rounded-2xl bg-[var(--secondary)]/45 border border-[var(--border)] space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <Field label="OTP Delivery Provider">
                            <select
                              value={relayProviderDraft}
                              onChange={(e) =>
                                setRelayProviderDraft(e.target.value as OtpRelayProvider)
                              }
                              className="w-full h-10 px-3 rounded-[10px] bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--fg)] focus:outline-none focus:border-[var(--primary)]"
                            >
                              <option value="demo_preview">
                                Demo OTP Preview (In-App Preview)
                              </option>
                              <option value="msg91_sms">MSG91 SMS Gateway (India DLT)</option>
                              <option value="twilio_sms">Twilio SMS / Verify</option>
                              <option value="firebase_auth">Firebase Phone Auth</option>
                            </select>
                          </Field>
                          <Field label="SMS Sender ID" hint="Up to 11 characters (e.g. TOTWAY)">
                            <Input
                              value={relaySenderDraft}
                              onChange={(e) =>
                                setRelaySenderDraft(e.target.value.toUpperCase().slice(0, 11))
                              }
                              placeholder="TOTWAY"
                            />
                          </Field>
                        </div>

                        {relayProviderDraft !== 'demo_preview' && (
                          <Field
                            label="Cloudflare Worker OTP Endpoint URL"
                            hint="API secrets stay on the Worker server, never inside the browser."
                          >
                            <Input
                              type="url"
                              value={relayEndpointDraft}
                              onChange={(e) => setRelayEndpointDraft(e.target.value)}
                              placeholder="https://api.totwaystudios.com/auth/send-otp"
                            />
                          </Field>
                        )}

                        <p className="text-[11px] text-[var(--fg-subtle)]">
                          While no live Worker endpoint is connected, Totway Studios safely shows
                          the Demo SMS Preview so you can test OTP recovery without getting locked
                          out.
                        </p>
                      </div>
                    )}
                  </div>
                </form>

                <form
                  onSubmit={handleChangePassword}
                  className="pt-5 border-t border-[var(--border-subtle)] space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[var(--primary)]" />
                    <h3 className="text-sm font-semibold text-[var(--fg)]">Change Password</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <Field label="Current Password">
                      <Input
                        type="password"
                        value={currentPwd}
                        onChange={(e) => {
                          setCurrentPwd(e.target.value);
                          setPwdError('');
                        }}
                        placeholder="••••••••"
                      />
                    </Field>
                    <Field label="New Password">
                      <Input
                        type="password"
                        value={newPwd}
                        onChange={(e) => {
                          setNewPwd(e.target.value);
                          setPwdError('');
                        }}
                        placeholder="At least 8 characters"
                      />
                    </Field>
                    <Field label="Confirm Password">
                      <Input
                        type="password"
                        value={confirmPwd}
                        onChange={(e) => {
                          setConfirmPwd(e.target.value);
                          setPwdError('');
                        }}
                        placeholder="Repeat new password"
                      />
                    </Field>
                  </div>
                  {pwdError && <p className="text-xs text-[var(--danger)]">{pwdError}</p>}
                  <div>
                    <Button variant="secondary" size="sm" type="submit">
                      Update Password
                    </Button>
                  </div>
                </form>
              </Card>

              {/* Google Drive Folder Naming */}
              <Card className="p-5 sm:p-7 space-y-4">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-5 h-5 text-[var(--primary)]" />
                  <h2 className="font-heading text-xl text-[var(--fg)]">
                    Google Drive Folders
                  </h2>
                </div>
                <p className="text-xs text-[var(--fg-muted)]">
                  Used for your team’s internal photo storage. Drive links stay strictly private
                  for studio staff.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field
                    label="Folder Naming Pattern"
                    hint="Use {customerName}, {bookingCode}, {babyName}, or {shootDate}"
                  >
                    <Input
                      value={settings.storage.driveFolderNamingPattern}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          storage: {
                            ...prev.storage,
                            driveFolderNamingPattern: e.target.value,
                          },
                        }))
                      }
                      placeholder="{customerName} - {bookingCode}"
                      className="font-mono text-xs"
                    />
                  </Field>
                  <Field label="Example Folder Name">
                    <div className="h-11 md:h-10 px-3.5 rounded-[10px] bg-[var(--secondary)] border border-[var(--border)] flex items-center text-xs text-[var(--fg)] truncate">
                      {sampleFolderPreview}
                    </div>
                  </Field>
                </div>
              </Card>

              {/* Quiet Sample Data Section */}
              <Card className="p-5 sm:p-7 space-y-4">
                <div>
                  <h2 className="font-heading text-xl text-[var(--fg)]">Sample Data</h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">
                    Load sample bookings to explore the studio, or start fresh with empty
                    records and your starter packages.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="secondary" size="sm" onClick={loadDemoDataset}>
                    <RefreshCw className="w-3.5 h-3.5" />
                    Load Sample Data
                  </Button>

                  {confirmReset ? (
                    <div className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/25 px-3 py-1.5">
                      <span className="text-xs font-medium text-[var(--danger)]">
                        Clear sample bookings &amp; customers?
                      </span>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          resetToCleanDefaults();
                          setConfirmReset(false);
                        }}
                      >
                        Yes, Start Fresh
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmReset(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmReset(true)}
                      className="text-[var(--danger)] border-[var(--danger)]/35 hover:bg-[var(--danger-bg)]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Start Fresh with Clean Defaults
                    </Button>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Staff Modal */}
      <Modal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        title={editingStaff ? 'Edit Staff Account' : 'Add Staff Account'}
        subtitle={
          editingStaff
            ? 'Update staff details or active status.'
            : 'Create a dedicated login for a staff member.'
        }
        size="md"
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setStaffModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="staff-member-form">
              <Check className="w-4 h-4" />
              {editingStaff ? 'Save Changes' : 'Create Staff'}
            </Button>
          </>
        }
      >
        <form
          id="staff-member-form"
          onSubmit={(e) => {
            e.preventDefault();
            setStaffError('');
            const res = upsertStaff({
              id: editingStaff?.id,
              name: staffName,
              email: staffEmail,
              password: staffPassword || undefined,
              isActive: staffActive,
            });
            if (!res.ok) {
              setStaffError(res.error || 'Could not save staff account.');
              return;
            }
            setStaffModalOpen(false);
          }}
          className="space-y-4"
        >
          {staffError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {staffError}
            </div>
          )}
          <Field label="Full Name" required>
            <Input
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="e.g. Priya Nair"
              required
            />
          </Field>
          <Field label="Staff Email" required>
            <Input
              type="email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="priya@totwaystudios.com"
              required
            />
          </Field>
          <Field
            label={editingStaff ? 'New Password (leave blank to keep current)' : 'Password'}
            required={!editingStaff}
          >
            <Input
              type="password"
              value={staffPassword}
              onChange={(e) => setStaffPassword(e.target.value)}
              placeholder="At least 6 characters"
              required={!editingStaff}
            />
          </Field>
          <div className="pt-1">
            <Switch
              checked={staffActive}
              onChange={setStaffActive}
              label="Account Active"
              description="Disabled staff cannot sign in."
            />
          </div>
        </form>
      </Modal>

      {/* Reset Staff Password Modal */}
      <Modal
        open={Boolean(resetPwdStaff)}
        onClose={() => setResetPwdStaff(null)}
        title="Reset Staff Password"
        subtitle={resetPwdStaff ? `${resetPwdStaff.name} (${resetPwdStaff.email})` : undefined}
        size="md"
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setResetPwdStaff(null)}>
              Cancel
            </Button>
            <Button type="submit" form="reset-staff-pwd-form">
              <KeyRound className="w-4 h-4" />
              Update Password
            </Button>
          </>
        }
      >
        <form
          id="reset-staff-pwd-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!resetPwdStaff) return;
            setResetPwdError('');
            const res = resetStaffPassword(resetPwdStaff.id, resetPwdValue);
            if (!res.ok) {
              setResetPwdError(res.error || 'Could not update password.');
              return;
            }
            setResetPwdStaff(null);
          }}
          className="space-y-4"
        >
          {resetPwdError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
              {resetPwdError}
            </div>
          )}
          <Field label="New Password" required>
            <Input
              type="password"
              value={resetPwdValue}
              onChange={(e) => setResetPwdValue(e.target.value)}
              placeholder="At least 6 characters"
              required
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
};
