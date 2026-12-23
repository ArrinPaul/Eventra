'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { getEventAgenda, toggleSessionBookmark } from '@/app/actions/agenda';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { CalendarExportButton } from './calendar-export-button';

const TYPE_LABELS: Record<string, string> = { keynote: 'Keynote', talk: 'Talk', workshop: 'Workshop', panel: 'Panel', networking: 'Networking', break: 'Break' };
export const sessionTypeLabel = (type: string) => TYPE_LABELS[type] ?? 'Talk';

export function MultiTrackAgenda({ eventId, eventTitle }: { eventId: string; eventTitle: string }) {
  const { toast } = useToast();
  const [agenda, setAgenda] = useState<{ sessions: any[]; tracks: string[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [show, setShow] = useState('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setFailed(false);
    const result = await getEventAgenda(eventId).catch(() => null);
    if (result?.success) setAgenda(result);
    else setFailed(true);
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  const save = async (id: string) => {
    const result = await toggleSessionBookmark(id).catch(() => null);
    if (!result?.success) {
      toast({ title: 'The session was not saved', variant: 'destructive' });
      return;
    }
    setAgenda((old) => old && { ...old, sessions: old.sessions.map((s) => (s.id === id ? { ...s, isBookmarked: result.isBookmarked } : s)) });
  };

  if (failed) return <LoadError what="the agenda" onRetry={load} />;
  if (!agenda) return <p role="status" className="text-body-sm text-notion-ink-muted">Loading the agenda</p>;
  if (agenda.sessions.length === 0) return <EmptyState title="No sessions yet" description="The organizer has not added the agenda." />;

  const query = search.toLowerCase();
  const sessions = agenda.sessions.filter((s) =>
    (show === 'all' || (show === 'saved' ? s.isBookmarked : s.track === show.slice(6))) &&
    [s.title, s.speakerName, s.description, s.roomLocation].some((text) => text?.toLowerCase().includes(query))
  );
  const days = [...new Set(sessions.map((s) => format(new Date(s.startTime), 'EEEE d MMMM')))];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input type="search" aria-label="Search sessions" placeholder="Search sessions" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:max-w-56" />
        <Select value={show} onValueChange={setShow}>
          <SelectTrigger aria-label="Which sessions" className="sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sessions</SelectItem>
            <SelectItem value="saved">Saved by you</SelectItem>
            {agenda.tracks.map((track) => <SelectItem key={track} value={`track:${track}`}>{track}</SelectItem>)}
          </SelectContent>
        </Select>
        <CalendarExportButton allSessions={sessions} eventTitle={eventTitle} size="default" className="sm:ml-auto" />
      </div>
      {sessions.length === 0 && <EmptyState title="No sessions match" description="Try another word or track." />}
      {days.map((day) => (
        <section key={day}>
          <h3 className="mb-2 text-title text-notion-ink">{day}</h3>
          <ol className="divide-y divide-border rounded-xl border border-border bg-card">
            {sessions.filter((s) => format(new Date(s.startTime), 'EEEE d MMMM') === day).map((s) => (
              <li key={s.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:gap-5">
                <p className="tabular shrink-0 font-mono text-caption text-notion-ink-secondary sm:w-28">{format(new Date(s.startTime), 'HH:mm')} to {format(new Date(s.endTime), 'HH:mm')}</p>
                <div className="min-w-0 flex-1">
                  <h4 className="text-body-sm font-medium text-notion-ink">{s.title}</h4>
                  <p className="text-caption text-notion-ink-muted">
                    {[s.speakerName && (s.speakerTitle ? `${s.speakerName}, ${s.speakerTitle}` : s.speakerName), s.roomLocation, s.track, sessionTypeLabel(s.sessionType)].filter(Boolean).join(' · ')}
                  </p>
                  {s.description && <p className="mt-2 text-body-sm text-notion-ink-secondary">{s.description}</p>}
                </div>
                <Button size="sm" variant={s.isBookmarked ? 'secondary' : 'outline'} aria-pressed={s.isBookmarked} onClick={() => save(s.id)} className="self-start">{s.isBookmarked ? 'Saved' : 'Save'}</Button>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
