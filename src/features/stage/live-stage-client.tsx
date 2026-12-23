'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Video, 
  VideoOff, 
  Mic, 
  MicOff, 
  MonitorUp, 
  MonitorOff, 
  Hand, 
  MessageSquare, 
  Users, 
  Settings, 
  PhoneOff, 
  Sparkles, 
  Volume2, 
  Radio, 
  Smile, 
  HelpCircle, 
  Maximize, 
  Minimize, 
  Send, 
  ArrowLeft, 
  ShieldCheck, 
  Crown,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/core/utils/utils';
import { useStage } from '@/hooks/use-stage';
import { WebRTCStageManager } from '@/core/utils/webrtc-stage';

interface LiveStageClientProps {
  isHost: boolean;
  event: {
    id: string;
    title: string;
    description: string;
    organizerId: string;
    type: string;
  };
}

interface ChatMessage {
  id: string;
  sender: string;
  avatar?: string;
  text: string;
  timestamp: string;
  isHost?: boolean;
}

export default function LiveStageClient({ event, isHost: isOrganizer }: LiveStageClientProps) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [activeSidebarTab, setActiveSidebarTab] = useState<'chat' | 'people' | 'qa'>('chat');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<{ id: number; emoji: string; x: number }[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'Eventra Stage Bot',
      text: `Welcome to the live virtual stage for ${event.title}! Please keep microphones muted unless called on stage.`,
      timestamp: '10:00 AM',
      isHost: true,
    }
  ]);
  const [newMessage, setNewMessage] = useState('');
  const [raisedHands, setRaisedHands] = useState<{ id: string; name: string }[]>([]);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isStageLive, setIsStageLive] = useState<boolean>(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const webrtcManagerRef = useRef<WebRTCStageManager | null>(null);


  const showReaction = (emoji: string, x: number) => {
    const reaction = { id: Date.now() + Math.random(), emoji, x };
    setFloatingReactions(prev => [...prev, reaction]);
    setTimeout(() => {
      setFloatingReactions(prev => prev.filter(r => r.id !== reaction.id));
    }, 2500);
  };

  const { send, onlineCount } = useStage(event.id, {
    onError: (message) => toast({ title: message, variant: 'destructive' }),
    onMessage: async (message) => {
      if (message.type === 'reaction') {
        showReaction(message.emoji, message.x);
      } else if (message.type === 'chat') {
        setChatMessages(prev => [...prev, {
          id: String(message.id),
          sender: message.name,
          avatar: message.image ?? undefined,
          text: message.text,
          timestamp: message.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isHost: message.fromHost,
        }]);
      } else if (message.type === 'hand_raise') {
        setRaisedHands(prev => {
          const others = prev.filter(h => h.id !== message.from);
          return message.raised ? [...others, { id: message.from, name: message.name }] : others;
        });
      } else {
        await webrtcManagerRef.current?.handleSignal(message);
      }
    },
  });

  // Initialize WebRTC Stage Engine
  useEffect(() => {
    const manager = new WebRTCStageManager({
      isHost: !!isOrganizer,
      onRemoteStream: (stream) => {
        setRemoteStream(stream);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = stream;
        }
      },
      onHostStatusChange: (isActive) => {
        setIsStageLive(isActive);
      },
      sendSignal: send,
    });
    webrtcManagerRef.current = manager;

    return () => {
      manager.destroy();
    };
  }, [send, isOrganizer]);

  // Toggle Camera
  const toggleCamera = async () => {
    if (isCameraOn) {
      if (streamRef.current) {
        streamRef.current.getVideoTracks().forEach(track => track.stop());
      }
      setIsCameraOn(false);
      webrtcManagerRef.current?.setLocalStream(null);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: isMicOn });
        streamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setIsCameraOn(true);
        webrtcManagerRef.current?.setLocalStream(stream);
        toast({ title: 'Camera is on' });
      } catch (err) {
        console.warn('Camera access denied or unavailable', err);
        toast({ title: 'Camera is off', description: 'Allow camera access in your browser and try again.', variant: 'destructive' });
      }
    }
  };

  // Toggle Microphone
  const toggleMic = async () => {
    if (isMicOn) {
      if (streamRef.current) {
        streamRef.current.getAudioTracks().forEach(track => track.stop());
      }
      setIsMicOn(false);
      toast({ title: 'Microphone muted' });
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (streamRef.current) stream.getAudioTracks().forEach(track => streamRef.current?.addTrack(track));
        else streamRef.current = stream;
        webrtcManagerRef.current?.setLocalStream(streamRef.current);
        setIsMicOn(true);
        toast({ title: 'Microphone unmuted' });
      } catch (err) {
        console.warn('Microphone access denied or unavailable', err);
        toast({ title: 'Microphone is off', description: 'Allow microphone access in your browser and try again.', variant: 'destructive' });
      }
    }
  };

  // Toggle Screen Sharing
  const toggleScreenShare = async () => {
    if (isScreenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(track => track.stop());
      }
      setIsScreenSharing(false);
      if (streamRef.current) {
        webrtcManagerRef.current?.setLocalStream(streamRef.current);
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = stream;
        setIsScreenSharing(true);
        webrtcManagerRef.current?.setLocalStream(stream);
        toast({ title: 'Sharing your screen' });
        stream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
          if (streamRef.current) {
            webrtcManagerRef.current?.setLocalStream(streamRef.current);
          }
        };
      } catch (err) {
        toast({ title: 'Screen sharing stopped', variant: 'destructive' });
      }
    }
  };

  // Send Floating Reaction
  const sendReaction = (emoji: string) => {
    const x = Math.floor(Math.random() * 60) + 20;
    showReaction(emoji, x);
    send({ type: 'reaction', emoji, x });
  };

  // Send Chat Message
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const msg: ChatMessage = {
      id: Date.now().toString(),
      sender: user?.name || 'Attendee',
      avatar: user?.image || undefined,
      text: newMessage.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isHost: !!isOrganizer,
    };

    setChatMessages(prev => [...prev, msg]);
    send({ type: 'chat', text: msg.text });
    setNewMessage('');
  };

  // Fullscreen Toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      stageContainerRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  return (
    <div ref={stageContainerRef} className="min-h-screen bg-primary text-white flex flex-col font-sans select-none">
      
      {/* TOP STAGE HEADER */}
      <header className="h-16 border-b border-border px-6 flex items-center justify-between bg-primary shrink-0 z-20">
        <div className="flex items-center gap-4 min-w-0">
          <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-white hover:bg-primary gap-2">
            <Link href={`/events/${event.id}`}>
              <ArrowLeft className="w-4 h-4" /> Back to event
            </Link>
          </Button>

          <div className="h-4 w-px bg-primary hidden sm:block" />

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-data-negative-soft border border-data-negative/30 text-data-negative text-xs font-mono font-semibold">
              <span className="w-2 h-2 rounded-full bg-data-negative" />
              Live stage
            </div>
            <h1 className="text-sm font-semibold truncate text-muted-foreground hidden md:block">
              {event.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-primary border border-border text-xs text-muted-foreground font-medium">
            <Users className="w-3.5 h-3.5 text-data-positive" />
            <span>{onlineCount} Watching</span>
          </div>

          <Button variant="ghost" size="icon" onClick={toggleFullscreen} className="text-muted-foreground hover:text-white hover:bg-primary rounded-xl">
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </Button>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* LEFT / CENTER: STAGE VIDEO VIEWPORT */}
        <div className="flex-1 flex flex-col p-4 sm:p-6 overflow-hidden relative bg-black/40">
          
          {/* FLOATING REACTION STREAM */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
            <AnimatePresence>
              {floatingReactions.map((r) => (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 1, y: '80%', x: `${r.x}%`, scale: 0.8 }}
                  animate={{ opacity: 0, y: '10%', scale: 1.5 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 2.2, ease: 'easeOut' }}
                  className="absolute text-h1"
                >
                  {r.emoji}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* MAIN STAGE TILES */}
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl overflow-hidden relative">
            
            {/* STAGE SCREEN / HOST TILE */}
            <div className="relative rounded-2xl bg-primary border border-border overflow-hidden flex items-center justify-center group">
              {isOrganizer && isCameraOn ? (
                <video 
                  ref={localVideoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover mirror"
                />
              ) : !isOrganizer && remoteStream ? (
                <video 
                  ref={remoteVideoRef} 
                  autoPlay 
                  playsInline 
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-3 p-6 text-center">
                  <div className="w-24 h-24 rounded-full bg-primary border-2 border-border flex items-center justify-center">
                    <Avatar className="w-20 h-20">
                      <AvatarImage src={user?.image || undefined} />
                      <AvatarFallback className="text-2xl font-semibold bg-primary text-primary-foreground">
                        {user?.name?.[0] || 'H'}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-muted-foreground">
                      {isOrganizer ? (user?.name || 'Stage host') : (isStageLive ? 'Live presenter' : 'Stage presenter')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {isOrganizer ? 'Camera off' : (isStageLive ? 'Broadcasting live' : 'Waiting for presenter to go live')}
                    </p>
                  </div>
                </div>
              )}

              {/* Status Tags on Video */}
              <div className="absolute top-4 left-4 flex items-center gap-2">
                <Badge className="bg-primary border border-border text-muted-foreground font-medium text-xs gap-1.5">
                  <Crown className="w-3 h-3 text-data-warning" /> {isOrganizer ? 'Host' : 'Presenter'}
                </Badge>
                {(isMicOn || isStageLive) && (
                  <Badge className="bg-data-positive-soft border border-data-positive/30 text-data-positive text-xs gap-1">
                    <Mic className="w-3 h-3" /> {isOrganizer && isMicOn ? 'Speaking' : 'Live'}
                  </Badge>
                )}
              </div>

              <div className="absolute bottom-4 left-4 px-3 py-1 rounded-lg bg-primary text-xs font-semibold text-muted-foreground">
                {isOrganizer ? `${user?.name || 'You'} (Host)` : (isStageLive ? 'Live presenter' : 'Virtual stage')}
              </div>
            </div>

            {/* SECONDARY PRESENTER / SCREEN SHARE TILE */}
            <div className="relative rounded-2xl bg-primary border border-border overflow-hidden flex items-center justify-center">
              {isScreenSharing ? (
                <div className="w-full h-full flex flex-col items-center justify-center bg-primary p-6 text-center">
                  <MonitorUp className="w-16 h-16 text-primary mb-3" />
                  <p className="text-sm font-semibold text-muted-foreground">You are sharing your screen</p>
                  <p className="text-xs text-muted-foreground">Broadcasting display stream to 42 attendees</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 text-center p-6">
                  <div className="w-20 h-20 rounded-2xl bg-primary border border-dashed border-border flex items-center justify-center text-muted-foreground">
                    <Radio className="w-8 h-8" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground">Guest speaker</p>
                    <p className="text-xs text-muted-foreground">Nobody is speaking here yet</p>
                  </div>
                </div>
              )}

              <div className="absolute bottom-4 left-4 px-3 py-1 rounded-lg bg-primary text-xs font-semibold text-muted-foreground">
                Guest speaker
              </div>
            </div>

          </div>

          {/* STAGE BOTTOM CONTROL DOCK */}
          <div className="mt-4 h-20 rounded-2xl bg-primary border border-border px-4 sm:px-8 flex items-center justify-between">
            
            {/* Quick Reactions */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {['👏', '🔥', '🎉', '❤️', '💡'].map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => sendReaction(emoji)}
                  className="w-9 h-9 rounded-xl bg-primary hover:bg-primary transition-colors flex items-center justify-center text-lg shadow-sm"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Center Broadcast Controls */}
            <div className="flex items-center gap-2 sm:gap-3">
              <Button
                variant={isMicOn ? 'secondary' : 'destructive'}
                size="icon"
                onClick={toggleMic}
                className="w-12 h-12 rounded-2xl transition-colors"
              >
                {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </Button>

              <Button
                variant={isCameraOn ? 'secondary' : 'destructive'}
                size="icon"
                onClick={toggleCamera}
                className="w-12 h-12 rounded-2xl transition-colors"
              >
                {isCameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </Button>

              <Button
                variant={isScreenSharing ? 'default' : 'secondary'}
                size="icon"
                onClick={toggleScreenShare}
                className="w-12 h-12 rounded-2xl transition-colors hidden sm:flex"
              >
                {isScreenSharing ? <MonitorOff className="w-5 h-5" /> : <MonitorUp className="w-5 h-5" />}
              </Button>

              <Button
                variant={isHandRaised ? 'default' : 'secondary'}
                size="icon"
                onClick={() => {
                  const nextRaised = !isHandRaised;
                  setIsHandRaised(nextRaised);
                  send({ type: 'hand_raise', raised: nextRaised });
                  toast({ title: nextRaised ? 'Hand raised to speak' : 'Hand lowered' });
                }}
                className={cn("w-12 h-12 rounded-2xl transition-colors", isHandRaised && "bg-data-warning hover:bg-data-warning")}
              >
                <Hand className="w-5 h-5" />
              </Button>
            </div>

            {/* Leave Stage */}
            <Button
              variant="destructive"
              asChild
              className="rounded-xl h-11 px-5 font-semibold gap-2"
            >
              <Link href={`/events/${event.id}`}>
                <PhoneOff className="w-4 h-4" /> Leave
              </Link>
            </Button>

          </div>

        </div>

        {/* RIGHT SIDEBAR: CHAT & AUDIENCE */}
        <div className="w-80 sm:w-96 border-l border-border bg-primary flex flex-col shrink-0">
          
          {/* Sidebar Tabs */}
          <div className="grid grid-cols-3 border-b border-border p-2 gap-1 bg-primary text-xs font-semibold">
            <button
              onClick={() => setActiveSidebarTab('chat')}
              className={cn(
                "py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5",
                activeSidebarTab === 'chat' ? "bg-primary text-white" : "text-muted-foreground hover:text-muted-foreground"
              )}
            >
              <MessageSquare className="w-3.5 h-3.5" /> Chat
            </button>
            <button
              onClick={() => setActiveSidebarTab('people')}
              className={cn(
                "py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5",
                activeSidebarTab === 'people' ? "bg-primary text-white" : "text-muted-foreground hover:text-muted-foreground"
              )}
            >
              <Users className="w-3.5 h-3.5" /> People ({onlineCount})
            </button>
            <button
              onClick={() => setActiveSidebarTab('qa')}
              className={cn(
                "py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5",
                activeSidebarTab === 'qa' ? "bg-primary text-white" : "text-muted-foreground hover:text-muted-foreground"
              )}
            >
              <HelpCircle className="w-3.5 h-3.5" /> Q&A
            </button>
          </div>

          {/* TAB 1: LIVE STAGE CHAT */}
          {activeSidebarTab === 'chat' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 p-4 overflow-y-auto space-y-4">
                {chatMessages.map((msg) => (
                  <div key={msg.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={cn("font-semibold", msg.isHost ? "text-data-warning" : "text-muted-foreground")}>
                        {msg.sender} {msg.isHost && '👑'}
                      </span>
                      <span className="text-muted-foreground">{msg.timestamp}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed bg-primary p-2.5 rounded-xl border border-border">
                      {msg.text}
                    </p>
                  </div>
                ))}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSendMessage} className="p-3 border-t border-border bg-primary flex gap-2">
                <Input
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Write a message"
                  className="bg-primary border-border text-white text-xs h-10 rounded-xl"
                />
                <Button type="submit" size="icon" className="h-10 w-10 rounded-xl shrink-0">
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          )}

          {/* TAB 2: AUDIENCE & SPEAKERS */}
          {activeSidebarTab === 'people' && (
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {/* Raised Hands Queue */}
              {raisedHands.length > 0 && (
                <div className="space-y-2 pb-2 border-b border-border">
                  <p className="text-xs font-semibold text-data-warning flex items-center gap-1.5">
                    <Hand className="w-3.5 h-3.5" /> Raised hands ({raisedHands.length})
                  </p>
                  {raisedHands.map((h) => (
                    <div key={h.id} className="flex items-center justify-between p-2.5 rounded-xl bg-data-warning-soft border border-data-warning/30">
                      <span className="text-xs font-semibold text-data-warning">{h.name}</span>
                      <Badge className="bg-data-warning-soft text-data-warning text-xs">Wants to speak</Badge>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs font-semibold text-muted-foreground">On stage</p>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-primary border border-border">
                <div className="flex items-center gap-3">
                  <Avatar className="w-8 h-8">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">H</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-xs font-semibold text-white">{user?.name || 'Stage host'}</p>
                    <p className="text-xs text-data-warning">On stage</p>
                  </div>
                </div>
                <Badge variant="outline" className="text-xs border-data-positive/30 text-data-positive">Live</Badge>
              </div>

              <p className="text-xs font-semibold text-muted-foreground pt-2">Watching ({onlineCount})</p>
              <div className="p-2.5 rounded-xl bg-primary border border-border text-xs text-muted-foreground flex items-center justify-between">
                <span></span>
                <span className="font-mono font-semibold text-data-positive">{onlineCount}</span>
              </div>
            </div>
          )}

          {/* TAB 3: Q&A */}
          {activeSidebarTab === 'qa' && (
            <div className="flex-1 p-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-primary border border-border space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">Will session slides be shared?</span>
                    <Badge variant="secondary" className="text-xs">12 votes</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">Asked by Alex m.</p>
                </div>
              </div>

              <Button variant="outline" className="w-full rounded-xl border-border text-xs">
                Ask a question
              </Button>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
