
GRANT EXECUTE ON FUNCTION public.apply_stock_delta(text, numeric, text, uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.next_stock_entry_number() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.next_stock_exit_number() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.next_stock_inventory_number() TO authenticated, service_role;
