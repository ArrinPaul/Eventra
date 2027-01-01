'use client';

import { useCallback, useEffect, useState } from 'react';
import { getIngestionSources, seedIngestionSources } from '@/app/actions/ingestion';
import { ingestExternalEvent, scrapeEventMetadata } from '@/app/actions/scraper';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { EVENT_CATEGORIES } from '@/lib/event-options';
import { reasonOf } from '@/lib/reason';

type Found = Awaited<ReturnType<typeof scrapeEventMetadata>>;

export function EventScraperTool() {
  const { toast } = useToast();
  const [url, setUrl] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [category, setCategory] = useState<string>('Other');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [busy, setBusy] = useState(false);
  const [sources, setSources] = useState<Awaited<ReturnType<typeof getIngestionSources>>>([]);

  const loadSources = useCallback(() => { getIngestionSources().then(setSources).catch(() => {}); }, []);
  useEffect(loadSources, [loadSources]);

  const read = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFound(null);
    try {
      setFound(await scrapeEventMetadata(url.trim()));
    } catch (error: any) {
      toast({ title: 'That page could not be read', description: reasonOf(error), variant: 'destructive' });
    }
    setBusy(false);
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!found) return;
    if (new Date(end) <= new Date(start)) return toast({ title: 'Check the times', description: 'The event must end after it starts.', variant: 'destructive' });
    setBusy(true);
    const result = await ingestExternalEvent({ ...found, category, startDate: new Date(start).toISOString(), endDate: new Date(end).toISOString() } as any).catch(() => null);
    setBusy(false);
    if (!result?.success) return toast({ title: 'The event was not added', description: result?.error, variant: 'destructive' });
    toast({ title: 'The event is on Explore' });
    setFound(null);
    setUrl('');
  };

  return (
    <div className="max-w-2xl space-y-8">
      <form onSubmit={read} className="space-y-1.5">
        <Label htmlFor="import-url">Link to an event on another site</Label>
        <div className="flex gap-2"><Input id="import-url" type="url" required placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /><Button type="submit" disabled={busy || !url.trim()}>{busy && !found ? 'Reading' : 'Read page'}</Button></div>
        <p className="text-caption text-notion-ink-muted">We take the title, the text and the picture. People register on the other site.</p>
      </form>

      {found && (
        <form onSubmit={add} className="space-y-5 rounded-xl border border-border bg-card p-5">
          <div className="flex gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- the picture is on any site, and only an admin sees this preview */}
            {found.imageUrl && <img src={found.imageUrl} alt="" className="h-24 w-32 shrink-0 rounded-md object-cover" />}
            <div className="min-w-0"><h2 className="text-title text-notion-ink">{found.title}</h2><p className="mt-1 line-clamp-3 text-body-sm text-notion-ink-secondary">{found.description}</p></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="import-start">Starts</Label><Input id="import-start" type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="import-end">Ends</Label><Input id="import-end" type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="import-category">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="import-category"><SelectValue /></SelectTrigger>
                <SelectContent>{EVENT_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2"><Button type="submit" disabled={busy}>Add to Explore</Button><Button type="button" variant="ghost" onClick={() => setFound(null)}>Cancel</Button></div>
        </form>
      )}

      <section>
        <h2 className="text-h3 text-notion-ink">Where to look</h2>
        {sources.length === 0 ? (
          <Button size="sm" variant="outline" className="mt-3" onClick={async () => { await seedIngestionSources().catch(() => {}); loadSources(); }}>Add the usual sites</Button>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
            {sources.map((source: any) => <li key={source.id} className="flex items-center justify-between gap-4 p-4 text-body-sm"><a href={source.url} target="_blank" rel="noreferrer" className="font-medium text-notion-ink underline decoration-input underline-offset-4">{source.name}</a><span className="text-caption text-notion-ink-muted">{source.category}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
