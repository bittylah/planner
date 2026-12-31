import { AppShell } from '@/components/layout/app-shell';
import { HabitsPageView } from '@/components/habits/habits-view';

export default function HabitsPage() {
  return (
    <AppShell>
      <HabitsPageView />
    </AppShell>
  );
}
