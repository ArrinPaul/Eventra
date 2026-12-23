'use client';

import { useEffect, useState } from 'react';
import { removePushSubscription, savePushSubscription } from '@/app/actions/push';

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

/** Push messages for this browser. `isSupported` is false when the browser or the server cannot do it. */
export function useWebPush() {
  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!PUBLIC_KEY || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    setIsSupported(true);
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => registration?.pushManager.getSubscription())
      .then((subscription) => setIsSubscribed(!!subscription))
      .catch(() => {});
  }, []);

  const toggle = async () => {
    setLoading(true);
    try {
      await navigator.serviceWorker.register('/sw.js');
      const { pushManager } = await navigator.serviceWorker.ready;
      const existing = await pushManager.getSubscription();
      if (existing) {
        await removePushSubscription(existing.endpoint);
        await existing.unsubscribe();
        setIsSubscribed(false);
        return;
      }
      if ((await Notification.requestPermission()) !== 'granted') {
        throw new Error('Allow notifications for this site in your browser settings.');
      }
      const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUBLIC_KEY });
      await savePushSubscription(subscription.toJSON());
      setIsSubscribed(true);
    } finally {
      setLoading(false);
    }
  };

  return { isSupported, isSubscribed, loading, toggle };
}
