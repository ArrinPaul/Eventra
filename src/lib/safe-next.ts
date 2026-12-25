/** Where to go after signing in. Only a page of our own: a link must not send people to another site. */
export function safeNext(value: unknown, fallback = '/home'): string {
  if (typeof value !== 'string' || !value.startsWith('/')) return fallback;
  // The browser reads /\evil.com and /<tab>/evil.com as another site, so let it decide what the address is.
  try {
    const url = new URL(value, 'https://eventra.invalid');
    return url.origin === 'https://eventra.invalid' ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}
