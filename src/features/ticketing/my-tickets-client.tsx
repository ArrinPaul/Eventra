'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRefresh } from '@/hooks/use-refresh';
import { format } from 'date-fns';
import { QRCodeSVG } from 'qrcode.react';
import { renderToStaticMarkup } from 'react-dom/server';
import { cancelRegistration, type getUserRegistrations } from '@/app/actions/registrations';
import { PageHeader } from '@/components/layout/page-header';
import { AddToCalendarButton } from '@/components/shared/add-to-calendar-button';
import { EmptyState } from '@/components/shared/empty-state';
import { Ticket } from '@/components/shared/ticket';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { venueOf } from '@/core/utils/event-place';
import { escapeHtml } from '@/core/utils/utils';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';

type Registration = Awaited<ReturnType<typeof getUserRegistrations>>[number];

const STATUS: Record<string, string> = { pending: 'Pending', 'checked-in': 'Checked in', cancelled: 'Cancelled', refunded: 'Refunded', expired: 'Not used' };

/** Opens a page with only the ticket on it and prints it; the browser can save that as a PDF. */
function printTicket({ ticket, event }: Registration, holder: string) {
  const page = window.open('', '_blank');
  if (!page) return false;
  const qr = renderToStaticMarkup(<QRCodeSVG value={ticket.qrCode ?? ''} size={180} />);
  page.document.write(`<!doctype html><title>Ticket for ${escapeHtml(event.title)}</title><style>
    body{font:14px/1.5 Arial,sans-serif;color:#16120e;margin:32px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .t{display:flex;max-width:680px;border:1px solid #16120e;border-radius:12px;overflow:hidden}
    .b{flex:1;padding:24px}.s{width:220px;padding:20px;background:#c9361d;color:#fff;text-align:center;border-left:2px dashed #fff}
    h1{font:400 34px/1.1 Impact,sans-serif;text-transform:uppercase;margin:12px 0}.q{background:#fff;padding:10px;display:inline-block}.m{font-family:monospace}
  </style><div class="t"><div class="b"><div class="m">${format(event.startDate, 'EEEE d MMMM yyyy, HH:mm')}</div><h1>${escapeHtml(event.title)}</h1>
    <div>${escapeHtml(venueOf(event.location))}</div><p>${escapeHtml(holder)}</p></div>
    <div class="s"><div class="q">${qr}</div><div class="m" style="font-size:22px;margin-top:10px">${escapeHtml(ticket.entryCode ?? '')}</div><div class="m">${escapeHtml(ticket.ticketNumber)}</div></div></div>`);
  page.document.close();
  page.focus();
  page.print();
  return true;
}

export default function MyTicketsClient({ registrations }: { registrations: Registration[] }) {
  const refresh = useRefresh();
  const { user } = useAuth();
  const { toast } = useToast();
  const wanted = useSearchParams().get('event');
  const now = Date.now();
  const usable = (r: Registration) => r.event.endDate.getTime() > now && ['confirmed', 'checked-in', 'pending'].includes(r.ticket.status);
  const [open, setOpen] = useState<Registration | null>(() => registrations.find((r) => r.event.id === wanted && usable(r)) ?? null);

  const upcoming = registrations.filter(usable).sort((a, b) => a.event.startDate.getTime() - b.event.startDate.getTime());
  const past = registrations.filter((r) => !usable(r));

  const cancel = async ({ ticket }: Registration) => {
    const result = await cancelRegistration(ticket.id).catch(() => null);
    if (result?.success) {
      toast({ title: 'Ticket cancelled', description: 'Your seat is free for someone else.' });
      refresh();
    } else {
      toast({ title: 'The ticket was not cancelled', variant: 'destructive' });
    }
  };

  const print = (registration: Registration) => {
    if (!printTicket(registration, user?.name ?? '')) toast({ title: 'Your browser blocked the page', description: 'Allow pop-ups for Eventra and try again.', variant: 'destructive' });
  };

  return (
    <>
      <PageHeader title="Tickets" description="Show the code at the door. Staff can also type the six digits." />
      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming<span className="font-mono text-xs text-notion-ink-faint">{upcoming.length}</span></TabsTrigger>
          <TabsTrigger value="past">Past<span className="font-mono text-xs text-notion-ink-faint">{past.length}</span></TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="space-y-5">
          {upcoming.length === 0 && <EmptyState title="No tickets yet" description="Register for an event and your ticket shows up here." actionLabel="Explore events" actionHref="/explore" />}
          {upcoming.map((r) => (
            <Ticket key={r.ticket.id} event={r.event} ticket={r.ticket}>
              {r.ticket.status !== 'confirmed' && <Badge variant="secondary">{STATUS[r.ticket.status]}</Badge>}
              <Button size="sm" onClick={() => setOpen(r)}>Show code</Button>
              <Button size="sm" variant="outline" onClick={() => print(r)}>Print or save PDF</Button>
              <AddToCalendarButton event={{ ...r.event, location: venueOf(r.event.location) }} size="sm" variant="outline" label="Calendar" />
              {r.ticket.status === 'confirmed' && r.event.startDate.getTime() > now && (
                <AlertDialog>
                  <AlertDialogTrigger asChild><Button size="sm" variant="ghost">Cancel ticket</Button></AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel your ticket for {r.event.title}?</AlertDialogTitle>
                      <AlertDialogDescription>Your seat goes to someone else. If the event fills up, you may not get it back.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep it</AlertDialogCancel>
                      <AlertDialogAction onClick={() => cancel(r)}>Cancel ticket</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </Ticket>
          ))}
        </TabsContent>

        <TabsContent value="past">
          {past.length === 0 ? (
            <EmptyState title="Nothing here yet" description="Used, cancelled and old tickets are kept here." />
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {past.map(({ ticket, event }) => (
                <li key={ticket.id} className="flex items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-body-sm font-medium text-notion-ink">{event.title}</p>
                    <p className="font-mono text-xs text-notion-ink-muted">{format(event.startDate, 'd MMM yyyy')}, {ticket.ticketNumber}</p>
                  </div>
                  <Badge variant={ticket.status === 'checked-in' ? 'success' : 'secondary'}>{STATUS[ticket.status] ?? 'Not used'}</Badge>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={!!open} onOpenChange={() => setOpen(null)}>
        <DialogContent className="max-w-sm">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.event.title}</DialogTitle>
                <DialogDescription>{format(open.event.startDate, 'EEE d MMM, HH:mm')}, {venueOf(open.event.location)}</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col items-center gap-4 rounded-lg bg-white p-6 text-black">
                <QRCodeSVG value={open.ticket.qrCode ?? ''} size={240} className="h-auto w-full max-w-[240px]" title="Your entry code" />
                {open.ticket.entryCode && <p className="font-mono text-[32px] font-medium leading-none tracking-[0.12em]">{open.ticket.entryCode}</p>}
              </div>
              <p className="text-center text-caption text-notion-ink-muted">If the code will not scan, read out the six digits.</p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
