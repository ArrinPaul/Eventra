import { expect, expectFitsScreen, test } from '../test';
import { sql } from '../seed';
import { newMember } from './helpers';

const PHONE = '+44 20 7946 0123';

test('the edit dialog saves every field, and they stay after a reload', async ({ as }) => {
  const { page } = await newMember(as, 'prof-edit');
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Edit profile' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Qa Renamed');
  await dialog.getByLabel('Bio').fill('A bio written by a test.');
  await dialog.getByLabel('Phone (optional)').fill(PHONE);
  await dialog.getByRole('button', { name: 'Design', exact: true }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Qa Renamed' })).toBeVisible();
  await expect(page.getByText('A bio written by a test.').first()).toBeVisible();

  await page.getByRole('button', { name: 'Edit profile' }).click();
  await expect(page.getByRole('dialog').getByLabel('Name')).toHaveValue('Qa Renamed');
  await expect(page.getByRole('dialog').getByLabel('Phone (optional)')).toHaveValue(PHONE);
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Design', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
});

test('Cancel drops the changes', async ({ as }) => {
  const { page } = await newMember(as, 'prof-cancel');
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Edit profile' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Should Not Save');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Should Not Save' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Qa Person' })).toBeVisible();
});

test('a name is required to save', async ({ as }) => {
  const { page } = await newMember(as, 'prof-name');
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Edit profile' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('another person sees the name and bio, never the email or phone', async ({ as }) => {
  const subject = await newMember(as, 'prof-subject');
  await subject.page.goto('/profile');
  await subject.page.getByRole('button', { name: 'Edit profile' }).click();
  await subject.page.getByRole('dialog').getByLabel('Phone (optional)').fill(PHONE);
  await subject.page.getByRole('dialog').getByLabel('Bio').fill('Visible bio.');
  await subject.page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(subject.page.getByRole('dialog')).toHaveCount(0);
  const [{ id }] = await sql<{ id: string }[]>`select id from users where email = ${subject.email}`;

  const viewer = await newMember(as, 'prof-viewer');
  await viewer.page.goto(`/profile/${id}`);
  await expect(viewer.page.getByRole('heading', { name: 'Qa Person' })).toBeVisible();
  await expect(viewer.page.getByText('Visible bio.')).toBeVisible();
  await expect(viewer.page.getByText(subject.email)).toHaveCount(0);
  await expect(viewer.page.getByText(PHONE)).toHaveCount(0);
  await expect(viewer.page.getByRole('button', { name: 'Edit profile' })).toHaveCount(0);
});

test('following someone from their profile works, and unfollow undoes it', async ({ as }) => {
  const subject = await newMember(as, 'fol-subject');
  const [{ id }] = await sql<{ id: string }[]>`select id from users where email = ${subject.email}`;
  const viewer = await newMember(as, 'fol-viewer');
  await viewer.page.goto(`/profile/${id}`);
  await viewer.page.getByRole('button', { name: 'Follow', exact: true }).click();
  await expect(viewer.page.getByRole('button', { name: 'Unfollow' })).toBeVisible();
  await viewer.page.reload();
  await expect(viewer.page.getByRole('button', { name: 'Unfollow' })).toBeVisible();
  await viewer.page.getByRole('button', { name: 'Unfollow' }).click();
  await expect(viewer.page.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
});

test('your own id on the profile address opens your own profile', async ({ as }) => {
  const { page, email } = await newMember(as, 'prof-self');
  const [{ id }] = await sql<{ id: string }[]>`select id from users where email = ${email}`;
  await page.goto(`/profile/${id}`);
  await expect(page).toHaveURL(/\/profile$/);
});

test('the Settings button on your profile opens settings', async ({ as }) => {
  const { page } = await newMember(as, 'prof-settings');
  await page.goto('/profile');
  await page.locator('main').getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings$/);
});

test('an unknown person says so', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/profile/no-such-person');
  await expect(page.getByText('Person not found').first()).toBeVisible();
});

test('the profile fits a phone', async ({ as }) => {
  const { page } = await newMember(as, 'prof-phone', { phone: true });
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Qa Person' })).toBeVisible();
  await expectFitsScreen(page);
});
