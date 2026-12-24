'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/core/utils/utils';

/** The pages that belong to running one event. */
export function EventToolsNav({ eventId }: { eventId: string }) {
  const pathname = usePathname();
  const items = [
    [`/events/${eventId}/edit`, 'Details'],
    [`/organizer/collab/${eventId}`, 'Team and guests'],
    [`/events/${eventId}/tasks`, 'Tasks'],
    [`/events/${eventId}/updates`, 'Updates'],
    [`/events/${eventId}/map/edit`, 'Map'],
    [`/organizer/media/${eventId}`, 'Photos'],
    [`/events/${eventId}/stakeholders`, 'Partners'],
    [`/events/${eventId}/issues`, 'Problems'],
    [`/events/${eventId}/report`, 'Report'],
  ];
  return (
    <nav aria-label="Run this event" className="-mt-2 mb-6 overflow-x-auto border-b border-border">
      <ul className="flex w-max gap-5">
        {items.map(([href, label]) => (
          <li key={href}>
            <Link href={href} aria-current={pathname === href ? 'page' : undefined} className={cn('block border-b-2 py-2.5 text-body-sm', pathname === href ? 'border-brand font-medium text-notion-ink' : 'border-transparent text-notion-ink-secondary hover:text-notion-ink')}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
