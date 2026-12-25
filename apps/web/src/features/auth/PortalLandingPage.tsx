import React from 'react';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Camera,
  FileSpreadsheet,
  MessageCircle,
  Moon,
  Receipt,
  RotateCcw,
  Shield,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { useStudio } from '../../store/StudioContext';
import { Badge } from '../../components/ui/Primitives';

interface PortalLandingPageProps {
  onReplayIntro?: () => void;
}

export const PortalLandingPage: React.FC<PortalLandingPageProps> = ({ onReplayIntro }) => {
  const { theme, toggleTheme, state } = useStudio();

  const logoSrc =
    theme === 'dark'
      ? state.settings.business.logoDarkUrl || './assets/totway-logo-light.png'
      : state.settings.business.logoLightUrl || './assets/totway-logo-dark.png';

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--fg)] flex flex-col items-center justify-center px-5 py-12 relative overflow-x-hidden">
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

      {/* Subtle Ambient Warmth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[640px] h-[640px] rounded-full bg-[radial-gradient(circle,var(--primary)_0%,transparent_70%)] opacity-[0.055]"
      />

      <main className="relative z-10 w-full max-w-3xl space-y-8">
        {/* Studio Brand Header */}
        <div className="text-center space-y-3">
          <img
            src={logoSrc}
            alt={state.settings.business.name}
            className="h-14 sm:h-16 w-auto mx-auto object-contain"
          />
          <p className="font-heading italic text-base text-[var(--fg-muted)]">
            {state.settings.business.tagline || "Capturing Life's Tiniest Miracles"}
          </p>
          <p className="text-xs sm:text-sm text-[var(--fg-subtle)] max-w-md mx-auto">
            Choose your dedicated studio portal below. Each portal opens on its own separate page
            and can be bookmarked independently.
          </p>
        </div>

        {/* Two Separate Portals */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Page 1: Photographer Staff Portal */}
          <a
            href="./staff.html"
            className="totway-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6 border border-[var(--border)] hover:border-[var(--primary)]/60 hover:-translate-y-0.5 transition-all group"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="h-12 w-12 rounded-2xl bg-[var(--primary)]/12 text-[var(--primary)] flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </span>
                <Badge tone="neutral">staff.html</Badge>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-heading text-2xl text-[var(--fg)]">
                  Photographer Staff Portal
                </h2>
                <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed">
                  Dedicated page for studio photographers at hospitals — enter new shoots, upload
                  baby details, schedule slots, and message families.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--secondary)] text-[11px] text-[var(--fg-muted)]">
                  <CalendarDays className="w-3 h-3 text-[var(--primary)]" />
                  Schedule &amp; Enter Shoots
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--secondary)] text-[11px] text-[var(--fg-muted)]">
                  <Building2 className="w-3 h-3 text-[var(--primary)]" />
                  Hospitals
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--secondary)] text-[11px] text-[var(--fg-muted)]">
                  <MessageCircle className="w-3 h-3 text-[var(--whatsapp)]" />
                  1-Tap WhatsApp
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-sm font-medium text-[var(--primary)]">
              <span>Open Photographer Portal</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </a>

          {/* Page 2: Super Admin Portal */}
          <a
            href="./admin.html"
            className="totway-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6 border border-[var(--border)] hover:border-[var(--primary)]/60 hover:-translate-y-0.5 transition-all group"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="h-12 w-12 rounded-2xl bg-[var(--primary)] text-[var(--primary-fg)] flex items-center justify-center shadow-xs">
                  <Shield className="w-6 h-6" />
                </span>
                <Badge tone="primary">admin.html</Badge>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-heading text-2xl text-[var(--fg)]">Super Admin Portal</h2>
                <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed">
                  Private owner workspace — track studio revenue, monthly expenses, staff salaries,
                  net profit, invoices, Excel reports &amp; team assignments.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--secondary)] text-[11px] text-[var(--fg-muted)]">
                  <TrendingUp className="w-3 h-3 text-[var(--success)]" />
                  Revenue &amp; Net Profit
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--secondary)] text-[11px] text-[var(--fg-muted)]">
                  <Receipt className="w-3 h-3 text-[var(--primary)]" />
                  Monthly Expenses
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--secondary)] text-[11px] text-[var(--fg-muted)]">
                  <FileSpreadsheet className="w-3 h-3 text-[var(--primary)]" />
                  Excel Reports
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-sm font-medium text-[var(--primary)]">
              <span>Open Super Admin Portal</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </a>
        </div>

        {/* Replay Intro */}
        <div className="text-center">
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
