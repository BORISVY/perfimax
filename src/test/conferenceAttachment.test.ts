import { describe, it, expect } from 'vitest';
import {
  conferenceStatus,
  validateConferenceAttachment,
  conferenceAttachmentPath,
  isPdfAttachment,
  CONFERENCE_ATTACHMENT_MAX_BYTES,
} from '@/lib/conferenceAttachment';

describe('conferenceAttachment', () => {
  it('deriva status do anexo', () => {
    expect(conferenceStatus({ attachment_path: 'abc/foto.jpg' })).toBe('concluida');
    expect(conferenceStatus({ attachment_path: null })).toBe('pendente');
    expect(conferenceStatus({})).toBe('pendente');
  });

  it('valida tipo e tamanho', () => {
    expect(validateConferenceAttachment({ type: 'image/jpeg', size: 1000 })).toBeNull();
    expect(validateConferenceAttachment({ type: 'application/pdf', size: 1000 })).toBeNull();
    expect(validateConferenceAttachment({ type: 'text/plain', size: 1000 })).toMatch(/foto/);
    expect(validateConferenceAttachment({ type: 'image/png', size: CONFERENCE_ATTACHMENT_MAX_BYTES + 1 })).toMatch(/10 MB/);
    expect(validateConferenceAttachment({ type: 'image/png', size: 0 })).toMatch(/vazio/);
  });

  it('monta caminho com conference_id na primeira pasta e nome sanitizado', () => {
    expect(conferenceAttachmentPath('conf-1', 'foto conferência (1).jpg', 'uuid-9'))
      .toBe('conf-1/uuid-9-foto-conferencia-1-.jpg');
  });

  it('identifica PDF', () => {
    expect(isPdfAttachment('application/pdf', 'a.pdf')).toBe(true);
    expect(isPdfAttachment(null, 'A.PDF')).toBe(true);
    expect(isPdfAttachment('image/png', 'a.png')).toBe(false);
  });
});
