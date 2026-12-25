'use client';

import { useState } from 'react';
import { formatNotes, generateDiagram } from '@/app/actions/ai-tools';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

export function AIToolsClient() {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState('');
  const [sorted, setSorted] = useState<{ summary: string; actionItems: string[] } | null>(null);
  const [idea, setIdea] = useState('');
  const [diagram, setDiagram] = useState<string | null>(null);

  const run = async (work: () => Promise<{ success: boolean; error?: string }>) => {
    setBusy(true);
    const result = await work().catch(() => null);
    setBusy(false);
    if (!result?.success) toast({ title: 'That did not work', description: result?.error ?? 'Try again in a moment.', variant: 'destructive' });
  };
  const sort = () => run(async () => {
    const result: any = await formatNotes(notes);
    if (result.success) setSorted(result.data);
    return result;
  });
  const draw = () => run(async () => {
    const result: any = await generateDiagram(idea);
    if (result.success) setDiagram(result.code);
    return result;
  });
  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast({ title: 'Copied' });
  };

  return (
    <>
      <PageHeader title="Writing help" description="An AI service reads what you paste here, so leave out private details. Check what it writes." />
      <Tabs defaultValue="notes">
        <TabsList><TabsTrigger value="notes">Sort notes</TabsTrigger><TabsTrigger value="diagram">Draw a flow</TabsTrigger></TabsList>

        <TabsContent value="notes" className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <Textarea aria-label="Your notes" placeholder="Paste notes from a meeting or a session" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={10000} className="min-h-72" />
            <Button onClick={sort} disabled={busy || !notes.trim()}>{busy ? 'Working' : 'Sort my notes'}</Button>
          </div>
          <div className="rounded-xl border border-border bg-card p-5" aria-live="polite">
            {sorted ? (
              <>
                <h2 className="text-title text-notion-ink">Summary</h2>
                <p className="mt-2 whitespace-pre-wrap text-body-sm text-notion-ink-secondary">{sorted.summary}</p>
                {sorted.actionItems.length > 0 && (
                  <>
                    <h2 className="mt-5 text-title text-notion-ink">To do</h2>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-body-sm text-notion-ink-secondary">{sorted.actionItems.map((item, i) => <li key={i}>{item}</li>)}</ul>
                  </>
                )}
                <Button size="sm" variant="outline" className="mt-5" onClick={() => copy(`${sorted.summary}\n\n${sorted.actionItems.map((i) => `- ${i}`).join('\n')}`)}>Copy</Button>
              </>
            ) : (
              <p className="text-body-sm text-notion-ink-muted">A short summary and a to-do list show up here.</p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="diagram" className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <Textarea aria-label="What should the diagram show?" placeholder="People arrive, show their ticket, get a badge, then go to the hall or the workshops" value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={2000} className="min-h-72" />
            <Button onClick={draw} disabled={busy || !idea.trim()}>{busy ? 'Working' : 'Write the diagram'}</Button>
          </div>
          <div className="rounded-xl border border-border bg-card p-5" aria-live="polite">
            {diagram ? (
              <>
                <pre className="max-h-96 overflow-auto font-mono text-caption text-notion-ink">{diagram}</pre>
                <p className="mt-4 text-caption text-notion-ink-muted">This is Mermaid code. Paste it into mermaid.live, Notion or GitHub to see the picture.</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => copy(diagram)}>Copy</Button>
              </>
            ) : (
              <p className="text-body-sm text-notion-ink-muted">The diagram code shows up here.</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
