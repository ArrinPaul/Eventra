'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { checkUserFeedbackEligibility } from '@/app/actions/post-event-feedback';
import { Button } from '@/components/ui/button';

export function PostEventBanner({ eventId }: { eventId: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    checkUserFeedbackEligibility(eventId).then((result) => setShow(result.shouldPrompt), () => {});
  }, [eventId]);

  if (!show) return null;
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-lg bg-notion-sunken px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-body-sm text-notion-ink">You were there. How was it?</p>
      <Button asChild size="sm" className="self-start sm:self-auto"><Link href={`/events/${eventId}/feedback`}>Give feedback</Link></Button>
    </div>
  );
}
