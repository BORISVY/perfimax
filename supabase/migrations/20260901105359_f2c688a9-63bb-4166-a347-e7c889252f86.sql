-- ========== CATEGORIAS ==========
CREATE TABLE public.purchase_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_categories TO authenticated;
GRANT ALL ON public.purchase_categories TO service_role;
ALTER TABLE public.purchase_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cat_select" ON public.purchase_categories FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "cat_write" ON public.purchase_categories FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(),'compras','config','edit'))
  WITH CHECK (public.has_permission(auth.uid(),'compras','config','edit'));

-- ========== CONDIÇÕES DE PAGAMENTO ==========
CREATE TABLE public.payment_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  days integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_terms TO authenticated;
GRANT ALL ON public.payment_terms TO service_role;
ALTER TABLE public.payment_terms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pt_select" ON public.payment_terms FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "pt_write" ON public.payment_terms FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(),'compras','config','edit'))
  WITH CHECK (public.has_permission(auth.uid(),'compras','config','edit'));

-- ========== FORNECEDORES ==========
CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL DEFAULT '',
  legal_name text NOT NULL,
  trade_name text NOT NULL DEFAULT '',
  cnpj text NOT NULL DEFAULT '',
  state_registration text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'ativo',
  categories text[] NOT NULL DEFAULT '{}',
  phone text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  contact_person text NOT NULL DEFAULT '',
  zip_code text NOT NULL DEFAULT '',
  street text NOT NULL DEFAULT '',
  number text NOT NULL DEFAULT '',
  complement text NOT NULL DEFAULT '',
  district text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT '',
  payment_term_id uuid REFERENCES public.payment_terms(id),
  payment_condition text NOT NULL DEFAULT '',
  avg_delivery_days integer NOT NULL DEFAULT 0,
  min_order numeric NOT NULL DEFAULT 0,
  freight text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.suppliers TO authenticated;
GRANT ALL ON public.suppliers TO service_role;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sup_select" ON public.suppliers FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "sup_insert" ON public.suppliers FOR INSERT TO authenticated
  WITH CHECK (public.has_permission(auth.uid(),'compras','fornecedores','edit') AND created_by = auth.uid());
CREATE POLICY "sup_update" ON public.suppliers FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(),'compras','fornecedores','edit'))
  WITH CHECK (public.has_permission(auth.uid(),'compras','fornecedores','edit'));
CREATE POLICY "sup_delete" ON public.suppliers FOR DELETE TO authenticated
  USING (public.has_permission(auth.uid(),'compras','fornecedores','edit'));
CREATE INDEX idx_suppliers_status ON public.suppliers(status);

-- ========== CONTATOS ==========
CREATE TABLE public.supplier_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  is_primary boolean NOT NULL DEFAULT false,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supplier_contacts TO authenticated;
GRANT ALL ON public.supplier_contacts TO service_role;
ALTER TABLE public.supplier_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "supc_select" ON public.supplier_contacts FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "supc_write" ON public.supplier_contacts FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(),'compras','fornecedores','edit'))
  WITH CHECK (public.has_permission(auth.uid(),'compras','fornecedores','edit'));
CREATE INDEX idx_supplier_contacts_sup ON public.supplier_contacts(supplier_id);

-- ========== FINANCEIRO DO FORNECEDOR (restrito) ==========
CREATE TABLE public.supplier_financials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL UNIQUE REFERENCES public.suppliers(id) ON DELETE CASCADE,
  bank text NOT NULL DEFAULT '',
  agency text NOT NULL DEFAULT '',
  account text NOT NULL DEFAULT '',
  pix text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supplier_financials TO authenticated;
GRANT ALL ON public.supplier_financials TO service_role;
ALTER TABLE public.supplier_financials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "supf_select" ON public.supplier_financials FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(),'compras','financeiro','view'));
CREATE POLICY "supf_write" ON public.supplier_financials FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(),'compras','financeiro','edit'))
  WITH CHECK (public.has_permission(auth.uid(),'compras','financeiro','edit'));

-- ========== SOLICITAÇÕES ==========
CREATE SEQUENCE IF NOT EXISTS public.purchase_request_seq START 1;
CREATE OR REPLACE FUNCTION public.next_purchase_request_number()
RETURNS text LANGUAGE sql SET search_path TO 'public' AS $$
  SELECT 'SC-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.purchase_request_seq')::text, 5, '0')
$$;

CREATE TABLE public.purchase_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number text NOT NULL UNIQUE DEFAULT public.next_purchase_request_number(),
  requester_id uuid,
  requester_name text NOT NULL DEFAULT '',
  department text NOT NULL DEFAULT '',
  request_date date NOT NULL DEFAULT current_date,
  needed_date date,
  priority text NOT NULL DEFAULT 'normal',
  cost_center text NOT NULL DEFAULT '',
  justification text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'rascunho',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_requests TO authenticated;
GRANT ALL ON public.purchase_requests TO service_role;
ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pr_select" ON public.purchase_requests FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "pr_insert" ON public.purchase_requests FOR INSERT TO authenticated
  WITH CHECK (public.has_permission(auth.uid(),'compras','solicitacoes','edit') AND created_by = auth.uid());
