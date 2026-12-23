import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getEventById } from '@/app/actions/events';
import { getFeedbackTemplates } from '@/app/actions/feedback';
import { PageHeader } from '@/components/layout/page-header';
import { FeedbackForm, type FeedbackQuestion } from '@/features/feedback/feedback-form';

export const metadata: Metadata = { title: 'Give feedback' };

export default async function EventFeedbackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getEventById(id);
  if (!event) notFound();

  const templates = await getFeedbackTemplates(id);
  const template = templates.find((t) => t.eventId === id) ?? templates[0];

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title={`How was ${event.title}?`}
        description={template?.description ?? 'It takes about a minute. The organizer does not see your name.'}
        back={{ href: `/events/${id}`, label: event.title }}
      />
      <FeedbackForm eventId={id} questions={(template?.questions as FeedbackQuestion[]) ?? []} />
    </div>
  );
}
