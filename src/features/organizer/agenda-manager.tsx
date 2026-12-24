'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { createAgendaSession, deleteAgendaSession, getEventAgenda, updateAgendaSession, type CreateAgendaSessionInput } from '@/app/actions/agenda';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { sessionTypeLabel } from '@/features/agenda/multi-track-agenda';
import { useToast } from '@/hooks/use-toast';

const TYPES = ['talk', 'keynote', 'workshop', 'panel', 'networking', 'break'] as const;
type Session = Awaited<ReturnType<typeof getEventAgenda>>['sessions'][number];

const formOf = (start: Date, end: Date, session?: Session) => ({
  title: session?.title ?? '', track: session?.track ?? 'Main stage', sessionType: (session?.sessionType ?? 'talk') as (typeof TYPES)[number],
  date: format(start, 'yyyy-MM-dd'), from: format(start, 'HH:mm'), to: format(end, 'HH:mm'),
  speakerName: session?.speakerName ?? '', speakerTitle: session?.speakerTitle ?? '', roomLocation: session?.roomLocation ?? '', description: session?.description ?? '',
});

export function AgendaManager({ eventId, eventStart }: { eventId: string; eventStart: string }) {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Session | null>(null);
  const [form, setForm] = useState(() => formOf(new Date(eventStart), new Date(new Date(eventStart).getTime() + 45 * 60_000)));
  const [busy, setBusy] = useState(false);
  const set = (changes: Partial<typeof form>) => setForm((old) => ({ ...old, ...changes }));

  const load = useCallback(async () => {
    setFailed(false);
    const result = await getEventAgenda(eventId).catch(() => null);
    if (result?.success) setSessions(result.sessions);
    else setFailed(true);
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  const add = () => {
    // A new session starts when the last one ends.
    const last = sessions?.at(-1);
    const start = new Date(last?.endTime ?? eventStart);
    setEditing(null);
    setForm({ ...formOf(start, new Date(start.getTime() + 45 * 60_000)), track: last?.track ?? 'Main stage' });
    setOpen(true);
  };
  const edit = (session: Session) => {
    setEditing(session);
    setForm(formOf(new Date(session.startTime), new Date(session.endTime), session));
    setOpen(true);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const { date, from, to, ...fields } = form;
    const start = new Date(`${date}T${from}`);
    const end = new Date(`${date}T${to}`);
    if (end <= start) return toast({ title: 'Check the times', description: 'The session must end after it starts.', variant: 'destructive' });
    setBusy(true);
    const input: CreateAgendaSessionInput = { ...fields, eventId, startTime: start.toISOString(), endTime: end.toISOString() };
    const result = await (editing ? updateAgendaSession(editing.id, input) : createAgendaSession(input)).catch(() => null);
    setBusy(false);
    if (!result?.success) return toast({ title: 'The session was not saved', description: result?.error, variant: 'destructive' });
    toast({ title: editing ? 'Session saved' : 'Session added' });
    setOpen(false);
    load();
  };
  const remove = async (id: string) => {
    const result = await deleteAgendaSession(id).catch(() => null);
    if (result?.success) load();
    else toast({ title: 'The session was not deleted', variant: 'destructive' });
  };

  if (failed) return <LoadError what="the sessions" onRetry={load} />;
  if (!sessions) return <Skeleton className="h-64 rounded-xl" />;
  const days = [...new Set(sessions.map((s) => format(new Date(s.startTime), 'EEEE d MMMM')))];
  const text = (id: string, label: string, key: 'title' | 'track' | 'speakerName' | 'speakerTitle' | 'roomLocation', required = false) => (
    <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label><Input id={id} required={required} maxLength={200} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} /></div>
  );

  return (
    <>
      <Button size="sm" className="mb-5" onClick={add}>Add a session</Button>
      {sessions.length === 0 && <EmptyState title="No sessions yet" description="Guests see them on the event page and can add them to their calendar." />}
      {days.map((day) => (
        <section key={day} className="mb-8">
          <h2 className="mb-3 text-h3 text-notion-ink">{day}</h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {sessions.filter((s) => format(new Date(s.startTime), 'EEEE d MMMM') === day).map((session) => (
              <li key={session.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <p className="tabular w-28 shrink-0 font-mono text-caption text-notion-ink-secondary">{format(new Date(session.startTime), 'HH:mm')} to {format(new Date(session.endTime), 'HH:mm')}</p>
                <div className="min-w-0 flex-1">
                  <h3 className="text-body-sm font-medium text-notion-ink">{session.title}</h3>
                  <p className="text-caption text-notion-ink-muted">{[sessionTypeLabel(session.sessionType), session.speakerName, session.track, session.roomLocation].filter(Boolean).join(', ')}</p>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" onClick={() => edit(session)}>Edit</Button>
                  <ConfirmButton size="sm" variant="ghost" title={`Delete ${session.title}?`} action="Delete" onConfirm={() => remove(session.id)}>Delete</ConfirmButton>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <form onSubmit={save} className="space-y-4">
            <DialogHeader><DialogTitle>{editing ? 'Edit session' : 'Add a session'}</DialogTitle></DialogHeader>
            {text('s-title', 'Title', 'title', true)}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5"><Label htmlFor="s-date">Date</Label><Input id="s-date" type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="s-from">From</Label><Input id="s-from" type="time" required value={form.from} onChange={(e) => set({ from: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="s-to">To</Label><Input id="s-to" type="time" required value={form.to} onChange={(e) => set({ to: e.target.value })} /></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="s-type">Kind</Label>
                <Select value={form.sessionType} onValueChange={(value) => set({ sessionType: value as (typeof TYPES)[number] })}>
                  <SelectTrigger id="s-type"><SelectValue /></SelectTrigger>
                  <SelectContent>{TYPES.map((type) => <SelectItem key={type} value={type}>{sessionTypeLabel(type)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {text('s-room', 'Room', 'roomLocation')}
              {text('s-speaker', 'Speaker', 'speakerName')}
              {text('s-speaker-title', 'What they do', 'speakerTitle')}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-track">Track</Label>
              <Input id="s-track" required maxLength={100} value={form.track} onChange={(e) => set({ track: e.target.value })} />
              <p className="text-caption text-notion-ink-muted">Use different tracks when several sessions run at once.</p>
            </div>
            <div className="space-y-1.5"><Label htmlFor="s-text">What is it about?</Label><Textarea id="s-text" rows={3} maxLength={3000} value={form.description} onChange={(e) => set({ description: e.target.value })} /></div>
            <DialogFooter><Button type="submit" disabled={busy}>{busy ? 'Saving' : 'Save'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
