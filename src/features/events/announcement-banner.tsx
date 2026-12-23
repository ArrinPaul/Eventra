'use client';

import { useCallback, useEffect, useState } from 'react';
import { getActiveAnnouncements } from '@/app/actions/announcements';
import { cn } from '@/core/utils/utils';
import { usePolling } from '@/hooks/use-polling';

type Announcement = Awaited<ReturnType<typeof getActiveAnnouncements>>[number];
const TONE: Record<string, string> = { warning: 'bg-data-warning-soft', urgent: 'bg-data-negative-soft' };

export function AnnouncementBanner({ eventId }: { eventId: string }) {
  const [items, setItems] = useState<Announcement[]>([]);
  // A failed refresh keeps what is already on the page.
  const load = useCallback(async () => { await getActiveAnnouncements(eventId).then(setItems, () => {}); }, [eventId]);
  useEffect(() => { load(); }, [load]);
  usePolling(load, 60_000);

  if (items.length === 0) return null;
  return (
    <div className="mb-6 space-y-2" aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className={cn('rounded-lg px-4 py-3', TONE[item.type] ?? 'bg-notion-sunken')}>
          <p className="text-xs text-notion-ink-muted">From the organizer</p>
          <p className="mt-0.5 text-body-sm font-medium text-notion-ink">{item.content}</p>
        </div>
      ))}
    </div>
  );
}
