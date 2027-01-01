import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { SignOutButton } from '@/components/shared/sign-out-button';
import { NotificationWatcher } from '@/features/notifications/notification-watcher';
import { getViewer, hasAgreed } from '@/lib/auth';
import { getSettings } from '@/lib/settings';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const { supportEmail, maintenanceMode, lastMaintenanceAt: _last, ...features } = await getSettings();

  if (viewer.blocked === 'banned') {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
        <h1 className="text-h1 font-semibold">Your account is blocked</h1>
        {viewer.banReason && <p>Reason: {viewer.banReason}</p>}
        {supportEmail && <p className="text-muted-foreground">If this is a mistake, write to {supportEmail}.</p>}
        <SignOutButton />
      </main>
    );
  }
  if (viewer.blocked === 'maintenance' || (maintenanceMode && !viewer.userId)) redirect('/maintenance');
  if (viewer.userId && !(await hasAgreed(viewer.userId))) redirect('/agree');

  return (
    <>
      <AppShell features={features}>{children}</AppShell>
      <NotificationWatcher since={Date.now()} />
    </>
  );
}
