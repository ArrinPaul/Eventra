'use client';

import { useCallback, useEffect, useState } from 'react';
import { addEventStaff, getEventStaff, removeEventStaff, updateEventStaff } from '@/app/actions/collab';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { LoadError } from '@/components/shared/load-error';
import { Person } from '@/components/shared/person';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { reasonOf } from '@/lib/reason';

type Member = Awaited<ReturnType<typeof getEventStaff>>[number];

const ROLES = [
  { value: 'volunteer', label: 'Volunteer', canDo: 'Only what is ticked' },
  { value: 'speaker', label: 'Speaker', canDo: 'Only what is ticked' },
  { value: 'moderator', label: 'Manager', canDo: 'Runs the event, cannot delete it' },
  { value: 'admin', label: 'Event admin', canDo: 'Runs the event, cannot delete it' },
];
const PERMISSIONS = [
  { id: 'scan_tickets', label: 'Check people in' },
  { id: 'manage_content', label: 'Approve photos' },
];

export function StaffManagerClient({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [staff, setStaff] = useState<Member[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('volunteer');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    getEventStaff(eventId).then(setStaff).catch(() => setFailed(true));
  }, [eventId]);
  useEffect(load, [load]);

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await work();
      toast({ title: done });
      load();
      return true;
    } catch (error: any) {
      toast({ title: 'That did not work', description: reasonOf(error), variant: 'destructive' });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => addEventStaff(eventId, email.trim(), role), 'Added to the team')) setEmail('');
  };
  const toggle = (member: Member, permission: string) => {
    const now = (member.permissions as string[] | null) ?? [];
    return run(() => updateEventStaff(member.id, { permissions: now.includes(permission) ? now.filter((p) => p !== permission) : [...now, permission] }), 'Saved');
  };

  return (
    <section>
      <h2 className="text-h3 text-notion-ink">Helpers</h2>
      <p className="mt-1 text-body-sm text-notion-ink-secondary">People who help on the day. They need an Eventra account first.</p>
      <form onSubmit={add} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5"><Label htmlFor="staff-email">Email</Label><Input id="staff-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="space-y-1.5 sm:w-44">
          <Label htmlFor="staff-role">Role</Label>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger id="staff-role"><SelectValue /></SelectTrigger>
            <SelectContent>{ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={busy}>Add</Button>
      </form>

      <div className="mt-5">
        {failed ? <LoadError what="the team" onRetry={load} /> : !staff ? <Skeleton className="h-32 rounded-xl" /> : staff.length === 0 ? (
          <p className="rounded-xl border border-border bg-card p-5 text-body-sm text-notion-ink-muted">No helpers yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {staff.map((member) => {
              const roleInfo = ROLES.find((r) => r.value === member.role);
              const everything = member.role === 'admin';
              return (
                <li key={member.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1"><Person name={member.user.name ?? member.user.email} image={member.user.image} detail={`${roleInfo?.label ?? member.role}. ${roleInfo?.canDo ?? ''}`} /></div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    {PERMISSIONS.map((p) => (
                      <label key={p.id} className="flex items-center gap-2 text-body-sm text-notion-ink-secondary">
                        <Checkbox checked={everything || !!(member.permissions as string[] | null)?.includes(p.id)} disabled={busy || everything} onCheckedChange={() => toggle(member, p.id)} />
                        {p.label}
                      </label>
                    ))}
                    <ConfirmButton size="sm" variant="ghost" disabled={busy} title={`Remove ${member.user.name ?? member.user.email} from the team?`} description="You can add them again later." action="Remove" onConfirm={() => run(() => removeEventStaff(member.id), 'Removed')}>Remove</ConfirmButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
