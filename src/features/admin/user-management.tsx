'use client';

import { useCallback, useEffect, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { listAdminUsers, setUserBan, updateAdminUserRole, type AdminUserRow } from '@/app/actions/admin';
import { ExportButton } from '@/components/shared/export-button';
import { LoadError } from '@/components/shared/load-error';
import { Person } from '@/components/shared/person';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

const PAGE = 20;
const ROLES = ['attendee', 'student', 'professional', 'speaker', 'vendor', 'organizer', 'admin'];

export function UserManagement() {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [data, setData] = useState<{ users: AdminUserRow[]; total: number; banned: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [banning, setBanning] = useState<AdminUserRow | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async (page: number) => {
    setFailed(false);
    try {
      const result = await listAdminUsers({ search: search.trim() || undefined, role, page, pageSize: PAGE });
      setData((old) => ({ users: page === 1 ? result.users : [...(old?.users ?? []), ...result.users], total: result.totalCount, banned: result.bannedCount }));
    } catch {
      setFailed(true);
    }
  }, [search, role]);
  useEffect(() => {
    const timer = setTimeout(() => load(1), 250);
    return () => clearTimeout(timer);
  }, [load]);

  const patch = (id: string, changes: Partial<AdminUserRow>) => setData((old) => old && { ...old, users: old.users.map((u) => (u.id === id ? { ...u, ...changes } : u)) });
  const changeRole = async (user: AdminUserRow, next: string) => {
    const result = await updateAdminUserRole(user.id, next).catch(() => null);
    if (!result?.success) return toast({ title: 'The role was not changed', description: result?.error, variant: 'destructive' });
    patch(user.id, { role: next });
    toast({ title: next === 'attendee' && user.role === 'organizer' ? 'No longer an organizer. Their events are hidden.' : `${user.name ?? user.email} is now ${next}` });
  };
  const ban = async (user: AdminUserRow, why: string | null) => {
    const result = await setUserBan(user.id, why).catch(() => null);
    if (!result?.success) return toast({ title: 'That did not work', description: result?.error, variant: 'destructive' });
    patch(user.id, { status: why === null ? 'active' : 'banned' });
    setBanning(null);
    setReason('');
    toast({ title: why === null ? 'They can sign in again' : 'Banned' });
  };

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input type="search" aria-label="Search people" placeholder="Name or email" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:max-w-xs" />
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger aria-label="Role" className="sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All roles</SelectItem>{ROLES.map((r) => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}</SelectContent>
        </Select>
        {data && <p className="text-caption text-notion-ink-muted sm:ml-auto">{data.total.toLocaleString()} people{data.banned > 0 && `, ${data.banned} banned`}</p>}
        {data && data.users.length > 0 && <ExportButton data={data.users.map(({ name, email, role: r, status, points }) => ({ name: name ?? '', email, role: r, status, points }))} filename="people" title="People" />}
      </div>

      {failed ? <LoadError what="the people" onRetry={() => load(1)} /> : !data ? <Skeleton className="h-96 rounded-xl" /> : data.users.length === 0 ? <p className="rounded-xl border border-border bg-card p-5 text-body-sm text-notion-ink-muted">Nobody matches.</p> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Person</TableHead><TableHead>Role</TableHead><TableHead className="text-right">Points</TableHead><TableHead className="w-12"><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
              <TableBody>
                {data.users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell><Person name={user.name} image={user.image} detail={user.email} /></TableCell>
                    <TableCell><span className="capitalize">{user.role}</span>{user.status === 'banned' && <Badge variant="destructive" className="ml-2">Banned</Badge>}</TableCell>
                    <TableCell className="tabular text-right font-mono">{user.points}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Actions for ${user.name ?? user.email}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {user.role !== 'organizer' && user.role !== 'admin' && <DropdownMenuItem onSelect={() => changeRole(user, 'organizer')}>Make organizer</DropdownMenuItem>}
                          {user.role !== 'admin' && <DropdownMenuItem onSelect={() => changeRole(user, 'admin')}>Make admin</DropdownMenuItem>}
                          {(user.role === 'organizer' || user.role === 'admin') && <DropdownMenuItem onSelect={() => changeRole(user, 'attendee')}>Remove as {user.role}</DropdownMenuItem>}
                          <DropdownMenuSeparator />
                          {user.status === 'banned' ? <DropdownMenuItem onSelect={() => ban(user, null)}>Lift the ban</DropdownMenuItem> : <DropdownMenuItem className="text-destructive" onSelect={() => setBanning(user)}>Ban</DropdownMenuItem>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {data.users.length < data.total && <Button variant="outline" size="sm" className="mt-4" onClick={() => load(Math.floor(data.users.length / PAGE) + 1)}>Show more</Button>}
        </>
      )}

      <AlertDialog open={!!banning} onOpenChange={(open) => !open && setBanning(null)}>
        <AlertDialogContent>
          <form onSubmit={(e) => { e.preventDefault(); if (banning) ban(banning, reason.trim()); }} className="space-y-4">
            <AlertDialogHeader><AlertDialogTitle>Ban {banning?.name ?? banning?.email}?</AlertDialogTitle><AlertDialogDescription>They are signed out and cannot come back until you lift the ban.</AlertDialogDescription></AlertDialogHeader>
            <div className="space-y-1.5"><Label htmlFor="ban-reason">Why?</Label><Textarea id="ban-reason" required maxLength={500} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
            <AlertDialogFooter><AlertDialogCancel type="button">Cancel</AlertDialogCancel><Button type="submit" variant="destructive" disabled={!reason.trim()}>Ban</Button></AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
