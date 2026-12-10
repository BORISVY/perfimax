-- Conferências: anexo (foto/PDF) como condição de conclusão.
--
-- Pré-requisitos (ordem de execução):
--   1. Migration que cria public.conferences (20260506111903) já aplicada.
--   2. Migration de policies por dono/admin (20260821103623) já aplicada.
--   3. Funções public.is_approved(uuid) e public.has_role(uuid, app_role) existentes.
-- Executar esta migration ANTES de publicar o código que usa as colunas/bucket abaixo.
-- Idempotente: pode ser executada novamente sem duplicar objetos nem apagar dados.
-- Conferências antigas marcadas 'concluida' sem anexo voltam para 'pendente'
-- (nenhum dado é apagado; basta anexar a foto/PDF para concluir de novo).

-- 1) Colunas do anexo em public.conferences
ALTER TABLE public.conferences
  ADD COLUMN IF NOT EXISTS attachment_path TEXT,
  ADD COLUMN IF NOT EXISTS attachment_name TEXT,
  ADD COLUMN IF NOT EXISTS attachment_mime TEXT,
  ADD COLUMN IF NOT EXISTS attachment_size BIGINT,
  ADD COLUMN IF NOT EXISTS attachment_uploaded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS attachment_uploaded_by UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'conferences_attachment_size_check'
      AND conrelid = 'public.conferences'::regclass
  ) THEN
    ALTER TABLE public.conferences
      ADD CONSTRAINT conferences_attachment_size_check
      CHECK (attachment_size IS NULL OR (attachment_size > 0 AND attachment_size <= 10485760));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'conferences_attachment_mime_check'
      AND conrelid = 'public.conferences'::regclass
  ) THEN
    ALTER TABLE public.conferences
      ADD CONSTRAINT conferences_attachment_mime_check
      CHECK (attachment_mime IS NULL OR attachment_mime IN (
        'application/pdf',
        'image/jpeg', 'image/png', 'image/webp', 'image/gif',
        'image/heic', 'image/heif', 'image/avif', 'image/bmp', 'image/tiff'
      ));
  END IF;
END $$;

-- 2) Bucket privado para os anexos (foto/PDF, até 10 MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'conference-attachments',
  'conference-attachments',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'image/heic', 'image/heif', 'image/avif', 'image/bmp', 'image/tiff'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3) Policies do storage: caminho <conference_id>/<arquivo>
-- Leitura: usuários aprovados ou admin (mesmo critério de leitura das conferências).
-- Escrita/exclusão: dono da conferência (created_by) ou admin.
DROP POLICY IF EXISTS conference_attachments_read ON storage.objects;
DROP POLICY IF EXISTS conference_attachments_insert ON storage.objects;
DROP POLICY IF EXISTS conference_attachments_update ON storage.objects;
DROP POLICY IF EXISTS conference_attachments_delete ON storage.objects;

CREATE POLICY conference_attachments_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'conference-attachments'
    AND (public.is_approved(auth.uid()) OR public.has_role(auth.uid(), 'admin'::app_role))
  );

CREATE POLICY conference_attachments_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'conference-attachments'
    AND EXISTS (
      SELECT 1 FROM public.conferences c
      WHERE c.id::text = (storage.foldername(name))[1]
        AND (c.created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
    )
  );

CREATE POLICY conference_attachments_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'conference-attachments'
    AND EXISTS (
      SELECT 1 FROM public.conferences c
      WHERE c.id::text = (storage.foldername(name))[1]
        AND (c.created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
    )
  )
  WITH CHECK (
    bucket_id = 'conference-attachments'
    AND EXISTS (
      SELECT 1 FROM public.conferences c
      WHERE c.id::text = (storage.foldername(name))[1]
        AND (c.created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
    )
  );

CREATE POLICY conference_attachments_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'conference-attachments'
    AND EXISTS (
      SELECT 1 FROM public.conferences c
      WHERE c.id::text = (storage.foldername(name))[1]
        AND (c.created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
    )
  );

-- 4) Status derivado do anexo: com anexo = 'concluida', sem anexo = 'pendente'.
CREATE OR REPLACE FUNCTION public.sync_conference_status_from_attachment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.attachment_path IS NOT NULL AND btrim(NEW.attachment_path) <> '' THEN
    NEW.status := 'concluida';
  ELSE
    NEW.status := 'pendente';
    NEW.attachment_path := NULL;
    NEW.attachment_name := NULL;
    NEW.attachment_mime := NULL;
    NEW.attachment_size := NULL;
    NEW.attachment_uploaded_at := NULL;
    NEW.attachment_uploaded_by := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_conferences_status_from_attachment ON public.conferences;
CREATE TRIGGER trg_conferences_status_from_attachment
  BEFORE INSERT OR UPDATE ON public.conferences
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_conference_status_from_attachment();

-- 5) Normaliza registros existentes (antigas 'concluida' sem anexo -> 'pendente').
UPDATE public.conferences
SET status = CASE
  WHEN attachment_path IS NOT NULL AND btrim(attachment_path) <> '' THEN 'concluida'
  ELSE 'pendente'
END;
