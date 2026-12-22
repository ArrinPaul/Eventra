'use client';

import { useEffect, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { usePolling } from '@/hooks/use-polling';
import { getNotifications } from '@/app/actions/notifications';

/**
 * Global component that watches for new notifications and shows a toast
 * and handles browser push notifications.
 * Email logic has been moved to server-side actions for better reliability.
 */
export function NotificationWatcher() {
  const { user } = useAuth();
  const { toast } = useToast();
  const seenUntilRef = useRef(Date.now());

  useEffect(() => {
    // 1. Request browser notification permission on mount
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission();
      }
    }
  }, []);

  usePolling(async () => {
    const fresh = (await getNotifications(5)).filter((n) => new Date(n.createdAt).getTime() > seenUntilRef.current);
    if (fresh.length === 0) return;
    seenUntilRef.current = Math.max(...fresh.map((n) => new Date(n.createdAt).getTime()));

    for (const n of fresh.reverse()) {
      toast({ title: n.title, description: n.message });
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(n.title, { body: n.message, icon: '/favicon.ico' });
      }
    }
  }, 30_000, !!user);

  return null;
}
