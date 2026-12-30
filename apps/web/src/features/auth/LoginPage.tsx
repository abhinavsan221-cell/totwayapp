import React, { useState } from 'react';
import {
  ArrowRight,
  Camera,
  Eye,
  EyeOff,
  Moon,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { UserRole } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { Button, Field, Input } from '../../components/ui/Primitives';

interface LoginPageProps {
  onReplayIntro?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onReplayIntro }) => {
  const { login, theme, toggleTheme, state } = useStudio();
  const [role, setRole] = useState<UserRole>('admin');
  const [email, setEmail] = useState(
    state.settings.security.adminEmail || 'admin@totwaystudios.com'
  );
  const [password, setPassword] = useState('totway2026');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    if (nextRole === 'admin') {
      setEmail(state.settings.security.adminEmail || 'admin@totwaystudios.com');
      setPassword('totway2026');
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
    </div>
  );
};
