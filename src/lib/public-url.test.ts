import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { fetchPublicPage, isInternalAddress } from './public-url';

describe('fetchPublicPage', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:10.0.0.1'])(
    'treats %s as internal',
    (address) => expect(isInternalAddress(address)).toBe(true)
  );

  it.each(['8.8.8.8', '172.32.0.1', '2606:4700::1111'])('treats %s as public', (address) =>
    expect(isInternalAddress(address)).toBe(false)
  );

  it('refuses internal and non-web links without fetching them', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    await expect(fetchPublicPage('http://127.0.0.1/admin')).rejects.toThrow('not allowed');
    await expect(fetchPublicPage('file:///etc/passwd')).rejects.toThrow('Only web links');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('checks every redirect', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/' } }));
    await expect(fetchPublicPage('http://8.8.8.8/')).rejects.toThrow('not allowed');
  });
});
