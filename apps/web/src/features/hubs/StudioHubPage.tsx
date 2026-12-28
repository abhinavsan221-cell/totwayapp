import React from 'react';
import { Package, Settings, UserCheck } from 'lucide-react';
import { useStudio } from '../../store/StudioContext';
import { SegmentedTabs } from '../../components/ui/Primitives';
import { PackagesPage } from '../packages/PackagesPage';
import { SettingsPage } from '../settings/SettingsPage';
import { TeamPage } from '../team/TeamPage';

export type StudioHubTab = 'packages' | 'team' | 'settings';

export const StudioHubPage: React.FC<{
  activeTab: StudioHubTab;
  initialPackagesTab?: 'packages' | 'offers';
  onReplayIntro: () => void;
}> = ({ activeTab, initialPackagesTab = 'packages', onReplayIntro }) => {
  const { state, setActiveNav } = useStudio();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<StudioHubTab>
          ariaLabel="Studio setup sections"
          value={activeTab}
          onChange={(next) => setActiveNav(next)}
          items={[
            {
              id: 'packages',
              label: 'Packages & Offers',
              count: state.packages.length,
              icon: <Package className="w-3.5 h-3.5 text-[var(--primary)]" />,
            },
            {
              id: 'team',
              label: 'Team & Staff',
              count: state.staff.length,
              icon: <UserCheck className="w-3.5 h-3.5 text-[var(--primary)]" />,
            },
            {
              id: 'settings',
              label: 'Settings',
              icon: <Settings className="w-3.5 h-3.5 text-[var(--primary)]" />,
            },
          ]}
        />
      </div>

      <div key={`studio-hub-${activeTab}`} className="totway-tab-enter">
        {activeTab === 'packages' && <PackagesPage initialTab={initialPackagesTab} />}
        {activeTab === 'team' && <TeamPage />}
        {activeTab === 'settings' && <SettingsPage onReplayIntro={onReplayIntro} />}
      </div>
    </div>
  );
};
