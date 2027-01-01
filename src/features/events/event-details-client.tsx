'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format, isSameDay } from 'date-fns';
import { Heart } from 'lucide-react';
import { generateEventSummary } from '@/app/actions/event-insights';
import { cloneEvent } from '@/app/actions/events';
import { getRegistrationStatus, registerForEvent } from '@/app/actions/registrations';
import { getMyWaitlistStatus, leaveWaitlist } from '@/app/actions/waitlist';
import { isEventSaved, toggleSavedEvent } from '@/app/actions/saved-events';
import { getEventSponsors } from '@/app/actions/sponsors';
import { PageHeader } from '@/components/layout/page-header';
import { AddToCalendarButton } from '@/components/shared/add-to-calendar-button';
import { EventCover } from '@/components/shared/event-cover';
import { SocialShareButton } from '@/components/shared/social-share-button';
import { Badge } from '@/components/ui/badge';
import { ReportButton } from '@/components/shared/report-button';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { venueOf } from '@/core/utils/event-place';
import { cn } from '@/core/utils/utils';
import { MultiTrackAgenda } from '@/features/agenda/multi-track-agenda';
import { ChatbotTrigger, EventChatbot } from '@/features/ai/event-chatbot';
import { PostEventBanner } from '@/features/feedback/post-event-banner';
import { ExpoHallGrid } from '@/features/sponsors/expo-hall-grid';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { AnnouncementBanner } from './announcement-banner';
import { EventDiscussionBoard } from './event-discussion-board';
import { EventGallery } from './event-gallery';
import { EventNews } from './event-news';
import { EventPolls } from './event-polls';
import { EventReactions } from './event-reactions';

const TABS = [['about', 'About'], ['agenda', 'Agenda'], ['discussion', 'Questions'], ['polls', 'Polls'], ['photos', 'Photos'], ['sponsors', 'Sponsors']] as const;
const FORMATS: Record<string, string> = { physical: 'In person', virtual: 'Online', hybrid: 'In person and online' };

