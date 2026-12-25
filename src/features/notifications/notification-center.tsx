'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { X } from 'lucide-react';
import { deleteNotification, markAllNotificationsRead, markNotificationRead, type getNotifications } from '@/app/actions/notifications';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { cn } from '@/core/utils/utils';

type Notification = Awaited<ReturnType<typeof getNotifications>>[number];

export function NotificationCenter({ initial }: { initial: Notification[] }) {
  const [items, setItems] = useState(initial);
  const unread = items.filter((n) => !n.read).length;

  const read = (id: string) => {
    setItems((all) => all.map((n) => (n.id === id ? { ...n, read: true } : n)));
    markNotificationRead(id).catch(() => {});
  };
  const readAll = async () => {
    await markAllNotificationsRead();
    setItems((all) => all.map((n) => ({ ...n, read: true })));
  };
  const remove = async (id: string) => {
    setItems((all) => all.filter((n) => n.id !== id));
    await deleteNotification(id).catch(() => {});
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Notifications" description={unread > 0 ? `${unread} unread` : undefined}>
        {unread > 0 && <Button variant="outline" onClick={readAll}>Mark all as read</Button>}
      </PageHeader>
      {items.length === 0 ? (
        <EmptyState title="Nothing new" description="Ticket news, reminders and messages from organizers show up here." />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {items.map((n) => {
            const body = (
              <>
                <span className={cn('block text-body-sm text-notion-ink', !n.read && 'font-medium')}>{!n.read && <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-brand align-middle"><span className="sr-only">Unread</span></span>}{n.title}</span>
                <span className="mt-0.5 block text-caption text-notion-ink-secondary">{n.message}</span>
                <span className="mt-1 block text-xs text-notion-ink-muted">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</span>
              </>
            );
            return (
              <li key={n.id} className="flex items-start gap-2 pr-3">
                {n.link ? (
                  <Link href={n.link} onClick={() => !n.read && read(n.id)} className="min-w-0 flex-1 p-4 hover:bg-notion-sunken">{body}</Link>
                ) : (
                  <button type="button" onClick={() => !n.read && read(n.id)} className="min-w-0 flex-1 p-4 text-left">{body}</button>
                )}
                <Button size="icon" variant="ghost" className="mt-3 h-8 w-8" onClick={() => remove(n.id)} aria-label={`Delete "${n.title}"`}><X /></Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
