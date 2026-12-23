import type { Metadata } from 'next';
import { getFeed, getMyCommunities } from '@/app/actions/communities';
import FeedClient from '@/features/feed/feed-client';
import { requireAuth } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Feed' };

export default async function FeedPage() {
  const user = await requireAuth();
  const [communities, first] = await Promise.all([getMyCommunities(), getFeed()]);
  return <FeedClient userId={user.id} communities={communities} first={first} />;
}
