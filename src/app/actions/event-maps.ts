'use server';

import { db } from '@/lib/db';
import { eventMaps, eventMapNodes } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { requireEventView, validateEventOwnership } from '@/lib/auth-utils';
import { logger } from '@/lib/logger';

export type MapEdge = { from: string; to: string };

export type MapNodeInput = {
  id?: string;
  name: string;
  description?: string;
  category?: string;
  x: number;
  y: number;
  icon?: string;
  color?: string;
};

export async function getEventMap(eventId: string) {
  try {
    await requireEventView(eventId);
    const map = await db.query.eventMaps.findFirst({
      where: eq(eventMaps.eventId, eventId),
      with: { nodes: true },
    });
    return map || null;
  } catch (error) {
    logger.error('Failed to fetch event map', error);
    return null;
  }
}

export async function saveEventMap(eventId: string, data: {
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  nodes: MapNodeInput[];
  edges: MapEdge[];
}) {
  try {
    const user = await validateEventOwnership(eventId);

    const existing = await db.query.eventMaps.findFirst({
      where: eq(eventMaps.eventId, eventId),
    });

    // All or nothing: one bad point must not leave an empty map behind.
    const mapId = await db.transaction(async (tx) => {
    let mapId: string;

    if (existing) {
      mapId = existing.id;
      await tx.update(eventMaps).set({
        imageUrl: data.imageUrl,
        imageWidth: data.imageWidth,
        imageHeight: data.imageHeight,
        edges: data.edges,
        updatedAt: new Date(),
      }).where(eq(eventMaps.id, mapId));

      await tx.delete(eventMapNodes).where(eq(eventMapNodes.mapId, mapId));
    } else {
      const [created] = await tx.insert(eventMaps).values({
        eventId,
        imageUrl: data.imageUrl,
        imageWidth: data.imageWidth,
        imageHeight: data.imageHeight,
        edges: data.edges,
        createdBy: user.id,
      }).returning();
      mapId = created.id;
    }

    if (data.nodes.length > 0) {
      await tx.insert(eventMapNodes).values(
        data.nodes.map(node => ({
          // The ways point at these ids, so a place keeps its id from save to save.
          id: node.id,
          mapId,
          name: node.name,
          description: node.description || null,
          category: node.category || 'location',
          x: node.x.toString(),
          y: node.y.toString(),
          icon: node.icon || 'map-pin',
          color: node.color || '#6366f1',
        }))
      );
    }
    return mapId;
    });

    revalidatePath(`/events/${eventId}`);
    revalidatePath(`/events/${eventId}/map`);

    return { success: true, data: { mapId } };
  } catch (error) {
    logger.error('Failed to save event map', error);
    return { success: false, error: 'Failed to save map' };
  }
}

export async function deleteEventMap(eventId: string) {
  try {
    await validateEventOwnership(eventId);

    const existing = await db.query.eventMaps.findFirst({
      where: eq(eventMaps.eventId, eventId),
    });

    if (existing) {
      await db.delete(eventMaps).where(eq(eventMaps.id, existing.id));
    }

    revalidatePath(`/events/${eventId}`);
    revalidatePath(`/events/${eventId}/map`);

    return { success: true };
  } catch (error) {
    logger.error('Failed to delete event map', error);
    return { success: false, error: 'Failed to delete map' };
  }
}

