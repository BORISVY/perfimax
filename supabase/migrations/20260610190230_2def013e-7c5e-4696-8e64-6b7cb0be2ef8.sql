
-- =====================================================================
-- 1. DROP OLD STOCK
-- =====================================================================
DROP TABLE IF EXISTS public.stock_inventory_items CASCADE;
DROP TABLE IF EXISTS public.stock_inventories CASCADE;
DROP TABLE IF EXISTS public.stock_movements CASCADE;
DROP TABLE IF EXISTS public.stock_packages CASCADE;
DROP TABLE IF EXISTS public.stock_locations CASCADE;
DROP SEQUENCE IF EXISTS public.stock_barcode_seq;
DROP FUNCTION IF EXISTS public.generate_stock_barcode();

-- =====================================================================
-- 2. NEW STOCK SCHEMA
-- =====================================================================

-- Sequences for entry/exit/inventory numbers
CREATE SEQUENCE IF NOT EXISTS public.stock_entry_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.stock_exit_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.stock_inventory_seq START 1;

-- Aggregated balances
CREATE TABLE public.stock_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_name text NOT NULL,
  size_meters numeric NOT NULL,
  color text NOT NULL,
  catalog_item_id uuid REFERENCES public.items_catalog(id) ON DELETE SET NULL,
  bars_quantity integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_name, size_meters, color)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stock_balances TO authenticated;
GRANT ALL ON public.stock_balances TO service_role;
ALTER TABLE public.stock_balances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_read_balances" ON public.stock_balances FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth_write_balances" ON public.stock_balances FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth_update_balances" ON public.stock_balances FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- Inventories
CREATE TABLE public.stock_inventories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inv_number text NOT NULL UNIQUE,
  item_name text NOT NULL,
  size_meters numeric NOT NULL,
  color text NOT NULL,
  catalog_item_id uuid REFERENCES public.items_catalog(id) ON DELETE SET NULL,
  previous_qty integer NOT NULL,
  new_qty integer NOT NULL,
  diff integer NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.stock_inventories TO authenticated;
