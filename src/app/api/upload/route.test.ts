import { beforeEach, describe, expect, it, vi } from 'vitest';

const guard = vi.hoisted(() => vi.fn());
vi.mock('@/lib/rate-limit-guard', () => ({ guardExpensiveAction: guard }));

import { getPayloadFromClientToken } from '@vercel/blob/client';
import { MAX_UPLOAD_BYTES } from '@/lib/upload-types';
import { POST } from './route';

const ask = (clientPayload: string) =>
  POST(
    new Request('http://localhost/api/upload', {
      method: 'POST',
      body: JSON.stringify({ type: 'blob.generate-client-token', payload: { pathname: 'uploads/x.png', clientPayload, multipart: false } }),
    })
  );

describe('POST /api/upload', () => {
  beforeEach(() => {
    process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_secret';
    guard.mockResolvedValue({ ok: true, userId: 'u1' });
  });

  it('refuses people who are not signed in or upload too often', async () => {
    guard.mockResolvedValue({ ok: false, error: 'no' });
    expect((await ask('image')).status).toBe(403);
  });

  it('limits size and type, and allows documents only when asked for', async () => {
    const image = getPayloadFromClientToken((await (await ask('image')).json()).clientToken);
    expect(image.maximumSizeInBytes).toBe(MAX_UPLOAD_BYTES);
    expect(image.allowedContentTypes).toContain('image/png');
    expect(image.allowedContentTypes).not.toContain('application/pdf');
    expect(image.allowedContentTypes).not.toContain('image/svg+xml');

    const any = getPayloadFromClientToken((await (await ask('any')).json()).clientToken);
    expect(any.allowedContentTypes).toContain('application/pdf');
    expect(any.allowedContentTypes).not.toContain('text/html');
  });
});
