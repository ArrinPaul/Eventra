import type { Metadata } from 'next';
import { getCommunities, getMyCommunities } from '@/app/actions/communities';
import { CommunityList } from '@/features/community/community-list';

export const metadata: Metadata = { title: 'Communities' };

export default async function CommunityPage() {
  const [all, mine] = await Promise.all([getCommunities(), getMyCommunities()]);
  return <CommunityList communities={all} mine={mine.map((c) => c.id)} />;
}
