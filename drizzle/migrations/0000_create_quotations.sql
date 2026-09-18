-- Fase 2 do módulo de Compras: cotações e mapa de cotações

CREATE TABLE public.quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_number text NOT NULL,
  request_id uuid REFERENCES public.purchase_requests(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT '',
  quotation_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  status text NOT NULL DEFAULT 'aberta',
  notes text NOT NULL DEFAULT '',
  created_by uuid,
  user_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotations TO authenticated;
GRANT ALL ON public.quotations TO service_role;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
CREATE POLICY q_select ON public.quotations FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY q_insert ON public.quotations FOR INSERT WITH CHECK (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit') AND created_by = auth.uid());
CREATE POLICY q_update ON public.quotations FOR UPDATE USING (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit')) WITH CHECK (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit'));
CREATE POLICY q_delete ON public.quotations FOR DELETE USING (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit'));

CREATE TABLE public.quotation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id uuid NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
  request_item_id uuid,
  catalog_item_id uuid REFERENCES public.items_catalog(id) ON DELETE SET NULL,
  description text NOT NULL DEFAULT '',
  size_meters numeric,
  color text NOT NULL DEFAULT '',
  quantity numeric NOT NULL DEFAULT 1,
  unit text NOT NULL DEFAULT 'un',
  specification text NOT NULL DEFAULT '',
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotation_items TO authenticated;
GRANT ALL ON public.quotation_items TO service_role;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY qi_select ON public.quotation_items FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY qi_write ON public.quotation_items FOR ALL USING (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit')) WITH CHECK (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit'));

CREATE TABLE public.quotation_suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id uuid NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'nao_enviado',
  sent_at timestamptz,
  sent_method text NOT NULL DEFAULT '',
  sent_by_name text NOT NULL DEFAULT '',
  responded_at timestamptz,
  freight numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  taxes numeric NOT NULL DEFAULT 0,
  other_costs numeric NOT NULL DEFAULT 0,
  delivery_days integer NOT NULL DEFAULT 0,
  payment_condition text NOT NULL DEFAULT '',
  validity_date date,
  brand text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quotation_id, supplier_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotation_suppliers TO authenticated;
GRANT ALL ON public.quotation_suppliers TO service_role;
ALTER TABLE public.quotation_suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY qs_select ON public.quotation_suppliers FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY qs_write ON public.quotation_suppliers FOR ALL USING (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit')) WITH CHECK (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit'));

CREATE TABLE public.quotation_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_supplier_id uuid NOT NULL REFERENCES public.quotation_suppliers(id) ON DELETE CASCADE,
  quotation_item_id uuid NOT NULL REFERENCES public.quotation_items(id) ON DELETE CASCADE,
  unit_price numeric NOT NULL DEFAULT 0,
  available boolean NOT NULL DEFAULT true,
  brand text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quotation_supplier_id, quotation_item_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotation_responses TO authenticated;
GRANT ALL ON public.quotation_responses TO service_role;
ALTER TABLE public.quotation_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY qr_select ON public.quotation_responses FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY qr_write ON public.quotation_responses FOR ALL USING (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit')) WITH CHECK (has_permission(auth.uid(), 'compras', 'cotacoes', 'edit'));

CREATE INDEX idx_quotation_items_q ON public.quotation_items(quotation_id);
CREATE INDEX idx_quotation_suppliers_q ON public.quotation_suppliers(quotation_id);
CREATE INDEX idx_quotation_responses_qs ON public.quotation_responses(quotation_supplier_id);

CREATE OR REPLACE FUNCTION public.next_quotation_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  y text := to_char(now(), 'YYYY');
  n integer;
BEGIN
  SELECT COALESCE(MAX(NULLIF(regexp_replace(quotation_number, '^COT-\d{4}-', ''), '')::integer), 0) + 1
    INTO n
    FROM public.quotations
   WHERE quotation_number LIKE 'COT-' || y || '-%';
  RETURN 'COT-' || y || '-' || lpad(n::text, 6, '0');
END;
$$;

CREATE TRIGGER trg_quotations_updated BEFORE UPDATE ON public.quotations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_quotation_suppliers_updated BEFORE UPDATE ON public.quotation_suppliers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_quotation_responses_updated BEFORE UPDATE ON public.quotation_responses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