GRANT ALL ON public.stock_inventories TO service_role;
ALTER TABLE public.stock_inventories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_read_inv" ON public.stock_inventories FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth_insert_inv" ON public.stock_inventories FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Entries
CREATE TABLE public.stock_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_number text NOT NULL UNIQUE,
  item_name text NOT NULL,
  size_meters numeric NOT NULL,
  color text NOT NULL,
  catalog_item_id uuid REFERENCES public.items_catalog(id) ON DELETE SET NULL,
  packages_qty integer NOT NULL,
  bars_per_package integer NOT NULL,
  total_bars integer NOT NULL,
  source text NOT NULL DEFAULT 'manual', -- manual | inventario
  inventory_id uuid REFERENCES public.stock_inventories(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stock_entries TO authenticated;
GRANT ALL ON public.stock_entries TO service_role;
ALTER TABLE public.stock_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_read_entries" ON public.stock_entries FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth_insert_entries" ON public.stock_entries FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admin_update_entries" ON public.stock_entries FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin_delete_entries" ON public.stock_entries FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Exits
CREATE TABLE public.stock_exits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exit_number text NOT NULL UNIQUE,
  item_name text NOT NULL,
  size_meters numeric NOT NULL,
  color text NOT NULL,
  catalog_item_id uuid REFERENCES public.items_catalog(id) ON DELETE SET NULL,
  packages_qty integer NOT NULL,
  bars_per_package integer NOT NULL,
  total_bars integer NOT NULL,
  source text NOT NULL DEFAULT 'manual',
  inventory_id uuid REFERENCES public.stock_inventories(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stock_exits TO authenticated;
GRANT ALL ON public.stock_exits TO service_role;
ALTER TABLE public.stock_exits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_read_exits" ON public.stock_exits FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth_insert_exits" ON public.stock_exits FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admin_update_exits" ON public.stock_exits FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin_delete_exits" ON public.stock_exits FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Numbering helpers
CREATE OR REPLACE FUNCTION public.next_stock_entry_number()
RETURNS text LANGUAGE sql SET search_path = public AS $$
  SELECT lpad(nextval('public.stock_entry_seq')::text, 4, '0')
$$;
CREATE OR REPLACE FUNCTION public.next_stock_exit_number()
RETURNS text LANGUAGE sql SET search_path = public AS $$
  SELECT lpad(nextval('public.stock_exit_seq')::text, 4, '0')
$$;
CREATE OR REPLACE FUNCTION public.next_stock_inventory_number()
RETURNS text LANGUAGE sql SET search_path = public AS $$
  SELECT lpad(nextval('public.stock_inventory_seq')::text, 4, '0')
$$;

-- Helper: upsert balance delta
CREATE OR REPLACE FUNCTION public.apply_stock_delta(_item text, _size numeric, _color text, _catalog uuid, _delta integer)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  INSERT INTO public.stock_balances (item_name, size_meters, color, catalog_item_id, bars_quantity, updated_at)
  VALUES (_item, _size, _color, _catalog, _delta, now())
  ON CONFLICT (item_name, size_meters, color)
  DO UPDATE SET bars_quantity = public.stock_balances.bars_quantity + EXCLUDED.bars_quantity,
                updated_at = now(),
                catalog_item_id = COALESCE(public.stock_balances.catalog_item_id, EXCLUDED.catalog_item_id);
END;
$$;

-- Triggers on entries
CREATE OR REPLACE FUNCTION public.trg_stock_entry_balance()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.apply_stock_delta(NEW.item_name, NEW.size_meters, NEW.color, NEW.catalog_item_id, NEW.total_bars);
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM public.apply_stock_delta(OLD.item_name, OLD.size_meters, OLD.color, OLD.catalog_item_id, -OLD.total_bars);
    PERFORM public.apply_stock_delta(NEW.item_name, NEW.size_meters, NEW.color, NEW.catalog_item_id, NEW.total_bars);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.apply_stock_delta(OLD.item_name, OLD.size_meters, OLD.color, OLD.catalog_item_id, -OLD.total_bars);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;
CREATE TRIGGER trg_entries_balance AFTER INSERT OR UPDATE OR DELETE ON public.stock_entries
FOR EACH ROW EXECUTE FUNCTION public.trg_stock_entry_balance();

-- Triggers on exits
CREATE OR REPLACE FUNCTION public.trg_stock_exit_balance()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.apply_stock_delta(NEW.item_name, NEW.size_meters, NEW.color, NEW.catalog_item_id, -NEW.total_bars);
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM public.apply_stock_delta(OLD.item_name, OLD.size_meters, OLD.color, OLD.catalog_item_id, OLD.total_bars);
    PERFORM public.apply_stock_delta(NEW.item_name, NEW.size_meters, NEW.color, NEW.catalog_item_id, -NEW.total_bars);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.apply_stock_delta(OLD.item_name, OLD.size_meters, OLD.color, OLD.catalog_item_id, OLD.total_bars);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;
CREATE TRIGGER trg_exits_balance AFTER INSERT OR UPDATE OR DELETE ON public.stock_exits
FOR EACH ROW EXECUTE FUNCTION public.trg_stock_exit_balance();

-- =====================================================================
-- 3. USER PERMISSIONS
-- =====================================================================
CREATE TABLE public.user_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_key text NOT NULL,
  screen_key text NOT NULL,
  can_view boolean NOT NULL DEFAULT false,
  can_edit boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, module_key, screen_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_permissions TO authenticated;
GRANT ALL ON public.user_permissions TO service_role;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "self_or_admin_read_perms" ON public.user_permissions FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin_insert_perms" ON public.user_permissions FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin_update_perms" ON public.user_permissions FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin_delete_perms" ON public.user_permissions FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_perm_updated BEFORE UPDATE ON public.user_permissions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _module text, _screen text, _level text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    public.has_role(_user_id, 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.user_permissions
      WHERE user_id = _user_id AND module_key = _module AND screen_key = _screen
        AND ((_level = 'view' AND can_view) OR (_level = 'edit' AND can_edit))
    )
$$;

-- =====================================================================
-- 4. ITEM TECHNICAL DRAWING
-- =====================================================================
ALTER TABLE public.items_catalog ADD COLUMN IF NOT EXISTS technical_drawing_path text;

-- Storage policies for item-images bucket (authenticated read/write)
CREATE POLICY "item_images_read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'item-images');
CREATE POLICY "item_images_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'item-images');
CREATE POLICY "item_images_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'item-images');
CREATE POLICY "item_images_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'item-images');
