import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import type { Page } from '@playwright/test';
import * as s from '../../src/lib/db/schema';
import { expect } from '../test';
import { sql } from '../seed';
import type { Person } from '../people';

export { sql, eventId } from '../seed';
export { s };
export const db = drizzle(sql, { schema: s });

/** Sets a sample person's role in the database. Use it in a `finally` to put the role back. */
export async function setRole(who: Person, role: string) {
  await db.update(s.users).set({ role }).where(eq(s.users.id, who));
}

/** Reads the role a person has right now, so a test can put it back. */
export async function roleOf(who: Person): Promise<string> {
  const [row] = await db.select({ role: s.users.role }).from(s.users).where(eq(s.users.id, who));
  return row.role;
}

/** Opens the admin Settings tab and makes one of the switches show `on`. Used to put switches back. */
export async function setSwitch(page: Page, label: string, on: boolean) {
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Settings' }).click();
  const toggle = page.getByLabel(label, { exact: true });
  if ((await toggle.getAttribute('aria-checked')) !== String(on)) {
    await toggle.click();
    await expect(page.getByText('Saved').first()).toBeVisible();
  }
}

/** The value next to a label in the admin's number boxes and status lists. */
export const figure = (page: Page, label: string) =>
  page.getByRole('term').filter({ hasText: new RegExp('^' + label) }).locator('xpath=following-sibling::dd[1]');
