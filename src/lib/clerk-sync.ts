import 'server-only';
import { clerkClient } from '@clerk/nextjs/server';

/** The browser and the middleware read the role from Clerk, so copy it there after changing the database. */
export async function syncUserToClerk(user: { id: string; role: string; onboardingCompleted: boolean }) {
  const client = await clerkClient();
  await client.users.updateUserMetadata(user.id, {
    publicMetadata: { role: user.role, onboardingCompleted: user.onboardingCompleted },
  });
}
