'use client';

import { useState } from 'react';
import { bulkIssueCertificates, getCheckedInAttendees, sendCertificateEmail } from '@/app/actions/certificates';
import { EmptyState } from '@/components/shared/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { fillCertificate } from '@/core/utils/certificate-generator';
import { useToast } from '@/hooks/use-toast';
import { certificatePdf } from './certificate-pdf';

export interface CertificateAttendee {
  id: string;
  name: string;
  email: string;
  ticketNumber: string;
  personalizedMessage?: string;
  status: 'pending' | 'sent' | 'failed' | 'downloading';
}

interface BulkDistributionProps {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  initialAttendees: CertificateAttendee[];
  templateHtml: string;
}

export function BulkDistributionClient({ eventId, eventTitle, eventDate, initialAttendees, templateHtml }: BulkDistributionProps) {
  const { toast } = useToast();
  const [attendees, setAttendees] = useState(initialAttendees);
  const [work, setWork] = useState<{ label: string; done: number; total: number } | null>(null);
  const ready = attendees.filter((a) => a.personalizedMessage);
  const unsent = ready.filter((a) => a.status !== 'sent');

  const send = async (attendee: CertificateAttendee) => {
    const status = await sendCertificateEmail(attendee.id).then(() => 'sent' as const, () => 'failed' as const);
    setAttendees((all) => all.map((a) => (a.id === attendee.id ? { ...a, status } : a)));
    return status === 'sent';
  };

  const sendAll = async () => {
    let failed = 0;
    for (const [i, attendee] of unsent.entries()) {
      setWork({ label: 'Sending emails', done: i, total: unsent.length });
      if (!(await send(attendee))) failed++;
    }
    setWork(null);
    toast({ title: failed ? `${failed} emails were not sent` : 'All emails sent', description: `${unsent.length - failed} of ${unsent.length} sent.`, variant: failed ? 'destructive' : 'default' });
  };

  /** Writes the certificates that are missing, 50 at a time, then shows them. */
  const prepare = async () => {
    const total = attendees.length - ready.length;
    try {
      let remaining = total;
      while (remaining > 0) {
        setWork({ label: 'Preparing', done: total - remaining, total });
        const result = await bulkIssueCertificates(eventId);
        if (result.count === 0) break;
        remaining = result.remaining;
      }
      const fresh = (await getCheckedInAttendees(eventId)) as CertificateAttendee[];
      setAttendees((old) => fresh.map((a) => ({ ...a, status: old.find((o) => o.id === a.id)?.status ?? a.status })));
      if (remaining > 0) toast({ title: `${remaining} certificates were not prepared`, description: 'Try again in a moment.', variant: 'destructive' });
    } catch {
      toast({ title: 'The certificates were not prepared', variant: 'destructive' });
    }
    setWork(null);
  };

  const downloadAll = async () => {
    const zip = new (await import('jszip')).default();
    let failed = 0;
    for (const [i, a] of ready.entries()) {
      setWork({ label: 'Making the PDFs', done: i, total: ready.length });
      try {
        const html = fillCertificate(templateHtml, { attendee_name: a.name, ticket_number: a.ticketNumber, custom_message: a.personalizedMessage ?? '', event_title: eventTitle, event_date: eventDate });
        zip.file(`certificate-${a.ticketNumber}.pdf`, (await certificatePdf(html)).output('blob'));
      } catch {
        failed++;
      }
    }
    const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `certificates-${eventId}.zip` });
    link.click();
    URL.revokeObjectURL(url);
    setWork(null);
    if (failed) toast({ title: `${failed} PDFs were not made`, variant: 'destructive' });
  };

  if (attendees.length === 0) return <EmptyState title="Nobody has checked in yet" description="Certificates go to people who checked in at the event." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-body-sm text-notion-ink-muted" role="status">
          {work ? `${work.label}: ${work.done} of ${work.total}` : `${attendees.length} checked in, ${ready.length - unsent.length} sent${attendees.length > ready.length ? `, ${attendees.length - ready.length} not prepared yet` : ''}`}
        </p>
        <div className="flex flex-wrap gap-2">
          {ready.length < attendees.length && <Button variant="outline" onClick={prepare} disabled={!!work}>Prepare {attendees.length - ready.length}</Button>}
          <Button variant="outline" onClick={downloadAll} disabled={!!work || ready.length === 0}>Download all (ZIP)</Button>
          <Button onClick={sendAll} disabled={!!work || unsent.length === 0}>Email {unsent.length} {unsent.length === 1 ? 'person' : 'people'}</Button>
        </div>
      </div>
      {work && <Progress value={(work.done / work.total) * 100} className="h-1" aria-label={work.label} />}
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {attendees.map((a) => (
          <li key={a.id} className="flex items-center gap-4 p-4">
            <div className="min-w-0 flex-1">
              <p className="truncate text-body-sm font-medium text-notion-ink">{a.name}</p>
              <p className="truncate text-caption text-notion-ink-muted">{a.email}</p>
              {a.personalizedMessage && <p className="mt-1 line-clamp-2 text-caption text-notion-ink-secondary">{a.personalizedMessage}</p>}
            </div>
            <Badge variant={a.status === 'sent' ? 'success' : a.status === 'failed' ? 'destructive' : 'secondary'}>
              {a.status === 'sent' ? 'Sent' : a.status === 'failed' ? 'Not sent' : a.personalizedMessage ? 'Ready' : 'Not prepared'}
            </Badge>
            <Button size="sm" variant="ghost" onClick={() => send(a)} disabled={!!work || !a.personalizedMessage}>{a.status === 'sent' ? 'Send again' : 'Send'}</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
