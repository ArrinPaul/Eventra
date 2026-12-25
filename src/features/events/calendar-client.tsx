'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { venueOf } from '@/core/utils/event-place';
import { cn } from '@/core/utils/utils';

interface CalendarEvent { id: string; title: string; startDate: Date | string; location: unknown }
const WEEK = { weekStartsOn: 1 } as const;

export function CalendarClient({ events }: { events: CalendarEvent[] }) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [picked, setPicked] = useState(() => new Date());

  const days = useMemo(() => eachDayOfInterval({ start: startOfWeek(month, WEEK), end: endOfWeek(endOfMonth(month), WEEK) }), [month]);
  const on = (day: Date) => events.filter((event) => isSameDay(new Date(event.startDate), day));
  const shown = on(picked);

  return (
    <>
      <PageHeader title={format(month, 'MMMM yyyy')} back={{ href: '/explore', label: 'Explore events' }}>
        <Button size="sm" variant="outline" onClick={() => { setMonth(startOfMonth(new Date())); setPicked(new Date()); }}>Today</Button>
        <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month"><ChevronLeft /></Button>
        <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"><ChevronRight /></Button>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div aria-hidden="true" className="grid grid-cols-7 border-b border-border text-xs text-notion-ink-muted">
            {days.slice(0, 7).map((day) => <span key={day.getDay()} className="px-2 py-2">{format(day, 'EEE')}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-px bg-border">
            {days.map((day) => {
              const list = on(day);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => setPicked(day)}
                  aria-pressed={isSameDay(day, picked)}
                  aria-label={`${format(day, 'd MMMM')}, ${list.length} ${list.length === 1 ? 'event' : 'events'}`}
                  className={cn('flex min-h-16 flex-col gap-1 p-1.5 text-left hover:bg-notion-sunken md:min-h-24 md:p-2', isSameDay(day, picked) ? 'bg-notion-sunken' : 'bg-card', !isSameMonth(day, month) && 'text-notion-ink-faint')}
                >
                  <span className={cn('tabular text-caption', isToday(day) && 'flex h-6 w-6 items-center justify-center rounded-sm bg-ticket text-white')}>{format(day, 'd')}</span>
                  {list.slice(0, 2).map((event) => <span key={event.id} className="hidden w-full truncate text-xs text-notion-ink md:block">{event.title}</span>)}
                  {list.length > 2 && <span className="hidden text-xs text-notion-ink-muted md:block">{list.length - 2} more</span>}
                  {list.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-brand md:hidden" />}
                </button>
              );
            })}
          </div>
        </div>

        <section aria-live="polite">
          <h2 className="mb-3 text-h3 text-notion-ink">{format(picked, 'EEEE d MMMM')}</h2>
          {shown.length === 0 ? (
            <p className="text-body-sm text-notion-ink-muted">Nothing on this day.</p>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {shown.map((event) => (
                <li key={event.id}>
                  <Link href={`/events/${event.id}`} className="block p-4 hover:bg-notion-sunken">
                    <span className="font-mono text-xs text-notion-ink-muted">{format(new Date(event.startDate), 'HH:mm')}</span>
                    <span className="block text-body-sm font-medium text-notion-ink">{event.title}</span>
                    <span className="block text-caption text-notion-ink-muted">{venueOf(event.location)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
