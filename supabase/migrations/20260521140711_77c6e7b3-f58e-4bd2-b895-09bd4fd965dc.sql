-- 1. Trigger to prevent non-admins from changing 'approved' field on profiles
CREATE OR REPLACE FUNCTION public.prevent_self_approval()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.approved IS DISTINCT FROM OLD.approved
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only administrators can change approval status';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_prevent_self_approval ON public.profiles;
CREATE TRIGGER profiles_prevent_self_approval
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_self_approval();

-- 2. Restrict SECURITY DEFINER functions that are only meant to be called internally
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.generate_stock_barcode() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.prevent_self_approval() FROM PUBLIC, anon, authenticated;

-- 3. Explicitly block UPDATE on stock_movements to preserve audit trail
DROP POLICY IF EXISTS "No updates on stock movements" ON public.stock_movements;
CREATE POLICY "No updates on stock movements"
ON public.stock_movements FOR UPDATE
USING (false) WITH CHECK (false);
