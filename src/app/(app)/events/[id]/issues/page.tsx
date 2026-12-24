import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getEventById } from '@/app/actions/events';
import { EventToolPage } from '@/components/layout/event-tool-page';
import { PageHeader } from '@/components/layout/page-header';
import { IssueList } from '@/features/events/issue-list';
import { IssueForm } from '@/features/events/issue-form';
import { validateEventOwnership } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Problems' };

/** Guests report a problem here. The event's team sees what was reported. */
export default async function IssuesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isTeam = await validateEventOwnership(id).then(() => true, () => false);
  if (isTeam) return <EventToolPage eventId={id} title="Problems" description="What your guests reported"><IssueList eventId={id} /></EventToolPage>;

  const event = await getEventById(id);
  if (!event) notFound();
  return (
    <>
      <PageHeader title="Report a problem" description="The organizer gets your message with your name and email." back={{ href: `/events/${id}`, label: event.title }} />
      <IssueForm eventId={id} />
    </>
  );
}
