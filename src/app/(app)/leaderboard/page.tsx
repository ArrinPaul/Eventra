import type { Metadata } from 'next';
import Link from 'next/link';
import { getLeaderboard } from '@/app/actions/users';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/core/utils/utils';
import { auth } from '@/lib/auth';

export const metadata: Metadata = { title: 'Leaderboard' };

export default async function LeaderboardPage() {
  const [{ userId }, people] = await Promise.all([auth(), getLeaderboard()]);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Leaderboard" description="Most points so far" back={{ href: '/gamification', label: 'Points and badges' }} />
      {people.length === 0 ? (
        <EmptyState title="Nobody has points yet" />
      ) : (
        <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {people.map((person, i) => (
            <li key={person.id} className={cn(person.id === userId && 'bg-brand-soft')}>
              <Link href={`/profile/${person.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-notion-sunken">
                <span className={cn('tabular w-8 shrink-0', i < 3 ? 'font-poster text-[24px] leading-none text-notion-ink' : 'text-body-sm text-notion-ink-muted')}>{i + 1}</span>
                <Avatar className="h-8 w-8"><AvatarImage src={person.image ?? undefined} alt="" /><AvatarFallback>{person.name?.charAt(0)}</AvatarFallback></Avatar>
                <span className="min-w-0 flex-1 truncate text-body-sm font-medium text-notion-ink">{person.name}{person.id === userId && <span className="font-normal text-notion-ink-muted"> (you)</span>}</span>
                <span className="tabular text-body-sm text-notion-ink">{person.points.toLocaleString('en')}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
