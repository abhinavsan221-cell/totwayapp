import React, { useEffect, useState } from 'react';
import { ToastStack } from './components/layout/AppShell';
import { TotwayLogoIntro } from './components/shared/TotwayLogoIntro';
import { PortalLandingPage } from './features/auth/PortalLandingPage';
import { useStudio } from './store/StudioContext';

const INTRO_SESSION_KEY = 'totway_intro_played_v2';

export const App: React.FC = () => {
  const { theme } = useStudio();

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

  return (
    <>
      {showIntro && <TotwayLogoIntro onComplete={handleIntroComplete} />}
      <div key="portal-chooser" className="totway-page-enter">
        <PortalLandingPage onReplayIntro={() => setShowIntro(true)} />
      </div>
      <ToastStack />
    </>
  );
};

export default App;
