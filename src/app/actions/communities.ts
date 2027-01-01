'use server';

import { can } from '@/lib/permissions';
import { db } from '@/lib/db';
import { contains } from '@/lib/db/contains';
import { communities, communityMembers, posts, postLikes, comments, users } from '@/lib/db/schema';
import { auth } from '@/lib/auth';
import { eq, and, desc, ne, sql, lt, or } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { requireAuth } from '@/lib/auth-utils';
import { z } from 'zod';
import { FEATURE_OFF, isEnabled } from '@/lib/settings';

import { logActivity } from '@/lib/activity-log';
import { awardXP } from '@/lib/gamification/awards';

// --- SCHEMAS ---

const communitySchema = z.object({
  name: z.string().min(3).max(50),
  description: z.string().min(10).max(500),
  category: z.string(),
  isPrivate: z.boolean().default(false),
  image: z.string().url().optional().or(z.literal('')),
});

const postSchema = z.object({
  content: z.string().min(1).max(2000),
  communityId: z.string().uuid().optional(),
  imageUrl: z.string().url().optional().or(z.literal('')),
});

const commentSchema = z.object({
  postId: z.string().uuid(),
  content: z.string().min(1).max(1000),
});

// --- ACCESS ---

/** Someone waiting for approval has the role 'pending' and does not count as a member. */
async function getMembership(communityId: string, userId: string) {
  return db.query.communityMembers.findFirst({
    where: and(
      eq(communityMembers.communityId, communityId),
      eq(communityMembers.userId, userId),
      ne(communityMembers.role, 'pending')
    ),
  });
}

/** Anyone can read a public community. A private one needs approved membership. */
async function canAccessCommunity(communityId: string) {
  const community = await db.query.communities.findFirst({ where: eq(communities.id, communityId) });
  if (!community) return false;
  if (!community.isPrivate) return true;

  const { userId } = await auth();
  if (!userId) return false;
  if (await getMembership(communityId, userId)) return true;
  const user = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { role: true } });
  return can(user?.role, 'manage_platform');
}

async function canAccessPost(postId: string) {
  const post = await db.query.posts.findFirst({ where: eq(posts.id, postId), columns: { communityId: true } });
  if (!post) return false;
  return !post.communityId || canAccessCommunity(post.communityId);
}

// --- ACTIONS ---

/**
 * Create a new community
 */
export async function createCommunity(rawInput: any) {
  const user = await requireAuth();
  const validated = communitySchema.safeParse(rawInput);
  
  if (!validated.success) {
    return { success: false, error: validated.error.flatten().fieldErrors };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const newCommunity = await tx.insert(communities).values({
        ...validated.data,
        creatorId: user.id,
      }).returning();

      const communityId = newCommunity[0].id;

      // Creator automatically becomes an admin member
      await tx.insert(communityMembers).values({
        communityId,
        userId: user.id,
        role: 'admin',
      });

      return newCommunity[0];
    });

    // Background tasks
    await logActivity({
      userId: user.id,
      type: 'community_joined',
      targetId: result.id,
      content: `Created community: ${result.name}`,
    }).catch(console.error);

    await awardXP(user.id, 50, 'Creating a community').catch(console.error);

    revalidatePath('/community');
    return { success: true, community: result };
  } catch (error) {
    console.error('createCommunity Error:', error);
    return { success: false, error: 'Database operation failed' };
  }
}

/**
 * Join a community
 */
export async function joinCommunity(communityId: string) {
  const user = await requireAuth();

  try {
    const existing = await db
      .select()
      .from(communityMembers)
      .where(and(eq(communityMembers.communityId, communityId), eq(communityMembers.userId, user.id)))
      .limit(1);

    if (existing.length > 0) {
      return { success: false, message: existing[0].role === 'pending' ? 'Your request is waiting for approval' : 'Already a member' };
    }

    const community = await db.query.communities.findFirst({ where: eq(communities.id, communityId) });
    if (!community) return { success: false, error: 'Community not found' };

    if (community.isPrivate) {
      await db.insert(communityMembers).values({ communityId, userId: user.id, role: 'pending' });
      return { success: true, pending: true };
    }

    await db.transaction(async (tx) => {
      await tx.insert(communityMembers).values({
        communityId,
        userId: user.id,
      });

      await tx
        .update(communities)
        .set({ memberCount: sql`${communities.memberCount} + 1` })
        .where(eq(communities.id, communityId));
    });

    await logActivity({
      userId: user.id,
      type: 'community_joined',
      targetId: communityId,
    }).catch(console.error);

    await awardXP(user.id, 10, 'Joining a community').catch(console.error);

    return { success: true };
  } catch (error) {
    console.error('joinCommunity Error:', error);
    return { success: false, error: 'Failed to join community' };
  }
}

