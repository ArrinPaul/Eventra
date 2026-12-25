'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Hand, Maximize, Mic, MicOff, MonitorOff, MonitorUp, Video, VideoOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/use-auth';
import { useStage } from '@/hooks/use-stage';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/core/utils/utils';
import { WebRTCStageManager } from '@/core/utils/webrtc-stage';

interface LiveStageClientProps {
  event: { id: string; title: string };
  isHost: boolean;
}
interface ChatMessage { id: string; sender: string; text: string; time: string; fromHost: boolean }

const REACTIONS = [
  { emoji: '👏', label: 'Clap' },
  { emoji: '❤️', label: 'Love it' },
  { emoji: '😂', label: 'Funny' },
  { emoji: '🎉', label: 'Celebrate' },
];
const clock = (date: Date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Always dark, in both themes, like a room with the lights down. */
const control = 'border-white/15 bg-white/10 text-white hover:bg-white/20 hover:text-white';

export default function LiveStageClient({ event, isHost }: LiveStageClientProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [camera, setCamera] = useState<MediaStream | null>(null);
  const [mic, setMic] = useState<MediaStream | null>(null);
  const [screen, setScreen] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [hands, setHands] = useState<{ id: string; name: string }[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [reactions, setReactions] = useState<{ id: number; emoji: string; x: number }[]>([]);
  const manager = useRef<WebRTCStageManager | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const wasLive = useRef(false);

  const showReaction = (emoji: string, x: number) => {
    const id = Date.now() + Math.random();
    setReactions((all) => [...all, { id, emoji, x }]);
    setTimeout(() => setReactions((all) => all.filter((r) => r.id !== id)), 2200);
  };

  const { send, onlineCount } = useStage(event.id, {
    onError: (message) => toast({ title: message, variant: 'destructive' }),
    onMessage: async (message) => {
      if (message.type === 'reaction') showReaction(message.emoji, message.x);
      else if (message.type === 'chat') {
        setMessages((all) => [...all, { id: String(message.id), sender: message.name, text: message.text, time: clock(message.at), fromHost: message.fromHost }]);
      } else if (message.type === 'hand_raise') {
        setHands((all) => {
          const others = all.filter((h) => h.id !== message.from);
          return message.raised ? [...others, { id: message.from, name: message.name }] : others;
        });
      } else await manager.current?.handleSignal(message);
    },
  });

  useEffect(() => {
    const engine = new WebRTCStageManager({ isHost, onRemoteStream: setRemote, onHostStatusChange: setIsLive, sendSignal: send });
    manager.current = engine;
    return () => engine.destroy();
  }, [send, isHost]);

  // What people see and hear is always the screen or the camera, plus the microphone.
  useEffect(() => {
    if (!isHost) return;
    const tracks = [...((screen ?? camera)?.getVideoTracks() ?? []), ...(mic?.getAudioTracks() ?? [])];
    if (tracks.length > 0) manager.current?.setLocalStream(new MediaStream(tracks));
    else if (wasLive.current) manager.current?.setLocalStream(null);
    wasLive.current = tracks.length > 0;
  }, [isHost, camera, mic, screen]);

  // Switch a device off when it is replaced or when the page closes.
  useEffect(() => () => camera?.getTracks().forEach((t) => t.stop()), [camera]);
  useEffect(() => () => mic?.getTracks().forEach((t) => t.stop()), [mic]);
  useEffect(() => () => screen?.getTracks().forEach((t) => t.stop()), [screen]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: 'nearest' }); }, [messages]);

  const open = async (what: string, get: () => Promise<MediaStream>, set: (stream: MediaStream | null) => void) => {
    try {
      const stream = await get();
      stream.getTracks()[0].onended = () => set(null);
      set(stream);
    } catch {
      toast({ title: `Could not start ${what}`, description: 'Allow it in your browser and try again.', variant: 'destructive' });
    }
  };
  const toggleCamera = () => (camera ? setCamera(null) : open('the camera', () => navigator.mediaDevices.getUserMedia({ video: true }), setCamera));
  const toggleMic = () => (mic ? setMic(null) : open('the microphone', () => navigator.mediaDevices.getUserMedia({ audio: true }), setMic));
  const toggleScreen = () => (screen ? setScreen(null) : open('screen sharing', () => navigator.mediaDevices.getDisplayMedia({ video: true }), setScreen));

  const react = (emoji: string) => {
    const x = Math.floor(Math.random() * 60) + 20;
    showReaction(emoji, x);
    send({ type: 'reaction', emoji, x });
  };
  const say = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages((all) => [...all, { id: `mine-${Date.now()}`, sender: user?.name || 'You', text, time: clock(new Date()), fromHost: isHost }]);
    send({ type: 'chat', text });
    setDraft('');
  };
  const toggleHand = () => {
    send({ type: 'hand_raise', raised: !handRaised });
    setHandRaised(!handRaised);
  };
  const attach = useCallback((stream: MediaStream | null) => (el: HTMLVideoElement | null) => {
    if (el && el.srcObject !== stream) el.srcObject = stream;
  }, []);

  const shown = isHost ? screen ?? camera : isLive ? remote : null;
  const live = isHost ? !!(screen ?? camera ?? mic) : isLive;
  const waiting = isHost
    ? mic ? 'People can hear you. Turn on your camera or share your screen to be seen.' : 'You are not live yet. Turn on your camera, your microphone or share your screen.'
    : isLive ? 'Connecting to the host.' : 'The host is not live yet. This page starts by itself when they are.';

  return (
    <div ref={stage} className="flex min-h-[calc(100dvh-8rem)] flex-col overflow-hidden rounded-xl bg-[#16120E] text-white lg:h-[calc(100dvh-8rem)]">
      <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <Link href={`/events/${event.id}`} aria-label="Back to the event" className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white"><ArrowLeft className="h-4 w-4" /></Link>
        <h1 className="min-w-0 flex-1 truncate text-title">{event.title}</h1>
        {live && <span className="rounded-sm bg-brand px-2 py-0.5 text-caption font-medium text-white">Live</span>}
        <span className="tabular whitespace-nowrap font-mono text-caption text-white/70">{onlineCount} here</span>
        <button type="button" aria-label="Full screen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())?.catch(() => {})} className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white">
          <Maximize className="h-4 w-4" />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="relative flex min-h-0 flex-1 flex-col p-4" aria-label="Stage">
          <div className="relative flex min-h-56 flex-1 items-center justify-center overflow-hidden rounded-lg bg-black">
            {shown ? (
              <video ref={attach(shown)} autoPlay playsInline muted={isHost} className={cn('h-full w-full object-contain', isHost && !screen && '-scale-x-100')} />
            ) : (
              <p className="max-w-sm px-6 text-center text-body-sm text-white/70">{waiting}</p>
            )}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
              {reactions.map((r) => (
                <span key={r.id} style={{ left: `${r.x}%` }} className="absolute bottom-4 animate-stage-reaction text-h1">{r.emoji}</span>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {isHost ? (
              <>
                <Button variant="outline" className={control} aria-pressed={!!camera} onClick={toggleCamera}>{camera ? <VideoOff /> : <Video />}{camera ? 'Stop camera' : 'Start camera'}</Button>
                <Button variant="outline" className={control} aria-pressed={!!mic} onClick={toggleMic}>{mic ? <MicOff /> : <Mic />}{mic ? 'Mute' : 'Unmute'}</Button>
                <Button variant="outline" className={control} aria-pressed={!!screen} onClick={toggleScreen}>{screen ? <MonitorOff /> : <MonitorUp />}{screen ? 'Stop sharing' : 'Share screen'}</Button>
              </>
            ) : (
              <Button variant="outline" className={cn(control, handRaised && 'bg-ticket text-black hover:bg-ticket hover:text-black')} aria-pressed={handRaised} onClick={toggleHand}><Hand />{handRaised ? 'Lower hand' : 'Raise hand'}</Button>
            )}
            <span className="flex gap-1">
              {REACTIONS.map((r) => (
                <button key={r.label} type="button" aria-label={r.label} onClick={() => react(r.emoji)} className="flex h-10 w-10 items-center justify-center rounded-md text-h3 hover:bg-white/10">{r.emoji}</button>
              ))}
            </span>
          </div>
        </section>

        <aside className="flex min-h-72 flex-col border-t border-white/10 lg:w-80 lg:border-l lg:border-t-0">
          {hands.length > 0 && (
            <div className="border-b border-white/10 p-4">
              <h2 className="text-caption text-white/70">Raised hands</h2>
              <ul className="mt-2 space-y-1 text-body-sm">{hands.map((h) => <li key={h.id}>{h.name}</li>)}</ul>
            </div>
          )}
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
            {messages.length === 0 && <p className="text-body-sm text-white/60">No messages yet. Everyone here can read what you write.</p>}
            {messages.map((m) => (
              <div key={m.id}>
                <p className="text-caption text-white/60"><span className="font-medium text-white">{m.sender}</span>{m.fromHost && ' (host)'} <span className="tabular ml-1 font-mono">{m.time}</span></p>
                <p className="mt-0.5 break-words text-body-sm">{m.text}</p>
              </div>
            ))}
            <div ref={chatEnd} />
          </div>
          <form onSubmit={say} className="flex gap-2 border-t border-white/10 p-4">
            <Input aria-label="Message" placeholder="Write a message" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} className="border-white/15 bg-white/10 text-white placeholder:text-white/50" />
            <Button type="submit" variant="outline" className={control} disabled={!draft.trim()}>Send</Button>
          </form>
        </aside>
      </div>
    </div>
  );
}
