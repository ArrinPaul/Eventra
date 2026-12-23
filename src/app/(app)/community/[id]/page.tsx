import { notFound } from 'next/navigation';
import { CommunityDetailClient } from '@/features/community/community-detail';
import { getCommunityById, getCommunityMembers, getCommunityPosts, getJoinRequests, getMyCommunityStatus } from '@/app/actions/communities';

export default async function CommunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const community = await getCommunityById(id);
  if (!community) notFound();

  const [posts, members, requests, status] = await Promise.all([
    getCommunityPosts(id),
    getCommunityMembers(id),
    getJoinRequests(id),
    getMyCommunityStatus(id),
  ]);

  return <CommunityDetailClient community={community} posts={posts} members={members} requests={requests} status={status} />;
}
