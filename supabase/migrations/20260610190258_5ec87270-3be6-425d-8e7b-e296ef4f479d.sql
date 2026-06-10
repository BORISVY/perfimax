
-- Restrict stock_balances writes (only triggers via security definer)
DROP POLICY IF EXISTS "auth_write_balances" ON public.stock_balances;
DROP POLICY IF EXISTS "auth_update_balances" ON public.stock_balances;

-- Make balance delta function SECURITY DEFINER so triggers can write even with strict RLS
CREATE OR REPLACE FUNCTION public.apply_stock_delta(_item text, _size numeric, _color text, _catalog uuid, _delta integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.stock_balances (item_name, size_meters, color, catalog_item_id, bars_quantity, updated_at)
  VALUES (_item, _size, _color, _catalog, _delta, now())
  ON CONFLICT (item_name, size_meters, color)
  DO UPDATE SET bars_quantity = public.stock_balances.bars_quantity + EXCLUDED.bars_quantity,
                updated_at = now(),
                catalog_item_id = COALESCE(public.stock_balances.catalog_item_id, EXCLUDED.catalog_item_id);
END;
$$;

-- Revoke public/anon/authenticated EXECUTE on security definer helpers (triggers/use internal still works)
REVOKE EXECUTE ON FUNCTION public.apply_stock_delta(text, numeric, text, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_permission(uuid, text, text, text) FROM PUBLIC, anon;
-- has_permission still callable by authenticated (needed by client) — keep
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text, text, text) TO authenticated;

-- Number generators: only authenticated callers
REVOKE EXECUTE ON FUNCTION public.next_stock_entry_number() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.next_stock_exit_number() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.next_stock_inventory_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.next_stock_entry_number() TO authenticated;
GRANT EXECUTE ON FUNCTION public.next_stock_exit_number() TO authenticated;
GRANT EXECUTE ON FUNCTION public.next_stock_inventory_number() TO authenticated;
