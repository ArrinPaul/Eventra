import Link from 'next/link';
import { format } from 'date-fns';
import { EmptyState } from './empty-state';

interface ListedEvent { id: string; title: string; startDate: Date | string; registeredCount?: number | null; status?: string }

/** The organizer's events, one row each, with the actions the page needs. */
export function EventList<T extends ListedEvent>({ events, children }: { events: T[]; children: (event: T) => React.ReactNode }) {
  if (events.length === 0) {
    return <EmptyState title="You have no events yet" description="Create one and it shows up here." actionLabel="Create an event" actionHref="/events/create" />;
  }
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {events.map((event) => (
        <li key={event.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <Link href={`/events/${event.id}`} className="block truncate text-body-sm font-medium text-notion-ink hover:underline hover:underline-offset-4">{event.title}</Link>
            <p className="text-caption text-notion-ink-muted">
              {format(new Date(event.startDate), 'd MMM yyyy')}, {event.registeredCount ?? 0} registered{event.status === 'draft' ? ', draft' : event.status === 'cancelled' ? ', cancelled' : ''}
            </p>
          </div>
          <div className="flex items-center gap-1">{children(event)}</div>
        </li>
      ))}
    </ul>
  );
}
