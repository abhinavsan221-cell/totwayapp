import React, { useEffect, useState } from 'react';
import { AppShell, ToastStack } from './components/layout/AppShell';
import { TotwayLogoIntro } from './components/shared/TotwayLogoIntro';
import { LoginPage } from './features/auth/LoginPage';
import { BookingFormModal } from './features/bookings/BookingFormModal';
import { BookingsPage } from './features/bookings/BookingsPage';
import { CustomersPage } from './features/customers/CustomersPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { StaffDashboardPage } from './features/dashboard/StaffDashboardPage';
import { ExpensesPage } from './features/expenses/ExpensesPage';
import { HospitalsPage } from './features/hospitals/HospitalsPage';
import { InvoicePreviewModal } from './features/invoices/InvoicePreviewModal';
import { InvoicesPage } from './features/invoices/InvoicesPage';
import { PackagesPage } from './features/packages/PackagesPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { TeamPage } from './features/team/TeamPage';
import { WhatsAppComposerModal } from './features/whatsapp/WhatsAppComposerModal';
import { WhatsAppPage } from './features/whatsapp/WhatsAppPage';
import { useStudio, type NavSection } from './store/StudioContext';
import { canAccessSection, getDefaultSectionForUser } from './utils/permissions';

const INTRO_SESSION_KEY = 'totway_intro_played_v2';

function getPageTransitionKey(activeNav: NavSection): string {
  switch (activeNav) {
    case 'customers':
    case 'galleries':
      return 'customers';
    case 'packages':
    case 'offers':
      return 'packages';
    case 'invoices':
    case 'payments':
      return 'invoices';
    default:
      return activeNav;
  }
}

function renderActiveModule(
  activeNav: NavSection,
  isStaff: boolean,
  onReplayIntro: () => void
): React.ReactNode {
  if (isStaff) {
    switch (activeNav) {
      case 'bookings':
        return <BookingsPage />;
      case 'hospitals':
        return <HospitalsPage />;
      case 'whatsapp':
        return <WhatsAppPage />;
      case 'dashboard':
      default:
        return <StaffDashboardPage />;
    }
  }

  switch (activeNav) {
    case 'dashboard':
      return <DashboardPage />;
    case 'bookings':
      return <BookingsPage />;
    case 'customers':
    case 'galleries':
      return <CustomersPage initialTab={activeNav === 'galleries' ? 'drive' : 'customers'} />;
    case 'hospitals':
      return <HospitalsPage />;
    case 'packages':
    case 'offers':
      return <PackagesPage initialTab={activeNav === 'offers' ? 'offers' : 'packages'} />;
    case 'invoices':
    case 'payments':
      return <InvoicesPage initialTab={activeNav === 'payments' ? 'payments' : 'invoices'} />;
    case 'expenses':
      return <ExpensesPage />;
    case 'whatsapp':
      return <WhatsAppPage />;
    case 'team':
      return <TeamPage />;
    case 'settings':
      return <SettingsPage onReplayIntro={onReplayIntro} />;
    default:
      return <DashboardPage />;
  }
}

export const App: React.FC = () => {
  const { currentUser, isStaff, activeNav, theme } = useStudio();

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const handleIntroComplete = () => {
    setShowIntro(false);
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleReplayIntro = () => {
    setShowIntro(true);
  };

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#14100D' : '#FAF8F5');
    }
  }, [theme]);

  if (!currentUser) {
    return (
      <>
        {showIntro && <TotwayLogoIntro onComplete={handleIntroComplete} />}
        <div key="auth-login" className="totway-page-enter">
          <LoginPage onReplayIntro={handleReplayIntro} />
        </div>
        <ToastStack />
      </>
    );
  }

  const effectiveNav = canAccessSection(currentUser, activeNav)
    ? activeNav
    : getDefaultSectionForUser(currentUser);

  return (
    <>
      {showIntro && <TotwayLogoIntro onComplete={handleIntroComplete} />}
      <AppShell>
        <div key={`${currentUser.role}-${getPageTransitionKey(effectiveNav)}`} className="totway-page-enter">
          {renderActiveModule(effectiveNav, isStaff, handleReplayIntro)}
        </div>
      </AppShell>
      <BookingFormModal />
      <InvoicePreviewModal />
      <WhatsAppComposerModal />
    </>
  );
};

export default App;
