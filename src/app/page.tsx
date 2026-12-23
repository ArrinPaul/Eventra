import { redirect } from 'next/navigation';
import LandingPage from '@/features/home/landing-page';
import { getViewer } from '@/lib/auth';

export default async function Page() {
  const viewer = await getViewer();
  if (viewer.userId || viewer.blocked) redirect('/home');
  return <LandingPage />;
}
