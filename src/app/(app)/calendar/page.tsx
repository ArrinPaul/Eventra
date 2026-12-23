import type { Metadata } from 'next';
import { getCalendarEvents } from '@/app/actions/events';
import { CalendarClient } from '@/features/events/calendar-client';

export const metadata: Metadata = { title: 'Calendar' };

export default async function CalendarPage() {
  return <CalendarClient events={await getCalendarEvents()} />;
}
