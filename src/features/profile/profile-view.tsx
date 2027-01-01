import Link from 'next/link';
import { format } from 'date-fns';
import { getUserBadges, getUserStats } from '@/app/actions/gamification';
import { BadgeIcon } from '@/components/shared/badge-icon';
import { FollowButton } from '@/components/shared/follow-button';
import { ReportButton } from '@/components/shared/report-button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { isEnabled } from '@/lib/settings';
import { EditProfileDialog, type EditableProfile } from './edit-profile-dialog';

interface Person { id: string; name: string | null; image: string | null; role: string; bio: string | null; createdAt: Date }

/** A profile page. `own` is set on your own page and fills the edit form. */
export async function ProfileView({ person, own }: { person: Person; own?: EditableProfile }) {
  const [stats, badges, points] = await Promise.all([getUserStats(person.id), getUserBadges(person.id), isEnabled('gamificationEnabled')]);
  const facts = [['Events attended', stats?.attended ?? 0], ['Posts', stats?.posts ?? 0], ...(points ? [['Points', stats?.points ?? 0], ['Level', stats?.level ?? 1]] : [])] as [string, number][];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <Avatar className="h-20 w-20">
          <AvatarImage src={person.image ?? undefined} alt="" className="object-cover" />
          <AvatarFallback className="text-h1">{person.name?.charAt(0) ?? '?'}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h1 className="text-h1 text-notion-ink">{person.name ?? 'No name yet'}</h1>
          <p className="mt-1 text-body-sm capitalize text-notion-ink-muted">{person.role}, <span className="normal-case">joined {format(person.createdAt, 'MMMM yyyy')}</span></p>
          {person.bio ? (
            <p className="mt-3 max-w-prose whitespace-pre-wrap text-body-md text-notion-ink-secondary">{person.bio}</p>
          ) : (
            own && <p className="mt-3 text-body-sm text-notion-ink-muted">Add a sentence about you, so people know who they are meeting.</p>
          )}
        </div>
        <div className="flex gap-2">
          {own ? (
            <>
              <Button asChild variant="outline"><Link href="/settings">Settings</Link></Button>
              <EditProfileDialog profile={own} />
            </>
          ) : (
            <>
              <FollowButton userId={person.id} />
              <ReportButton kind="person" targetId={person.id} size="default" />
            </>
          )}
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="bg-card p-4">
            <dt className="text-xs text-notion-ink-muted">{label}</dt>
            <dd className="tabular mt-1 text-h2 text-notion-ink">{value.toLocaleString('en')}</dd>
          </div>
        ))}
      </dl>

      {points && (
        <section>
          <h2 className="mb-3 text-h3 text-notion-ink">Badges</h2>
          {badges.length === 0 ? (
            <p className="text-body-sm text-notion-ink-muted">{own ? 'Check in at an event to get your first one.' : 'None yet.'}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {badges.map(({ badge, awardedAt }) => (
                <li key={badge.id} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
                  <BadgeIcon name={badge.icon} className="mt-0.5 h-5 w-5 text-brand" />
                  <div>
                    <p className="text-body-sm font-medium text-notion-ink">{badge.name}</p>
                    <p className="text-caption text-notion-ink-muted">{badge.description}</p>
                    <p className="mt-1 font-mono text-xs text-notion-ink-faint">{format(awardedAt, 'd MMM yyyy')}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
