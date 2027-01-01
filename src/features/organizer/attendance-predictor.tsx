'use client';

import { useState } from 'react';
import { getPredictiveAttendance } from '@/app/actions/event-insights';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { reasonOf } from '@/lib/reason';

export function AttendancePredictor({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof getPredictiveAttendance>> | null>(null);

  const work = async () => {
    setBusy(true);
    try {
      setResult(await getPredictiveAttendance(eventId));
    } catch (error: any) {
      toast({ title: 'That did not work', description: reasonOf(error), variant: 'destructive' });
    }
    setBusy(false);
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-title text-notion-ink">How many will come?</h2>
      {result ? (
        <>
          <p className="mt-3 text-h1 text-notion-ink">About {result.predictedTotal}</p>
          <p className="text-caption text-notion-ink-muted">{Math.round(result.showRate * 100)}% of the people who registered</p>
          <ul className="mt-3 space-y-1 text-caption text-notion-ink-secondary">{result.factors.map((factor: string, i: number) => <li key={i}>{factor}</li>)}</ul>
        </>
      ) : (
        <>
          <p className="mt-1 text-caption text-notion-ink-muted">An estimate from how many came to your finished events.</p>
          <Button size="sm" variant="outline" className="mt-4" onClick={work} disabled={busy}>{busy ? 'Working' : 'Estimate'}</Button>
        </>
      )}
    </section>
  );
}
