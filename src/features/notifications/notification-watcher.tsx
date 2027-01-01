'use client';

import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { usePolling } from '@/hooks/use-polling';
import { getNotifications } from '@/app/actions/notifications';

// Outside the component, so leaving the app pages and coming back shows nothing twice.
let seenUntil = 0;

/**
 * Global component that watches for new notifications and shows a toast
 * and handles browser push notifications.
 * `since` is the server's time when the page was made: a person's own clock can be wrong.
 */
export function NotificationWatcher({ since }: { since: number }) {
  const { user } = useAuth();
  const { toast } = useToast();

  usePolling(async () => {
    seenUntil = Math.max(seenUntil, since);
    const fresh = (await getNotifications(5)).filter((n) => new Date(n.createdAt).getTime() > seenUntil);
    if (fresh.length === 0) return;
    seenUntil = Math.max(...fresh.map((n) => new Date(n.createdAt).getTime()));

    for (const n of fresh.reverse()) {
      toast({ title: n.title, description: n.message });
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(n.title, { body: n.message, icon: '/favicon.ico' });
      }
    }
  }, 30_000, !!user);

  return null;
}
