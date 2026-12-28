import React from 'react';
import { Building2, FolderClosed, Users } from 'lucide-react';
import { useStudio } from '../../store/StudioContext';
import { SegmentedTabs } from '../../components/ui/Primitives';
import { CustomersPage } from '../customers/CustomersPage';
import { HospitalsPage } from '../hospitals/HospitalsPage';

export type CustomersHubTab = 'customers' | 'galleries' | 'hospitals';

export const CustomersHubPage: React.FC<{ activeTab: CustomersHubTab }> = ({ activeTab }) => {
  const { state, setActiveNav } = useStudio();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<CustomersHubTab>
          ariaLabel="People and places"
          value={activeTab}
          onChange={(next) => setActiveNav(next)}
          items={[
            {
              id: 'customers',
              label: 'Customers',
              count: state.customers.length,
              icon: <Users className="w-3.5 h-3.5 text-[var(--primary)]" />,
            },
            {
              id: 'galleries',
              label: 'Drive Links',
              icon: <FolderClosed className="w-3.5 h-3.5 text-[var(--primary)]" />,
            },
            {
              id: 'hospitals',
              label: 'Hospitals',
              count: state.hospitals.length,
              icon: <Building2 className="w-3.5 h-3.5 text-[var(--primary)]" />,
            },
          ]}
        />
      </div>

      <div key={`cust-hub-${activeTab}`} className="totway-tab-enter">
        {activeTab === 'hospitals' ? (
          <HospitalsPage />
        ) : (
          <CustomersPage initialTab={activeTab === 'galleries' ? 'drive' : 'customers'} hideTopTabs />
        )}
      </div>
    </div>
  );
};
