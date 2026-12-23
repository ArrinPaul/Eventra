import { useMemo } from 'react';
import { useUser, useAuth as useClerkAuth, useSession } from "@clerk/nextjs";
import { User } from '@/types';
import { updateUserDetails } from "@/app/actions/users";

export function useAuth() {
  const { user: clerkUser, isLoaded: isUserLoaded } = useUser();
  const { signOut, userId, isLoaded: isAuthLoaded } = useClerkAuth();
  const { session } = useSession();

  const loading = !isUserLoaded || !isAuthLoaded;
  const isAuthenticated = !!userId;
  
  // Memoized: effects depend on `user`, so a new object per render would refetch forever.
  const user = useMemo(() => clerkUser ? {
    id: clerkUser.id,
    name: clerkUser.fullName,
    email: clerkUser.primaryEmailAddress?.emailAddress,
    image: clerkUser.imageUrl,
    role: (clerkUser.publicMetadata?.role as string) || "attendee",
    onboardingCompleted: !!clerkUser.publicMetadata?.onboardingCompleted,
    points: (clerkUser.publicMetadata?.points as number) || 0,
    level: (clerkUser.publicMetadata?.level as number) || 1,
    xp: (clerkUser.publicMetadata?.xp as number) || 0,
  } as User : null, [clerkUser]);

  const logout = async () => {
    await signOut({ redirectUrl: "/" });
  };

  const updateUser = async (data: Partial<User>) => {
    if (!user?.id) return null;
    const result = await updateUserDetails(user.id, data);
    if (!result.success) throw new Error(result.error ?? 'Your profile could not be saved.');
    if (data.onboardingCompleted) {
      // The role just changed in Clerk. Fetch it now, or the next page still sees the old one.
      await clerkUser?.reload();
      await session?.getToken({ skipCache: true });
    }
    return result.user;
  };

  const checkInUser = async (eventId: string) => {
    if (!user?.id) return;
    await updateUser({ checkedIn: true } as any);
  };

  return {
    user,
    loading,
    isAuthenticated,
    logout,
    updateUser,
    checkInUser,
    authErrorMessage: (error: unknown) => String(error),
  };
}
