import Link from 'next/link';
import { format } from 'date-fns';
import { EventCover } from '@/components/shared/event-cover';
import { venueOf } from '@/core/utils/event-place';
import { cn } from '@/core/utils/utils';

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

function seatsOf(event: EventCardEvent) {
  const left = event.capacity ? event.capacity - (event.registeredCount ?? 0) : null;
  const few = !event.externalUrl && left !== null && left <= 10;
  const full = !event.externalUrl && left !== null && left <= 0;
  return { few, full, text: event.externalUrl ? 'On another site' : left === null ? 'Free' : left <= 0 ? 'Full' : few ? `${left} seats left` : 'Free' };
}

/** One event as a ticket: the date on the stub, then what, where and whether there is room. */
export function EventCard({ event, className }: { event: EventCardEvent; className?: string }) {
  const start = new Date(event.startDate);
  const seats = seatsOf(event);
  // Without a picture the whole ticket is yellow. The text stays dark in dark mode.
  const plain = !event.imageUrl && !seats.full;
  return (
    <Link href={`/events/${event.id}`} className={cn('event-ticket group flex h-full min-h-[136px] overflow-hidden rounded-xl border border-border bg-card hover:border-input', plain && 'paper bg-[#EBB23C]', className)}>
      <span className={cn('event-stub flex w-[72px] shrink-0 flex-col items-center justify-center sm:w-[88px]', seats.full ? 'bg-[#DCCFB4] text-[#54493A]' : 'bg-[#EBB23C] text-[#16120E]')}>
        <span className="font-poster text-[40px] leading-none sm:text-[48px]">{format(start, 'd')}</span>
        <span className="mt-1.5 text-body-sm font-medium">{format(start, 'MMM')}</span>
      </span>
      <div className="flex min-w-0 flex-1 flex-col p-4 md:px-5">
        <h3 className="line-clamp-2 text-balance font-poster text-[26px] uppercase leading-[1.1] text-notion-ink group-hover:text-brand">{event.title}</h3>
        <span className="mt-1.5 text-body-sm text-notion-ink-secondary">{format(start, 'EEEE, HH:mm')}</span>
        <span className="line-clamp-2 text-body-sm text-notion-ink-secondary">{venueOf(event.location)}</span>
        <span className="mt-auto flex flex-wrap items-center gap-x-3 pt-3 text-body-sm">
          <Seats seats={seats} />
          <span className="text-notion-ink-muted">{event.category}</span>
        </span>
      </div>
      {event.imageUrl && <EventCover event={event} className="hidden w-[160px] shrink-0 sm:flex" />}
    </Link>
  );
}

function Seats({ seats }: { seats: ReturnType<typeof seatsOf> }) {
  if (seats.full) return <span className="rounded bg-notion-ink px-2 font-medium text-background">Full</span>;
  return <span className={cn('font-medium', seats.few ? 'text-brand' : 'text-notion-ink')}>{seats.text}</span>;
}

/** The next event, across the whole width: the picture, then a red stub with the date. */
export function LeadEvent({ event }: { event: EventCardEvent }) {
  const start = new Date(event.startDate);
  const seats = seatsOf(event);
  return (
    <Link href={`/events/${event.id}`} className="lead-ticket group mb-6 grid overflow-hidden rounded-xl bg-ticket text-white md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <EventCover event={event} priority className="aspect-[16/9] md:aspect-auto md:min-h-[300px]" />
      <div className="lead-stub flex flex-col justify-between gap-6 p-5 md:px-8 md:py-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-end gap-3">
            <p className="font-poster text-[88px] leading-[0.9]">{format(start, 'd')}</p>
            <p><span className="block font-poster text-[32px] uppercase leading-none">{format(start, 'MMM')}</span><span className="mt-1.5 block text-body-md font-medium">{format(start, 'EEEE, HH:mm')}</span></p>
          </div>
          <p className="text-body-md font-medium">Next up</p>
        </div>
        <div>
          <h2 className="text-balance font-poster text-[40px] uppercase leading-[1.06] lg:text-[52px]">{event.title}</h2>
          <p className="mt-2 text-body-md">{venueOf(event.location)}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <span className="inline-flex h-11 items-center rounded-md bg-white px-5 text-body-md font-medium text-[#16120E] transition-colors group-hover:bg-[#F8F2E4]">{seats.full ? 'Join the waitlist' : event.externalUrl ? 'See the event' : 'Get a ticket'}</span>
            <span className="text-body-md">{seats.text}, {event.category}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
