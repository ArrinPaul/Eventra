'use client';

import { useEffect, useState } from 'react';
import { addEventReaction, getEventReactions } from '@/app/actions/event-engagement';
import { cn } from '@/core/utils/utils';

const REACTIONS = [['❤️', 'Love'], ['🔥', 'Hot'], ['🎉', 'Celebrate'], ['😮', 'Wow'], ['👍', 'Like']] as const;

export function EventReactions({ eventId }: { eventId: string }) {
  const [counts, setCounts] = useState<Record<string, { count: number; me: boolean }>>({});

  useEffect(() => {
    getEventReactions(eventId).then((rows) => setCounts(Object.fromEntries(rows.map((r) => [r.emoji, { count: r.count, me: r.me }]))), () => {});
  }, [eventId]);

  const react = async (emoji: string) => {
    const result = await addEventReaction({ eventId, emoji }).catch(() => null);
    if (!result?.success) return;
    setCounts((old) => ({ ...old, [emoji]: { me: result.reacted, count: Math.max(0, (old[emoji]?.count ?? 0) + (result.reacted ? 1 : -1)) } }));
  };

  return (
    <div className="flex flex-wrap gap-2">
      {REACTIONS.map(([emoji, label]) => {
        const { count, me } = counts[emoji] ?? { count: 0, me: false };
        return (
          <button key={emoji} type="button" aria-label={`${label}, ${count}`} aria-pressed={me} onClick={() => react(emoji)} className={cn('flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-body-sm transition-colors', me ? 'border-notion-ink bg-accent' : 'border-border bg-card hover:border-input')}>
            {emoji}{count > 0 && <span className="tabular font-mono text-caption">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
