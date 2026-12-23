import { getMyAgenda } from '@/app/actions/agenda';
import AgendaClient from '@/features/agenda/agenda-client';

export default async function AgendaPage() {
  return <AgendaClient initialSessions={await getMyAgenda()} />;
}
