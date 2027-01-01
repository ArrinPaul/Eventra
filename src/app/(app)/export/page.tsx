import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getEvents } from '@/app/actions/events';
import { getUserRegistrations } from '@/app/actions/registrations';
import { PageHeader } from '@/components/layout/page-header';
import { ExportButton } from '@/components/shared/export-button';
import { auth } from '@/lib/auth';
import { requireAuth } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Your data' };

const day = (date: Date | string) => new Date(date).toISOString().slice(0, 10);

export default async function ExportPage() {
  const { userId } = await auth();
  if (!userId) redirect('/login');
  const [me, events, tickets] = await Promise.all([requireAuth(), getEvents({ organizerId: userId, limit: 1000 }), getUserRegistrations()]);

  const { embedding: _numbers, ...profile } = me;
  const files = [
    { name: 'Profile', filename: 'my-profile', rows: [Object.fromEntries(Object.entries(profile).map(([key, value]) => [key, value === null || typeof value !== 'object' ? value : JSON.stringify(value)]))] },
    {
      name: 'Tickets', filename: 'my-tickets',
      rows: tickets.map(({ ticket, event }) => ({ event: event.title, ticket: ticket.ticketNumber, status: ticket.status, registered: day(ticket.purchaseDate) })),
    },
    {
      name: 'Events you organize', filename: 'my-events',
      rows: events.map((e) => ({ title: e.title, category: e.category, date: day(e.startDate), format: e.type, capacity: e.capacity, registered: e.registeredCount })),
    },
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Your data" description="Download it as a spreadsheet (CSV) or as JSON" />
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {files.map((file) => (
          <li key={file.name} className="flex items-center gap-4 p-4">
            <div className="flex-1"><h2 className="text-body-sm font-medium text-notion-ink">{file.name}</h2><p className="text-caption text-notion-ink-muted">{file.rows.length === 0 ? 'None yet' : `${file.rows.length} ${file.rows.length === 1 ? 'row' : 'rows'}`}</p></div>
            {file.rows.length > 0 && <ExportButton data={file.rows} filename={file.filename} title={file.name} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
