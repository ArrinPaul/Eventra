'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Papa from 'papaparse';
import { createStakeholder, deleteStakeholder, getEventStakeholders } from '@/app/actions/stakeholders';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Person } from '@/components/shared/person';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';

const ROLES: Record<string, string> = { speaker: 'Speaker', volunteer: 'Volunteer', attendee: 'Guest', organizer: 'Organizer' };
type Contact = Awaited<ReturnType<typeof getEventStakeholders>>[number];

export function StakeholderManager({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [people, setPeople] = useState<Contact[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState({ name: '', email: '', role: 'speaker' });
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    setFailed(false);
    getEventStakeholders(eventId).then(setPeople).catch(() => setFailed(true));
  }, [eventId]);
  useEffect(load, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const result = await createStakeholder({ eventId, name: form.name.trim(), email: form.email.trim(), role: form.role }).catch(() => null);
    setBusy(false);
    if (!result?.success) return toast({ title: 'They were not added', description: result?.error, variant: 'destructive' });
    setForm({ ...form, name: '', email: '' });
    load();
  };
  const remove = async (id: string) => {
    const result = await deleteStakeholder(id).catch(() => null);
    if (result?.success) load();
    else toast({ title: 'They were not removed', variant: 'destructive' });
  };
  const readFile = async (chosen?: File) => {
    if (!chosen) return;
    setBusy(true);
    const { data } = Papa.parse<Record<string, string>>(await chosen.text(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase() });
    const rows = data.filter((r) => r.email?.trim());
    let added = 0;
    for (const row of rows) {
      const role = row.role?.trim().toLowerCase();
      const result = await createStakeholder({ eventId, email: row.email.trim(), name: row.name?.trim() || row.email.split('@')[0], role: role in ROLES ? role : 'speaker' }).catch(() => null);
      if (result?.success) added++;
    }
    setBusy(false);
    if (file.current) file.current.value = '';
    toast({ title: `${added} of ${rows.length} people added`, description: added < rows.length ? 'The others are already on the list or have a mistake in their row.' : undefined });
    load();
  };

  const shown = people?.filter((p) => filter === 'all' || p.role === filter) ?? [];
  return (
    <>
      <form onSubmit={add} className="mb-6 flex flex-col gap-3 md:flex-row md:items-end">
        <div className="flex-1 space-y-1.5"><Label htmlFor="partner-name">Name</Label><Input id="partner-name" required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div className="flex-1 space-y-1.5"><Label htmlFor="partner-email">Email</Label><Input id="partner-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div className="space-y-1.5 md:w-40">
          <Label htmlFor="partner-role">Role</Label>
          <Select value={form.role} onValueChange={(role) => setForm({ ...form, role })}>
            <SelectTrigger id="partner-role"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(ROLES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={busy}>Add</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => file.current?.click()}>Add a CSV file</Button>
        <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => readFile(e.target.files?.[0])} />
      </form>

      {failed ? <LoadError what="the list" onRetry={load} /> : !people ? <Skeleton className="h-48 rounded-xl" /> : people.length === 0 ? (
        <EmptyState title="Nobody on the list yet" description="Add one person, or a CSV file with the columns name, email and role." />
      ) : (
        <>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger aria-label="Show" className="mb-3 w-40"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Everyone</SelectItem>{Object.entries(ROLES).map(([value, label]) => <SelectItem key={value} value={value}>{label}s</SelectItem>)}</SelectContent>
          </Select>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {shown.length === 0 && <li className="p-5 text-body-sm text-notion-ink-muted">Nobody with this role.</li>}
            {shown.map((person) => (
              <li key={person.id} className="flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1"><Person name={person.name} detail={<a className="hover:underline" href={`mailto:${person.email}`}>{person.email}</a>} /></div>
                <span className="text-caption text-notion-ink-secondary">{ROLES[person.role] ?? person.role}</span>
                <ConfirmButton size="sm" variant="ghost" title={`Remove ${person.name}?`} action="Remove" onConfirm={() => remove(person.id)}>Remove</ConfirmButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
