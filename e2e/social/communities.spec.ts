import { expect, expectFitsScreen, test } from '../test';
import { sql } from '../seed';

const PRIVATE = 'Late Night Coders';
const PUBLIC = 'Field Recordists';

async function idOf(name: string): Promise<string> {
  const [row] = await sql<{ id: string }[]>`select id from communities where name = ${name}`;
  return row.id;
}

test('the list finds a community by name and shows nothing for a word no one uses', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/community');
  await page.getByRole('searchbox', { name: 'Search communities' }).fill('recordists');
  await expect(page.getByRole('link', { name: /Field Recordists/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Campus Designers/ })).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Search communities' }).fill('zzzz');
  await expect(page.getByText('No community matches').first()).toBeVisible();
});

test('a member creates a community and lands on its page', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/community');
  await page.getByRole('button', { name: 'New community' }).click();
  await page.getByLabel('Name').fill('Test Makers Club');
  await page.getByLabel('Topic').fill('Crafts');
  await page.getByLabel('What is it about?').fill('A club for people who make things by hand.');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page).toHaveURL(/\/community\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: 'Test Makers Club' })).toBeVisible();
  await page.goto('/community');
  await expect(page.getByRole('link', { name: /Test Makers Club/ })).toBeVisible();
});

test('a name that is too short is not sent', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/community');
  await page.getByRole('button', { name: 'New community' }).click();
  await page.getByLabel('Name').fill('ab');
  await page.getByLabel('Topic').fill('Crafts');
  await page.getByLabel('What is it about?').fill('A club for people who make things by hand.');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page).toHaveURL(/\/community$/);
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('a visitor joins an open community and it shows as joined after a reload', async ({ as }) => {
  const page = await as('vol');
  await page.goto(`/community/${await idOf(PUBLIC)}`);
  await page.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Join', exact: true })).toHaveCount(0);
  await page.reload();
  await page.goto('/community');
  await expect(page.getByRole('link', { name: /Field Recordists/ }).getByText('Joined')).toBeVisible();
});

test('a member can leave a community', async ({ as }) => {
  const page = await as('vol');
  await page.goto(`/community/${await idOf(PUBLIC)}`);
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Join', exact: true })).toBeVisible();
});

test('someone outside a private community sees no posts and asks to join', async ({ as }) => {
  const id = await idOf(PRIVATE);
  const owner = await as('ann');
  await owner.goto(`/community/${id}`);
  await owner.getByRole('textbox', { name: 'New post' }).fill('Private note for members only');
  await owner.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(owner.getByText('Private note for members only').first()).toBeVisible();

  const page = await as('noor');
  await page.goto(`/community/${id}`);
  await expect(page.getByText('Only members can see the posts').first()).toBeVisible();
  await expect(page.getByText('Private note for members only')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'New post' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ask to join', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Waiting for approval' })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Waiting for approval' })).toBeDisabled();
  await expect(page.getByText('Private note for members only')).toHaveCount(0);
});

test('a person who is not a member cannot read the posts by typing the address', async ({ as }) => {
  const page = await as('vol');
  await page.goto(`/community/${await idOf(PRIVATE)}`);
  await expect(page.getByText('Private note for members only')).toHaveCount(0);
  await expect(page.getByText('Only members can see the posts').first()).toBeVisible();
});

test('the admin accepts one request and declines another', async ({ as }) => {
  const page = await as('ann');
  await page.goto(`/community/${await idOf(PRIVATE)}`);
  await expect(page.getByRole('heading', { name: 'Asking to join' })).toBeVisible();
  const noor = page.locator('div').filter({ has: page.getByRole('link', { name: 'Noor Haddad' }) }).filter({ has: page.getByRole('button', { name: 'Accept', exact: true }) }).last();
  await noor.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Noor Haddad' })).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Asking to join' })).toBeVisible();

  const sam = page.locator('div').filter({ has: page.getByRole('link', { name: 'Sam Whitlock' }) }).filter({ has: page.getByRole('button', { name: 'Decline', exact: true }) }).last();
  await sam.getByRole('button', { name: 'Decline', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Asking to join' })).toHaveCount(0);

  const accepted = await as('noor');
  await accepted.goto(`/community/${await idOf(PRIVATE)}`);
  await expect(accepted.getByText('Private note for members only').first()).toBeVisible();
  const declined = await as('sam');
  await declined.goto(`/community/${await idOf(PRIVATE)}`);
  await expect(declined.getByRole('button', { name: 'Ask to join', exact: true })).toBeVisible();
  await expect(declined.getByText('Private note for members only')).toHaveCount(0);
});

test('someone who is not the admin does not see the requests', async ({ as }) => {
  const page = await as('vol');
  await page.goto(`/community/${await idOf(PRIVATE)}`);
  await expect(page.getByRole('heading', { name: 'Asking to join' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Accept', exact: true })).toHaveCount(0);
});

test('the admin removes a member', async ({ as }) => {
  const page = await as('ann');
  await page.goto(`/community/${await idOf(PRIVATE)}`);
  await expect(page.getByRole('button', { name: 'Leave', exact: true }), 'who runs it has to stay').toHaveCount(0);
  await page.locator('div').filter({ has: page.getByRole('link', { name: 'Noor Haddad' }) }).getByRole('button', { name: 'Remove', exact: true }).last().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Noor Haddad' })).toHaveCount(0);
});

test('the community page and list fit a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/community');
  await expect(page.getByRole('button', { name: 'New community' })).toBeVisible();
  await expectFitsScreen(page);
  await page.goto(`/community/${await idOf('Campus Designers')}`);
  await expect(page.getByRole('heading', { name: 'Campus Designers' })).toBeVisible();
  await expectFitsScreen(page);
});
