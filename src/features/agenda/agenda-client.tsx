'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { CalendarPlus } from 'lucide-react';
import { toggleSessionBookmark, type MyAgendaSession } from '@/app/actions/agenda';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { generateGoogleCalendarUrl } from '@/core/utils/calendar-export';
import { useToast } from '@/hooks/use-toast';

export default function AgendaClient({ initialSessions }: { initialSessions: MyAgendaSession[] }) {
  const { toast } = useToast();
  const [sessions, setSessions] = useState(initialSessions);
  const [onlyMine, setOnlyMine] = useState(false);

  const toggle = async (session: MyAgendaSession) => {
    const set = (isBookmarked: boolean) => setSessions((all) => all.map((s) => (s.id === session.id ? { ...s, isBookmarked } : s)));
    set(!session.isBookmarked);
    const result = await toggleSessionBookmark(session.id).catch(() => ({ success: false as const }));
    if (!result.success) {
      set(session.isBookmarked);
      toast({ title: 'Your plan was not saved', variant: 'destructive' });
      return;
    }
    const clash =
      !session.isBookmarked &&
      sessions.find((s) => s.isBookmarked && s.id !== session.id && s.startTime < session.endTime && s.endTime > session.startTime);
    if (clash) toast({ title: 'Two sessions at the same time', description: `"${clash.title}" is also in your plan.` });
  };

  const days = new Map<string, MyAgendaSession[]>();
  for (const session of sessions) {
    if (onlyMine && !session.isBookmarked) continue;
    const day = format(session.startTime, 'EEEE d MMMM');
    days.set(day, [...(days.get(day) ?? []), session]);
  }

  return (
    <>
      <PageHeader title="Agenda" description="Sessions at the events you registered for">
        <Label htmlFor="only-mine" className="text-caption">Only my plan</Label>
        <Switch id="only-mine" checked={onlyMine} onCheckedChange={setOnlyMine} />
      </PageHeader>

      {days.size === 0 && (
        <EmptyState
          title={onlyMine ? 'Your plan is empty' : 'No upcoming sessions'}
          description={onlyMine ? 'Turn off "Only my plan" and add the sessions you want to see.' : 'They show up here after you register for an event with an agenda.'}
        />
      )}

      <div className="space-y-8">
        {[...days].map(([day, list]) => (
          <section key={day}>
            <h2 className="mb-3 text-h3 text-notion-ink">{day}</h2>
            <ol className="divide-y divide-border rounded-xl border border-border bg-card">
              {list.map((session) => (
                <li key={session.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:gap-5">
                  <p className="tabular shrink-0 font-mono text-caption text-notion-ink-secondary md:w-28">{format(session.startTime, 'HH:mm')} to {format(session.endTime, 'HH:mm')}</p>
                  <div className="min-w-0 flex-1">
                    <p className="text-body-sm font-medium text-notion-ink">{session.title}</p>
                    <p className="text-caption text-notion-ink-muted">{[session.eventTitle, session.speakerName, session.roomLocation ?? session.track].filter(Boolean).join(' · ')}</p>
                    {session.matches && <p className="mt-1 text-caption text-brand">You like {session.matches}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                      <a href={generateGoogleCalendarUrl(session)} target="_blank" rel="noopener noreferrer" aria-label={`Add ${session.title} to Google Calendar`} title="Add to Google Calendar"><CalendarPlus strokeWidth={1.5} /></a>
                    </Button>
                    <Button size="sm" variant={session.isBookmarked ? 'secondary' : 'outline'} aria-pressed={session.isBookmarked} onClick={() => toggle(session)}>
                      {session.isBookmarked ? 'In my plan' : 'Add to plan'}
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}