/** Leaves a community, or takes back a request to join. Whoever runs it can also remove another member. */
export async function removeMember(communityId: string, memberId: string): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();
  const [me, member] = await Promise.all([
    getMembership(communityId, user.id),
    db.query.communityMembers.findFirst({ where: and(eq(communityMembers.communityId, communityId), eq(communityMembers.userId, memberId)) }),
  ]);
  if (memberId !== user.id && me?.role !== 'admin') return { success: false, error: 'Only the person who runs it can do this' };
  if (!member) return { success: false, error: 'They are not a member' };
  if (member.role === 'admin') return { success: false, error: 'The person who runs the community has to stay' };

  await db.transaction(async (tx) => {
    const [gone] = await tx
      .delete(communityMembers)
      .where(and(eq(communityMembers.communityId, communityId), eq(communityMembers.userId, memberId)))
      .returning({ role: communityMembers.role });
    if (!gone || gone.role === 'pending') return;
    await tx.update(communities).set({ memberCount: sql`greatest(${communities.memberCount} - 1, 0)` }).where(eq(communities.id, communityId));
  });
  return { success: true };
}

/**
 * People waiting to join a private community (community admins only)
 */
export async function getJoinRequests(communityId: string): Promise<CommunityMemberItem[]> {
  const { userId } = await auth();
  if (!userId || (await getMembership(communityId, userId))?.role !== 'admin') return [];

  return db
    .select({ id: users.id, name: users.name, image: users.image, role: communityMembers.role })
    .from(communityMembers)
    .innerJoin(users, eq(communityMembers.userId, users.id))
    .where(and(eq(communityMembers.communityId, communityId), eq(communityMembers.role, 'pending')));
}

export async function respondToJoinRequest(communityId: string, requesterId: string, approve: boolean) {
  const { userId } = await auth();
  if (!userId || (await getMembership(communityId, userId))?.role !== 'admin') {
    return { success: false, error: 'Only community admins can do this' };
  }

  const request = and(
    eq(communityMembers.communityId, communityId),
    eq(communityMembers.userId, requesterId),
    eq(communityMembers.role, 'pending')
  );

  const handled = await db.transaction(async (tx) => {
    if (!approve) return (await tx.delete(communityMembers).where(request).returning()).length > 0;
    const [approved] = await tx.update(communityMembers).set({ role: 'member' }).where(request).returning();
    if (!approved) return false;
    await tx
      .update(communities)
      .set({ memberCount: sql`${communities.memberCount} + 1` })
      .where(eq(communities.id, communityId));
    return true;
  });

  return handled ? { success: true } : { success: false, error: 'Request not found' };
}

/**
 * Create a post
 */
export async function createPost(rawInput: any) {
  const user = await requireAuth();
  if (!(await isEnabled('feedEnabled'))) return { success: false, error: FEATURE_OFF };
  const validated = postSchema.safeParse(rawInput);

  if (!validated.success) {
    return { success: false, error: validated.error.flatten().fieldErrors };
  }

  const data = validated.data;

  if (data.communityId && !(await getMembership(data.communityId, user.id))) {
    return { success: false, error: 'You are not a member of this community' };
  }

  try {
    const newPost = await db.insert(posts).values({
      content: data.content,
      authorId: user.id,
      communityId: data.communityId,
      imageUrl: data.imageUrl,
    }).returning();

    const postId = newPost[0].id;

    await logActivity({
      userId: user.id,
      type: 'post',
      targetId: postId,
      content: data.content.substring(0, 100),
      metadata: {
        communityId: data.communityId,
        imageUrl: data.imageUrl,
      }
    }).catch(console.error);

    await awardXP(user.id, 20, 'Posting to the community').catch(console.error);

    revalidatePath(data.communityId ? `/community/${data.communityId}` : '/feed');
    return { success: true, post: newPost[0] };
  } catch (error) {
    console.error('createPost Error:', error);
    return { success: false, error: 'Failed to create post' };
  }
}

