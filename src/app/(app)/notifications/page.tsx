import type { Metadata } from 'next';
import { getNotifications } from '@/app/actions/notifications';
import { NotificationCenter } from '@/features/notifications/notification-center';

export const metadata: Metadata = { title: 'Notifications' };

export default async function NotificationsPage() {
  return <NotificationCenter initial={await getNotifications(50)} />;
}
