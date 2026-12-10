export const CONFERENCE_ATTACHMENT_BUCKET = 'conference-attachments';
export const CONFERENCE_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export const CONFERENCE_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/avif',
  'image/bmp',
  'image/tiff',
] as const;

export const CONFERENCE_ATTACHMENT_ACCEPT =
  '.pdf,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.avif,.bmp,.tif,.tiff,application/pdf,image/*';

/** Status da conferência é derivado do anexo: com anexo conclui, sem anexo fica pendente. */
export function conferenceStatus(conf: { attachment_path?: string | null }): 'concluida' | 'pendente' {
  return conf.attachment_path ? 'concluida' : 'pendente';
}

export function validateConferenceAttachment(file: { type: string; size: number }): string | null {
  if (!(CONFERENCE_ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
    return 'Envie uma foto (JPG, PNG, WEBP etc.) ou um PDF.';
  }
  if (file.size <= 0) return 'Arquivo vazio.';
  if (file.size > CONFERENCE_ATTACHMENT_MAX_BYTES) return 'Arquivo maior que 10 MB.';
  return null;
}

/** Caminho no bucket: <conference_id>/<uuid>-<nome-sanitizado> (a policy usa a 1ª pasta). */
export function conferenceAttachmentPath(conferenceId: string, fileName: string, uniqueId: string): string {
  const safe = fileName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'anexo';
  return `${conferenceId}/${uniqueId}-${safe}`;
}

export function isPdfAttachment(mime?: string | null, name?: string | null): boolean {
  return mime === 'application/pdf' || !!name?.toLowerCase().endsWith('.pdf');
}
