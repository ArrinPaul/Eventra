import type { Metadata } from 'next';
import Link from 'next/link';
import { format } from 'date-fns';
import { getCertificateTemplates, getCheckedInAttendees } from '@/app/actions/certificates';
import { getEvents } from '@/app/actions/events';
import { PageHeader } from '@/components/layout/page-header';
import { EventList } from '@/components/shared/event-list';
import { Button } from '@/components/ui/button';
import { DEFAULT_CERTIFICATE_HTML } from '@/core/utils/certificate-generator';
import { BulkDistributionClient } from '@/features/certificates/bulk-distribution-client';
import { CertificateTemplateBuilder } from '@/features/certificates/certificate-template-builder';
import { validateRole } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Certificates' };

const back = { href: '/organizer/certificates', label: 'Certificates' };

export default async function OrganizerCertificatesPage({ searchParams }: { searchParams: Promise<{ design?: string; send?: string }> }) {
  const user = await validateRole(['organizer', 'admin']);
  const { design, send } = await searchParams;
  const events = await getEvents({ organizerId: user.id, limit: 200 });
  const event = events.find((e) => e.id === (design ?? send));

  if (event) {
    const templates = await getCertificateTemplates(event.id);
    const template = templates.find((t) => t.eventId === event.id);
    if (design) return <CertificateTemplateBuilder eventId={event.id} eventTitle={event.title} template={template} />;
    return (
      <>
        <PageHeader title="Send certificates" description={event.title} back={back}>
          <Button asChild variant="outline"><Link href={`/organizer/certificates?design=${event.id}`}>Change the design</Link></Button>
        </PageHeader>
        <BulkDistributionClient
          eventId={event.id}
          eventTitle={event.title}
          eventDate={format(event.startDate, 'd MMMM yyyy')}
          initialAttendees={(await getCheckedInAttendees(event.id)) as any}
          templateHtml={template?.html ?? templates[0]?.html ?? DEFAULT_CERTIFICATE_HTML}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Certificates" description="Design a certificate, then send it to everyone who checked in" />
      <EventList events={events}>
        {(e) => (
          <>
            <Button asChild size="sm" variant="ghost"><Link href={`/organizer/certificates?design=${e.id}`}>Design</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href={`/organizer/certificates?send=${e.id}`}>Send</Link></Button>
          </>
        )}
      </EventList>
    </>
  );
}
