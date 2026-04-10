-- Rename enum value enviada -> na_pintura
ALTER TYPE public.invoice_status RENAME VALUE 'enviada' TO 'na_pintura';

-- Update any existing data
UPDATE public.invoices SET status = 'na_pintura' WHERE status = 'na_pintura';
