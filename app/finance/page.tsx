import { AppShell } from '@/components/layout/app-shell';
import { FinanceView } from '@/components/finance/finance-view';

export default function FinancePage() {
  return (
    <AppShell>
      <FinanceView />
    </AppShell>
  );
}
