import { test as base, expect, type Browser, type Page } from '@playwright/test';
import { stateOf, type Person } from './people';

/** A page signed in as a sample person. Pass null for a visitor, and phone: true for a small screen. */
export type OpenAs = (who: Person | null, options?: { phone?: boolean }) => Promise<Page>;

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
// The browser notes every refused request here. Those that matter, 5xx, are caught with their address below.
const EXPECTED = /status of \d+|net::ERR_(ABORTED|INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|FAILED)/;

/**
 * `as` opens pages for people. Every page it opens is watched: a script error, or a 5xx answer
 * from our own server, fails the test even when the screen looks fine.
 */
export const test = base.extend<{ as: OpenAs }>({
  as: async ({ browser, baseURL }: { browser: Browser; baseURL?: string }, use) => {
    const problems: string[] = [];
    const contexts: { close: () => Promise<void> }[] = [];
    await use(async (who, { phone } = {}) => {
      const context = await browser.newContext({ baseURL, storageState: who ? stateOf(who) : undefined, acceptDownloads: true, ...(phone ? PHONE : {}) });
      contexts.push(context);
      const page = await context.newPage();
      // Like a person, wait until the page is complete. A click in the first quarter of a second is saved,
      // but Next.js can lose the redraw while it is still fetching the pages behind the menu links.
      const { goto, reload } = page;
      page.goto = (url, options) => goto.call(page, url, { waitUntil: 'networkidle', ...options });
      page.reload = (options) => reload.call(page, { waitUntil: 'networkidle', ...options });
      // A camera that is stopped while it starts says so this way. Nothing is wrong then.
      page.on('pageerror', (e) => !/play\(\) request was interrupted/.test(e.message) && problems.push(`script error on ${page.url()}: ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && !EXPECTED.test(m.text()) && problems.push(`console error on ${page.url()}: ${m.text().slice(0, 300)}`));
      page.on('response', async (r) => {
        if (r.status() < 500 || !r.url().startsWith(baseURL!)) return;
        // A refusal with a reason for the person (src/lib/reason.ts) also travels as a 500.
        const body = await r.text().catch((e: Error) => `no body: ${e.message}`);
        if (!body.includes('"digest":"say:')) problems.push(`${r.status()} from ${r.request().method()} ${r.url()} ${body.slice(0, 200)}`);
      });
      return page;
    });
    await Promise.all(contexts.map((c) => c.close()));
    expect(problems, 'errors behind the screen').toEqual([]);
  },
});
export { expect };
export type { Page };

/** The short message that pops up after an action. Its text is in the page twice, once for screen readers. */
export const expectToast = (page: Page, text: string | RegExp) => expect(page.getByText(text).first()).toBeVisible();

/** Nothing may stick out sideways on a phone. */
export async function expectFitsScreen(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra, 'the page is wider than the screen').toBeLessThanOrEqual(1);
}

/** The newest email to an address, from the fake mailbox. Nothing here reaches a real person. */
export async function latestEmail(to: string, subject?: RegExp): Promise<{ subject: string; html: string; links: string[] }> {
  const box = process.env.MAILBOX_URL ?? 'http://localhost:8025';
  let found: { ID: string; Subject: string } | undefined;
  await expect(async () => {
    const list = await (await fetch(`${box}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    found = list.messages.find((m: { Subject: string }) => !subject || subject.test(m.Subject));
    expect(found, `an email to ${to}`).toBeTruthy();
  }).toPass({ timeout: 15_000 });
  const mail = await (await fetch(`${box}/api/v1/message/${found!.ID}`)).json();
  const links = [...mail.HTML.matchAll(/href="([^"]+)"/g)].map((m: RegExpMatchArray) => m[1].replace(/&amp;/g, '&'));
  return { subject: mail.Subject, html: mail.HTML, links };
}
