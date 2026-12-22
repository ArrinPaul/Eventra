export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** 'image' for avatars, banners and maps. 'any' adds documents, for chat attachments. */
export type UploadKind = 'image' | 'any';

// SVG is left out on purpose: it can carry scripts.
const IMAGES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const DOCUMENTS: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'application/zip': 'zip',
};

export const allowedTypes = (kind: UploadKind): string[] =>
  Object.keys(kind === 'any' ? { ...IMAGES, ...DOCUMENTS } : IMAGES);

/** File extension for an allowed type, or undefined when it is not allowed. */
export function extensionFor(type: string, kind: UploadKind): string | undefined {
  return IMAGES[type] ?? (kind === 'any' ? DOCUMENTS[type] : undefined);
}
