
-- Sequence for barcode generation
CREATE SEQUENCE IF NOT EXISTS public.stock_barcode_seq;

CREATE OR REPLACE FUNCTION public.generate_stock_barcode()
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  n bigint;
BEGIN
  n := nextval('public.stock_barcode_seq');
  RETURN 'EST-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(n::text, 6, '0');
END;
$$;

-- Locations
CREATE TABLE public.stock_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.stock_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved view locations" ON public.stock_locations FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved insert locations" ON public.stock_locations FOR INSERT WITH CHECK (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved update locations" ON public.stock_locations FOR UPDATE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete locations" ON public.stock_locations FOR DELETE USING (has_role(auth.uid(),'admin'));

-- Packages
CREATE TABLE public.stock_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barcode text NOT NULL UNIQUE DEFAULT public.generate_stock_barcode(),
  catalog_item_id uuid,
  item_name text NOT NULL,
  size_meters numeric NOT NULL,
  color text NOT NULL,
  bars_quantity integer NOT NULL,
  location text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'em_estoque', -- em_estoque, baixado, ajustado
  invoice_id uuid,
  invoice_number text NOT NULL DEFAULT '',
  shipment_invoice_number text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  painting_company text NOT NULL DEFAULT '',
  received_at timestamptz NOT NULL DEFAULT now(),
  received_by uuid,
  received_by_name text NOT NULL DEFAULT '',
  receiving_entry_id uuid,
  released_at timestamptz,
  released_by uuid,
  released_by_name text,
  released_sector text,
  released_reason text,
  notes text NOT NULL DEFAULT '',
  label_printed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_stock_packages_status ON public.stock_packages(status);
CREATE INDEX idx_stock_packages_item ON public.stock_packages(item_name, size_meters, color);
CREATE INDEX idx_stock_packages_receiving_entry ON public.stock_packages(receiving_entry_id);
ALTER TABLE public.stock_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved view packages" ON public.stock_packages FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved insert packages" ON public.stock_packages FOR INSERT WITH CHECK (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved update packages" ON public.stock_packages FOR UPDATE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete packages" ON public.stock_packages FOR DELETE USING (has_role(auth.uid(),'admin'));

CREATE TRIGGER update_stock_packages_updated_at
BEFORE UPDATE ON public.stock_packages
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Movements (log)
CREATE TABLE public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid,
  movement_type text NOT NULL, -- entrada, baixa, transferencia, ajuste, inventario, etiqueta
  bars_quantity integer NOT NULL DEFAULT 0,
  item_name text NOT NULL DEFAULT '',
  size_meters numeric NOT NULL DEFAULT 0,
  color text NOT NULL DEFAULT '',
  from_location text NOT NULL DEFAULT '',
  to_location text NOT NULL DEFAULT '',
  sector text NOT NULL DEFAULT '',
  reason text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  user_id uuid,
  user_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_stock_movements_pkg ON public.stock_movements(package_id);
CREATE INDEX idx_stock_movements_type ON public.stock_movements(movement_type);
CREATE INDEX idx_stock_movements_created ON public.stock_movements(created_at);
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved view movs" ON public.stock_movements FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved insert movs" ON public.stock_movements FOR INSERT WITH CHECK (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete movs" ON public.stock_movements FOR DELETE USING (has_role(auth.uid(),'admin'));

-- Inventories
CREATE TABLE public.stock_inventories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'aberto', -- aberto, finalizado
  filter_color text,
  filter_location text,
  notes text NOT NULL DEFAULT '',
  created_by uuid,
  created_by_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
ALTER TABLE public.stock_inventories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved view inv" ON public.stock_inventories FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved insert inv" ON public.stock_inventories FOR INSERT WITH CHECK (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved update inv" ON public.stock_inventories FOR UPDATE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete inv" ON public.stock_inventories FOR DELETE USING (has_role(auth.uid(),'admin'));

-- Inventory items
CREATE TABLE public.stock_inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL,
  package_id uuid,
  barcode text NOT NULL DEFAULT '',
  item_name text NOT NULL DEFAULT '',
  size_meters numeric NOT NULL DEFAULT 0,
  color text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  expected_bars integer NOT NULL DEFAULT 0,
  counted_bars integer NOT NULL DEFAULT 0,
  divergence integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_inv_items_inv ON public.stock_inventory_items(inventory_id);
ALTER TABLE public.stock_inventory_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved view inv items" ON public.stock_inventory_items FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved insert inv items" ON public.stock_inventory_items FOR INSERT WITH CHECK (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved update inv items" ON public.stock_inventory_items FOR UPDATE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete inv items" ON public.stock_inventory_items FOR DELETE USING (has_role(auth.uid(),'admin'));
