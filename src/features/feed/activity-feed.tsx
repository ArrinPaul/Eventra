import { formatDistanceToNowStrict } from 'date-fns';

interface Activity {
  activity: { id: string; type: string; content: string | null; createdAt: Date | string };
  user?: { name: string | null } | null;
}

export function ActivityFeed({ initialActivities = [], global }: { initialActivities?: Activity[]; global?: boolean }) {
  if (initialActivities.length === 0) return <p className="text-body-sm text-notion-ink-muted">Nothing yet.</p>;
  return (
    <ul className="space-y-3">
      {initialActivities.map(({ activity, user }) => (
        <li key={activity.id} className="flex items-baseline justify-between gap-3 text-body-sm">
          <span className="min-w-0 text-notion-ink-secondary">
            {global && user?.name && <span className="font-medium text-notion-ink">{user.name}: </span>}
            {activity.content}
          </span>
          <time className="shrink-0 font-mono text-xs text-notion-ink-faint" dateTime={new Date(activity.createdAt).toISOString()}>
            {formatDistanceToNowStrict(new Date(activity.createdAt))}
          </time>
        </li>
      ))}
    </ul>
  );
}
