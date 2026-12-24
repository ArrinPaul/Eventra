'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { getEvents } from '@/app/actions/events';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/use-auth';
import { useDebounce } from '@/hooks/use-debounce';
import { EVENT_CATEGORIES } from '@/lib/event-options';
import { EventCard, LeadEvent, type EventCardEvent } from './event-card';

const PAGE_SIZE = 12;
const ANY = 'any';
const DAYS = [[undefined, 'Any day'], ['today', 'Next 24 hours'], ['this-week', 'Next 7 days'], ['this-month', 'Next month']] as const;
const FILTERS = [
  { key: 'type', label: 'Where', any: 'Anywhere', options: [['physical', 'In person'], ['virtual', 'Online'], ['hybrid', 'In person and online']] },
  { key: 'category', label: 'What', any: 'All types', options: EVENT_CATEGORIES.map((name) => [name, name]) },
] as const;
type Filters = Partial<Record<'dateRange' | (typeof FILTERS)[number]['key'], string>>;

export default function ExploreClient() {
  const { isAuthenticated } = useAuth();
  const [events, setEvents] = useState<EventCardEvent[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Filters>({});
  const query = useDebounce(search, 400);
  // A slow answer must not replace a newer one.
  const latest = useRef(0);

  const load = useCallback(async (offset: number) => {
    const id = ++latest.current;
    if (offset === 0) setStatus('loading');
    else setLoadingMore(true);
    try {
      const rows: EventCardEvent[] = await getEvents({ search: query || undefined, ...filters, limit: PAGE_SIZE, offset });
      if (id !== latest.current) return;
      setEvents((old) => (offset === 0 ? rows : [...old, ...rows]));
      setHasMore(rows.length === PAGE_SIZE);
      setStatus('ready');
    } catch {
      if (id === latest.current && offset === 0) setStatus('failed');
    } finally {
      if (id === latest.current) setLoadingMore(false);
    }
  }, [query, filters]);

  useEffect(() => { load(0); }, [load]);

  const filtered = Boolean(search || Object.values(filters).some(Boolean));
  const reset = () => { setSearch(''); setFilters({}); };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <h1 className="font-poster text-[clamp(52px,6vw,88px)] uppercase leading-[1.04] text-notion-ink">What&rsquo;s on</h1>
        {isAuthenticated && <Link href="/calendar" className="pb-2 text-body-md font-medium text-notion-ink underline decoration-input underline-offset-4 hover:decoration-notion-ink">See it as a calendar</Link>}
      </div>
      <div role="group" aria-label="When" className="mb-3 flex flex-wrap gap-x-5 border-t-2 border-notion-ink pt-2 md:gap-x-7">
          {DAYS.map(([value, text]) => (
            <button key={text} type="button" aria-pressed={filters.dateRange === value} onClick={() => setFilters((old) => ({ ...old, dateRange: value }))}
              className="h-10 border-b-[3px] border-transparent text-body-md font-medium text-notion-ink-secondary hover:text-notion-ink aria-pressed:border-brand aria-pressed:text-notion-ink">{text}</button>
          ))}
      </div>
      <div className="mb-8 grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,1fr)_200px_200px]">
        <Input type="search" aria-label="Search events" placeholder="Name or topic" value={search} onChange={(e) => setSearch(e.target.value)} className="col-span-2 h-10 md:col-span-1" />
        {FILTERS.map(({ key, label, any, options }) => (
          <Select key={key} value={filters[key] ?? ANY} onValueChange={(value) => setFilters((old) => ({ ...old, [key]: value === ANY ? undefined : value }))}>
            <SelectTrigger aria-label={label} className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={ANY}>{any}</SelectItem>{options.map(([value, text]) => <SelectItem key={value} value={value}>{text}</SelectItem>)}</SelectContent>
          </Select>
        ))}
      </div>

      {status === 'failed' ? (
        <LoadError what="events" onRetry={() => load(0)} />
      ) : status === 'loading' ? (
        <div role="status" className="grid gap-4 lg:grid-cols-2">
          <span className="sr-only">Loading events</span>
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[136px] rounded-xl" />)}
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title={filtered ? 'No events match' : 'No events yet'}
          description={filtered ? 'Try another word, or clear the filters.' : 'New events show up here as soon as organizers publish them.'}
          actionLabel={filtered ? 'Clear filters' : undefined}
          actionOnClick={filtered ? reset : undefined}
        />
      ) : (
        <>
          {!filtered && <LeadEvent event={events[0]} />}
          <div className="grid gap-4 lg:grid-cols-2">
            {(filtered ? events : events.slice(1)).map((event) => <EventCard key={event.id} event={event} className="lg:last:odd:col-span-2" />)}
          </div>
          {hasMore && (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" onClick={() => load(events.length)} disabled={loadingMore}>{loadingMore ? 'Loading' : 'Show more'}</Button>
            </div>
          )}
        </>
      )}

      {!isAuthenticated && status === 'ready' && (
        <section className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-xl bg-[#16120E] p-6 text-[#F8F2E4] md:p-10">
          <h2 className="max-w-[16ch] font-poster text-[clamp(40px,5vw,72px)] uppercase leading-[1.06]">Yours could be on this list</h2>
          <div className="max-w-[36ch]">
            <p className="text-[17px] leading-[1.5]">Tickets, a guest list and a scanner for the door. It is free.</p>
            <Link href="/register" className="mt-5 inline-flex h-11 items-center rounded-md bg-[#F8F2E4] px-5 text-body-md font-medium text-[#16120E] transition-colors hover:bg-white">Run an event</Link>
          </div>
        </section>
      )}
    </>
  );
}
