'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { getEventUpdates } from '@/app/actions/event-updates';

/** What the organizer wrote under Updates, newest first. Nothing when there is none. */
export function EventNews({ eventId }: { eventId: string }) {
  const [updates, setUpdates] = useState<Awaited<ReturnType<typeof getEventUpdates>>>([]);
  useEffect(() => { getEventUpdates(eventId).then(setUpdates).catch(() => {}); }, [eventId]);
  if (updates.length === 0) return null;
  return (
    <section>
      <h2 className="text-h3 text-notion-ink">News from the organizer</h2>
      <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
        {updates.map((update) => (
          <li key={update.id} className="p-4">
            <h3 className="text-title text-notion-ink">{update.title}</h3>
            <p className="mt-1 whitespace-pre-wrap break-words text-body-sm text-notion-ink-secondary">{update.content}</p>
            <p className="mt-2 text-caption text-notion-ink-muted">{format(new Date(update.createdAt), 'd MMM yyyy, HH:mm')}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
