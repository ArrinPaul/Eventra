import { expect, expectFitsScreen, test } from '../test';
import { sql } from '../seed';
import { eventId } from './fixtures';

const stageUrl = `/events/${eventId(5)}/stage`;

test('the host sees the stage controls and can start and stop the camera', async ({ as }) => {
  const page = await as('org');
  await page.goto(stageUrl);
  await expect(page.getByRole('heading', { name: 'Open Source Meetup' })).toBeVisible();
  const camera = page.getByRole('button', { name: 'Start camera', exact: true });
  await camera.click();
  const stop = page.getByRole('button', { name: 'Stop camera', exact: true });
  await expect(stop).toHaveAttribute('aria-pressed', 'true');
  await stop.click();
  await expect(page.getByRole('button', { name: 'Start camera', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('the host can mute and unmute the microphone', async ({ as }) => {
  const page = await as('org');
  await page.goto(stageUrl);
  await page.getByRole('button', { name: 'Unmute', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mute', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Mute', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Unmute', exact: true })).toBeVisible();
});

test('the host can share the screen, or is told it could not start', async ({ as }) => {
  const page = await as('org');
  await page.goto(stageUrl);
  await page.getByRole('button', { name: 'Share screen', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Stop sharing', exact: true }).or(page.getByText('Could not start screen sharing'))
  ).toBeVisible();
});

test('an audience member raises and lowers a hand, and the host sees it', async ({ as }) => {
  const audience = await as('ann');
  await audience.goto(stageUrl);
  await audience.getByRole('button', { name: 'Raise hand', exact: true }).click();
  await expect(audience.getByRole('button', { name: 'Lower hand', exact: true })).toHaveAttribute('aria-pressed', 'true');

  const host = await as('org');
  await host.goto(stageUrl);
  await expect(host.getByRole('heading', { name: 'Raised hands' })).toBeVisible({ timeout: 15_000 });
  await expect(host.getByText('Ana Duarte', { exact: true }).first()).toBeVisible();

  await audience.getByRole('button', { name: 'Lower hand', exact: true }).click();
  await expect(audience.getByRole('button', { name: 'Raise hand', exact: true })).toBeVisible();
  await expect(host.getByRole('heading', { name: 'Raised hands' })).toHaveCount(0, { timeout: 15_000 });
});

test('a chat message from the host is seen by the audience, and the reply comes back', async ({ as }) => {
  const host = await as('org');
  const audience = await as('ann');
  await host.goto(stageUrl);
  await audience.goto(stageUrl);

  const hello = `Doors are open ${Date.now()}`;
  await host.getByRole('textbox', { name: 'Message' }).fill(hello);
  await host.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(audience.getByText(hello).first()).toBeVisible({ timeout: 15_000 });
  await expect(audience.getByText('(host)').first()).toBeVisible();

  const reply = `Thanks, see you ${Date.now()}`;
  await audience.getByRole('textbox', { name: 'Message' }).fill(reply);
  await audience.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(host.getByText(reply).first()).toBeVisible({ timeout: 15_000 });
});

test('Send stays off until something is written', async ({ as }) => {
  await sql`delete from stage_messages where event_id = ${eventId(5)}`;
  const page = await as('ann');
  await page.goto(stageUrl);
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeDisabled();
  await expect(page.getByText('No messages yet. Everyone here can read what you write.').first()).toBeVisible();
});

test('every reaction button shows its reaction on the stage for the host', async ({ as }) => {
  const audience = await as('ann');
  await audience.goto(stageUrl);
  const host = await as('org');
  await host.goto(stageUrl);
  for (const [label, emoji] of [['Clap', '👏'], ['Love it', '❤️'], ['Funny', '😂'], ['Celebrate', '🎉']]) {
    await audience.getByRole('button', { name: label, exact: true }).click();
    await expect(host.getByText(emoji).first()).toBeVisible({ timeout: 15_000 });
  }
});

test('Full screen can be switched on and off', async ({ as }) => {
  const page = await as('ann');
  await page.goto(stageUrl);
  const full = page.getByRole('button', { name: 'Full screen', exact: true });
  await full.click();
  await full.click();
  await expect(full).toBeVisible();
});

test('someone with no ticket is sent back to the event page', async ({ as }) => {
  const page = await as('sam');
  await page.goto(stageUrl);
  await expect(page).toHaveURL(new RegExp(`/events/${eventId(5)}$`));
  await expect(page.getByRole('region', { name: 'Stage' })).toHaveCount(0);
});

test('the back link returns to the event', async ({ as }) => {
  const page = await as('ann');
  await page.goto(stageUrl);
  await page.getByRole('link', { name: 'Back to the event' }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${eventId(5)}$`));
});

test('the stage fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto(stageUrl);
  await expect(page.getByRole('button', { name: 'Raise hand', exact: true })).toBeVisible();
  await expectFitsScreen(page);
});
