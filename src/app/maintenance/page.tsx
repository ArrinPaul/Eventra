import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Back soon | Eventra' };

export default async function MaintenancePage() {
  const { maintenanceMode, supportEmail } = await getSettings();
  if (!maintenanceMode) redirect('/');

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-4xl font-bold tracking-tight">We will be back soon</h1>
      <p className="text-muted-foreground">Eventra is being updated. Your events and tickets are safe.</p>
      {supportEmail && <p className="text-muted-foreground">Need something urgently? Write to <a className="underline" href={`mailto:${supportEmail}`}>{supportEmail}</a>.</p>}
      <Button asChild className="w-fit"><Link href="/explore">Try again</Link></Button>
    </main>
  );
}