CREATE POLICY "pr_update" ON public.purchase_requests FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(),'compras','solicitacoes','edit'))
  WITH CHECK (public.has_permission(auth.uid(),'compras','solicitacoes','edit'));
CREATE POLICY "pr_delete" ON public.purchase_requests FOR DELETE TO authenticated
  USING (public.has_permission(auth.uid(),'compras','solicitacoes','edit'));

CREATE TABLE public.purchase_request_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.purchase_requests(id) ON DELETE CASCADE,
  catalog_item_id uuid REFERENCES public.items_catalog(id),
  product_code text NOT NULL DEFAULT '',
  description text NOT NULL,
  size_meters numeric,
  color text NOT NULL DEFAULT '',
  quantity numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'un',
  specification text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  needed_date date,
  notes text NOT NULL DEFAULT '',
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_request_items TO authenticated;
GRANT ALL ON public.purchase_request_items TO service_role;
ALTER TABLE public.purchase_request_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pri_select" ON public.purchase_request_items FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "pri_write" ON public.purchase_request_items FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(),'compras','solicitacoes','edit'))
  WITH CHECK (public.has_permission(auth.uid(),'compras','solicitacoes','edit'));
CREATE INDEX idx_pri_request ON public.purchase_request_items(request_id);

CREATE TABLE public.purchase_request_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.purchase_requests(id) ON DELETE CASCADE,
  from_status text NOT NULL DEFAULT '',
  to_status text NOT NULL,
  notes text NOT NULL DEFAULT '',
  user_id uuid,
  user_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.purchase_request_status_history TO authenticated;
GRANT ALL ON public.purchase_request_status_history TO service_role;
ALTER TABLE public.purchase_request_status_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "prh_select" ON public.purchase_request_status_history FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "prh_insert" ON public.purchase_request_status_history FOR INSERT TO authenticated
  WITH CHECK ((public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin')) AND user_id = auth.uid());
CREATE INDEX idx_prh_request ON public.purchase_request_status_history(request_id);

-- ========== AUDITORIA ==========
CREATE TABLE public.purchase_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity text NOT NULL,
  entity_id text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  action text NOT NULL,
  field text NOT NULL DEFAULT '',
  old_value text NOT NULL DEFAULT '',
  new_value text NOT NULL DEFAULT '',
  details text NOT NULL DEFAULT '',
  user_id uuid,
  user_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.purchase_audit_logs TO authenticated;
GRANT ALL ON public.purchase_audit_logs TO service_role;
ALTER TABLE public.purchase_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pal_select" ON public.purchase_audit_logs FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "pal_insert" ON public.purchase_audit_logs FOR INSERT TO authenticated
  WITH CHECK ((public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin')) AND user_id = auth.uid());
CREATE INDEX idx_pal_entity ON public.purchase_audit_logs(entity, entity_id);

-- ========== CONFIGURAÇÕES ==========
CREATE TABLE public.purchase_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton boolean NOT NULL DEFAULT true UNIQUE,
  weight_price integer NOT NULL DEFAULT 30,
  weight_quality integer NOT NULL DEFAULT 25,
  weight_delivery integer NOT NULL DEFAULT 20,
  weight_punctuality integer NOT NULL DEFAULT 15,
  weight_service integer NOT NULL DEFAULT 10,
  approval_tiers jsonb NOT NULL DEFAULT '[{"limit":1000,"label":"Aprovação simples"},{"limit":5000,"label":"Aprovação do responsável"},{"limit":null,"label":"Aprovação administrativa"}]'::jsonb,
  price_alert_percent numeric NOT NULL DEFAULT 10,
  low_score_threshold integer NOT NULL DEFAULT 70,
  quotation_due_alert_days integer NOT NULL DEFAULT 2,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.purchase_settings TO authenticated;
GRANT ALL ON public.purchase_settings TO service_role;
ALTER TABLE public.purchase_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ps_select" ON public.purchase_settings FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "ps_write" ON public.purchase_settings FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(),'compras','config','edit'))
  WITH CHECK (public.has_permission(auth.uid(),'compras','config','edit'));

-- ========== TRIGGERS updated_at ==========
CREATE TRIGGER trg_purchase_categories_upd BEFORE UPDATE ON public.purchase_categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_payment_terms_upd BEFORE UPDATE ON public.payment_terms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_suppliers_upd BEFORE UPDATE ON public.suppliers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_supplier_contacts_upd BEFORE UPDATE ON public.supplier_contacts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_supplier_financials_upd BEFORE UPDATE ON public.supplier_financials FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_purchase_requests_upd BEFORE UPDATE ON public.purchase_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_purchase_settings_upd BEFORE UPDATE ON public.purchase_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ========== DADOS PADRÃO ==========
INSERT INTO public.purchase_categories (name) VALUES
  ('Alumínio'),('Ferragens'),('Vidros'),('Embalagens'),('Manutenção'),('EPI'),
  ('Material de escritório'),('Serviços'),('Transporte'),('Outros')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.payment_terms (name, days) VALUES
  ('À vista',0),('7 dias',7),('14 dias',14),('21 dias',21),('28 dias',28),
  ('30 dias',30),('45 dias',45),('60 dias',60)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.purchase_settings (singleton) VALUES (true) ON CONFLICT (singleton) DO NOTHING;