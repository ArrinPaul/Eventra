import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { format } from 'date-fns';
import { getEventById } from '@/app/actions/events';
import { getEventFeedbackAnalytics, getFeedbackTemplates } from '@/app/actions/feedback';
import { PageHeader } from '@/components/layout/page-header';
import { BarList, Panel, Stat, StatRow } from '@/components/shared/charts';
import { EmptyState } from '@/components/shared/empty-state';
import { calculateFeedbackAverages } from '@/core/utils/nps-analytics';
import { AskForFeedback } from '@/features/feedback/ask-for-feedback';
import type { FeedbackQuestion } from '@/features/feedback/feedback-form';
import { validateEventOwnership } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Feedback' };

const outOf5 = (value: number) => (value > 0 ? `${value.toFixed(1)}` : 'None');

export default async function FeedbackResultsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const allowed = await validateEventOwnership(eventId).then(() => true, () => false);
  const event = allowed && (await getEventById(eventId));
  if (!event) notFound();

  const [{ total, nps, feedbackList }, templates] = await Promise.all([getEventFeedbackAnalytics(eventId), getFeedbackTemplates(eventId)]);
  const averages = calculateFeedbackAverages(feedbackList);
  const questions = (templates.find((t) => t.eventId === eventId)?.questions ?? []) as FeedbackQuestion[];
  const answersTo = (question: FeedbackQuestion) => feedbackList.map((f) => (f.responses as Record<string, unknown> | null)?.[question.id]).filter((a) => a !== undefined && a !== '');
  const comments = feedbackList.filter((f) => f.comment?.trim());

  return (
    <>
      <PageHeader title="Feedback" description={event.title} back={{ href: '/organizer/feedback', label: 'Feedback' }}><AskForFeedback eventId={eventId} /></PageHeader>
      {total === 0 ? <EmptyState title="No answers yet" description="Guests who checked in can answer once the event is over." /> : (
        <div className="space-y-6">
          <StatRow>
            <Stat label="Average rating" value={outOf5(averages.overallRating)} note="out of 5" />
            <Stat label="Answers" value={total} />
            <Stat label="Would recommend it" value={nps === null ? 'Not asked yet' : nps > 0 ? `+${nps}` : nps} note="from -100 to +100, above 0 is good" />
          </StatRow>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title="Ratings"><BarList rows={[5, 4, 3, 2, 1].map((stars) => ({ label: stars === 1 ? '1 star' : `${stars} stars`, value: averages.ratingDistribution[stars] }))} /></Panel>
            <Panel title="Average per part" note="Out of 5">
              <dl className="divide-y divide-border">
                {[['Venue', averages.venueRating], ['Speakers', averages.contentRating], ['Organization', averages.organizationRating]].map(([label, value]) => (
                  <div key={label} className="flex justify-between py-3 text-body-sm"><dt className="text-notion-ink">{label}</dt><dd className="tabular font-mono text-notion-ink-secondary">{outOf5(value as number)}</dd></div>
                ))}
              </dl>
            </Panel>
            {questions.map((question) => {
              const answers = answersTo(question);
              const counts = new Map<string, number>();
              answers.forEach((a) => counts.set(String(a), (counts.get(String(a)) ?? 0) + 1));
              return (
                <Panel key={question.id} title={question.label} note={`${answers.length} answered`}>
                  {question.type === 'text'
                    ? <ul className="max-h-72 space-y-3 overflow-y-auto text-body-sm text-notion-ink-secondary">{answers.map((a, i) => <li key={i} className="border-l-2 border-border pl-3">{String(a)}</li>)}</ul>
                    : <BarList rows={[...counts].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label: question.type === 'rating' ? `${label} of 5` : label, value }))} />}
                </Panel>
              );
            })}
          </div>
          {comments.length > 0 && (
            <section>
              <h2 className="text-h3 text-notion-ink">Comments</h2>
              <p className="text-caption text-notion-ink-muted">Without names, as the form promises.</p>
              <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
                {comments.map((f) => (
                  <li key={f.id} className="p-4">
                    <p className="max-w-[68ch] whitespace-pre-wrap break-words text-body-sm text-notion-ink">{f.comment}</p>
                    <p className="mt-1.5 text-caption text-notion-ink-muted">{f.rating} of 5, {format(new Date(f.createdAt), 'd MMM yyyy')}{f.allowTestimonial && '. You may quote this.'}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
