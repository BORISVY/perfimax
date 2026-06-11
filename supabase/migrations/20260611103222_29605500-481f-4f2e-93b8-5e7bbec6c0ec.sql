
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stock_entries TO authenticated;
GRANT ALL ON public.stock_entries TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.stock_exits TO authenticated;
GRANT ALL ON public.stock_exits TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.stock_inventories TO authenticated;
GRANT ALL ON public.stock_inventories TO service_role;

GRANT SELECT ON public.stock_balances TO authenticated;
GRANT ALL ON public.stock_balances TO service_role;
