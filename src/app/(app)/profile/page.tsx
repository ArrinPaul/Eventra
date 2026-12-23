import type { Metadata } from 'next';
import { ProfileView } from '@/features/profile/profile-view';
import { requireAuth } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Your profile' };

export default async function ProfilePage() {
  const user = await requireAuth();
  return <ProfileView person={user} own={user} />;
}
