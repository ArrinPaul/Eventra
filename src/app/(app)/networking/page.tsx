import type { Metadata } from 'next';
import { getAIConnectionRecommendations } from '@/app/actions/ai-recommendations';
import { getUserMeetings } from '@/app/actions/meetings';
import { getNetworkingSnapshot } from '@/app/actions/networking';
import NetworkingClient from '@/features/networking/networking-client';
import { requireAuth } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Networking' };

export default async function NetworkingPage() {
  const user = await requireAuth();
  const [snapshot, suggestions, { meetings }] = await Promise.all([getNetworkingSnapshot(), getAIConnectionRecommendations(), getUserMeetings()]);
  return <NetworkingClient userId={user.id} snapshot={snapshot} suggestions={suggestions} meetings={meetings} />;
}
