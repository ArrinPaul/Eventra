import 'server-only';
import { cache } from 'react';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { activityFeed } from '@/lib/db/schema';

export const settingsSchema = z.object({
  supportEmail: z.string().email().or(z.literal('')).default(''),
  chatEnabled: z.boolean().default(true),
  feedEnabled: z.boolean().default(true),
  gamificationEnabled: z.boolean().default(true),
  aiRecommendations: z.boolean().default(true),
  maintenanceMode: z.boolean().default(false),
  lastMaintenanceAt: z.string().nullable().default(null),
});

export type SystemSettings = z.infer<typeof settingsSchema>;
export type Feature = 'chatEnabled' | 'feedEnabled' | 'gamificationEnabled' | 'aiRecommendations';

/** The admin's settings, read once per request. Every change is kept as its own row, newest first. */
export const getSettings = cache(async (): Promise<SystemSettings> => {
  try {
    const [latest] = await db
      .select({ metadata: activityFeed.metadata })
      .from(activityFeed)
      .where(and(eq(activityFeed.type, 'admin_setting'), eq(activityFeed.targetId, 'global')))
      .orderBy(desc(activityFeed.createdAt))
      .limit(1);
    return settingsSchema.catch(settingsSchema.parse({})).parse(latest?.metadata ?? {});
  } catch (error) {
    console.error('Could not read the settings, using the defaults:', error);
    return settingsSchema.parse({});
  }
});

export const FEATURE_OFF = 'This feature is switched off at the moment.';
export const isEnabled = async (feature: Feature) => (await getSettings())[feature];
