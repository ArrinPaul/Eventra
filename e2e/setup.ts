import { request } from '@playwright/test';
import { emailOf, PASSWORD, PEOPLE, stateOf, type Person } from './people';
import { seed } from './seed';

/** Fills an empty database and signs every sample person in once, so tests start signed in. */
export default async function setup() {
  await seed();
  for (const who of Object.keys(PEOPLE) as Person[]) {
    const api = await request.newContext({ baseURL: process.env.NEXT_PUBLIC_APP_URL, extraHTTPHeaders: { Origin: process.env.NEXT_PUBLIC_APP_URL! } });
    const answer = await api.post('/api/auth/sign-in/email', { data: { email: emailOf(who), password: PASSWORD } });
    if (!answer.ok()) throw new Error(`Could not sign ${who} in: ${answer.status()} ${await answer.text()}`);
    await api.storageState({ path: stateOf(who) });
    await api.dispose();
  }
}
