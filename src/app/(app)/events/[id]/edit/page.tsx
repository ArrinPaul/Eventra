'use client';

import { EventForm } from '@/features/events/event-form';
import { useAuth } from '@/hooks/use-auth';
import { Loader2, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { use, useState, useEffect } from 'react';
import { CoOrganizerManager } from '@/features/organizer/co-organizer-manager';
import { AnnouncementManager } from '@/features/organizer/announcement-manager';
import { WebhookManager } from '@/features/organizer/webhook-manager';
import { SocialPostGenerator } from '@/features/organizer/social-post-generator';
import { AttendancePredictor } from '@/features/organizer/attendance-predictor';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TagManager } from '@/components/shared/tag-manager';
import { getEventById } from '@/app/actions/events';

export default function EventEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading: authLoading } = useAuth();

  const [event, setEvent] = useState<any>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadEvent() {
      const data = await getEventById(id);
      setEvent(data);
      setLoading(false);
    }
    loadEvent();
  }, [id]);

  // Wait for the event fetch AND auth to both resolve — checking ownership
  // before `user` is populated would flash "Unauthorized" for the real owner.
  if (loading || authLoading) {
    return (
      <div className="container py-16 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="container py-16 text-center text-foreground">
        <h1 className="text-h1 font-semibold font-headline">Event not found</h1>
        <Button asChild variant="outline" className="mt-8 rounded-2xl border-2 px-8 font-semibold">
          <Link href="/explore">Back to explore</Link>
        </Button>
      </div>
    );
  }

  const isMainOrganizer = user && (user.id === event.organizerId || user.role === 'admin');
  const isCoOrganizer = user && event.coOrganizerIds?.includes(user.id);

  if (!isMainOrganizer && !isCoOrganizer) {
    return (
      <div className="container py-16 text-center text-foreground">
        <h1 className="text-h1 font-semibold font-headline">You cannot open this</h1>
        <p className="text-muted-foreground mt-4 font-medium">You can only edit events you organize.</p>
        <Button asChild variant="outline" className="mt-8 rounded-2xl border-2 px-8 font-semibold">
          <Link href={`/events/${id}`}>Back to event</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container py-12 max-w-7xl mx-auto text-foreground">
      <div className="flex items-center gap-6 mb-12">
        <Button asChild variant="outline" size="icon" className="h-12 w-12 rounded-xl border-2">
          <Link href={`/events/${id}`}>
            <ArrowLeft className="h-6 w-6" />
          </Link>
        </Button>
        <div>
          <h1 className="text-h1 font-semibold font-headline">Edit event</h1>
          <p className="text-muted-foreground font-medium mt-1">Details, tags and team</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          <Card className="bg-card border-border/50 rounded-xl overflow-hidden">
            <CardHeader className="bg-primary/[0.02] border-b border-border/50 p-6">
              <h2 className="text-2xl font-semibold font-headline">Event details</h2>
            </CardHeader>
            <CardContent className="p-6">
              <EventForm event={event} />
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-8">
          <Card>
            <CardHeader><CardTitle className="text-lg">Tags</CardTitle></CardHeader>
            <CardContent><TagManager eventId={event.id} /></CardContent>
          </Card>

          <AnnouncementManager eventId={event.id} />
          
          <AttendancePredictor eventId={event.id} />

          <SocialPostGenerator eventId={event.id} />

          {isMainOrganizer && (
            <CoOrganizerManager 
              eventId={event.id}
              organizerId={event.organizerId}
              coOrganizerIds={event.coOrganizerIds}
            />
          )}
          
          <Card className="bg-card border-border/50 text-foreground rounded-xl overflow-hidden">
            <CardHeader className="bg-primary/[0.02] border-b border-border/50 p-6">
              <CardTitle className="text-lg font-semibold font-headline">Status</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-muted-foreground text-xs">Current status</span>
                <Badge variant="outline" className="capitalize border-primary/40 text-primary font-semibold px-3 py-1">
                  {event.status}
                </Badge>
              </div>
              <p className="text-xs font-medium text-muted-foreground leading-relaxed">
                Everyone can see a published event. Only your team can see a draft.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
