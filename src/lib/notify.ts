import 'server-only';
import { inArray } from 'drizzle-orm';
import { sendNotification } from 'web-push';
import { db } from '@/lib/db';
import { notifications, pushSubscriptions } from '@/lib/db/schema';
import { runLater } from '@/lib/background';

type Notification = typeof notifications.$inferInsert;

/** Adds notifications in the app and sends them to devices that asked for push messages. */
export async function notify(input: Notification | Notification[], tx: Pick<typeof db, 'insert'> = db) {
  const rows = Array.isArray(input) ? input : [input];
  if (rows.length === 0) return;
  await tx.insert(notifications).values(rows);
  runLater(() => push(rows));
}

export async function push(rows: Notification[]) {
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
  if (!publicKey || !privateKey || !subject) return;

  const devices = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, rows.map((row) => row.userId)));
  const gone: string[] = [];
  await Promise.all(
    devices.flatMap((device) =>
      rows
        .filter((row) => row.userId === device.userId)
        .map(async (row) => {
          try {
            await sendNotification(
              { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
              JSON.stringify({ title: row.title, body: row.message, url: row.link ?? '/notifications' }),
              { vapidDetails: { subject, publicKey, privateKey }, timeout: 10_000 }
            );
          } catch (error) {
            const status = (error as { statusCode?: number }).statusCode;
            // The person removed the permission or the browser.
            if (status === 404 || status === 410) gone.push(device.endpoint);
            else console.warn('Push message failed:', status ?? error);
          }
        })
    )
  );
  if (gone.length > 0) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.endpoint, gone));
}
