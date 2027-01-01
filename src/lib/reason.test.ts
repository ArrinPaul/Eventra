import { expect, it } from 'vitest';
import { reason, reasonOf } from './reason';

it('keeps the reason after Next.js has hidden the message, and hides everything else', () => {
  const hidden = (digest: unknown) => Object.assign(new Error('An error occurred in the Server Components render.'), { digest });
  expect(reasonOf(hidden(reason('The event is full').digest))).toBe('The event is full');
  expect(reasonOf(hidden('1234567'))).toBeUndefined();
  expect(reasonOf(new Error('The file is too big'))).toBe('The file is too big');
  expect(reasonOf('text')).toBeUndefined();
});
