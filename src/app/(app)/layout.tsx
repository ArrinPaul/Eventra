import { redirect } from 'next/navigation';
import { SignOutButton } from '@clerk/nextjs';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { getViewer } from '@/lib/auth';
import { getSettings } from '@/lib/settings';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const { supportEmail, maintenanceMode, lastMaintenanceAt: _last, ...features } = await getSettings();

  if (viewer.blocked === 'banned') {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
        <h1 className="text-3xl font-bold tracking-tight">Your account is blocked</h1>
        {viewer.banReason && <p>Reason: {viewer.banReason}</p>}
        {supportEmail && <p className="text-muted-foreground">If this is a mistake, write to {supportEmail}.</p>}
        <SignOutButton><Button variant="outline" className="w-fit">Sign out</Button></SignOutButton>
      </main>
    );
  }
  if (viewer.blocked === 'maintenance' || (maintenanceMode && !viewer.userId)) redirect('/maintenance');

  return <AppShell features={features}>{children}</AppShell>;
}
