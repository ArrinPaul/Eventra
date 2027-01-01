'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { upsertFeedbackTemplate } from '@/app/actions/feedback';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import type { FeedbackQuestion } from './feedback-form';
import { reasonOf } from '@/lib/reason';

const TYPES: Record<string, string> = { rating: 'Stars', text: 'Free text', choice: 'Choose one', boolean: 'Yes or no' };

export function FeedbackTemplateBuilder({ eventId, template }: { eventId: string; template?: { id: string; title: string; description: string | null; questions: unknown } }) {
  const { toast } = useToast();
  const [id, setId] = useState(template?.id);
  const [questions, setQuestions] = useState((template?.questions as FeedbackQuestion[] | undefined) ?? []);
  const [busy, setBusy] = useState(false);

  const change = (index: number, edit: Partial<FeedbackQuestion>) => setQuestions((all) => all.map((q, i) => (i === index ? { ...q, ...edit } : q)));
  const move = (index: number, by: number) => setQuestions((all) => {
    const next = [...all];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    return next;
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const cleaned = questions.map((q) => ({ ...q, label: q.label.trim(), options: q.type === 'choice' ? q.options?.map((o) => o.trim()).filter(Boolean) : undefined }));
      const saved = await upsertFeedbackTemplate({ id, eventId, title: template?.title ?? 'Feedback', description: template?.description ?? undefined, questions: cleaned });
      setId(saved.id);
      toast({ title: 'Questions saved' });
    } catch (error: any) {
      toast({ title: 'The questions were not saved', description: reasonOf(error), variant: 'destructive' });
    }
    setBusy(false);
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <p className="text-body-sm text-notion-ink-secondary">Every form already asks for a rating of the event, the venue, the speakers and the organization, how likely people are to recommend it, and a comment. Add what else you want to know.</p>

      {questions.map((question, i) => (
        <fieldset key={question.id} className="space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <legend className="float-left text-caption text-notion-ink-muted">{TYPES[question.type]}</legend>
            <div className="flex">
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Move down" disabled={i === questions.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Remove question" onClick={() => setQuestions((all) => all.filter((_, j) => j !== i))}><X /></Button>
            </div>
          </div>
          <div className="space-y-1.5"><Label htmlFor={`q-${i}`}>Question</Label><Input id={`q-${i}`} required maxLength={300} value={question.label} onChange={(e) => change(i, { label: e.target.value })} /></div>
          {question.type === 'choice' && (
            <div className="space-y-2">
              <p className="text-body-sm font-medium">Answers</p>
              {question.options?.map((option, j) => (
                <div key={j} className="flex gap-2">
                  <Input aria-label={`Answer ${j + 1}`} required maxLength={150} value={option} onChange={(e) => change(i, { options: question.options!.map((o, k) => (k === j ? e.target.value : o)) })} />
                  <Button type="button" size="icon" variant="ghost" aria-label={`Remove answer ${j + 1}`} disabled={question.options!.length <= 2} onClick={() => change(i, { options: question.options!.filter((_, k) => k !== j) })}><X /></Button>
                </div>
              ))}
              <Button type="button" size="sm" variant="ghost" onClick={() => change(i, { options: [...(question.options ?? []), ''] })}>Add an answer</Button>
            </div>
          )}
          <label className="flex items-center gap-2 text-body-sm"><Checkbox checked={!!question.required} onCheckedChange={(checked) => change(i, { required: checked === true })} />People must answer this</label>
        </fieldset>
      ))}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-body-sm text-notion-ink-secondary">Add a question:</span>
        {Object.entries(TYPES).map(([type, label]) => (
          <Button key={type} type="button" size="sm" variant="outline" onClick={() => setQuestions((all) => [...all, { id: `q-${Date.now()}`, type: type as FeedbackQuestion['type'], label: '', required: false, options: type === 'choice' ? ['', ''] : undefined }])}>{label}</Button>
        ))}
      </div>
      <Button type="submit" disabled={busy}>{busy ? 'Saving' : 'Save questions'}</Button>
    </form>
  );
}
