import { redirect } from 'next/navigation';
import { getEvents } from '@/app/actions/events';
import { LandingPage } from '@/features/home/landing-page';
import { getViewer } from '@/lib/auth';

export default async function Page() {
  const viewer = await getViewer();
  if (viewer.userId || viewer.blocked) redirect('/home');
  // The page still works when the events cannot be read. It only leaves that part out.
  const events = await getEvents({ limit: 5 }).catch(() => []);
  return <LandingPage events={events} />;
}
