'use client';

import { useState } from 'react';
import { createIssue } from '@/app/actions/issues';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { ISSUE_CATEGORIES } from './issue-options';

export function IssueForm({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const result = await createIssue({ eventId, category, title: title.trim(), description: description.trim() }).catch(() => null);
    setBusy(false);
    if (result?.success) setSent(true);
    else toast({ title: 'Your report was not sent', description: 'Try again in a moment.', variant: 'destructive' });
  };

  if (sent) return <EmptyState title="Sent" description="The organizer can see your report and write to your email." actionLabel="Back to the event" actionHref={`/events/${eventId}`} />;
  return (
    <form onSubmit={submit} className="max-w-xl space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="issue-category">What is it about?</Label>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger id="issue-category"><SelectValue placeholder="Choose one" /></SelectTrigger>
          <SelectContent>{Object.entries(ISSUE_CATEGORIES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5"><Label htmlFor="issue-title">In a few words</Label><Input id="issue-title" required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="space-y-1.5"><Label htmlFor="issue-text">What happened?</Label><Textarea id="issue-text" required maxLength={3000} rows={6} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
      <Button type="submit" disabled={busy || !category || !title.trim() || !description.trim()}>{busy ? 'Sending' : 'Send'}</Button>
    </form>
  );
}
