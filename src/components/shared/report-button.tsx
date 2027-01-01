'use client';

import { useState } from 'react';
import { reportContent, type ReportKind } from '@/app/actions/content-reports';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

/** Sends a post, an event or a person to the admins for a look. */
export function ReportButton({ kind, targetId, children = 'Report', ...button }: { kind: ReportKind; targetId: string } & Omit<ButtonProps, 'onClick'>) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await reportContent(kind, targetId, text).catch(() => null);
    setBusy(false);
    if (!result?.success) return toast({ title: 'The report was not sent', description: result?.error ?? 'Try again in a moment.', variant: 'destructive' });
    setOpen(false);
    setText('');
    toast({ title: 'Thank you, we will look at it' });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="ghost" {...button}>{children}</Button></DialogTrigger>
      <DialogContent>
        <form onSubmit={send} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Report this {kind}</DialogTitle>
            <DialogDescription>Only the admins of Eventra see your report, not the person you report.</DialogDescription>
          </DialogHeader>
          <Textarea aria-label="What is wrong?" placeholder="What is wrong?" required minLength={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          <DialogFooter><Button type="submit" disabled={busy || text.trim().length < 3}>{busy ? 'Sending' : 'Send report'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
