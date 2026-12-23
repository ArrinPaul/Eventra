'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { CalendarPlus, Check, Plus } from 'lucide-react';
import { toggleSessionBookmark, type MyAgendaSession } from '@/app/actions/agenda';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');

function googleCalendarUrl(session: MyAgendaSession) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: session.title,
    details: session.description ?? '',
    location: session.roomLocation ?? '',
    dates: `${stamp(session.startTime)}/${stamp(session.endTime)}`,
  });
  return `https://www.google.com/calendar/render?${params}`;
}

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
    const day = format(session.startTime, 'EEEE, d MMMM');
    days.set(day, [...(days.get(day) ?? []), session]);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">Agenda</h1>
          <p className="text-muted-foreground">Sessions at the events you registered for.</p>
        </div>
        <div className="flex items-center gap-3">
          <Switch id="only-mine" checked={onlyMine} onCheckedChange={setOnlyMine} />
          <Label htmlFor="only-mine">Only my plan</Label>
        </div>
      </div>

      {days.size === 0 && (
        <p className="rounded-xl border border-dashed border-border p-16 text-center text-muted-foreground">
          {onlyMine ? 'You have not added any sessions yet.' : 'No upcoming sessions. They show up here after you register for an event with an agenda.'}
        </p>
      )}

      {[...days].map(([day, list]) => (
        <section key={day} className="space-y-4">
          <h2 className="text-xl font-semibold">{day}</h2>
          {list.map((session) => (
            <Card key={session.id}>
              <CardContent className="flex flex-col gap-4 p-6 md:flex-row md:items-center">
                <p className="shrink-0 font-mono text-sm md:w-32">{format(session.startTime, 'HH:mm')} to {format(session.endTime, 'HH:mm')}</p>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold">{session.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {[session.eventTitle, session.speakerName, session.roomLocation ?? session.track].filter(Boolean).join(', ')}
                  </p>
                  {session.matches && <Badge variant="secondary">Matches your interest in {session.matches}</Badge>}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="icon" asChild>
                    <a href={googleCalendarUrl(session)} target="_blank" rel="noopener noreferrer" aria-label={`Add ${session.title} to Google Calendar`}><CalendarPlus className="h-4 w-4" /></a>
                  </Button>
                  <Button variant={session.isBookmarked ? 'secondary' : 'default'} onClick={() => toggle(session)}>
                    {session.isBookmarked ? <><Check className="mr-2 h-4 w-4" /> In my plan</> : <><Plus className="mr-2 h-4 w-4" /> Add to plan</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}
