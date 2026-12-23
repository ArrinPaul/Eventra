import { redirect } from 'next/navigation';
import { getUserById } from '@/app/actions/users';
import { EmptyState } from '@/components/shared/empty-state';
import { ProfileView } from '@/features/profile/profile-view';
import { auth } from '@/lib/auth';

export default async function UserProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  if (id === userId) redirect('/profile');
  const person = await getUserById(id);
  if (!person) return <EmptyState title="Person not found" description="The profile is gone or the link is wrong." actionLabel="Search people" actionHref="/search" />;
  return <ProfileView person={person} />;
}
