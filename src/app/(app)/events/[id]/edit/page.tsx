import type { Metadata } from 'next';
import { EventToolPage } from '@/components/layout/event-tool-page';
import { getEventById } from '@/app/actions/events';
import { TagManager } from '@/components/shared/tag-manager';
import { EventForm } from '@/features/events/event-form';
import { AttendancePredictor } from '@/features/organizer/attendance-predictor';
import { SocialPostGenerator } from '@/features/organizer/social-post-generator';
import { WebhookManager } from '@/features/organizer/webhook-manager';
import type { EventraEvent } from '@/types';

export const metadata: Metadata = { title: 'Edit event' };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getEventById(id);
  return (
    <EventToolPage eventId={id} title="Edit event">
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <EventForm event={event as unknown as EventraEvent} />
        <aside className="space-y-5">
          <section className="space-y-3 rounded-xl border border-border bg-card p-5">
            <h2 className="text-title text-notion-ink">Tags</h2>
            <TagManager eventId={id} />
          </section>
          <AttendancePredictor eventId={id} />
          <SocialPostGenerator eventId={id} />
          <WebhookManager eventId={id} />
        </aside>
      </div>
    </EventToolPage>
  );
}
