import Link from 'next/link';
import type { Metadata } from 'next';
import { getAIConnectionRecommendations } from '@/app/actions/ai-recommendations';
import { getEvents } from '@/app/actions/events';
import { getActivityFeed } from '@/app/actions/feed';
import { getUserStats } from '@/app/actions/gamification';
import { getReferral } from '@/app/actions/referrals';
import { getUserRegistrations } from '@/app/actions/registrations';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Ticket } from '@/components/shared/ticket';
import { Button } from '@/components/ui/button';
import { InviteFriends } from '@/features/dashboard/invite-friends';
import { PeopleToMeet } from '@/features/dashboard/people-to-meet';
import { EventCard } from '@/features/events/event-card';
import { ActivityFeed } from '@/features/feed/activity-feed';
import { requireAuth } from '@/lib/auth-utils';
import { getSettings } from '@/lib/settings';

export const metadata: Metadata = { title: 'Home' };

const Section = ({ title, href, link, children }: { title: string; href?: string; link?: string; children: React.ReactNode }) => (
  <section>
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="text-h3 text-notion-ink">{title}</h2>
      {href && <Link href={href} className="text-caption text-notion-ink-muted underline-offset-4 hover:text-notion-ink hover:underline">{link}</Link>}
    </div>
    {children}
  </section>
);

export default async function HomePage() {
  const user = await requireAuth();
  const [registrations, events, activities, stats, people, referral, settings] = await Promise.all([
    getUserRegistrations(),
    getEvents({ limit: 12 }),
    getActivityFeed(5),
    getUserStats(user.id),
    getAIConnectionRecommendations(),
    getReferral(),
    getSettings(),
  ]);

  const now = Date.now();
  const coming = registrations
    .filter(({ ticket, event }) => ['confirmed', 'checked-in'].includes(ticket.status) && event.endDate.getTime() > now)
    .sort((a, b) => a.event.startDate.getTime() - b.event.startDate.getTime());
  const next = coming[0];
  const mine = new Set(registrations.map(({ event }) => event.id));
  const suggested = events.filter((event) => !mine.has(event.id) && event.endDate.getTime() > now).slice(0, 3);

  return (
    <>
      <PageHeader
        title={next ? 'Your next event' : 'Home'}
        description={coming.length > 1 ? `You have tickets for ${coming.length} upcoming events` : undefined}
      >
        <Button asChild variant="outline"><Link href="/explore">Explore events</Link></Button>
      </PageHeader>

      {next ? (
        <Ticket event={next.event} ticket={next.ticket}>
          <Button asChild size="sm"><Link href="/tickets">Open tickets</Link></Button>
          <Button asChild size="sm" variant="ghost"><Link href="/agenda">Plan your sessions</Link></Button>
        </Ticket>
      ) : (
        <EmptyState title="No tickets yet" description="Register for an event and your ticket shows up here." actionLabel="Explore events" actionHref="/explore" />
      )}

      <div className="mt-10 grid gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-10">
          {suggested.length > 0 && (
            <Section title="Coming up on Eventra" href="/explore" link="See all">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {suggested.map((event) => <EventCard key={event.id} event={event} />)}
              </div>
            </Section>
          )}
          {people.length > 0 && (
            <Section title="People to meet" href="/networking" link="Networking">
              <PeopleToMeet people={people.slice(0, 4)} />
            </Section>
          )}
        </div>
        <aside className="space-y-10">
          {settings.gamificationEnabled && stats && (
            <Section title="Your points" href="/gamification" link="Details">
              <dl className="grid grid-cols-3 rounded-xl border border-border bg-card">
                {[['Points', stats.xp], ['Level', stats.level], ['Attended', stats.attended]].map(([label, value]) => (
                  <div key={label} className="border-l border-border p-4 first:border-l-0">
                    <dt className="text-xs text-notion-ink-muted">{label}</dt>
                    <dd className="tabular mt-1 text-h2 text-notion-ink">{Number(value ?? 0).toLocaleString('en')}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}
          {settings.gamificationEnabled && <Section title="Invite friends"><InviteFriends {...referral} /></Section>}
          <Section title="Recent activity"><ActivityFeed initialActivities={activities} /></Section>
        </aside>
      </div>
    </>
  );
}
