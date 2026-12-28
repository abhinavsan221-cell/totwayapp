import React, { useEffect, useState } from 'react';
import { AppShell, ToastStack } from './components/layout/AppShell';
import { TotwayLogoIntro } from './components/shared/TotwayLogoIntro';
import { LoginPage } from './features/auth/LoginPage';
import { BookingFormModal } from './features/bookings/BookingFormModal';
import { BookingsPage } from './features/bookings/BookingsPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { StaffDashboardPage } from './features/dashboard/StaffDashboardPage';
import { EditorDashboardPage } from './features/editor/EditorDashboardPage';
import { HospitalsPage } from './features/hospitals/HospitalsPage';
import { CustomersHubPage } from './features/hubs/CustomersHubPage';
import { MoneyHubPage } from './features/hubs/MoneyHubPage';
import { StudioHubPage } from './features/hubs/StudioHubPage';
import { InvoicePreviewModal } from './features/invoices/InvoicePreviewModal';
import { InvoicesPage } from './features/invoices/InvoicesPage';
import { WhatsAppComposerModal } from './features/whatsapp/WhatsAppComposerModal';
import { WhatsAppPage } from './features/whatsapp/WhatsAppPage';
import { useStudio, type NavSection } from './store/StudioContext';
import { canAccessSection, getDefaultSectionForUser } from './utils/permissions';

const INTRO_SESSION_KEY = 'totway_intro_played_v2';

function getPageTransitionKey(activeNav: NavSection, isStaff: boolean, isEditor: boolean): string {
  if (isEditor) return 'editor-dashboard';
  if (isStaff) return activeNav;
  switch (activeNav) {
    case 'customers':
    case 'galleries':
    case 'hospitals':
      return 'customers-hub';
    case 'invoices':
    case 'payments':
    case 'expenses':
      return 'money-hub';
    case 'packages':
    case 'offers':
    case 'team':
    case 'settings':
      return 'studio-hub';
    default:
      return activeNav;
  }
}

function renderActiveModule(
  activeNav: NavSection,
  isStaff: boolean,
  isEditor: boolean,
  onReplayIntro: () => void
): React.ReactNode {
  if (isEditor) {
    return <EditorDashboardPage />;
  }

  if (isStaff) {
    switch (activeNav) {
      case 'bookings':
        return <BookingsPage />;
      case 'invoices':
        return <InvoicesPage initialTab="invoices" hideTopTabs />;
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
      return <CustomersHubPage activeTab="customers" />;
    case 'galleries':
      return <CustomersHubPage activeTab="galleries" />;
    case 'hospitals':
      return <CustomersHubPage activeTab="hospitals" />;
    case 'invoices':
      return <MoneyHubPage activeTab="invoices" />;
    case 'payments':
      return <MoneyHubPage activeTab="payments" />;
    case 'expenses':
      return <MoneyHubPage activeTab="expenses" />;
    case 'editor':
      return <EditorDashboardPage />;
    case 'whatsapp':
      return <WhatsAppPage />;
    case 'packages':
      return (
        <StudioHubPage
          activeTab="packages"
          initialPackagesTab="packages"
          onReplayIntro={onReplayIntro}
        />
      );
    case 'offers':
      return (
        <StudioHubPage
          activeTab="packages"
          initialPackagesTab="offers"
          onReplayIntro={onReplayIntro}
        />
      );
    case 'team':
      return <StudioHubPage activeTab="team" onReplayIntro={onReplayIntro} />;
    case 'settings':
      return <StudioHubPage activeTab="settings" onReplayIntro={onReplayIntro} />;
    default:
      return <DashboardPage />;
  }
}

export const App: React.FC = () => {
  const { currentUser, isStaff, isEditor, activeNav, theme } = useStudio();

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

  const effectiveNav: NavSection = canAccessSection(currentUser, activeNav)
    ? activeNav
    : getDefaultSectionForUser(currentUser);

  return (
    <>
      {showIntro && <TotwayLogoIntro onComplete={handleIntroComplete} />}
      <AppShell>
        <div key={getPageTransitionKey(effectiveNav, isStaff, isEditor)} className="totway-page-enter">
          {renderActiveModule(effectiveNav, isStaff, isEditor, handleReplayIntro)}
        </div>
      </AppShell>

      {!isEditor && <BookingFormModal />}
      <InvoicePreviewModal />
      {!isEditor && <WhatsAppComposerModal />}
    </>
  );
};

export default App;
