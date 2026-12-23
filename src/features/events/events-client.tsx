'use client';
import { useState, useEffect, useCallback } from 'react';
import type { EventraEvent } from '@/types';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Edit, Trash2, Calendar, Clock, MapPin, Users, Tag, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import Link from 'next/link';
import { getEvents, deleteEvent } from '@/app/actions/events';
import { useTranslations } from 'next-intl';

function EventCard({ event, canManage, onDelete }: { event: EventraEvent; canManage: boolean; onDelete: (eventId: string) => void; }) {
  const t = useTranslations('Events');
  const commonT = useTranslations('Common');
  const displayDate = event.startDate ? new Date(event.startDate) : (event.date ? new Date(event.date) : new Date());
  const audienceLabel = event.targetAudience || commonT('all');
  
  return (
    <Card className="flex flex-col glass-effect">
      <Link href={`/events/${event.id}`} className="flex flex-col flex-grow interactive-element">
        <CardHeader>
          <CardTitle className="font-headline">{event.title}</CardTitle>
          <CardDescription>{event.description}</CardDescription>
        </CardHeader>
        <CardContent className="flex-grow space-y-2 text-sm">
          <div className="flex items-center text-muted-foreground">
            <Calendar className="mr-2 h-4 w-4"/>
            <span>{displayDate.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
          <div className="flex items-center text-muted-foreground"><Clock className="mr-2 h-4 w-4"/><span>{event.time || (event.startDate && new Date(event.startDate).toLocaleTimeString()) || commonT('tba')}</span></div>
          <div className="flex items-center text-muted-foreground"><MapPin className="mr-2 h-4 w-4"/><span>{typeof event.location?.venue === 'string' ? event.location.venue : (event.location?.venue?.name || (typeof event.location === 'string' ? event.location : commonT('online')))}</span></div>
          <div className="flex items-center text-muted-foreground"><Tag className="mr-2 h-4 w-4"/><span>{event.category}</span></div>
          <div className="flex items-center text-muted-foreground"><Users className="mr-2 h-4 w-4"/><span>{t('audienceLabel', { audience: audienceLabel })}</span></div>
        </CardContent>
      </Link>
      {canManage && (
        <CardFooter className="flex justify-end gap-2">
            <Button variant="outline" size="icon" asChild><Link href={`/events/${event.id}/edit`} aria-label={t('editTitle')}><Edit className="h-4 w-4" /></Link></Button>
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="icon" onClick={(e) => e.stopPropagation()}><Trash2 className="h-4 w-4" /></Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                    <AlertDialogTitle>{t('deleteConfirmTitle')}</AlertDialogTitle>
                    <AlertDialogDescription>{t('deleteConfirmDescription')}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{commonT('cancel')}</AlertDialogCancel>
                    <AlertDialogAction onClick={() => onDelete(event.id)}>{commonT('delete')}</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
            </AlertDialog>
        </CardFooter>
      )}
    </Card>
  );
}

export default function EventsClient() {
  const { user } = useAuth();
  const { toast } = useToast();
  const t = useTranslations('Events');
  const commonT = useTranslations('Common');

  const [events, setEvents] = useState<EventraEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const isOrganizer = user?.role === 'organizer' || user?.role === 'admin';

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getEvents();
      setEvents(data as any);
    } catch (error) {
      toast({ title: commonT('error'), description: t('loadError'), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast, commonT, t]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleDelete = async (eventId: string) => {
    try {
      const result = await deleteEvent(eventId);
      if (!result.success) {
        throw new Error(result.error || t('deleteError'));
      }
      toast({ title: result.cancelled ? 'Event cancelled. Attendees were told.' : t('eventDeleted') });
      loadEvents(); // Refresh list
    } catch (error) {
      console.error('Error deleting event:', error);
      toast({ title: commonT('error'), description: t('deleteError'), variant: 'destructive' });
    }
  };
  
  const visibleEvents = events.filter(event => {
    if (!user) return event.targetAudience === 'Both' || !event.targetAudience;
    if (isOrganizer) return true;
    if (event.targetAudience === 'Both') return true;
    return !event.targetAudience || event.targetAudience.toLowerCase() === user.role;
  });

  return (
    <div className="container py-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-4xl font-bold font-headline">{commonT('events')}</h1>
          <p className="text-muted-foreground mt-2">{t('subtitle')}</p>
        </div>
        {isOrganizer && (
          <Button asChild>
            <Link href="/events/create"><Plus className="mr-2 h-4 w-4" /> {t('createTitle')}</Link>
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleEvents.length === 0 ? (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              {t('noEvents')}
            </div>
          ) : (
            visibleEvents.map(event => (
              <EventCard key={event.id} event={event} canManage={user?.role === 'admin' || user?.id === event.organizerId} onDelete={handleDelete} />
            ))
          )}
        </div>
      )}
    </div>
  );
}

