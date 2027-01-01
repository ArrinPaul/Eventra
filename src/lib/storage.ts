import { upload } from '@vercel/blob/client';
import { extensionFor, MAX_UPLOAD_BYTES, type UploadKind } from './upload-types';
import { reason } from '@/lib/reason';

export function useStorage() {
  /** Uploads a file and returns its public URL. Throws a readable error when it is refused. */
  const uploadFile = async (file: File, kind: UploadKind = 'image'): Promise<string> => {
    const extension = extensionFor(file.type, kind);
    if (!extension) throw reason('This file type is not supported.');
    if (file.size > MAX_UPLOAD_BYTES) throw reason('Files must be smaller than 10 MB.');

    const blob = await upload(`uploads/${kind}.${extension}`, file, {
      access: 'public',
      handleUploadUrl: '/api/upload',
      clientPayload: kind,
      contentType: file.type,
    });
    return blob.url;
  };

  return { uploadFile };
}
