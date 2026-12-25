import type { Metadata } from 'next';
import Link from 'next/link';
import { format } from 'date-fns';
import { getRecommendations } from '@/app/actions/ai-recommendations';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { PeopleToMeet } from '@/features/dashboard/people-to-meet';

export const metadata: Metadata = { title: 'For you', description: 'Events, communities and people that match your interests.' };

export default async function ForYouPage() {
  const { events, communities, people } = await getRecommendations();
  return (
    <>
      <PageHeader title="For you" description="Picked from the interests in your profile">
        <Button asChild variant="outline"><Link href="/profile">Change interests</Link></Button>
      </PageHeader>
      <div className="space-y-10">
        <Section title="Events" empty={events.length === 0 && 'There are no new events right now.'}>
          {events.map((event) => <Row key={event.id} href={`/events/${event.id}`} title={event.title} meta={`${format(event.startDate, 'EEE d MMM, HH:mm')} · ${event.category}`} reason={event.reason} />)}
        </Section>
        <Section title="Communities" empty={communities.length === 0 && 'You have joined every open community.'}>
          {communities.map((community) => <Row key={community.id} href={`/community/${community.id}`} title={community.name} meta={community.category} reason={community.reason} />)}
        </Section>
        <section>
          <h2 className="mb-3 text-h3 text-notion-ink">People</h2>
          {people.length > 0 ? <PeopleToMeet people={people} /> : <p className="text-body-sm text-notion-ink-muted">There is nobody new to suggest.</p>}
        </section>
      </div>
    </>
  );
}

function Section({ title, empty, children }: { title: string; empty: string | false; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-h3 text-notion-ink">{title}</h2>
      {empty ? <p className="text-body-sm text-notion-ink-muted">{empty}</p> : <ul className="grid gap-3 md:grid-cols-2">{children}</ul>}
    </section>
  );
}

function Row({ href, title, meta, reason }: { href: string; title: string; meta: string; reason: string }) {
  return (
    <li>
      <Link href={href} className="flex h-full flex-col rounded-xl border border-border bg-card p-4 hover:border-input">
        <span className="font-mono text-xs text-notion-ink-muted">{meta}</span>
        <span className="mt-1 text-title text-notion-ink">{title}</span>
        <span className="mt-2 text-caption text-notion-ink-secondary">{reason}</span>
      </Link>
    </li>
  );
}
