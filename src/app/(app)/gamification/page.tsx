import type { Metadata } from 'next';
import Link from 'next/link';
import { format } from 'date-fns';
import { and, desc, eq, like, or } from 'drizzle-orm';
import { getChallenges } from '@/app/actions/challenges';
import { getUserBadges, getUserStats } from '@/app/actions/gamification';
import { PageHeader } from '@/components/layout/page-header';
import { BadgeIcon } from '@/components/shared/badge-icon';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/core/utils/utils';
import { JoinChallenge } from '@/features/gamification/join-challenge';
import { requireAuth } from '@/lib/auth-utils';
import { db } from '@/lib/db';
import { badges, notifications } from '@/lib/db/schema';

export const metadata: Metadata = { title: 'Points and badges' };

export default async function GamificationPage() {
  const user = await requireAuth();
  // Reading the challenges can pay out a finished one, so it runs before the totals are read.
  const challenges = await getChallenges();
  const [mine, stats, all, history] = await Promise.all([
    getUserBadges(user.id),
    getUserStats(user.id),
    db.select().from(badges),
    // shortcut: the history is read from the "+50 points" notifications, so deleting one hides that line. Add a points table if people need a full record.
    db
      .select({ id: notifications.id, title: notifications.title, message: notifications.message, createdAt: notifications.createdAt })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), or(like(notifications.title, '+% points'), like(notifications.title, '+% XP!'))))
      .orderBy(desc(notifications.createdAt))
      .limit(50),
  ]);

  const xp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  // Same rule as awardXP: level = floor(sqrt(points / 100)) + 1.
  const from = (level - 1) ** 2 * 100;
  const next = level ** 2 * 100;
  const earned = new Set(mine.map(({ badge }) => badge.id));

  return (
    <>
      <PageHeader title="Points and badges" description="You get points for registering, checking in, posting and finishing challenges">
        <Button asChild variant="outline"><Link href="/leaderboard">Leaderboard</Link></Button>
      </PageHeader>

      <section className="mb-8 rounded-xl border border-border bg-card p-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-caption text-notion-ink-muted">Your points</p>
            <p className="tabular font-poster text-[56px] leading-none text-notion-ink">{xp.toLocaleString('en')}</p>
          </div>
          <p className="text-right text-body-sm text-notion-ink-secondary">Level {level}<br /><span className="text-notion-ink-muted">{(next - xp).toLocaleString('en')} points to level {level + 1}</span></p>
        </div>
        <Progress value={((xp - from) / (next - from)) * 100} className="mt-4 h-1.5" aria-label={`Progress to level ${level + 1}`} />
      </section>

      <Tabs defaultValue="challenges">
        <TabsList>
          <TabsTrigger value="challenges">Challenges</TabsTrigger>
          <TabsTrigger value="badges">Badges<span className="font-mono text-xs text-notion-ink-faint">{earned.size}/{all.length}</span></TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="challenges">
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {challenges.map((challenge) => (
              <li key={challenge.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6">
                <div className="min-w-0 flex-1">
                  <h2 className="text-body-sm font-medium text-notion-ink">{challenge.description}</h2>
                  <p className="text-caption text-notion-ink-muted">{challenge.xpReward} points</p>
                </div>
                {challenge.completed ? (
                  <p className="text-body-sm text-data-positive">Done, points added</p>
                ) : challenge.joined ? (
                  <div className="w-full sm:w-48">
                    <p className="tabular mb-1 text-right text-caption text-notion-ink-muted">{challenge.progress} of {challenge.target}</p>
                    <Progress value={(challenge.progress / challenge.target) * 100} className="h-1.5" aria-label={challenge.description} />
                  </div>
                ) : (
                  <JoinChallenge id={challenge.id} />
                )}
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="badges">
          {all.length === 0 ? (
            <EmptyState title="No badges yet" description="An admin has to add them first." />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {all.map((badge) => {
                const has = earned.has(badge.id);
                return (
                  <li key={badge.id} className={cn('flex items-start gap-3 rounded-xl border p-4', has ? 'border-border bg-card' : 'border-dashed border-input')}>
                    <BadgeIcon name={badge.icon} className={cn('mt-0.5 h-5 w-5', has ? 'text-brand' : 'text-notion-ink-faint')} />
                    <div>
                      <p className="text-body-sm font-medium text-notion-ink">{badge.name}{!has && <span className="font-normal text-notion-ink-muted">, not yet</span>}</p>
                      <p className="text-caption text-notion-ink-muted">{badge.description}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="history">
          {history.length === 0 ? (
            <EmptyState title="Nothing yet" description="Register for an event to get your first points." actionLabel="Explore events" actionHref="/explore" />
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {history.map((entry) => (
                <li key={entry.id} className="flex items-baseline justify-between gap-4 p-4 text-body-sm">
                  <span className="min-w-0 text-notion-ink-secondary">{entry.message}<span className="block font-mono text-xs text-notion-ink-faint">{format(entry.createdAt, 'd MMM yyyy')}</span></span>
                  <span className="tabular shrink-0 font-medium text-notion-ink">{entry.title.replace(/ (XP!|points)$/, '')}</span>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}
