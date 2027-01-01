import { expect, expectFitsScreen, test } from '../test';
import { sql } from '../seed';

const GROUP = 'Showcase crew';

async function roomId(name: string): Promise<string> {
  const [row] = await sql<{ id: string }[]>`select id from chat_rooms where name = ${name}`;
  return row.id;
}

async function send(page: import('@playwright/test').Page, text: string) {
  await page.getByRole('textbox', { name: 'Message' }).fill(text);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('log', { name: 'Messages' }).getByText(text)).toBeVisible();
}

test('a member starts a chat with another person and the message is kept', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/chat');
  await page.getByRole('button', { name: 'New chat' }).click();
  await page.getByRole('searchbox', { name: 'Search people' }).fill('Sam');
  await page.getByRole('button', { name: /Sam Whitlock/ }).click();
  await page.getByRole('button', { name: 'Start chat', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sam Whitlock' })).toBeVisible();
  await send(page, 'Hello Sam, are you at the hackathon?');
  await page.reload();
  await page.getByRole('button', { name: 'Sam Whitlock' }).click();
  await expect(page.getByRole('log', { name: 'Messages' }).getByText('Hello Sam, are you at the hackathon?')).toBeVisible();

  const sam = await as('sam');
  await sam.goto('/chat');
  await sam.getByRole('button', { name: 'Ana Duarte' }).click();
  await expect(sam.getByRole('log', { name: 'Messages' }).getByText('Hello Sam, are you at the hackathon?')).toBeVisible();
});

test('the picker asks for two letters and says when nobody is found', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/chat');
  await page.getByRole('button', { name: 'New chat' }).click();
  await expect(page.getByText('Type at least two letters of a name.')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search people' }).fill('zzqq');
  await expect(page.getByText('Nobody found.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start chat', exact: true })).toBeDisabled();
});

test('a group is made from several people and each of them sees it', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/chat');
  await page.getByRole('button', { name: 'New chat' }).click();
  await page.getByRole('searchbox', { name: 'Search people' }).fill('Tom');
  await page.getByRole('button', { name: /Tom Okafor/ }).click();
  await page.getByRole('searchbox', { name: 'Search people' }).fill('Noor');
  await page.getByRole('button', { name: /Noor Haddad/ }).click();
  await page.getByRole('textbox', { name: 'Group name (optional)' }).fill('Weekend crew');
  await page.getByRole('button', { name: 'Create group', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Weekend crew' })).toBeVisible();
  await send(page, 'Who can help on Saturday?');

  const tom = await as('vol');
  await tom.goto('/chat');
  await tom.getByRole('button', { name: /Weekend crew/ }).click();
  await expect(tom.getByRole('log', { name: 'Messages' }).getByText('Who can help on Saturday?')).toBeVisible();
});

test('an empty message is not sent', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/chat');
  await page.getByRole('button', { name: /Showcase crew/ }).click();
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeDisabled();
});

test('a message reaches the other person without a reload', async ({ as }) => {
  const organiser = await as('org');
  await organiser.goto('/chat');
  await organiser.getByRole('button', { name: /Showcase crew/ }).click();
  const writer = await as('ines');
  await writer.goto('/chat');
  await writer.getByRole('button', { name: /Showcase crew/ }).click();
  await send(writer, 'The extension leads are in the van');
  await expect(organiser.getByRole('log', { name: 'Messages' }).getByText('The extension leads are in the van')).toBeVisible({ timeout: 15_000 });
});

test('a room that has new messages says so in the list', async ({ as }) => {
  const writer = await as('ann');
  await writer.goto('/chat');
  await writer.getByRole('button', { name: /Showcase crew/ }).click();
  await send(writer, 'Unread check message');

  const organiser = await as('org');
  await organiser.goto('/chat');
  // BUG social-4: the room list has no unread count, so a new message is not marked anywhere.
  await expect(organiser.getByRole('button', { name: /Showcase crew/ }).getByText(/unread|new|[1-9]/i)).toBeVisible();
});

test('someone outside the room cannot read it by typing its address', async ({ as }) => {
  const id = await roomId(GROUP);
  const page = await as('vol');
  await page.goto(`/chat?room=${id}`);
  await expect(page.getByText('Load in starts at noon')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Showcase crew/ })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveCount(0);
});

test('a member leaves a group chat', async ({ as }) => {
  const page = await as('ines');
  await page.goto('/chat');
  await page.getByRole('button', { name: /Showcase crew/ }).click();
  // BUG social-5: there is no way to leave a chat in the app.
  await page.getByRole('button', { name: /leave/i }).click();
  await expect(page.getByRole('button', { name: /Showcase crew/ })).toHaveCount(0);
});

test('the chat works on a phone and goes back to the list', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/chat');
  await page.getByRole('button', { name: /Showcase crew/ }).click();
  await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to conversations' }).click();
  await expect(page.getByRole('button', { name: /Showcase crew/ })).toBeVisible();
  await expectFitsScreen(page);
});
