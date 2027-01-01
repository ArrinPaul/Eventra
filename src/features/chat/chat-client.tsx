'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { format, isToday } from 'date-fns';
import { ArrowLeft, Paperclip, X } from 'lucide-react';
import { createChatRoom, getChatMessages, getChatRooms, leaveGroup, sendMessage } from '@/app/actions/chat';
import { EmptyState } from '@/components/shared/empty-state';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/core/utils/utils';
import { usePolling } from '@/hooks/use-polling';
import { useToast } from '@/hooks/use-toast';
import { useStorage } from '@/lib/storage';
import { UserPicker } from './user-picker';
import { reasonOf } from '@/lib/reason';

type Room = Awaited<ReturnType<typeof getChatRooms>>[number];
type Message = Awaited<ReturnType<typeof getChatMessages>>[number];
interface ChatClientProps { me: { id: string; name: string | null; image: string | null }; initialRooms: Room[]; initialRoomId: string | null }

const isPicture = (url: string) => /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(url);

/** Pick one person for a direct chat, or several for a named group. */
function NewChat({ me, onCreated }: { me: string; onCreated: (roomId: string) => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const group = people.length > 1;
      const room = await createChatRoom({ type: group ? 'group' : 'direct', name: group ? name.trim() || people.map((p) => p.name.split(' ')[0]).join(', ').slice(0, 100) : undefined, participantIds: people.map((p) => p.id) });
      setOpen(false);
      setPeople([]);
      setName('');
      onCreated(room.id);
    } catch {
      toast({ title: 'The chat was not started', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">New chat</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New chat</DialogTitle>
          <DialogDescription>Choose one person, or several to make a group.</DialogDescription>
        </DialogHeader>
        {people.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {people.map((person) => (
              <li key={person.id}><Button size="sm" variant="secondary" onClick={() => setPeople(people.filter((p) => p.id !== person.id))} aria-label={`Remove ${person.name}`}>{person.name}<X /></Button></li>
            ))}
          </ul>
        )}
        <UserPicker excludeIds={[me, ...people.map((p) => p.id)]} onSelect={(id, personName) => setPeople([...people, { id, name: personName }])} />
        {people.length > 1 && <Input aria-label="Group name" placeholder="Group name (optional)" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />}
        <DialogFooter><Button onClick={create} disabled={people.length === 0 || busy}>{people.length > 1 ? 'Create group' : 'Start chat'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ChatClient({ me, initialRooms, initialRoomId }: ChatClientProps) {
  const { toast } = useToast();
  const { uploadFile } = useStorage();
  const [rooms, setRooms] = useState(initialRooms);
  const [roomId, setRoomId] = useState(initialRoomId);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const current = useRef(roomId);
  current.current = roomId;

  const toEnd = useCallback(() => { requestAnimationFrame(() => list.current?.scrollTo({ top: list.current.scrollHeight })); }, []);
  const add = useCallback((fresh: Message[]) => setMessages((old) => {
    const known = new Set(old?.map((m) => m.message.id));
    const extra = fresh.filter((m) => !known.has(m.message.id));
    if (extra.length === 0 && old) return old;
    toEnd();
    return [...(old ?? []), ...extra];
  }), [toEnd]);

  const refresh = useCallback(async () => {
    if (!roomId) return;
    const latest = await getChatMessages(roomId);
    if (current.current === roomId) add(latest);
  }, [roomId, add]);

  useEffect(() => { setMessages(null); refresh(); }, [refresh]);
  usePolling(refresh, 4000, !!roomId);

  const openRoom = async (id: string) => {
    setRooms(await getChatRooms());
    setRoomId(id);
  };

  const attach = async (picked?: File) => {
    if (!picked) return;
    setUploading(true);
    try {
      setFile({ url: await uploadFile(picked, 'any'), name: picked.name });
    } catch (error) {
      toast({ title: 'The file was not added', description: reasonOf(error), variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const send = async () => {
    const content = text.trim() || file?.name;
    if (!content || !roomId) return;
    const draft = { text, file };
    setText('');
    setFile(null);
    const result = await sendMessage({ roomId, content, imageUrl: file?.url }).catch(() => null);
    if (result?.success && result.message) {
      const { id, content: body, imageUrl, senderId, createdAt } = result.message;
      add([{ message: { id, content: body, imageUrl, senderId, createdAt }, sender: me } as Message]);
    } else {
      toast({ title: 'The message was not sent', description: result?.error, variant: 'destructive' });
      setText(draft.text);
      setFile(draft.file);
    }
  };

  const room = rooms.find((r) => r.id === roomId);

  const leave = async () => {
    const result = await leaveGroup(roomId!).catch(() => null);
    if (!result?.success) return toast({ title: 'You are still in the group', description: 'Try again in a moment.', variant: 'destructive' });
    setRooms((all) => all.filter((r) => r.id !== roomId));
    setRoomId(null);
  };

  return (
    <div className="flex h-[calc(100dvh-6.5rem)] overflow-hidden rounded-xl border border-border bg-card md:h-[calc(100dvh-4rem)]">
      <section aria-label="Conversations" className={cn('w-full flex-col border-r border-border md:flex md:w-72 md:shrink-0', roomId ? 'hidden' : 'flex')}>
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <h1 className="text-h3 text-notion-ink">Messages</h1>
          <NewChat me={me.id} onCreated={openRoom} />
        </div>
        {rooms.length === 0 ? (
          <p className="p-4 text-body-sm text-notion-ink-muted">No conversations yet.</p>
        ) : (
          <ul className="flex-1 overflow-y-auto p-2">
            {rooms.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setRoomId(r.id)} aria-current={r.id === roomId || undefined} className={cn('block w-full truncate rounded-md px-3 py-2 text-left text-body-sm', r.id === roomId ? 'bg-accent font-medium text-notion-ink' : 'text-notion-ink-secondary hover:bg-notion-sunken')}>
                  {r.name || 'Unnamed chat'}
                  {r.type !== 'direct' && <span className="block text-xs font-normal text-notion-ink-muted">Group</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {roomId ? (
        <section aria-label={room?.name ?? 'Conversation'} className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-14 items-center gap-2 border-b border-border px-4">
            <Button size="icon" variant="ghost" className="-ml-2 h-8 w-8 md:hidden" onClick={() => setRoomId(null)} aria-label="Back to conversations"><ArrowLeft /></Button>
            <h2 className="min-w-0 flex-1 truncate text-title text-notion-ink">{room?.name || 'Chat'}</h2>
            {room && room.type !== 'direct' && <ConfirmButton size="sm" variant="ghost" title={`Leave ${room.name || 'this group'}?`} description="You no longer see its messages. What you wrote stays." action="Leave" onConfirm={leave}>Leave</ConfirmButton>}
          </div>
          <div ref={list} className="flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-label="Messages">
            {!messages && <p role="status" className="text-body-sm text-notion-ink-muted">Loading messages</p>}
            {messages?.length === 0 && <p className="text-body-sm text-notion-ink-muted">Nothing here yet. Say hello.</p>}
            {messages?.map(({ message, sender }) => {
              const mine = message.senderId === me.id;
              const at = new Date(message.createdAt);
              return (
                <div key={message.id} className={cn('flex max-w-[85%] flex-col sm:max-w-[70%]', mine ? 'ml-auto items-end' : 'items-start')}>
                  <p className="mb-1 text-xs text-notion-ink-muted">{!mine && `${sender.name ?? 'Member'}, `}{format(at, isToday(at) ? 'HH:mm' : 'd MMM, HH:mm')}</p>
                  <div className={cn('rounded-lg px-3 py-2 text-body-sm', mine ? 'bg-notion-primary text-notion-on-primary' : 'bg-notion-sunken text-notion-ink')}>
                    {message.imageUrl && (isPicture(message.imageUrl)
                      ? <Image src={message.imageUrl} width={320} height={240} alt="Shared picture" className="mb-1 h-auto max-h-80 w-auto max-w-full rounded-md" />
                      : <a href={message.imageUrl} target="_blank" rel="noopener noreferrer" className="block underline underline-offset-4">Open the file</a>)}
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <form className="border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
            {(file || uploading) && (
              <div className="mb-2 flex items-center justify-between rounded-md bg-notion-sunken px-3 py-1 text-caption">
                <span className="truncate">{uploading ? 'Uploading' : file?.name}</span>
                {file && <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => setFile(null)} aria-label="Remove the file"><X /></Button>}
              </div>
            )}
            <div className="flex items-end gap-2">
              <input ref={picker} type="file" className="hidden" onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ''; }} />
              <Button type="button" size="icon" variant="ghost" onClick={() => picker.current?.click()} disabled={uploading} aria-label="Add a file"><Paperclip strokeWidth={1.5} /></Button>
              <Textarea aria-label="Message" placeholder="Write a message" rows={1} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} className="max-h-32 min-h-9 resize-none py-1.5" />
              <Button type="submit" disabled={uploading || (!text.trim() && !file)}>Send</Button>
            </div>
          </form>
        </section>
      ) : (
        <div className="hidden flex-1 items-center justify-center p-6 md:flex">
          <EmptyState title="No conversation open" description="Choose one on the left, or start a new one." className="border-0" />
        </div>
      )}
    </div>
  );
}
