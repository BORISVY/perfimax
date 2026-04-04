
ALTER TABLE public.receiving_entries 
ADD COLUMN return_invoice_number text NOT NULL DEFAULT '',
ADD COLUMN is_scrap boolean NOT NULL DEFAULT false;
