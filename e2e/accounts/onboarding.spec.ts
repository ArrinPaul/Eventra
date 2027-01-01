import { expect, expectFitsScreen, test } from '../test';
import { newPerson, onboard } from './helpers';

test('a student finishes the two steps and lands on home', async ({ as }) => {
  const { page } = await newPerson(as, 'ob-student');
  await onboard(page, 'student');
  await expect(page.getByRole('link', { name: 'Home' }).first()).toBeVisible();
});

test('a professional finishes the two steps and lands on home', async ({ as }) => {
  const { page } = await newPerson(as, 'ob-pro');
  await onboard(page, 'professional');
  await expect(page).toHaveURL(/\/home$/);
});

test('an organizer gets the organizer tools at once', async ({ as }) => {
  const { page } = await newPerson(as, 'ob-org');
  await onboard(page, 'organizer');
  await expect(page.getByRole('link', { name: 'Name badges' })).toBeVisible();
  await page.goto('/organizer/badges');
  await expect(page).toHaveURL(/\/organizer\/badges$/);
});

test('the steps refuse an empty answer', async ({ as }) => {
  const { page } = await newPerson(as, 'ob-empty');
  await page.getByLabel('Name').fill('');
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.getByLabel('Name').fill('Qa Person');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
  await page.getByLabel('Where do you study?').fill('');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
  await page.getByLabel('Where do you study?').fill('Lisbon University');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('button', { name: 'Finish' })).toBeDisabled();
});

test('Back returns to the first step and keeps the answers', async ({ as }) => {
  const { page } = await newPerson(as, 'ob-back');
  await page.getByText('I work', { exact: true }).click();
  await page.getByLabel('Where do you work?').fill('Northwind');
  await page.getByLabel('What do you do?').fill('Designer');
  await page.getByLabel('Country').fill('Portugal');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Where do you work?')).toHaveValue('Northwind');
});

test('the picture step says so when no storage is set up, and nothing breaks', async ({ as }) => {
  const { page } = await newPerson(as, 'ob-pic');
  await page.getByRole('button', { name: 'Add a picture' }).click();
  // HARNESS: the 400 from /api/upload without a storage key is the right answer, but the shared test.ts does not list 400 as expected, so the fixture fails the test.
  await page.locator('input[type="file"]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') });
  await expect(page.getByText('The picture was not uploaded').first()).toBeVisible();
  await onboard(page, 'student');
});

test('a person who finished onboarding cannot do it again', async ({ as }) => {
  const { page } = await newPerson(as, 'ob-done');
  await onboard(page, 'student');
  await page.goto('/onboarding');
  await expect(page).toHaveURL(/\/home$/);
});

test('a student cannot open the organizer pages', async ({ as }) => {
  const { page } = await newPerson(as, 'ob-nope');
  await onboard(page, 'student');
  await page.goto('/organizer');
  await expect(page).toHaveURL(/\/explore$/);
});

test('a visitor is sent to log in before onboarding', async ({ as }) => {
  const page = await as(null);
  await page.goto('/onboarding');
  await expect(page).toHaveURL(/login/);
});

test('onboarding fits a phone', async ({ as }) => {
  const { page } = await newPerson(as, 'ob-phone', { phone: true });
  await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
  await expectFitsScreen(page);
});