/**
 * Like a post, or take the like back
 */
export async function likePost(postId: string) {
  const user = await requireAuth();

  try {
    if (!(await canAccessPost(postId))) return { success: false, error: 'Post not found' };
    const result = await db.transaction(async (tx) => {
      const removed = await tx.delete(postLikes).where(and(eq(postLikes.postId, postId), eq(postLikes.userId, user.id))).returning();
      const added = removed.length ? [] : await tx.insert(postLikes).values({ postId, userId: user.id }).onConflictDoNothing().returning();
      const [post] = await tx
        .update(posts)
        .set({ likes: sql`greatest(${posts.likes} + ${added.length - removed.length}, 0)` })
        .where(eq(posts.id, postId))
        .returning({ likes: posts.likes });
      return { liked: removed.length === 0, likes: post.likes };
    });

    revalidatePath('/feed');
    return { success: true, ...result };
  } catch (error) {
    console.error('likePost Error:', error);
    return { success: false, error: 'Failed to like post' };
  }
}

/**
 * Create a comment
 */
export async function createComment(rawInput: any) {
  const user = await requireAuth();
  if (!(await isEnabled('feedEnabled'))) return { success: false, error: FEATURE_OFF };
  const validated = commentSchema.safeParse(rawInput);

  if (!validated.success) {
    return { success: false, error: validated.error.flatten().fieldErrors };
  }

  const { postId, content } = validated.data;

  try {
    if (!(await canAccessPost(postId))) return { success: false, error: 'Post not found' };
    const newComment = await db.insert(comments).values({
      postId,
      authorId: user.id,
      content,
    }).returning();

    await logActivity({
      userId: user.id,
      type: 'comment',
      targetId: postId,
      content: content.substring(0, 50),
    }).catch(console.error);

    await awardXP(user.id, 5, 'Commenting on a post').catch(console.error);

    revalidatePath('/feed');
    return { success: true, comment: newComment[0] };
  } catch (error) {
    console.error('createComment Error:', error);
    return { success: false, error: 'Failed to create comment' };
  }
}

const postColumns = {
  post: posts,
  author: { id: users.id, name: users.name, image: users.image },
  community: { id: communities.id, name: communities.name },
  commentCount: sql<number>`(select count(*)::int from comments where comments.post_id = ${posts.id})`,
};
export type PostItem = Awaited<ReturnType<typeof getCommunityPosts>>[number];
const FEED_PAGE = 20;

/** Newest posts from every community the user belongs to. Pass the oldest date shown to get the next page. */
export async function getFeed(before?: string): Promise<{ posts: PostItem[]; hasMore: boolean }> {
  const user = await requireAuth();
  const rows = await db
    .select(postColumns)
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .innerJoin(communities, eq(posts.communityId, communities.id))
    .innerJoin(communityMembers, and(eq(communityMembers.communityId, communities.id), eq(communityMembers.userId, user.id), ne(communityMembers.role, 'pending')))
    .where(before ? lt(posts.createdAt, new Date(before)) : undefined)
    .orderBy(desc(posts.createdAt))
    .limit(FEED_PAGE + 1);
  return { posts: rows.slice(0, FEED_PAGE), hasMore: rows.length > FEED_PAGE };
}

/** Communities the user can post in. */
export async function getMyCommunities() {
  const user = await requireAuth();
  return db
    .select({ id: communities.id, name: communities.name })
    .from(communityMembers)
    .innerJoin(communities, eq(communities.id, communityMembers.communityId))
    .where(and(eq(communityMembers.userId, user.id), ne(communityMembers.role, 'pending')))
    .orderBy(communities.name);
}

/** The newest 100 posts in a community. */
export async function getCommunityPosts(communityId: string) {
  try {
    if (!(await canAccessCommunity(communityId))) return [];

    return await db
      .select(postColumns)
      .from(posts)
      .innerJoin(users, eq(posts.authorId, users.id))
      .innerJoin(communities, eq(posts.communityId, communities.id))
      .where(eq(posts.communityId, communityId))
      .orderBy(desc(posts.createdAt))
      .limit(100);
  } catch (error) {
    console.error('getCommunityPosts Error:', error);
    return [];
  }
}

/**
 * Get comments for a post
 */
