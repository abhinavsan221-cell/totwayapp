import React, { useState } from 'react';
import {
  ArrowRight,
  Camera,
  Eye,
  EyeOff,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  Users,
} from 'lucide-react';
import type { UserRole } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { Badge, Button, Field, Input } from '../../components/ui/Primitives';

interface LoginPageProps {
  /** Locks the login screen strictly to 'staff' (staff.html) or 'admin' (admin.html). */
  lockedRole?: UserRole;
  onReplayIntro?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ lockedRole, onReplayIntro }) => {
  const { login, theme, toggleTheme, state } = useStudio();
  const initialRole: UserRole = lockedRole ?? 'admin';
  const activeStaffMembers = state.staff.filter((s) => s.isActive);
  const firstStaff = activeStaffMembers[0] ?? state.staff[0];

  const [role, setRole] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState(
    initialRole === 'staff'
      ? firstStaff?.email || ''
      : state.settings.security.adminEmail || 'admin@totwaystudios.com'
  );
  const [password, setPassword] = useState(
    initialRole === 'staff' ? firstStaff?.password || '' : 'totway2026'
  );
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const effectiveRole: UserRole = lockedRole ?? role;

  const logoSrc =
    theme === 'dark'
      ? state.settings.business.logoDarkUrl || './assets/totway-logo-light.png'
      : state.settings.business.logoLightUrl || './assets/totway-logo-dark.png';

  const handleSelectRole = (nextRole: UserRole) => {
    if (lockedRole) return;
    setRole(nextRole);
    setError(null);
    if (nextRole === 'admin') {
      setEmail(state.settings.security.adminEmail || 'admin@totwaystudios.com');
      setPassword('totway2026');
    } else {
      const defaultStaff = activeStaffMembers[0] ?? state.staff[0];
      if (defaultStaff) {
        setEmail(defaultStaff.email);
        setPassword(defaultStaff.password);
      } else {
        setEmail('');
        setPassword('');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = login(email, password, effectiveRole);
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

        {/* Calm Dedicated Portal Sign-In Card */}
        <div className="totway-card rounded-3xl p-6 sm:p-8 space-y-6">
          {/* Role Switcher shown ONLY if portal is not locked */}
          {!lockedRole ? (
            <div
              role="tablist"
              aria-label="Sign in role"
              className="grid grid-cols-2 p-1 rounded-full bg-[var(--secondary)] border border-[var(--border)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveRole === 'admin'}
                onClick={() => handleSelectRole('admin')}
                className={`h-10 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  effectiveRole === 'admin'
                    ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                <Shield className="w-4 h-4 text-[var(--primary)]" />
                Super Admin
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveRole === 'staff'}
                onClick={() => handleSelectRole('staff')}
                className={`h-10 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  effectiveRole === 'staff'
                    ? 'bg-[var(--card)] text-[var(--fg)] shadow-xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                <Users className="w-4 h-4 text-[var(--primary)]" />
                Staff
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <Badge tone="primary" className="px-3 py-1 text-xs">
                {effectiveRole === 'staff' ? (
                  <>
                    <Camera className="w-3.5 h-3.5" />
                    Photographer Staff Portal
                  </>
                ) : (
                  <>
                    <Shield className="w-3.5 h-3.5" />
                    Super Admin Portal
                  </>
                )}
              </Badge>
            </div>
          )}

          <div key={`login-role-${effectiveRole}`} className="space-y-5 totway-tab-enter">
            <div className="space-y-1 text-center">
              <h1 className="font-heading text-2xl text-[var(--fg)]">
                {effectiveRole === 'admin' ? 'Super Admin Sign In' : 'Photographer Sign In'}
              </h1>
              <p className="text-xs text-[var(--fg-muted)]">
                {effectiveRole === 'admin'
                  ? `Revenue, monthly expenses, staff salaries & full control for ${state.settings.business.name}`
                  : `Enter shoots, baby details & schedule hospital sessions for ${state.settings.business.name}`}
              </p>
            </div>

            {effectiveRole === 'staff' && state.staff.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[var(--fg-subtle)] text-center">
                  Select demo photographer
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

            {effectiveRole === 'staff' && state.staff.length === 0 && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] text-xs text-[var(--fg-muted)] text-center">
                No staff accounts have been created yet. Ask Super Admin to add your login in Team &amp; Staff.
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Field label={effectiveRole === 'staff' ? 'Photographer Email' : 'Super Admin Email'} required>
                <Input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    effectiveRole === 'staff'
                      ? 'priya@totwaystudios.com'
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

              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/20 text-xs text-[var(--danger)]">
                  {error}
                </div>
              )}

              <div className="pt-2">
                <Button type="submit" size="lg" loading={submitting} className="w-full">
                  {effectiveRole === 'admin'
                    ? 'Sign In to Super Admin'
                    : 'Sign In to Staff Portal'}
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
    </div>
  );
};
