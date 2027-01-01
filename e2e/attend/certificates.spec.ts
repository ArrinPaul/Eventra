import { expect, expectFitsScreen, test } from '../test';

// ann checked in at Climate Data Panel, so she has one certificate: TKT-ANNDEMO6. vol has two (Open Source Meetup and Climate Data Panel).

test('a checked-in person sees the certificate and downloads it as a PDF', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/certificates');
  await expect(page.getByRole('heading', { name: 'Climate Data Panel' })).toBeVisible();
  await expect(page.getByText('TKT-ANNDEMO6').first()).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('certificate-TKT-ANNDEMO6.pdf');
});

test('Share copies the check link when the browser has no share sheet', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/certificates');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(page.url()).origin });
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByText('Link copied').first()).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('/certificates/verify?code=TKT-ANNDEMO6');
});

test('a person only sees their own certificates', async ({ as }) => {
  const ann = await as('ann');
  await ann.goto('/certificates');
  await expect(ann.getByText('TKT-VOLDEMO6')).toHaveCount(0);

  const vol = await as('vol');
  await vol.goto('/certificates');
  await expect(vol.getByText('TKT-VOLDEMO6').first()).toBeVisible();
  await expect(vol.getByText('TKT-VOLDEMO5').first()).toBeVisible();
  await expect(vol.getByText('TKT-ANNDEMO6')).toHaveCount(0);
});

test('a person without a checked-in ticket has no certificate to download', async ({ as }) => {
  const page = await as('noor');
  await page.goto('/certificates');
  await expect(page.getByText('No certificates yet').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download PDF' })).toHaveCount(0);
});

test('the Check a certificate button opens the checker', async ({ as }) => {
  const page = await as('ann');
  await page.goto('/certificates');
  await page.getByRole('link', { name: 'Check a certificate' }).click();
  await expect(page).toHaveURL(/\/certificates\/verify/);
});

test('a visitor can check a real certificate code', async ({ as }) => {
  const page = await as(null);
  await page.goto('/certificates/verify');
  await page.getByLabel('Code printed on the certificate').fill('TKT-ANNDEMO6');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByRole('status').getByRole('heading', { name: 'This certificate is real' })).toBeVisible();
  await expect(page.getByText('Ana Duarte took part in Climate Data Panel.').first()).toBeVisible();
  await expect(page.getByText('TKT-ANNDEMO6', { exact: true }).first()).toBeVisible();
});

test('a visitor gets a clear answer for a wrong code, in any letter case for a real one', async ({ as }) => {
  const page = await as(null);
  await page.goto('/certificates/verify');
  await page.getByLabel('Code printed on the certificate').fill('TKT-NOPE0000');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByText('No certificate has this code').first()).toBeVisible();
  await expect(page.getByText('This certificate is real')).toHaveCount(0);

  await page.getByLabel('Code printed on the certificate').fill('tkt-anndemo6');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByText('This certificate is real').first()).toBeVisible();
});

test('the checker asks for a code before it checks', async ({ as }) => {
  const page = await as(null);
  await page.goto('/certificates/verify');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByRole('status')).toHaveCount(0);
  await expect(page).toHaveURL(/\/certificates\/verify/);
});

test('the certificate pages fit a phone', async ({ as }) => {
  const mine = await as('ann', { phone: true });
  await mine.goto('/certificates');
  await expect(mine.getByRole('button', { name: 'Download PDF' })).toBeVisible();
  await expectFitsScreen(mine);

  const checker = await as(null, { phone: true });
  await checker.goto('/certificates/verify?code=TKT-ANNDEMO6');
  await expect(checker.getByText('This certificate is real').first()).toBeVisible();
  await expectFitsScreen(checker);
});

test('a visitor cannot open the certificates list', async ({ as }) => {
  const page = await as(null);
  await page.goto('/certificates');
  await expect(page).toHaveURL(/\/login/);
});
