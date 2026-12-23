'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { getEvents } from '@/app/actions/events';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/core/utils/utils';
import { useDebounce } from '@/hooks/use-debounce';
import { EVENT_CATEGORIES } from '@/lib/event-options';
import { EventCard, type EventCardEvent } from './event-card';

const PAGE_SIZE = 12;
const TYPES = [['physical', 'In person'], ['virtual', 'Online'], ['hybrid', 'Both']] as const;

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'h-8 shrink-0 whitespace-nowrap rounded-md border px-3 text-caption transition-colors',
        on ? 'border-notion-ink bg-notion-primary text-notion-on-primary' : 'border-border bg-card text-notion-ink-secondary hover:border-input'
      )}
    >
      {children}
    </button>
  );
}

export default function ExploreClient() {
  const [events, setEvents] = useState<EventCardEvent[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const query = useDebounce(search, 400);
  // A slow answer must not replace a newer one.
  const latest = useRef(0);

  const load = useCallback(async (offset: number) => {
    const id = ++latest.current;
    if (offset === 0) setStatus('loading');
    else setLoadingMore(true);
    try {
      const rows: EventCardEvent[] = await getEvents({ search: query || undefined, category: category ?? undefined, type: type ?? undefined, limit: PAGE_SIZE, offset });
      if (id !== latest.current) return;
      setEvents((old) => (offset === 0 ? rows : [...old, ...rows]));
      setHasMore(rows.length === PAGE_SIZE);
      setStatus('ready');
    } catch {
      if (id === latest.current && offset === 0) setStatus('failed');
    } finally {
      if (id === latest.current) setLoadingMore(false);
    }
  }, [query, category, type]);

  useEffect(() => { load(0); }, [load]);

  const filtered = Boolean(search || category || type);
  const reset = () => { setSearch(''); setCategory(null); setType(null); };

  return (
    <>
      <PageHeader title="Explore events">
        <Button asChild variant="outline"><Link href="/calendar">Calendar</Link></Button>
      </PageHeader>
      <div className="mb-6 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-notion-ink-faint" strokeWidth={1.5} />
            <Input type="search" aria-label="Search events" placeholder="Search by name or topic" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <div className="flex gap-2" role="group" aria-label="Format">
            {TYPES.map(([value, label]) => <Chip key={value} on={type === value} onClick={() => setType(type === value ? null : value)}>{label}</Chip>)}
          </div>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Category">
          <Chip on={!category} onClick={() => setCategory(null)}>All</Chip>
          {EVENT_CATEGORIES.map((name) => <Chip key={name} on={category === name} onClick={() => setCategory(category === name ? null : name)}>{name}</Chip>)}
        </div>
      </div>

      {status === 'failed' ? (
        <LoadError what="events" onRetry={() => load(0)} />
      ) : status === 'loading' ? (
        <div role="status" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <span className="sr-only">Loading events</span>
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-72 rounded-xl" />)}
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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
          {hasMore && (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" onClick={() => load(events.length)} disabled={loadingMore}>{loadingMore ? 'Loading' : 'Show more'}</Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
