import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Moon, RotateCcw, Sun } from 'lucide-react';
import { useStudio } from '../../store/StudioContext';
import { Button, Field, Input } from '../../components/ui/Primitives';

interface LoginPageProps {
  onReplayIntro?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onReplayIntro }) => {
  const { login, theme, toggleTheme, state } = useStudio();
  const [email, setEmail] = useState(
    state.settings.security.adminEmail || 'admin@totwaystudios.com'
  );
  const [password, setPassword] = useState('totway2026');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const logoSrc =
    theme === 'dark'
      ? state.settings.business.logoDarkUrl || './assets/totway-logo-light.png'
      : state.settings.business.logoLightUrl || './assets/totway-logo-dark.png';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = login(email, password);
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

      <main className="relative z-10 w-full max-w-[400px] space-y-8">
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

        {/* Calm Sign-In Card */}
        <div className="totway-card rounded-3xl p-7 sm:p-8 space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="font-heading text-2xl text-[var(--fg)]">Studio Sign In</h1>
            <p className="text-xs text-[var(--fg-muted)]">
              Private workspace for {state.settings.business.name}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Email" required>
              <Input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@totwaystudios.com"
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
                Sign In
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </form>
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
