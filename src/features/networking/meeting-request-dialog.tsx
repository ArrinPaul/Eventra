'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { addDays, format } from 'date-fns';
import { requestMeeting } from '@/app/actions/meetings';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

export function MeetingRequestDialog({ person }: { person: { id: string; name: string | null } }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key) ?? '').trim();
    const place = text('place');
    setSending(true);
    const result = await requestMeeting({
      recipientId: person.id,
      title: text('title'),
      message: text('message') || undefined,
      startTime: new Date(`${text('date')}T${text('time')}`).toISOString(),
      durationMinutes: Number(text('minutes')),
      meetingType: place.startsWith('https://') ? 'virtual' : 'in_person',
      locationDetails: place,
    }).catch(() => null);
    setSending(false);
    if (result?.success) {
      setOpen(false);
      toast({ title: 'Request sent', description: `You will hear when ${person.name ?? 'they'} answered.` });
      router.refresh();
    } else {
      toast({ title: 'The request was not sent', description: result?.error, variant: 'destructive' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">Meet</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Meet {person.name ?? 'this person'}</DialogTitle>
          <DialogDescription>They can accept or decline.</DialogDescription>
        </DialogHeader>
        <form id="meeting" onSubmit={send} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="title">What about?</Label><Input id="title" name="title" required maxLength={120} /></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="date">Date</Label><Input id="date" name="date" type="date" required min={format(new Date(), 'yyyy-MM-dd')} defaultValue={format(addDays(new Date(), 1), 'yyyy-MM-dd')} /></div>
            <div className="space-y-1.5"><Label htmlFor="time">Time</Label><Input id="time" name="time" type="time" required defaultValue="14:00" /></div>
            <div className="space-y-1.5">
              <Label htmlFor="minutes">How long?</Label>
              <Select name="minutes" defaultValue="15"><SelectTrigger id="minutes"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="15">15 minutes</SelectItem><SelectItem value="30">30 minutes</SelectItem></SelectContent></Select>
            </div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="place">Where?</Label><Input id="place" name="place" required maxLength={300} placeholder="A place, or a link to a video call" /></div>
          <div className="space-y-1.5"><Label htmlFor="message">Message (optional)</Label><Textarea id="message" name="message" maxLength={500} /></div>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button type="submit" form="meeting" disabled={sending}>Send request</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
