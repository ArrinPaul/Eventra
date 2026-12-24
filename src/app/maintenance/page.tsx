import { redirect } from 'next/navigation';
import Link from 'next/link';
import { MessagePage } from '@/components/layout/message-page';
import { Button } from '@/components/ui/button';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Back soon' };

export default async function MaintenancePage() {
  const { maintenanceMode, supportEmail } = await getSettings();
  if (!maintenanceMode) redirect('/');
  return (
    <MessagePage title="Back soon" actions={<Button asChild><Link href="/explore">Try again</Link></Button>}>
      <p>We are working on Eventra. Your events and tickets are safe.</p>
      {supportEmail && <p>Is it urgent? Write to <a className="underline underline-offset-4" href={`mailto:${supportEmail}`}>{supportEmail}</a>.</p>}
    </MessagePage>
  );
}
