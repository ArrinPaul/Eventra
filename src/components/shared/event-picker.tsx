'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Switches the page to another event by changing ?eventId= in the address. */
export function EventPicker({ events, value }: { events: { id: string; title: string }[]; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  if (events.length < 2) return null;
  return (
    <Select value={value} onValueChange={(id) => router.push(`${pathname}?eventId=${id}`)}>
      <SelectTrigger aria-label="Event" className="w-full sm:w-64"><SelectValue /></SelectTrigger>
      <SelectContent>{events.map((event) => <SelectItem key={event.id} value={event.id}>{event.title}</SelectItem>)}</SelectContent>
    </Select>
  );
}
