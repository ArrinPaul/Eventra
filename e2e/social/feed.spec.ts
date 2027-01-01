import { expect, expectFitsScreen, test } from '../test';

const orgPost = 'Photos from last week are up';
const article = (page: import('@playwright/test').Page, text: string) => page.getByRole('article').filter({ hasText: text });

async function publish(page: import('@playwright/test').Page, text: string) {
  await page.getByRole('textbox', { name: 'New post' }).fill(text);
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(article(page, text).first()).toBeVisible();
}

test('a member writes a post and it shows up after a reload', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/feed');
  await publish(page, 'Ann test post: bring a chair');
  await page.reload();
  await expect(article(page, 'Ann test post: bring a chair').first()).toBeVisible();
});

test('the post is seen by another member of the same community', async ({ as }) => {
  const page = await as('org');
  await page.goto('/feed');
  await expect(page.getByText(orgPost).first()).toBeVisible();
  await expect(page.getByText('Ann test post: bring a chair').first()).toBeVisible();
});

test('an empty post cannot be sent', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/feed');
  await page.getByRole('textbox', { name: 'New post' }).fill('   ');
  await expect(page.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
});

test('the author can edit a post, and cancel leaves it as it was', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/feed');
  // While it is edited, the card shows a form and no longer the text, so the form is found on the page.
  const edit = () => article(page, 'Ann test post: bring a chair').first().getByRole('button', { name: 'Edit', exact: true }).click();
  await edit();
  await page.getByRole('textbox', { name: 'Edit your post' }).fill('Ann edited: bring two chairs');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByText('Ann edited: bring two chairs')).toHaveCount(0);
  await edit();
  await page.getByRole('textbox', { name: 'Edit your post' }).fill('Ann edited: bring two chairs');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Ann edited: bring two chairs').first()).toBeVisible();
  await page.reload();
  await expect(article(page, 'Ann edited: bring two chairs').first()).toBeVisible();
});

test('a like is added and taken back', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/feed');
  const like = article(page, orgPost).getByRole('button', { name: /likes\. Like or unlike/ });
  await expect(like).toContainText('7');
  await like.click();
  await expect(like).toContainText('8');
  await page.reload();
  const again = article(page, orgPost).getByRole('button', { name: /likes\. Like or unlike/ });
  await expect(again).toContainText('8');
  await again.click();
  await expect(again).toContainText('7');
});

test('a comment is posted and stays after a reload', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/feed');
  const card = article(page, orgPost);
  await card.getByRole('button', { name: /comments$/ }).click();
  await card.getByRole('textbox', { name: 'Your comment' }).fill('Thanks for the photos');
  await card.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(card.getByText('Thanks for the photos').first()).toBeVisible();
  await page.reload();
  await article(page, orgPost).getByRole('button', { name: /comments$/ }).click();
  await expect(article(page, orgPost).getByText('Thanks for the photos')).toBeVisible();
});

test('a comment cannot be sent empty', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/feed');
  const card = article(page, orgPost);
  await card.getByRole('button', { name: /comments$/ }).click();
  await expect(card.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
});

test('the author can delete their own post and others cannot', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/feed');
  await publish(page, 'Ann post to delete');
  await article(page, 'Ann post to delete').first().getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Ann post to delete')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Ann post to delete')).toHaveCount(0);
  await expect(article(page, orgPost).getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
});

test('someone cannot edit or delete another person\'s post', async ({ as }) => {
  const page = await as('ines');
  await page.goto('/feed');
  await expect(article(page, 'Ann edited: bring two chairs').getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
  await expect(article(page, 'Ann edited: bring two chairs').getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
});

test('a post can be reported', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/feed');
  await article(page, orgPost).getByRole('button', { name: 'Report', exact: true }).click();
  await page.getByLabel('What is wrong?').fill('Shows people without asking them');
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Thank you, we will look at it').first()).toBeVisible();
});

test('script code in a post is shown as plain text and does not run', async ({ as }) => {
  const page = await as('ann');
  let dialogs = 0;
  page.on('dialog', (d) => { dialogs++; void d.dismiss(); });
  await page.goto('/feed');
  const code = '<script>window.__xss = 1</script><img src=x onerror="window.__xss = 2">';
  await publish(page, code);
  await page.reload();
  await expect(article(page, 'window.__xss = 1').first()).toBeVisible();
  expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
  expect(dialogs).toBe(0);
});

test('a person with no community sees the join prompt, not posts', async ({ as }) => {
  const page = await as('rival');
  await page.goto('/feed');
  await expect(page.getByText('Join a community first').first()).toBeVisible();
  await expect(page.getByText(orgPost)).toHaveCount(0);
});

test('a picture that cannot be stored says so plainly', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/feed');
  await page.getByRole('textbox', { name: 'New post' }).fill('Post with a picture');
  await page.locator('input[type="file"]').setInputFiles({ name: 'pic.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') });
  await page.getByRole('button', { name: /Remove pic\.png/ }).waitFor();
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByText('The post was not added').first()).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'New post' })).toHaveValue('Post with a picture');
});

test('the feed fits a phone', async ({ as }) => {
  const page = await as('ann', { phone: true });
  await page.goto('/feed');
  await expect(page.getByRole('heading', { name: 'Feed' })).toBeVisible();
  await expectFitsScreen(page);
});
