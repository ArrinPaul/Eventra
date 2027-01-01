'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import { submitEventFeedback } from '@/app/actions/feedback';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/core/utils/utils';
import { useToast } from '@/hooks/use-toast';
import { reasonOf } from '@/lib/reason';

export interface FeedbackQuestion {
  id: string;
  type: 'rating' | 'text' | 'choice' | 'boolean';
  label: string;
  required?: boolean;
  options?: string[];
}

export function Stars({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="-ml-1 flex">
      {[1, 2, 3, 4, 5].map((star) => (
        <button key={star} type="button" role="radio" aria-checked={value === star} aria-label={`${star} of 5`} onClick={() => onChange(star)} className="rounded-sm p-1">
          <Star className={cn('h-6 w-6', value && star <= value ? 'fill-brand text-brand' : 'text-notion-ink-faint')} strokeWidth={1.5} />
        </button>
      ))}
    </div>
  );
}

const Field = ({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) => (
  <div className="space-y-2">
    <p className="text-body-sm font-medium text-notion-ink">{label}{required && <span className="font-normal text-notion-ink-muted"> (required)</span>}</p>
    {children}
  </div>
);

export function FeedbackForm({ eventId, questions }: { eventId: string; questions: FeedbackQuestion[] }) {
  const { toast } = useToast();
  const [rating, setRating] = useState<number | null>(null);
  const [parts, setParts] = useState<{ venueRating?: number; contentRating?: number; organizationRating?: number }>({});
  const [npsScore, setNpsScore] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [comment, setComment] = useState('');
  const [allowTestimonial, setAllowTestimonial] = useState(false);
  const [state, setState] = useState<'open' | 'sending' | 'sent'>('open');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = !rating ? 'the first question' : questions.find((q) => q.required && !answers[q.id])?.label;
    if (missing || !rating) {
      toast({ title: 'One answer is missing', description: `Please answer: ${missing}`, variant: 'destructive' });
      return;
    }
    setState('sending');
    try {
      await submitEventFeedback({ eventId, rating, npsScore, ...parts, comment, responses: answers, allowTestimonial });
      setState('sent');
    } catch (error) {
      setState('open');
      toast({ title: 'Your feedback was not sent', description: reasonOf(error), variant: 'destructive' });
    }
  };

  if (state === 'sent') return <EmptyState title="Thank you" description="The organizer can read it now." actionLabel="My events" actionHref="/my-events" />;

  const answer = (id: string, value: string | number) => setAnswers((old) => ({ ...old, [id]: value }));

  return (
    <form onSubmit={submit} className="space-y-6 rounded-xl border border-border bg-card p-5 md:p-6">
      <Field label="How was it?" required><Stars label="How was it?" value={rating} onChange={setRating} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        {([['venueRating', 'Venue'], ['contentRating', 'Speakers'], ['organizationRating', 'Organization']] as const).map(([key, label]) => (
          <Field key={key} label={label}><Stars label={label} value={parts[key] ?? null} onChange={(value) => setParts({ ...parts, [key]: value })} /></Field>
        ))}
      </div>
      <Field label="How likely are you to recommend it to a friend?">
        <div role="radiogroup" aria-label="How likely are you to recommend it, from 0 to 10" className="grid grid-cols-11 gap-1">
          {Array.from({ length: 11 }, (_, n) => (
            <button key={n} type="button" role="radio" aria-checked={npsScore === n} onClick={() => setNpsScore(n)}
              className={cn('tabular h-9 rounded-sm border text-caption', npsScore === n ? 'border-notion-ink bg-notion-primary text-notion-on-primary' : 'border-border hover:border-input')}>
              {n}
            </button>
          ))}
        </div>
        <p className="flex justify-between text-xs text-notion-ink-muted"><span>Not likely</span><span>Very likely</span></p>
      </Field>

      {questions.map((q) => (
        <Field key={q.id} label={q.label} required={q.required}>
          {q.type === 'rating' ? (
            <Stars label={q.label} value={Number(answers[q.id]) || null} onChange={(value) => answer(q.id, value)} />
          ) : q.type === 'text' ? (
            <Textarea aria-label={q.label} value={answers[q.id] ?? ''} onChange={(e) => answer(q.id, e.target.value)} maxLength={2000} />
          ) : (
            <RadioGroup aria-label={q.label} value={String(answers[q.id] ?? '')} onValueChange={(value) => answer(q.id, value)}>
              {(q.type === 'boolean' ? ['Yes', 'No'] : q.options ?? []).map((option) => (
                <label key={option} htmlFor={`${q.id}-${option}`} className="flex items-center gap-2 text-body-sm">
                  <RadioGroupItem id={`${q.id}-${option}`} value={option} /> {option}
                </label>
              ))}
            </RadioGroup>
          )}
        </Field>
      ))}

      <Field label="Anything else?"><Textarea aria-label="Anything else?" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} placeholder="What was good, and what should change next time" /></Field>
      <label htmlFor="may-quote" className="flex items-start gap-2 text-body-sm text-notion-ink-secondary">
        <Checkbox id="may-quote" checked={allowTestimonial} onCheckedChange={(on) => setAllowTestimonial(on === true)} className="mt-0.5" />
        The organizer may quote my comment with my name
      </label>
      <Button type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Sending' : 'Send feedback'}</Button>
    </form>
  );
}
