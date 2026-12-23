'use client';

import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  Clock, 
  Plus, 
  Trash2, 
  Edit, 
  MapPin, 
  Mic2, 
  Layers, 
  Sparkles, 
  Loader2, 
  Check 
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';
import { 
  createAgendaSession, 
  getEventAgenda, 
  deleteAgendaSession 
} from '@/app/actions/agenda';
import { sessionTypeStyles } from '@/features/agenda/multi-track-agenda';
import { cn } from '@/core/utils/utils';
import { format } from 'date-fns';

interface AgendaManagerProps {
  initialEvents?: { id: string; title: string }[];
  defaultEventId?: string;
}

export default function AgendaManager({
  initialEvents = [],
  defaultEventId,
}: AgendaManagerProps) {
  const { toast } = useToast();
  const [selectedEventId, setSelectedEventId] = useState<string>(defaultEventId || initialEvents[0]?.id || '');
  const [sessions, setSessions] = useState<any[]>([]);
  const [tracks, setTracks] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [track, setTrack] = useState('Main Stage');
  const [sessionType, setSessionType] = useState<any>('talk');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:45');
  const [speakerName, setSpeakerName] = useState('');
  const [speakerTitle, setSpeakerTitle] = useState('');
  const [roomLocation, setRoomLocation] = useState('Auditorium A');
  const [description, setDescription] = useState('');

  const loadAgenda = async (eventId: string) => {
    if (!eventId) return;
    setLoading(true);
    try {
      const res = await getEventAgenda(eventId);
      if (res.success) {
        setSessions(res.sessions);
        setTracks(res.tracks);
      }
    } catch (e) {
      toast({ title: 'The sessions did not load', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) {
      loadAgenda(selectedEventId);
    }
  }, [selectedEventId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const startDateTime = new Date(`${date}T${startTime}:00`);
    const endDateTime = new Date(`${date}T${endTime}:00`);

    if (endDateTime <= startDateTime) {
      toast({ title: 'Check the times', description: 'The session must end after it starts.', variant: 'destructive' });
      return;
    }

    setIsCreating(true);
    try {
      const res = await createAgendaSession({
        eventId: selectedEventId,
        title: title.trim(),
        track: track.trim(),
        sessionType,
        startTime: startDateTime.toISOString(),
        endTime: endDateTime.toISOString(),
        speakerName: speakerName.trim() || undefined,
        speakerTitle: speakerTitle.trim() || undefined,
        roomLocation: roomLocation.trim() || undefined,
        description: description.trim() || undefined,
      });

      if (res.success && res.session) {
        toast({ title: 'Session added', description: `${res.session.title} added to ${res.session.track}.` });
        setSessions([...sessions, res.session]);
        setDialogOpen(false);
        // Reset
        setTitle('');
        setDescription('');
        setSpeakerName('');
        setSpeakerTitle('');
      } else {
        toast({ title: 'It was not added', description: res.error, variant: 'destructive' });
      }
    } catch (e: any) {
      toast({ title: 'That did not work', description: e.message, variant: 'destructive' });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (sessionId: string) => {
    try {
      const res = await deleteAgendaSession(sessionId);
      if (res.success) {
        setSessions(sessions.filter((s) => s.id !== sessionId));
        toast({ title: 'Session deleted' });
      }
    } catch (e) {
      toast({ title: 'It was not deleted', variant: 'destructive' });
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 font-sans">
      
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-h1 font-semibold text-foreground">Sessions</h1>
            <Badge className="bg-primary/10 text-primary border-primary/20 gap-1 font-mono text-xs">
              <Sparkles className="w-3 h-3" /> Calendar file
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            The talks and workshops at your event. Use tracks when several run at once.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {initialEvents.length > 1 && (
            <Select value={selectedEventId} onValueChange={setSelectedEventId}>
              <SelectTrigger className="w-56 rounded-xl">
                <SelectValue placeholder="Select event" />
              </SelectTrigger>
              <SelectContent>
                {initialEvents.map((ev) => (
                  <SelectItem key={ev.id} value={ev.id}>{ev.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="rounded-xl font-semibold gap-2 shadow-sm">
                <Plus className="w-4 h-4" /> Add session
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
              <form onSubmit={handleCreate}>
                <DialogHeader>
                  <DialogTitle>Add a session</DialogTitle>
                  <DialogDescription>
                    People see this in their agenda.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-3">
                  {/* TITLE */}
                  <div className="space-y-1.5">
                    <Label htmlFor="session-title">Title</Label>
                    <Input
                      id="session-title"
                      placeholder="Opening talk"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>

                  {/* TRACK & SESSION TYPE */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="track-name">Track</Label>
                      <Input
                        id="track-name"
                        placeholder="Main stage"
                        value={track}
                        onChange={(e) => setTrack(e.target.value)}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Session type</Label>
                      <Select value={sessionType} onValueChange={setSessionType}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="keynote">Keynote</SelectItem>
                          <SelectItem value="talk">Tech talk</SelectItem>
                          <SelectItem value="workshop">Workshop</SelectItem>
                          <SelectItem value="panel">Panel discussion</SelectItem>
                          <SelectItem value="networking">Networking</SelectItem>
                          <SelectItem value="break">Break / lunch</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* DATE & TIMESTAMPS */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="s-date">Date</Label>
                      <Input
                        id="s-date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="s-start">Start time</Label>
                      <Input
                        id="s-start"
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="s-end">End time</Label>
                      <Input
                        id="s-end"
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {/* SPEAKER NAME & TITLE */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="spk-name">Speaker name</Label>
                      <Input
                        id="spk-name"
                        placeholder="Name"
                        value={speakerName}
                        onChange={(e) => setSpeakerName(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="spk-title">Speaker&apos;s role or company</Label>
                      <Input
                        id="spk-title"
                        placeholder="Lecturer, Computer Science"
                        value={speakerTitle}
                        onChange={(e) => setSpeakerTitle(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* ROOM LOCATION */}
                  <div className="space-y-1.5">
                    <Label htmlFor="room-loc">Room</Label>
                    <Input
                      id="room-loc"
                      placeholder="Room 204"
                      value={roomLocation}
                      onChange={(e) => setRoomLocation(e.target.value)}
                    />
                  </div>

                  {/* DESCRIPTION */}
                  <div className="space-y-1.5">
                    <Label htmlFor="s-desc">Description</Label>
                    <Textarea
                      id="s-desc"
                      placeholder="What people will learn"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={2}
                    />
                  </div>
                </div>

                <DialogFooter>
                  <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isCreating} className="gap-2">
                    {isCreating && <Loader2 className="w-4 h-4 animate-spin" />} Save session
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* SESSIONS LIST */}
      <Card className="rounded-xl border-border shadow-sm overflow-hidden">
        <CardHeader className="border-b border-border bg-muted/20">
          <CardTitle className="text-lg">Sessions ({sessions.length})</CardTitle>
          <CardDescription></CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-center text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" /> Loading
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <Calendar className="w-12 h-12 text-muted-foreground/40 mx-auto" />
              <p className="text-base font-semibold text-foreground">No sessions scheduled yet</p>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Add the first one and it shows up in the agenda of everyone registered.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {sessions.map((s) => {
                const typeStyle = sessionTypeStyles[s.sessionType] || sessionTypeStyles.talk;
                const startStr = format(new Date(s.startTime), 'h:mm a');
                const endStr = format(new Date(s.endTime), 'h:mm a');

                return (
                  <div key={s.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-muted/30 transition-colors">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-foreground bg-muted px-2 py-0.5 rounded-md">
                          {startStr} - {endStr}
                        </span>
                        <Badge className={cn("text-xs font-semibold", typeStyle.bg, typeStyle.text)}>
                          {typeStyle.label}
                        </Badge>
                        <Badge variant="outline" className="text-xs font-semibold text-muted-foreground">
                          {s.track}
                        </Badge>
                        <h4 className="text-sm font-semibold text-foreground">{s.title}</h4>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {s.speakerName && (
                          <span>Speaker: <strong className="text-foreground">{s.speakerName}</strong> {s.speakerTitle ? `(${s.speakerTitle})` : ''}</span>
                        )}
                        {s.roomLocation && (
                          <span>Location: {s.roomLocation}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(s.id)}
                        className="text-muted-foreground hover:text-data-negative rounded-xl"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

    </div>
  );
}
