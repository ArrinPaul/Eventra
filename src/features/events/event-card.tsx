import Link from 'next/link';
import { format } from 'date-fns';
import { EventCover } from '@/components/shared/event-cover';
import { venueOf } from '@/core/utils/event-place';

export interface EventCardEvent {
  id: string;
  title: string;
  startDate: Date | string;
  location: unknown;
  category?: string | null;
  imageUrl?: string | null;
  externalUrl?: string | null;
  capacity?: number | null;
  registeredCount?: number | null;
}

export function EventCard({ event }: { event: EventCardEvent }) {
  const left = event.capacity ? event.capacity - (event.registeredCount ?? 0) : null;
  const seats = event.externalUrl ? 'On another site' : left === null ? 'Free' : left <= 0 ? 'Full' : left <= 10 ? `${left} seats left` : 'Free';
  return (
    <Link href={`/events/${event.id}`} className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card hover:border-input">
      <EventCover event={event} className="aspect-[16/9]" />
      <div className="flex flex-1 flex-col p-4">
        <p className="font-mono text-xs text-notion-ink-muted">{format(new Date(event.startDate), 'EEE d MMM, HH:mm')}</p>
        <h3 className="mt-1 line-clamp-2 text-title text-notion-ink group-hover:underline group-hover:underline-offset-4">{event.title}</h3>
        <p className="mt-1 truncate text-caption text-notion-ink-muted">{venueOf(event.location)}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-caption">
          <span className="text-notion-ink-muted">{event.category}</span>
          <span className={left !== null && left <= 10 && !event.externalUrl ? 'font-medium text-brand' : 'text-notion-ink-secondary'}>{seats}</span>
        </div>
      </div>
    </Link>
  );
}
