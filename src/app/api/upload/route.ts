import { NextResponse } from 'next/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { guardExpensiveAction } from '@/lib/rate-limit-guard';
import { allowedTypes, MAX_UPLOAD_BYTES } from '@/lib/upload-types';
import { logger } from '@/lib/logger';

/**
 * Gives a signed-in user a short-lived token for one file. The file goes straight
 * from the browser to storage, which enforces the type and size set here.
 */
export async function POST(request: Request) {
  const guard = await guardExpensiveAction('upload', { limit: 20 });
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: 403 });

  try {
    const result = await handleUpload({
      request,
      body: (await request.json()) as HandleUploadBody,
      onBeforeGenerateToken: async (_pathname, kind) => ({
        allowedContentTypes: allowedTypes(kind === 'any' ? 'any' : 'image'),
        maximumSizeInBytes: MAX_UPLOAD_BYTES,
        addRandomSuffix: true,
      }),
    });
    return NextResponse.json(result);
  } catch (error) {
    logger.error('Could not create an upload token. Is BLOB_READ_WRITE_TOKEN set?', error);
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 400 });
  }
}
