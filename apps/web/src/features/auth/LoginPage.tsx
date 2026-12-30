import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Moon,
  RotateCcw,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  maskGmailAddress,
  maskMobileNumber,
  type AdminOtpChallenge,
  type UserRole,
} from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { Badge, Button, Field, Input, Modal } from '../../components/ui/Primitives';

interface LoginPageProps {
  onReplayIntro?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onReplayIntro }) => {
  const {
    login,
    theme,
    toggleTheme,
    state,
    requestAdminRecoveryOtp,
    verifyAdminRecoveryOtp,
    completeAdminRecoveryReset,
  } = useStudio();
  const [role, setRole] = useState<UserRole>('admin');
  const [email, setEmail] = useState(
    state.settings.security.adminEmail || 'admin@totwaystudios.com'
  );
  const [password, setPassword] = useState(() =>
    (state.settings.security.adminPassword || 'totway2026') === 'totway2026' ? 'totway2026' : ''
  );
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Admin Gmail + Mobile OTP Recovery modal state
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState<'identity' | 'otp' | 'reset'>('identity');
  const [recoveryGmail, setRecoveryGmail] = useState('');
  const [recoveryMobile, setRecoveryMobile] = useState('');
  const [recoveryChallenge, setRecoveryChallenge] = useState<AdminOtpChallenge | null>(null);
  const [recoveryOtpCode, setRecoveryOtpCode] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [showNewAdminPassword, setShowNewAdminPassword] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const security = state.settings.security;
  const isDemoOtpPreview =
    security.otpRelayProvider === 'demo_preview' || !security.otpRelayEndpointUrl?.trim();

  useEffect(() => {
    if (!recoveryOpen || recoveryStep !== 'otp') return;
    setNowTick(Date.now());
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [recoveryOpen, recoveryStep]);

  const expiryRemainingSec = recoveryChallenge
    ? Math.max(0, Math.ceil((new Date(recoveryChallenge.expiresAt).getTime() - nowTick) / 1000))
    : 0;
  const resendCooldownSec = recoveryChallenge
    ? Math.max(
        0,
        Math.ceil((new Date(recoveryChallenge.resendAvailableAt).getTime() - nowTick) / 1000)
      )
    : 0;

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const openRecoveryModal = () => {
    setRecoveryOpen(true);
    setRecoveryStep('identity');
    setRecoveryGmail('');
    setRecoveryMobile('');
    setRecoveryChallenge(null);
    setRecoveryOtpCode('');
    setNewAdminPassword('');
    setConfirmAdminPassword('');
    setShowNewAdminPassword(false);
    setRecoveryError(null);
  };

  const closeRecoveryModal = () => {
    setRecoveryOpen(false);
    setRecoveryError(null);
  };

  const handleRequestOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    const res = requestAdminRecoveryOtp(recoveryGmail, recoveryMobile);
    if (!res.ok || !res.challenge) {
      setRecoveryError(res.error || 'Could not send OTP. Please check your details.');
      return;
    }
    setRecoveryChallenge(res.challenge);
    setRecoveryOtpCode('');
    setNowTick(Date.now());
    setRecoveryStep('otp');
  };

  const handleResendOtp = () => {
    if (resendCooldownSec > 0) return;
    setRecoveryError(null);
    const res = requestAdminRecoveryOtp(recoveryGmail, recoveryMobile);
    if (!res.ok || !res.challenge) {
      setRecoveryError(res.error || 'Could not resend OTP.');
      return;
    }
    setRecoveryChallenge(res.challenge);
    setRecoveryOtpCode('');
    setNowTick(Date.now());
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryChallenge) return;
    setRecoveryError(null);
    const res = verifyAdminRecoveryOtp(recoveryChallenge.id, recoveryOtpCode);
    if (!res.ok) {
      setRecoveryError(res.error || 'Incorrect OTP. Please try again.');
      return;
    }
    setRecoveryStep('reset');
  };

  const handleCompleteRecoveryReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryChallenge) return;
    setRecoveryError(null);
    if (newAdminPassword.trim().length < 8) {
      setRecoveryError('New password must be at least 8 characters.');
      return;
    }
    if (newAdminPassword !== confirmAdminPassword) {
      setRecoveryError('New passwords do not match.');
      return;
    }
    const res = completeAdminRecoveryReset(recoveryChallenge.id, newAdminPassword);
    if (!res.ok) {
      setRecoveryError(res.error || 'Could not reset password.');
      return;
    }
    setRecoveryOpen(false);
    setRole('admin');
    setEmail(state.settings.security.adminEmail || 'admin@totwaystudios.com');
    setPassword('');
    setError(null);
    setSuccessNotice('Admin password reset complete. Sign in with your new password.');
  };

  const activeStaffMembers = state.staff.filter((s) => s.isActive);
  const editorMembers = state.editors ?? [];
  const activeEditorMembers = editorMembers.filter((e) => e.isActive);

  const logoSrc =
    theme === 'dark'
      ? state.settings.business.logoDarkUrl || './assets/totway-logo-light.png'
      : state.settings.business.logoLightUrl || './assets/totway-logo-dark.png';

  const handleSelectRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setError(null);
    setSuccessNotice(null);
    if (nextRole === 'admin') {
      setEmail(state.settings.security.adminEmail || 'admin@totwaystudios.com');
      setPassword(
        (state.settings.security.adminPassword || 'totway2026') === 'totway2026' ? 'totway2026' : ''
      );
    } else if (nextRole === 'staff') {
      const defaultStaff = activeStaffMembers[0] ?? state.staff[0];
      if (defaultStaff) {
        setEmail(defaultStaff.email);
        setPassword(defaultStaff.password);
      } else {
        setEmail('');
        setPassword('');
      }
    } else {
      const defaultEditor = activeEditorMembers[0] ?? editorMembers[0];
      if (defaultEditor) {
        setEmail(defaultEditor.email);
        setPassword(defaultEditor.password);
      } else {
        setEmail('');
        setPassword('');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNotice(null);
    setSubmitting(true);
    const res = login(email, password, role);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Please check your email and password and try again.');
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--fg)] flex flex-col items-center justify-center px-5 py-10 relative overflow-x-hidden">
      {/* Quiet Theme Switcher */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed top-5 right-5 z-20 h-10 px-3.5 rounded-full bg-[var(--card)] border border-[var(--border)] shadow-sm inline-flex items-center gap-2 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--primary)]/50 transition-all cursor-pointer"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="w-4 h-4 text-[var(--primary)]" />
            <span className="hidden sm:inline">Light</span>
          </>
        ) : (
          <>
            <Moon className="w-4 h-4 text-[var(--primary)]" />
            <span className="hidden sm:inline">Dark</span>
          </>
        )}
      </button>

      {/* Subtle ambient warmth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-[radial-gradient(circle,var(--primary)_0%,transparent_70%)] opacity-[0.05]"
      />

      <main className="relative z-10 w-full max-w-[420px] space-y-7">
        {/* Studio Brand */}
        <div className="text-center space-y-3">
          <img
            src={logoSrc}
            alt={state.settings.business.name}
            className="h-14 sm:h-16 w-auto mx-auto object-contain"
          />
          <p className="font-heading italic text-base text-[var(--fg-muted)]">
            {state.settings.business.tagline || "Capturing Life's Tiniest Miracles"}
          </p>
        </div>

        {/* Calm Sign-In Card with Admin | Photographer | Editor Role Selector */}
        <div className="totway-card rounded-3xl p-6 sm:p-8 space-y-6">
          {/* 3-Role Switcher */}
          <div
            role="tablist"
            aria-label="Sign in role"
            className="grid grid-cols-3 p-1 rounded-full bg-[var(--secondary)] border border-[var(--border)] gap-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={role === 'admin'}
              onClick={() => handleSelectRole('admin')}
              className={`h-10 px-1.5 rounded-full text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1 transition-all cursor-pointer min-w-0 ${
                role === 'admin'
                  ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
              <span className="truncate">Admin</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'staff'}
              onClick={() => handleSelectRole('staff')}
              className={`h-10 px-1.5 rounded-full text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1 transition-all cursor-pointer min-w-0 ${
                role === 'staff'
                  ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
              <span className="truncate">Photographer</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'editor'}
              onClick={() => handleSelectRole('editor')}
              className={`h-10 px-1.5 rounded-full text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1 transition-all cursor-pointer min-w-0 ${
                role === 'editor'
                  ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
              <span className="truncate">Editor</span>
            </button>
          </div>

          <div key={`login-role-${role}`} className="space-y-5 totway-tab-enter">
            <div className="space-y-1 text-center">
              <h1 className="font-heading text-2xl text-[var(--fg)]">
                {role === 'admin'
                  ? 'Studio Sign In'
                  : role === 'staff'
                    ? 'Photographer Sign In'
                    : 'Editor Sign In'}
              </h1>
              <p className="text-xs text-[var(--fg-muted)]">
                {role === 'admin'
                  ? `Full admin workspace for ${state.settings.business.name}`
                  : role === 'staff'
                    ? `Create bookings, invoices & send WhatsApp for ${state.settings.business.name}`
                    : `View photo editing tasks, Drive folders & 3-day deadlines for ${state.settings.business.name}`}
              </p>
            </div>

            {role === 'staff' && state.staff.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[var(--fg-subtle)] text-center">
                  Quick fill photographer account
                </div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {state.staff.map((member) => {
                    const selected =
                      email.trim().toLowerCase() === member.email.trim().toLowerCase();
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          setEmail(member.email);
                          setPassword(member.password);
                          setError(null);
                        }}
                        className={`px-3 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[var(--primary)]/12 border-[var(--primary)] text-[var(--primary)] font-medium'
                            : 'bg-[var(--secondary)]/70 border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)]'
                        }`}
                      >
                        {member.name}
                        {!member.isActive && ' (Disabled)'}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {role === 'staff' && state.staff.length === 0 && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] text-xs text-[var(--fg-muted)] text-center">
                No photographer accounts have been created yet. Ask Admin to add you in Studio → Team.
              </div>
            )}

            {role === 'editor' && editorMembers.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[var(--fg-subtle)] text-center">
                  Quick fill editor account
                </div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {editorMembers.map((member) => {
                    const selected =
                      email.trim().toLowerCase() === member.email.trim().toLowerCase();
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          setEmail(member.email);
                          setPassword(member.password);
                          setError(null);
                        }}
                        className={`px-3 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[var(--primary)]/12 border-[var(--primary)] text-[var(--primary)] font-medium'
                            : 'bg-[var(--secondary)]/70 border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)]'
                        }`}
                      >
                        {member.name}
                        {!member.isActive && ' (Disabled)'}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {role === 'editor' && editorMembers.length === 0 && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] text-xs text-[var(--fg-muted)] text-center">
                No editor accounts have been created yet. Ask Admin to add you in Studio → Team.
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Field
                label={
                  role === 'staff'
                    ? 'Photographer Email'
                    : role === 'editor'
                      ? 'Editor Email'
                      : 'Email'
                }
                required
              >
                <Input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    role === 'staff'
                      ? 'photographer@totwaystudios.com'
                      : role === 'editor'
                        ? 'editor@totwaystudios.com'
                        : 'admin@totwaystudios.com'
                  }
                  required
                />
              </Field>

              <Field label="Password" required>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="pr-11"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--secondary)] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </Field>

              {role === 'admin' && (
                <div className="flex justify-end -mt-1.5">
                  <button
                    type="button"
                    onClick={openRecoveryModal}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    Forgot password? Recover via Mobile OTP
                  </button>
                </div>
              )}

              {successNotice && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--success-bg)] border border-[var(--success)]/20 text-xs text-[var(--success)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successNotice}</span>
                </div>
              )}

              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
                  {error}
                </div>
              )}

              <div className="pt-2">
                <Button type="submit" size="lg" loading={submitting} className="w-full">
                  {role === 'admin'
                    ? 'Sign In as Admin'
                    : role === 'staff'
                      ? 'Sign In as Photographer'
                      : 'Sign In as Editor'}
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </div>
        </div>

        {/* Bottom Subtle Actions */}
        <div className="text-center space-y-2">
          {onReplayIntro && (
            <button
              type="button"
              onClick={onReplayIntro}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-subtle)] hover:text-[var(--primary)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay Logo Intro
            </button>
          )}
        </div>
      </main>

      {/* Admin Gmail + Mobile OTP Account Recovery Modal */}
      <Modal
        open={recoveryOpen}
        onClose={closeRecoveryModal}
        title="Recover Admin Account"
        subtitle="Verify your linked Gmail and Mobile OTP to set a new Admin password"
        size="md"
      >
        <div className="space-y-5">
          {/* Calm 3-Step Indicator */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'identity', num: '1', label: 'Gmail & Mobile' },
                { id: 'otp', num: '2', label: 'Mobile OTP' },
                { id: 'reset', num: '3', label: 'New Password' },
              ] as const
            ).map((stepItem, idx) => {
              const stepOrder = recoveryStep === 'identity' ? 0 : recoveryStep === 'otp' ? 1 : 2;
              const active = idx === stepOrder;
              const done = idx < stepOrder;
              return (
                <div
                  key={stepItem.id}
                  className={`px-2.5 py-2 rounded-xl border text-center transition-colors ${
                    active
                      ? 'bg-[var(--primary)]/10 border-[var(--primary)]/40 text-[var(--fg)]'
                      : done
                        ? 'bg-[var(--success-bg)] border-[var(--success)]/25 text-[var(--success)]'
                        : 'bg-[var(--secondary)]/50 border-[var(--border)] text-[var(--fg-subtle)]'
                  }`}
                >
                  <div className="text-[11px] font-semibold">
                    {done ? '✓' : stepItem.num}. {stepItem.label}
                  </div>
                </div>
              );
            })}
          </div>

          {recoveryStep === 'identity' && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              {/* Linked Relay Hint Card */}
              <div className="p-3.5 rounded-xl bg-[var(--secondary)]/65 border border-[var(--border)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--fg)] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
                    Linked Recovery Relay
                  </span>
                  <Badge tone={security.recoveryMobileVerified ? 'success' : 'warning'}>
                    {security.recoveryMobileVerified ? 'Mobile Verified' : 'Unverified'}
                  </Badge>
                </div>
                <div className="text-xs text-[var(--fg-muted)] space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[var(--fg-subtle)] shrink-0" />
                    <span>Gmail: {maskGmailAddress(security.recoveryGmail)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-[var(--fg-subtle)] shrink-0" />
                    <span>Mobile: {maskMobileNumber(security.recoveryMobile)}</span>
                  </div>
                </div>
                {isDemoOtpPreview && security.recoveryGmail && security.recoveryMobile && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryGmail(security.recoveryGmail);
                      setRecoveryMobile(security.recoveryMobile);
                      setRecoveryError(null);
                    }}
                    className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--card)] border border-[var(--border)] text-[var(--primary)] hover:border-[var(--primary)] transition-colors cursor-pointer"
                  >
                    Fill linked demo Gmail & Mobile
                  </button>
                )}
              </div>

              <Field label="Linked Gmail Account" required>
                <Input
                  type="email"
                  value={recoveryGmail}
                  onChange={(e) => {
                    setRecoveryGmail(e.target.value);
                    setRecoveryError(null);
                  }}
                  placeholder="yourname@gmail.com"
                  required
                />
              </Field>

              <Field label="Registered Mobile Number" required>
                <Input
                  type="tel"
                  value={recoveryMobile}
                  onChange={(e) => {
                    setRecoveryMobile(e.target.value);
                    setRecoveryError(null);
                  }}
                  placeholder="+91 98450 12345"
                  required
                />
              </Field>

              {recoveryError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
                  {recoveryError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={closeRecoveryModal}>
                  Cancel
                </Button>
                <Button type="submit">
                  Send 6-Digit Mobile OTP
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </form>
          )}

          {recoveryStep === 'otp' && recoveryChallenge && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
                <span>
                  OTP sent to{' '}
                  <strong className="text-[var(--fg)]">
                    {maskMobileNumber(recoveryChallenge.mobileNumber)}
                  </strong>
                </span>
                <Badge tone={expiryRemainingSec > 0 ? 'primary' : 'danger'}>
                  {expiryRemainingSec > 0
                    ? `Expires ${formatCountdown(expiryRemainingSec)}`
                    : 'Expired'}
                </Badge>
              </div>

              {isDemoOtpPreview && (
                <div className="p-3.5 rounded-xl bg-[var(--primary)]/8 border border-[var(--primary)]/25 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--primary)]">
                      Demo SMS Preview
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryOtpCode(recoveryChallenge.code);
                        setRecoveryError(null);
                      }}
                      className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--card)] border border-[var(--primary)]/30 text-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-fg)] transition-colors cursor-pointer"
                    >
                      Auto-fill OTP
                    </button>
                  </div>
                  <p className="text-xs text-[var(--fg)]">
                    {state.settings.business.name} OTP:{' '}
                    <span className="font-mono font-bold tracking-widest text-sm px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)]">
                      {recoveryChallenge.code}
                    </span>{' '}
                    — valid for 5 mins. Do not share.
                  </p>
                  <p className="text-[11px] text-[var(--fg-subtle)]">
                    Preview mode is active. Connect MSG91, Twilio, or Firebase in Settings →
                    Account for live SMS delivery.
                  </p>
                </div>
              )}

              <Field label="Enter 6-Digit Mobile OTP" required>
                <Input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={recoveryOtpCode}
                  onChange={(e) => {
                    setRecoveryOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setRecoveryError(null);
                  }}
                  placeholder="000000"
                  className="text-center font-mono text-lg tracking-[0.35em]"
                  required
                />
              </Field>

              {recoveryError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
                  {recoveryError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRecoveryStep('identity');
                    setRecoveryError(null);
                  }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={resendCooldownSec > 0}
                    onClick={handleResendOtp}
                  >
                    {resendCooldownSec > 0 ? `Resend in ${resendCooldownSec}s` : 'Resend OTP'}
                  </Button>
                  <Button type="submit" disabled={recoveryOtpCode.length !== 6}>
                    Verify OTP
                  </Button>
                </div>
              </div>
            </form>
          )}

          {recoveryStep === 'reset' && recoveryChallenge && (
            <form onSubmit={handleCompleteRecoveryReset} className="space-y-4">
              <div className="px-3.5 py-2.5 rounded-xl bg-[var(--success-bg)] border border-[var(--success)]/20 text-xs text-[var(--success)] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Mobile OTP verified for {maskGmailAddress(recoveryChallenge.gmail)}. Set your
                  new Admin password below.
                </span>
              </div>

              <Field label="New Admin Password" required>
                <div className="relative">
                  <Input
                    type={showNewAdminPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newAdminPassword}
                    onChange={(e) => {
                      setNewAdminPassword(e.target.value);
                      setRecoveryError(null);
                    }}
                    placeholder="At least 8 characters"
                    className="pr-11"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewAdminPassword((prev) => !prev)}
                    aria-label={showNewAdminPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--secondary)] transition-colors cursor-pointer"
                  >
                    {showNewAdminPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </Field>

              <Field label="Confirm New Password" required>
                <Input
                  type={showNewAdminPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmAdminPassword}
                  onChange={(e) => {
                    setConfirmAdminPassword(e.target.value);
                    setRecoveryError(null);
                  }}
                  placeholder="Re-enter new password"
                  required
                />
              </Field>

              {recoveryError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
                  {recoveryError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={closeRecoveryModal}>
                  Cancel
                </Button>
                <Button type="submit">
                  <KeyRound className="w-4 h-4" />
                  Save New Password
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </div>
  );
};