export async function getPostComments(postId: string) {
  try {
    if (!(await canAccessPost(postId))) return [];
    const result = await db
      .select({
        comment: comments,
        author: {
          id: users.id,
          name: users.name,
          image: users.image,
        }
      })
      .from(comments)
      .innerJoin(users, eq(comments.authorId, users.id))
      .where(eq(comments.postId, postId))
      .orderBy(desc(comments.createdAt));
    
    return result;
  } catch (error) {
    console.error('getPostComments Error:', error);
    return [];
  }
}

export type CommunityListItem = {
  id: string;
  name: string;
  description: string;
  category: string;
  memberCount: number;
  isPrivate: boolean;
  createdAt: Date;
};

export async function getCommunities(search?: string): Promise<CommunityListItem[]> {
  try {
    const whereCondition = search
      ? or(contains(communities.name, search), contains(communities.description, search))
      : undefined;

    const rows = await db
      .select()
      .from(communities)
      .where(whereCondition)
      .orderBy(desc(communities.createdAt));

    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      category: c.category,
      memberCount: c.memberCount,
      isPrivate: c.isPrivate,
      createdAt: c.createdAt,
    }));
  } catch (error) {
    console.error('getCommunities Error:', error);
    return [];
  }
}

export type CommunityDetail = {
  id: string;
  name: string;
  description: string;
  category: string;
  memberCount: number;
  isPrivate: boolean;
  creatorId: string;
  createdAt: Date;
};

export async function getCommunityById(communityId: string): Promise<CommunityDetail | null> {
  try {
    const community = await db.query.communities.findFirst({
      where: eq(communities.id, communityId),
    });

    if (!community) return null;

    return {
      id: community.id,
      name: community.name,
      description: community.description,
      category: community.category,
      memberCount: community.memberCount,
      isPrivate: community.isPrivate,
      creatorId: community.creatorId,
      createdAt: community.createdAt,
    };
  } catch (error) {
    console.error('getCommunityById Error:', error);
    return null;
  }
}

export type CommunityMemberItem = {
  id: string;
  name: string | null;
  image: string | null;
  role: string;
};

export async function getCommunityMembers(communityId: string): Promise<CommunityMemberItem[]> {
  try {
    if (!(await canAccessCommunity(communityId))) return [];

    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        image: users.image,
        role: communityMembers.role,
      })
      .from(communityMembers)
      .innerJoin(users, eq(communityMembers.userId, users.id))
      .where(and(eq(communityMembers.communityId, communityId), ne(communityMembers.role, 'pending')))
      .orderBy(desc(communityMembers.joinedAt));

    return rows;
  } catch (error) {
    console.error('getCommunityMembers Error:', error);
    return [];
  }
}

export async function getMyCommunityStatus(communityId: string): Promise<'member' | 'pending' | 'none'> {
  const { userId } = await auth();
  if (!userId) return 'none';
  const row = await db.query.communityMembers.findFirst({
    where: and(eq(communityMembers.communityId, communityId), eq(communityMembers.userId, userId)),
  });
  if (!row) return 'none';
  return row.role === 'pending' ? 'pending' : 'member';
}

export async function updatePost(postId: string, content: string) {
  const user = await requireAuth();

  try {
    const existing = await db.query.posts.findFirst({ where: eq(posts.id, postId) });
    if (!existing) return { success: false, error: 'Post not found' };

    const isOwner = existing.authorId === user.id;
    const isAdmin = can(user.role, 'manage_platform');
    if (!isOwner && !isAdmin) return { success: false, error: 'Unauthorized' };

    const [updated] = await db
      .update(posts)
      .set({ content: content.trim() })
      .where(eq(posts.id, postId))
      .returning();

    revalidatePath('/feed');
    return { success: true, post: updated };
  } catch (error) {
    console.error('updatePost Error:', error);
    return { success: false, error: 'Failed to update post' };
  }
}

export async function deletePost(postId: string) {
  const user = await requireAuth();

  try {
    const existing = await db.query.posts.findFirst({ where: eq(posts.id, postId) });
    if (!existing) return { success: false, error: 'Post not found' };

    const isOwner = existing.authorId === user.id;
    const isAdmin = can(user.role, 'manage_platform');
    if (!isOwner && !isAdmin) return { success: false, error: 'Unauthorized' };

    await db.delete(posts).where(eq(posts.id, postId));
    revalidatePath('/feed');
    return { success: true };
  } catch (error) {
    console.error('deletePost Error:', error);
    return { success: false, error: 'Failed to delete post' };
  }
}
