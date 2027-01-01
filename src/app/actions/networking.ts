'use server';

import { db } from '@/lib/db';
import { follows, users } from '@/lib/db/schema';
import { and, eq, ne, or, sql } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { createChatRoom, sendMessage } from './chat';
import { wants } from '@/lib/preferences';
import { reason } from '@/lib/reason';

export type NetworkUser = {
  id: string;
  name: string | null;
  image: string | null;
  role: string;
  interests: string | null;
  bio: string | null;
};

export type NetworkConnection = {
  otherUser: NetworkUser;
  status: 'accepted' | 'pending';
  direction: 'sent' | 'received';
};

async function requireUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw reason('Authentication required');
  return userId;
}

export async function getNetworkingSnapshot(): Promise<{
  publicUsers: NetworkUser[];
  acceptedConnections: NetworkConnection[];
  pendingReceived: NetworkConnection[];
  pendingSent: NetworkConnection[];
}> {
  const userId = await requireUserId();

  try {
    const publicUsers = await db
      .select({
        id: users.id,
        name: users.name,
        image: users.image,
        role: users.role,
        interests: users.interests,
        bio: users.bio,
      })
      .from(users)
      .where(and(ne(users.id, userId), wants('publicProfile')))
      .limit(200);

    const linked = await db
      .select({
        followerId: follows.followerId,
        followingId: follows.followingId,
        id: users.id,
        name: users.name,
        image: users.image,
        role: users.role,
        interests: users.interests,
        bio: users.bio,
      })
      .from(follows)
      .innerJoin(users, or(eq(users.id, follows.followerId), eq(users.id, follows.followingId)))
      .where(or(eq(follows.followerId, userId), eq(follows.followingId, userId)));

    // Each row is one person's side. Both sides together make a connection, one side alone is a request.
    const connections = new Map<string, NetworkConnection>();
    for (const { followerId, followingId, ...otherUser } of linked) {
      const direction = followerId === userId ? 'sent' : 'received';
      if (otherUser.id !== (direction === 'sent' ? followingId : followerId)) continue;
      const known = connections.get(otherUser.id);
      if (known) known.status = 'accepted';
      else connections.set(otherUser.id, { otherUser, status: 'pending', direction });
    }
    const all = [...connections.values()];

    return {
      publicUsers,
      acceptedConnections: all.filter((c) => c.status === 'accepted'),
      pendingReceived: all.filter((c) => c.status === 'pending' && c.direction === 'received'),
      pendingSent: all.filter((c) => c.status === 'pending' && c.direction === 'sent'),
    };
  } catch (error) {
    console.error('getNetworkingSnapshot Error:', error);
    return { publicUsers: [], acceptedConnections: [], pendingReceived: [], pendingSent: [] };
  }
}

export async function sendConnectionRequest(receiverId: string) {
  const userId = await requireUserId();

  if (receiverId === userId) {
    return { success: false, error: 'Cannot connect with yourself' };
  }

  try {
    await db.insert(follows).values({ followerId: userId, followingId: receiverId }).onConflictDoNothing();
    return { success: true };
  } catch (error) {
    console.error('sendConnectionRequest Error:', error);
    return { success: false, error: 'Failed to connect' };
  }
}

export async function respondToConnectionRequest(connectionUserId: string, accept: boolean) {
  const userId = await requireUserId();

  try {
    if (!accept) {
      await db
        .delete(follows)
        .where(and(eq(follows.followerId, connectionUserId), eq(follows.followingId, userId)));
      return { success: true };
    }

    const request = await db.query.follows.findFirst({
      where: and(eq(follows.followerId, connectionUserId), eq(follows.followingId, userId)),
    });
    if (!request) return { success: false, error: 'This request no longer exists' };
    await db.insert(follows).values({ followerId: userId, followingId: connectionUserId }).onConflictDoNothing();

    return { success: true };
  } catch (error) {
    console.error('respondToConnectionRequest Error:', error);
    return { success: false, error: 'Failed to respond' };
  }
}

export async function removeConnection(otherUserId: string) {
  const userId = await requireUserId();

  try {
    await db
      .delete(follows)
      .where(
        or(
          and(eq(follows.followerId, userId), eq(follows.followingId, otherUserId)),
          and(eq(follows.followerId, otherUserId), eq(follows.followingId, userId))
        )
      );

    return { success: true };
  } catch (error) {
    console.error('removeConnection Error:', error);
    return { success: false, error: 'Failed to remove connection' };
  }
}

export async function getFollowStatus(targetUserId: string) {
  const { userId: currentUserId } = await auth();
  if (!currentUserId) return { isFollowing: false, followers: 0, following: 0 };

  try {
    const [followRecord, followerCount, followingCount] = await Promise.all([
      db.query.follows.findFirst({
        where: and(eq(follows.followerId, currentUserId), eq(follows.followingId, targetUserId)),
      }),
      db.select({ count: sql<number>`count(*)` }).from(follows).where(eq(follows.followingId, targetUserId)),
      db.select({ count: sql<number>`count(*)` }).from(follows).where(eq(follows.followerId, targetUserId)),
    ]);

    return {
      isFollowing: !!followRecord,
      followers: Number(followerCount[0]?.count || 0),
      following: Number(followingCount[0]?.count || 0),
    };
  } catch (error) {
    console.error('getFollowStatus Error:', error);
    return { isFollowing: false, followers: 0, following: 0 };
  }
}

/**
 * Quick Connect: Send connection request + an initial message
 */
export async function quickConnect(receiverId: string, message: string) {
  const userId = await requireUserId();

  try {
    // 1. Send the connection request
    const connResult = await sendConnectionRequest(receiverId);
    if (!connResult.success) return connResult;

    // 2. Create or find a DM room
    const room = await createChatRoom({
      name: `DM`,
      type: 'direct',
      participantIds: [receiverId] // current userId is added automatically by createChatRoom logic
    });

    // 3. Send the intro message
    if (room && room.id) {
      await sendMessage({ roomId: room.id, content: message });
    }

    return { success: true, roomId: room?.id };
  } catch (error) {
    console.error('quickConnect Error:', error);
    return { success: false, error: 'Failed to establish quick connection' };
  }
}
