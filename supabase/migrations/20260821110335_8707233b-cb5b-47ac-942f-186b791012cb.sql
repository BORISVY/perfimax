DROP POLICY IF EXISTS "auth_read_inv" ON public.stock_inventories;

DROP POLICY IF EXISTS "auth_insert_inv" ON public.stock_inventories;
CREATE POLICY "auth_insert_inv" ON public.stock_inventories FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role)));

DROP POLICY IF EXISTS "auth_insert_entries" ON public.stock_entries;
CREATE POLICY "auth_insert_entries" ON public.stock_entries FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role)));

DROP POLICY IF EXISTS "auth_insert_exits" ON public.stock_exits;
CREATE POLICY "auth_insert_exits" ON public.stock_exits FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role)));

DROP POLICY IF EXISTS "Approved users can insert activity logs" ON public.activity_logs;
CREATE POLICY "Approved users can insert activity logs" ON public.activity_logs FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role)));

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND approved = (SELECT p.approved FROM public.profiles p WHERE p.user_id = auth.uid())
);