
-- 1. Add shipment_date to invoices
ALTER TABLE public.invoices ADD COLUMN shipment_date timestamp with time zone NOT NULL DEFAULT now();

-- 2. Create activity_logs table
CREATE TABLE public.activity_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  user_name text NOT NULL DEFAULT '',
  user_email text NOT NULL DEFAULT '',
  action text NOT NULL,
  screen text NOT NULL,
  details text NOT NULL DEFAULT '',
  reference_id text DEFAULT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can view activity logs
CREATE POLICY "Admins can view activity logs"
ON public.activity_logs FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Any authenticated approved user can insert logs
CREATE POLICY "Approved users can insert activity logs"
ON public.activity_logs FOR INSERT
WITH CHECK (public.is_approved(auth.uid()));

-- 3. Update scrap_sales RLS: allow approved users to insert, update, delete
DROP POLICY IF EXISTS "Admins can insert scrap sales" ON public.scrap_sales;
DROP POLICY IF EXISTS "Admins can update scrap sales" ON public.scrap_sales;
DROP POLICY IF EXISTS "Admins can delete scrap sales" ON public.scrap_sales;

CREATE POLICY "Approved users can insert scrap sales"
ON public.scrap_sales FOR INSERT
WITH CHECK (public.is_approved(auth.uid()));

CREATE POLICY "Approved users can update scrap sales"
ON public.scrap_sales FOR UPDATE
USING (public.is_approved(auth.uid()));

CREATE POLICY "Approved users can delete scrap sales"
ON public.scrap_sales FOR DELETE
USING (public.is_approved(auth.uid()));
