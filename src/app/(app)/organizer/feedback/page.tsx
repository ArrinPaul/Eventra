import type { Metadata } from 'next';
import Link from 'next/link';
import { getManagedEvents } from '@/app/actions/events';
import { getFeedbackTemplates } from '@/app/actions/feedback';
import { PageHeader } from '@/components/layout/page-header';
import { EventList } from '@/components/shared/event-list';
import { Button } from '@/components/ui/button';
import { FeedbackTemplateBuilder } from '@/features/feedback/feedback-template-builder';
import { requirePermissionOrRedirect } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Feedback' };

export default async function OrganizerFeedbackPage({ searchParams }: { searchParams: Promise<{ questions?: string }> }) {
  await requirePermissionOrRedirect('run_events');
  const { questions } = await searchParams;
  const events = await getManagedEvents();
  const event = events.find((e) => e.id === questions);

  if (event) {
    const template = (await getFeedbackTemplates(event.id)).find((t) => t.eventId === event.id);
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Your questions" description={event.title} back={{ href: '/organizer/feedback', label: 'Feedback' }} />
        <FeedbackTemplateBuilder eventId={event.id} template={template} />
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Feedback" description="Add your own questions, then read what people said" />
      <EventList events={events}>
        {(e) => (
          <>
            <Button asChild size="sm" variant="ghost"><Link href={`/organizer/feedback?questions=${e.id}`}>Questions</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href={`/organizer/feedback/${e.id}`}>Answers</Link></Button>
          </>
        )}
      </EventList>
    </>
  );
}
