import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { users } from '@/lib/db/schema';

export const preferencesSchema = z.object({
  /** Updates and announcements from organizers, and feedback requests. Tickets and cancellations are always sent. */
  email: z.boolean().default(true),
  eventReminders: z.boolean().default(true),
  /** Whether other people can find this person in networking and search. */
  publicProfile: z.boolean().default(true),
});

export type Preferences = z.infer<typeof preferencesSchema>;

/** SQL condition: the person has not switched this off. */
export const wants = (key: keyof Preferences) =>
  sql`coalesce(${users.notificationPreferences}->>${sql.raw(`'${key}'`)}, 'true') = 'true'`;
