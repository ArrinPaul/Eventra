import { useMemo } from 'react';
import { updateUserDetails } from '@/app/actions/users';
import { authClient } from '@/lib/auth-client';
import type { User } from '@/types';

export function useAuth() {
  const { data, isPending: loading, refetch } = authClient.useSession();
  const account = data?.user;

  // Memoized: effects depend on `user`, so a new object per render would refetch forever.
  const user = useMemo(() => (account ? {
    id: account.id,
    name: account.name,
    email: account.email,
    image: account.image,
    role: account.role,
    onboardingCompleted: account.onboardingCompleted,
  } as User : null), [account]);

  const logout = async () => {
    await authClient.signOut();
    // A full page load, so nothing of this person stays in memory.
    window.location.assign('/');
  };

  const updateUser = async (changes: Partial<User>) => {
    if (!user) return null;
    const result = await updateUserDetails(user.id, changes);
    if (!result.success) throw new Error(result.error ?? 'Your profile could not be saved.');
    await refetch();
    return result.user;
  };

  return { user, loading, isAuthenticated: Boolean(user), logout, updateUser };
}
