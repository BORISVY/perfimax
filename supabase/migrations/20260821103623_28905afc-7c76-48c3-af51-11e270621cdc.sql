-- 1) scrap_sales: ownership-scoped writes
DROP POLICY IF EXISTS "Approved users can update scrap sales" ON public.scrap_sales;
DROP POLICY IF EXISTS "Approved users can delete scrap sales" ON public.scrap_sales;
DROP POLICY IF EXISTS "Approved users can insert scrap sales" ON public.scrap_sales;

CREATE POLICY "Owners or admins can insert scrap sales"
ON public.scrap_sales FOR INSERT TO authenticated
WITH CHECK (
  (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))
  AND created_by = auth.uid()
);

CREATE POLICY "Owners or admins can update scrap sales"
ON public.scrap_sales FOR UPDATE TO authenticated
USING (created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Owners or admins can delete scrap sales"
ON public.scrap_sales FOR DELETE TO authenticated
USING (created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

-- 2) conferences + children: ownership-scoped mutations
DROP POLICY IF EXISTS "Approved update conferences" ON public.conferences;
DROP POLICY IF EXISTS "Approved delete conferences" ON public.conferences;

CREATE POLICY "Owners or admins update conferences"
ON public.conferences FOR UPDATE TO authenticated
USING (created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Owners or admins delete conferences"
ON public.conferences FOR DELETE TO authenticated
USING (created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Approved insert pallets" ON public.conference_pallets;
DROP POLICY IF EXISTS "Approved update pallets" ON public.conference_pallets;
DROP POLICY IF EXISTS "Approved delete pallets" ON public.conference_pallets;

CREATE POLICY "Owners or admins insert pallets"
ON public.conference_pallets FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.conferences c
  WHERE c.id = conference_id
    AND (c.created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
));

CREATE POLICY "Owners or admins update pallets"
ON public.conference_pallets FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.conferences c
  WHERE c.id = conference_id
    AND (c.created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.conferences c
  WHERE c.id = conference_id
    AND (c.created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
));

CREATE POLICY "Owners or admins delete pallets"
ON public.conference_pallets FOR DELETE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.conferences c
  WHERE c.id = conference_id
    AND (c.created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
));

DROP POLICY IF EXISTS "Approved insert conf_items" ON public.conference_items;
DROP POLICY IF EXISTS "Approved update conf_items" ON public.conference_items;
DROP POLICY IF EXISTS "Approved delete conf_items" ON public.conference_items;

CREATE POLICY "Owners or admins insert conf_items"
ON public.conference_items FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.conference_pallets p
  JOIN public.conferences c ON c.id = p.conference_id
  WHERE p.id = pallet_id
    AND (c.created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
));

CREATE POLICY "Owners or admins update conf_items"
ON public.conference_items FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.conference_pallets p
  JOIN public.conferences c ON c.id = p.conference_id
  WHERE p.id = pallet_id
    AND (c.created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.conference_pallets p
  JOIN public.conferences c ON c.id = p.conference_id
  WHERE p.id = pallet_id
    AND (c.created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
));

CREATE POLICY "Owners or admins delete conf_items"
ON public.conference_items FOR DELETE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.conference_pallets p
  JOIN public.conferences c ON c.id = p.conference_id
  WHERE p.id = pallet_id
    AND (c.created_by = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
));

-- 3) stock reads require approval
DROP POLICY IF EXISTS auth_read_balances ON public.stock_balances;
CREATE POLICY approved_read_balances ON public.stock_balances FOR SELECT TO authenticated
USING (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS auth_read_entries ON public.stock_entries;
CREATE POLICY approved_read_entries ON public.stock_entries FOR SELECT TO authenticated
USING (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS auth_read_exits ON public.stock_exits;
CREATE POLICY approved_read_exits ON public.stock_exits FOR SELECT TO authenticated
USING (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS auth_read_inventories ON public.stock_inventories;
CREATE POLICY approved_read_inventories ON public.stock_inventories FOR SELECT TO authenticated
USING (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role));

-- 4) storage item-images: approved read, admin-only writes
DROP POLICY IF EXISTS item_images_read ON storage.objects;
DROP POLICY IF EXISTS item_images_insert ON storage.objects;
DROP POLICY IF EXISTS item_images_update ON storage.objects;
DROP POLICY IF EXISTS item_images_delete ON storage.objects;

CREATE POLICY item_images_read ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'item-images' AND (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role)));

CREATE POLICY item_images_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'item-images' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY item_images_update ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'item-images' AND has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (bucket_id = 'item-images' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY item_images_delete ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'item-images' AND has_role(auth.uid(), 'admin'::app_role));