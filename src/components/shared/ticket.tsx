import Link from 'next/link';
import { format } from 'date-fns';
import { QRCodeSVG } from 'qrcode.react';
import { venueOf } from '@/core/utils/event-place';

interface TicketProps {
  event: { id: string; title: string; startDate: Date | string; location: unknown; category?: string | null };
  /** Without a ticket the stub shows the date only. */
  ticket?: { ticketNumber: string; entryCode?: string | null; qrCode?: string | null; status: string };
  children?: React.ReactNode;
}

/** A printed-looking ticket: the event on the left, the part you hand over on the right. */
export function Ticket({ event, ticket, children }: TicketProps) {
  const start = new Date(event.startDate);
  return (
    <article className="ticket flex flex-col bg-card md:flex-row">
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-6 p-5 md:p-6">
        <div>
          <p className="font-mono text-caption text-notion-ink-muted">{format(start, 'EEE d MMM, HH:mm')}</p>
          <h3 className="mt-3 max-w-xl text-balance font-poster text-[32px] uppercase leading-[1.08] text-notion-ink md:text-[40px]">
            <Link href={`/events/${event.id}`} className="hover:text-brand">{event.title}</Link>
          </h3>
          <p className="mt-3 text-body-sm text-notion-ink-secondary">{venueOf(event.location)}</p>
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
      <div className="ticket-stub flex items-center gap-4 bg-ticket p-4 text-white md:flex-col md:justify-center md:gap-3">
        {ticket?.qrCode ? (
          <div className="rounded-sm bg-white p-2">
            <QRCodeSVG value={ticket.qrCode} size={136} className="h-[88px] w-[88px] md:h-[136px] md:w-[136px]" title={`Entry code for ${event.title}`} />
          </div>
        ) : (
          <p className="font-poster text-[56px] leading-none">{format(start, 'd')}</p>
        )}
        <div className="md:text-center">
          {ticket?.entryCode && <p className="font-mono text-[20px] font-medium tracking-[0.08em]">{ticket.entryCode}</p>}
          <p className="font-mono text-xs text-white">{ticket ? ticket.ticketNumber : format(start, 'MMMM')}</p>
        </div>
      </div>
    </article>
  );
}
