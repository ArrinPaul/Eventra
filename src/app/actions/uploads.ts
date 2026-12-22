'use server';

import { randomUUID } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { guardExpensiveAction } from '@/lib/rate-limit-guard';
import { extensionFor, MAX_UPLOAD_BYTES, UPLOAD_BUCKET, type UploadKind } from '@/lib/upload-types';
import { logger } from '@/lib/logger';

/**
 * One-time upload link for a signed-in user. The file goes straight from the
 * browser to storage, so the bucket's own size and type limits are what bind.
 */
export async function createUploadUrl(file: { type: string; size: number; kind: UploadKind }) {
  const guard = await guardExpensiveAction('upload', { limit: 20 });
  if (!guard.ok) return { success: false as const, error: guard.error };

  const extension = extensionFor(file.type, file.kind);
  if (!extension) return { success: false as const, error: 'This file type is not supported.' };
  if (!(file.size > 0 && file.size <= MAX_UPLOAD_BYTES)) {
    return { success: false as const, error: 'Files must be smaller than 10 MB.' };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    logger.error('Uploads need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
    return { success: false as const, error: 'Uploads are not set up yet.' };
  }

  const { data, error } = await createClient(url, key, { auth: { persistSession: false } })
    .storage.from(UPLOAD_BUCKET)
    .createSignedUploadUrl(`${randomUUID()}.${extension}`);

  if (error) {
    logger.error('Could not create an upload link', error);
    return { success: false as const, error: 'Upload failed. Please try again.' };
  }
  return { success: true as const, path: data.path, token: data.token };
}
