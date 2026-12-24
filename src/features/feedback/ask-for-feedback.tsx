'use client';

import { useState } from 'react';
import { sendFeedbackEmails } from '@/app/actions/feedback';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { useToast } from '@/hooks/use-toast';

export function AskForFeedback({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      const { sent, failed } = await sendFeedbackEmails(eventId);
      toast({ title: `${sent} emails sent`, description: failed > 0 ? `${failed} could not be sent.` : undefined, variant: failed > 0 ? 'destructive' : undefined });
    } catch {
      toast({ title: 'No emails were sent', variant: 'destructive' });
    }
    setBusy(false);
  };
  return <ConfirmButton variant="outline" disabled={busy} title="Email everyone who checked in?" description="They get one email with a link to the form." action="Send emails" onConfirm={send}>{busy ? 'Sending' : 'Ask by email'}</ConfirmButton>;
}
