import { AppShell } from '@/components/layout/app-shell';
import { NotesView } from '@/components/notes/notes-view';

export default function NotesPage() {
  return (
    <AppShell>
      <NotesView />
    </AppShell>
  );
}
