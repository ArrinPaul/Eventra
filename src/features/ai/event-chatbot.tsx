'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/core/utils/utils';

interface EventContext {
  id: string;
  title: string;
  description?: string;
  agenda?: { time: string; title: string; description?: string; speaker?: string }[];
  location?: string;
  date?: string;
  speakers?: string[];
  faqs?: { question: string; answer: string }[];
}
interface Message { mine: boolean; text: string }

const QUESTIONS = ['What is on the agenda?', 'Where is it?', 'When does it start?', 'What should I know before I go?'];

function describe(event: EventContext) {
  const lines = [`Event: ${event.title}`];
  if (event.description) lines.push(`Description: ${event.description}`);
  if (event.date) lines.push(`Date: ${event.date}`);
  if (event.location) lines.push(`Location: ${event.location}`);
  if (event.speakers?.length) lines.push(`Speakers: ${event.speakers.join(', ')}`);
  if (event.agenda?.length) {
    lines.push('Agenda:', ...event.agenda.map((a) => `- ${a.time} ${a.title}${a.speaker ? ` (${a.speaker})` : ''}${a.description ? `: ${a.description}` : ''}`));
  }
  if (event.faqs?.length) lines.push(...event.faqs.map((f) => `Q: ${f.question}\nA: ${f.answer}`));
  return lines.join('\n');
}

export function EventChatbot({ event, onClose, className }: { event: EventContext; onClose?: () => void; className?: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages, busy]);

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    setMessages((all) => [...all, { mine: true, text }]);
    setDraft('');
    setBusy(true);
    let answer = 'That did not work. Try again in a moment.';
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text, eventContext: describe(event), eventId: event.id }),
      });
      const data = await response.json();
      if (response.ok) answer = data.answer || 'I could not find an answer to that.';
      else if (response.status === 429) answer = 'That is a lot of questions. Wait a minute and try again.';
    } catch {
      // The message above says it failed.
    }
    setMessages((all) => [...all, { mine: false, text: answer }]);
    setBusy(false);
  };

  return (
    <section aria-label="Ask about this event" className={cn('flex h-[500px] flex-col overflow-hidden rounded-xl border border-border bg-card', className)}>
      <header className="flex items-start gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-title text-notion-ink">Ask about this event</h2>
          <p className="text-caption text-notion-ink-muted">Answered by AI from the event page. It can be wrong.</p>
        </div>
        {onClose && <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 text-notion-ink-muted hover:bg-muted hover:text-notion-ink"><X className="h-4 w-4" /></button>}
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 && (
          <ul className="space-y-2">
            {QUESTIONS.map((question) => (
              <li key={question}><button type="button" onClick={() => ask(question)} className="w-full rounded-md border border-border px-3 py-2 text-left text-body-sm text-notion-ink hover:bg-muted">{question}</button></li>
            ))}
          </ul>
        )}
        {messages.map((message, i) => (
          <p key={i} className={cn('max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-body-sm', message.mine ? 'ml-auto bg-primary text-primary-foreground' : 'bg-muted text-notion-ink')}>{message.text}</p>
        ))}
        {busy && <p className="text-caption text-notion-ink-muted">Writing an answer</p>}
        <div ref={end} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(draft); }} className="flex gap-2 border-t border-border p-3">
        <Input aria-label="Your question" placeholder="Ask a question" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} />
        <Button type="submit" disabled={busy || !draft.trim()}>Ask</Button>
      </form>
    </section>
  );
}

export function ChatbotTrigger({ onClick }: { onClick: () => void }) {
  return (
    <Button onClick={onClick} className="fixed bottom-20 right-4 z-40 shadow-notion-elevated md:bottom-6 md:right-6"><MessageCircle />Ask a question</Button>
  );
}
