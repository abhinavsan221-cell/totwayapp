import React from 'react';
import { CreditCard, FileText, Receipt } from 'lucide-react';
import { useStudio } from '../../store/StudioContext';
import { SegmentedTabs } from '../../components/ui/Primitives';
import { ExpensesPage } from '../expenses/ExpensesPage';
import { InvoicesPage } from '../invoices/InvoicesPage';

export type MoneyHubTab = 'invoices' | 'payments' | 'expenses';

export const MoneyHubPage: React.FC<{ activeTab: MoneyHubTab }> = ({ activeTab }) => {
  const { state, setActiveNav } = useStudio();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<MoneyHubTab>
          ariaLabel="Studio money sections"
          value={activeTab}
          onChange={(next) => setActiveNav(next)}
          items={[
            {
              id: 'invoices',
              label: 'Invoices',
              count: state.invoices.length,
              icon: <FileText className="w-3.5 h-3.5 text-[var(--primary)]" />,
            },
            {
              id: 'payments',
              label: 'Payments',
              count: state.payments.length,
              icon: <CreditCard className="w-3.5 h-3.5 text-[var(--primary)]" />,
            },
            {
              id: 'expenses',
              label: 'Expenses',
              count: (state.expenses ?? []).length,
              icon: <Receipt className="w-3.5 h-3.5 text-[var(--primary)]" />,
            },
          ]}
        />
      </div>

      <div key={`money-hub-${activeTab}`} className="totway-tab-enter">
        {activeTab === 'expenses' ? (
          <ExpensesPage />
        ) : (
          <InvoicesPage initialTab={activeTab === 'payments' ? 'payments' : 'invoices'} hideTopTabs />
        )}
      </div>
    </div>
  );
};
