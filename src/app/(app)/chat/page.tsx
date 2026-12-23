import type { Metadata } from 'next';
import { getChatRooms } from '@/app/actions/chat';
import { ChatClient } from '@/features/chat/chat-client';
import { requireAuth } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Messages' };

export default async function ChatPage({ searchParams }: { searchParams: Promise<{ room?: string }> }) {
  const [user, rooms, { room }] = await Promise.all([requireAuth(), getChatRooms(), searchParams]);
  return <ChatClient me={{ id: user.id, name: user.name, image: user.image }} initialRooms={rooms} initialRoomId={rooms.some((r) => r.id === room) ? room! : null} />;
}
