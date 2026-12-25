import React, { useEffect, useState } from 'react';
import { AppShell, ToastStack } from './components/layout/AppShell';
import { TotwayLogoIntro } from './components/shared/TotwayLogoIntro';
import { LoginPage } from './features/auth/LoginPage';
import { BookingFormModal } from './features/bookings/BookingFormModal';
import { BookingsPage } from './features/bookings/BookingsPage';
import { StaffDashboardPage } from './features/dashboard/StaffDashboardPage';
import { HospitalsPage } from './features/hospitals/HospitalsPage';
import { InvoicePreviewModal } from './features/invoices/InvoicePreviewModal';
import { WhatsAppComposerModal } from './features/whatsapp/WhatsAppComposerModal';
import { WhatsAppPage } from './features/whatsapp/WhatsAppPage';
import { useStudio, type NavSection } from './store/StudioContext';

const INTRO_SESSION_KEY = 'totway_staff_intro_played_v1';

function renderStaffModule(activeNav: NavSection): React.ReactNode {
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

export const StaffApp: React.FC = () => {
  const { currentUser, activeNav, theme } = useStudio();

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

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#14100D' : '#FAF8F5');
    }
  }, [theme]);

  if (!currentUser || currentUser.role !== 'staff') {
    return (
      <>
        {showIntro && <TotwayLogoIntro onComplete={handleIntroComplete} />}
        <div key="staff-portal-login" className="totway-page-enter">
          <LoginPage lockedRole="staff" onReplayIntro={() => setShowIntro(true)} />
        </div>
        <ToastStack />
      </>
    );
  }

  return (
    <>
      {showIntro && <TotwayLogoIntro onComplete={handleIntroComplete} />}
      <AppShell>
        <div key={`staff-${activeNav}`} className="totway-page-enter">
          {renderStaffModule(activeNav)}
        </div>
      </AppShell>

      <BookingFormModal />
      <InvoicePreviewModal />
      <WhatsAppComposerModal />
    </>
  );
};

export default StaffApp;
