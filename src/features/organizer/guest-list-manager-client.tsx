'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import Papa from 'papaparse';
import { getAttendeeExport, importAttendees } from '@/app/actions/registrations';
import { EmptyState } from '@/components/shared/empty-state';
import { ExportButton } from '@/components/shared/export-button';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { reasonOf } from '@/lib/reason';

type Guests = Awaited<ReturnType<typeof getAttendeeExport>>;
type Row = { email: string; name?: string };

export function GuestListManagerClient({ eventId, eventTitle }: { eventId: string; eventTitle: string }) {
  const { toast } = useToast();
  const [guests, setGuests] = useState<Guests | null>(null);
  const [failed, setFailed] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  const load = useCallback(() => {
    setFailed(false);
    getAttendeeExport(eventId).then(setGuests).catch(() => setFailed(true));
  }, [eventId]);
  useEffect(load, [load]);

  const read = (file?: File) => {
    setProblems([]);
    setRows([]);
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim().toLowerCase(),
      complete: ({ data }) => {
        const found = data.filter((r) => r.email?.trim()).map((r) => ({ email: r.email.trim(), name: r.name?.trim() }));
        setRows(found);
        if (found.length === 0) setProblems(['No email addresses found. The first line of the file must contain the word email.']);
      },
      error: () => setProblems(['This file could not be read.']),
    });
  };

  const add = async () => {
    setBusy(true);
    try {
      const result = await importAttendees(eventId, rows);
      toast({ title: `${result.success} guests added` });
      setProblems(result.errors);
      setRows([]);
      load();
    } catch (error: any) {
      toast({ title: 'No guests were added', description: reasonOf(error), variant: 'destructive' });
    }
    setBusy(false);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section>
        {failed ? <LoadError what="the guest list" onRetry={load} /> : !guests ? <Skeleton className="h-64 rounded-xl" /> : guests.length === 0 ? (
          <EmptyState title="No guests yet" description="People who register show up here. You can also add a list." />
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between gap-4">
              <p className="text-body-sm text-notion-ink-secondary">{guests.length} {guests.length === 1 ? 'guest' : 'guests'}</p>
              <ExportButton data={guests} filename="guests" title={`Guests of ${eventTitle}`} />
            </div>
            <div className="max-h-[560px] overflow-auto rounded-xl border border-border bg-card">
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Ticket</TableHead><TableHead>Registered</TableHead><TableHead>Checked in</TableHead></TableRow></TableHeader>
                <TableBody>
                  {guests.map((guest) => (
                    <TableRow key={guest.ticket}>
                      <TableCell><span className="block font-medium text-notion-ink">{guest.name || 'No name yet'}</span><span className="text-caption text-notion-ink-muted">{guest.email}</span></TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-caption">{guest.ticket}{guest.status === 'cancelled' && ' (cancelled)'}</TableCell>
                      <TableCell className="whitespace-nowrap">{format(new Date(guest.registeredAt), 'd MMM')}</TableCell>
                      <TableCell className="whitespace-nowrap">{guest.checkedInAt ? format(new Date(guest.checkedInAt), 'd MMM, HH:mm') : guest.status === 'checked-in' ? 'Yes' : 'No'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      <section className="h-fit space-y-4 rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="text-title text-notion-ink">Add a list</h2>
          <p className="mt-1 text-caption text-notion-ink-muted">A CSV file, as saved from Excel or Google Sheets, with an email column and a name column. Only people who already have an Eventra account are added.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="guest-file">File</Label>
          <Input id="guest-file" type="file" accept=".csv,text/csv" onChange={(e) => read(e.target.files?.[0])} />
        </div>
        {rows.length > 0 && (
          <>
            <ul className="divide-y divide-border text-caption">
              {rows.slice(0, 5).map((row, i) => <li key={i} className="truncate py-1.5 text-notion-ink-secondary">{row.name ? `${row.name}, ` : ''}{row.email}</li>)}
              {rows.length > 5 && <li className="py-1.5 text-notion-ink-muted">and {rows.length - 5} more</li>}
            </ul>
            <Button className="w-full" onClick={add} disabled={busy}>{busy ? 'Adding' : `Add ${rows.length} guests`}</Button>
          </>
        )}
        {problems.length > 0 && (
          <div role="alert" className="max-h-48 space-y-1 overflow-y-auto rounded-md bg-data-negative-soft p-3 text-caption text-data-negative">
            {problems.map((problem, i) => <p key={i}>{problem}</p>)}
          </div>
        )}
      </section>
    </div>
  );
}