export default function EventDetailsClient({ eventId, initialEvent }: { eventId: string; initialEvent: any }) {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  const [event, setEvent] = useState(initialEvent);
  const [tab, setTab] = useState('about');
  /** Null until we know. */
  const [registered, setRegistered] = useState<boolean | null>(null);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState<'register' | 'clone' | 'summary' | null>(null);
  const [showChatbot, setShowChatbot] = useState(false);
  const [sponsors, setSponsors] = useState<any[]>([]);

  useEffect(() => {
    const wanted = window.location.hash.slice(1);
    if (TABS.some(([id]) => id === wanted)) setTab(wanted);
  }, []);

  useEffect(() => {
    getEventSponsors(eventId).then((result) => result.success && setSponsors(result.sponsors)).catch(() => {});
    if (!user?.id) return;
    isEventSaved(eventId).then(setSaved).catch(() => {});
    getRegistrationStatus(eventId).then((ticket) => setRegistered(Boolean(ticket)), () => setRegistered(false));
    // Someone may have joined while this was on its way.
    getMyWaitlistStatus(eventId).then((status) => setWaiting((now) => now ?? status)).catch(() => {});
  }, [eventId, user?.id]);

  const toLogin = () => router.push(`/login?redirect_url=/events/${eventId}`);

  const register = async () => {
    if (!user) return toLogin();
    setBusy('register');
    const result = await registerForEvent(eventId).catch(() => null);
    setBusy(null);
    if (!result?.success) {
      toast({ title: 'You were not registered', description: result?.error ?? 'Try again in a moment.', variant: 'destructive' });
    } else if ('position' in result) {
      setWaiting('waiting');
      toast({ title: 'You are on the waitlist', description: 'We will tell you when a seat opens up.' });
    } else {
      setRegistered(true);
      setEvent((old: any) => ({ ...old, registeredCount: old.registeredCount + 1 }));
      toast({ title: 'You are registered', description: 'Your ticket is under Tickets.' });
    }
  };

  const leaveLine = async () => {
    try {
      await leaveWaitlist(eventId);
      setWaiting(null);
    } catch {
      toast({ title: 'You are still on the waitlist', description: 'Try again in a moment.', variant: 'destructive' });
    }
  };

  const save = async () => {
    if (!user) return toLogin();
    try {
      setSaved((await toggleSavedEvent(eventId)).saved);
    } catch {
      toast({ title: 'The event was not saved', variant: 'destructive' });
    }
  };

  const clone = async () => {
    setBusy('clone');
    const result = await cloneEvent(eventId).catch(() => null);
    setBusy(null);
    if (result?.success && result.id) router.push(`/events/${result.id}/edit`);
    else toast({ title: 'The event was not copied', variant: 'destructive' });
  };

  const summarize = async () => {
    setBusy('summary');
    const result = await generateEventSummary(eventId).catch(() => null);
    setBusy(null);
    if (result?.success) setEvent((old: any) => ({ ...old, summary: result.summary }));
    else toast({ title: 'No summary was written', description: 'Try again in a moment.', variant: 'destructive' });
  };

  const start = new Date(event.startDate);
  const end = new Date(event.endDate);
  const venue = venueOf(event.location);
  const canManage = Boolean(user && (user.id === event.organizerId || event.coOrganizerIds?.includes(user.id) || user.role === 'admin'));
  const limited = !event.externalUrl && event.capacity > 0;
  const left = Math.max(0, event.capacity - event.registeredCount);
  const full = limited && left === 0;
  const closed = !['published', 'active'].includes(event.status) || end < new Date();
  const online = event.type !== 'physical';
  const url = typeof window === 'undefined' ? `/events/${eventId}` : window.location.href.split('#')[0];

  return (
    <>
      <PageHeader title={event.title} back={{ href: '/explore', label: 'Explore events' }}>
        {canManage && (
          <>
            <Button size="sm" variant="ghost" onClick={clone} disabled={busy === 'clone'}>Copy</Button>
            <Button size="sm" variant="outline" asChild><Link href={`/organizer/collab/${eventId}`}>Guests</Link></Button>
            <Button size="sm" asChild><Link href={`/events/${eventId}/edit`}>Edit event</Link></Button>
          </>
        )}
      </PageHeader>

      <AnnouncementBanner eventId={eventId} />
      <PostEventBanner eventId={eventId} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <EventCover event={event} priority className="aspect-[2/1] rounded-xl md:aspect-[5/2]" />

          <Tabs value={tab} onValueChange={setTab} className="mt-6">
            <TabsList>
              {TABS.filter(([id]) => id !== 'sponsors' || sponsors.length > 0 || canManage).map(([id, label]) => <TabsTrigger key={id} value={id}>{label}</TabsTrigger>)}
            </TabsList>

            <TabsContent value="about" className="space-y-6">
              {event.summary && <p className="border-l-2 border-brand pl-4 text-body-md text-notion-ink">{event.summary}</p>}
              <p className="max-w-[68ch] whitespace-pre-wrap break-words text-body-md text-notion-ink-secondary">{event.description}</p>
              {canManage && !event.summary && (
                <Button size="sm" variant="outline" onClick={summarize} disabled={busy === 'summary'}>{busy === 'summary' ? 'Writing' : 'Add a short summary'}</Button>
              )}
              <EventNews eventId={eventId} />
              <EventReactions eventId={eventId} />
              {user && !canManage && <p className="text-caption text-notion-ink-muted">Something wrong? <Link href={`/events/${eventId}/issues`} className="underline underline-offset-4 hover:text-notion-ink">Tell the organizer</Link>, or <ReportButton kind="event" targetId={eventId} variant="link" className="h-auto p-0 text-caption underline">report it to Eventra</ReportButton></p>}
            </TabsContent>
            <TabsContent value="agenda"><MultiTrackAgenda eventId={eventId} eventTitle={event.title} /></TabsContent>
            <TabsContent value="discussion"><EventDiscussionBoard eventId={eventId} canManage={canManage} /></TabsContent>
            <TabsContent value="polls"><EventPolls eventId={eventId} canManage={canManage} /></TabsContent>
            <TabsContent value="photos"><EventGallery eventId={eventId} isRegistered={!!registered} isStaff={canManage} /></TabsContent>
            <TabsContent value="sponsors" className="space-y-4">
              {canManage && <Button size="sm" variant="outline" asChild><Link href={`/organizer/sponsors?eventId=${eventId}`}>Manage sponsors</Link></Button>}
              <ExpoHallGrid sponsors={sponsors} />
            </TabsContent>
          </Tabs>
        </div>

        <aside className="row-start-1 lg:row-start-auto">
          <div className="rounded-xl border border-border bg-card lg:sticky lg:top-6">
            <dl className="space-y-4 p-5 text-body-sm">
              <div>
                <dt className="text-xs text-notion-ink-muted">When</dt>
                <dd className="mt-0.5 font-medium text-notion-ink">{format(start, 'EEEE d MMMM yyyy')}</dd>
                <dd className="font-mono text-caption text-notion-ink-secondary">{format(start, 'HH:mm')} to {format(end, isSameDay(start, end) ? 'HH:mm' : 'EEE d MMM, HH:mm')}</dd>
              </div>
              <div>
                <dt className="text-xs text-notion-ink-muted">Where</dt>
                <dd className="mt-0.5 font-medium text-notion-ink">{venue}</dd>
                <dd className="text-caption text-notion-ink-secondary">{FORMATS[event.type] ?? event.type}</dd>
                <dd className="mt-1 flex flex-wrap gap-x-4 text-caption">
                  {event.type !== 'virtual' && <Link href={`/events/${eventId}/map`} className="underline decoration-input underline-offset-4 hover:decoration-notion-ink">Venue map</Link>}
                  {online && <Link href={`/events/${eventId}/stage`} className="underline decoration-input underline-offset-4 hover:decoration-notion-ink">Live stage</Link>}
                </dd>
              </div>
              <div className="flex gap-2">
                <Badge variant="secondary">{event.category}</Badge>
                {event.status === 'cancelled' && <Badge variant="destructive">Cancelled</Badge>}
                {event.status === 'draft' && <Badge variant="warning">Draft</Badge>}
              </div>
            </dl>
            <div className="border-t border-dashed border-input p-5">
              <div className="flex items-baseline justify-between">
                <p className="text-h2 text-notion-ink">Free</p>
                {limited && <p className={cn('text-caption', left <= 10 && !closed ? 'font-medium text-brand' : 'text-notion-ink-muted')}>{full ? 'Full' : `${left} of ${event.capacity} seats left`}</p>}
              </div>
              {limited && <Progress value={Math.min(100, (event.registeredCount / event.capacity) * 100)} className="mt-3 h-1" aria-label="Seats taken" />}
              <div className="mt-4">
                {event.externalUrl ? (
                  <Button asChild size="lg" className="w-full"><a href={event.externalUrl} target="_blank" rel="noopener noreferrer">Register on their site</a></Button>
                ) : registered ? (
                  <Button asChild size="lg" className="w-full"><Link href={`/tickets?event=${eventId}`}>Show your ticket</Link></Button>
                ) : waiting === 'reserved' && !closed ? (
                  <Button asChild size="lg" className="w-full"><Link href={`/events/${eventId}/claim-spot`}>Take your seat</Link></Button>
                ) : (
                  <Button size="lg" className="w-full" onClick={register} disabled={busy === 'register' || (!!user && registered === null) || !!waiting || closed || (full && !event.waitlistEnabled)}>
                    {busy === 'register' ? 'Registering' : closed ? 'Registration is closed' : waiting ? 'You are on the waitlist' : full ? (event.waitlistEnabled ? 'Join the waitlist' : 'Full') : 'Register'}
                  </Button>
                )}
                {waiting && !registered && !closed && <Button size="sm" variant="ghost" className="mt-2 w-full" onClick={leaveLine}>Leave the waitlist</Button>}
                {registered && !closed && <p className="mt-2 text-caption text-notion-ink-muted">You are registered. We email you the day before.</p>}
              </div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={save} aria-pressed={saved}>
                  <Heart className={cn(saved && 'fill-brand text-brand')} strokeWidth={1.5} /> {saved ? 'Saved' : 'Save'}
                </Button>
                <SocialShareButton event={{ title: event.title, url, description: event.description }} className="h-8 flex-1" />
              </div>
              <AddToCalendarButton event={{ id: event.id, title: event.title, description: event.description, location: venue, startDate: event.startDate, endDate: event.endDate, url }} size="sm" variant="ghost" className="mt-2 w-full" label="Add to calendar" />
            </div>
          </div>
        </aside>
      </div>

      {user && (showChatbot ? (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[400px]">
          <EventChatbot
            event={{ id: event.id, title: event.title, description: event.description, date: start.toLocaleDateString(), location: venue, category: event.category, agenda: event.agenda } as any}
            onClose={() => setShowChatbot(false)}
          />
        </div>
      ) : (
        <ChatbotTrigger onClick={() => setShowChatbot(true)} />
      ))}
    </>
  );
}
