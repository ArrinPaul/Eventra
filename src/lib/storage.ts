import { createUploadUrl } from '@/app/actions/uploads';
import { supabase } from './supabase/client';
import { UPLOAD_BUCKET, type UploadKind } from './upload-types';

export function useStorage() {
  /** Uploads a file and returns its public URL. Throws a readable error when it is refused. */
  const uploadFile = async (file: File, kind: UploadKind = 'image'): Promise<string> => {
    const ticket = await createUploadUrl({ type: file.type, size: file.size, kind });
    if (!ticket.success) throw new Error(ticket.error);

    const bucket = supabase.storage.from(UPLOAD_BUCKET);
    const { error } = await bucket.uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
    if (error) throw error;

    return bucket.getPublicUrl(ticket.path).data.publicUrl;
  };

  return { uploadFile };
}
