-- ===== Tables =====
CREATE TABLE public.stock_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.stock_locations TO authenticated;
GRANT ALL ON public.stock_locations TO service_role;
ALTER TABLE public.stock_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "loc_select" ON public.stock_locations FOR SELECT TO authenticated USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.stock_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_item_id uuid REFERENCES public.items_catalog(id) ON DELETE SET NULL,
  item_name text NOT NULL,
  size_meters numeric NOT NULL,
  color text NOT NULL,
  unit text NOT NULL DEFAULT 'barra',
  min_qty integer NOT NULL DEFAULT 0,
  last_movement_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_name, size_meters, color)
);
GRANT SELECT ON public.stock_products TO authenticated;
GRANT ALL ON public.stock_products TO service_role;
ALTER TABLE public.stock_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "prod_select" ON public.stock_products FOR SELECT TO authenticated USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.stock_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('entrada','saida','ajuste','transferencia','inventario')),
  doc_type text NOT NULL DEFAULT 'outros',
  doc_number text NOT NULL DEFAULT '',
  doc_series text NOT NULL DEFAULT '',
  doc_date date,
  movement_date date NOT NULL DEFAULT current_date,
  party text NOT NULL DEFAULT '',
  responsible text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'confirmado',
  user_id uuid,
  user_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.stock_documents TO authenticated;
GRANT ALL ON public.stock_documents TO service_role;
ALTER TABLE public.stock_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "doc_select" ON public.stock_documents FOR SELECT TO authenticated USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));

CREATE SEQUENCE IF NOT EXISTS public.stock_package_seq;

CREATE TABLE public.stock_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_code text NOT NULL UNIQUE,
  product_id uuid NOT NULL REFERENCES public.stock_products(id) ON DELETE CASCADE,
  initial_qty integer NOT NULL CHECK (initial_qty >= 0),
  current_qty integer NOT NULL CHECK (current_qty >= 0),
  location_id uuid REFERENCES public.stock_locations(id) ON DELETE SET NULL,
  entry_document_id uuid REFERENCES public.stock_documents(id) ON DELETE SET NULL,
  entry_date timestamptz NOT NULL DEFAULT now(),
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'disponivel',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_pkg_product ON public.stock_packages(product_id);
CREATE INDEX idx_pkg_status ON public.stock_packages(status);
CREATE INDEX idx_pkg_location ON public.stock_packages(location_id);
CREATE INDEX idx_pkg_entry_date ON public.stock_packages(entry_date);
GRANT SELECT ON public.stock_packages TO authenticated;
GRANT ALL ON public.stock_packages TO service_role;
ALTER TABLE public.stock_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pkg_select" ON public.stock_packages FOR SELECT TO authenticated USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mov_type text NOT NULL CHECK (mov_type IN ('entrada','saida','ajuste_positivo','ajuste_negativo','transferencia','cancelamento')),
  product_id uuid NOT NULL REFERENCES public.stock_products(id) ON DELETE CASCADE,
  quantity integer NOT NULL,
  document_id uuid REFERENCES public.stock_documents(id) ON DELETE SET NULL,
  party text NOT NULL DEFAULT '',
  balance_before integer NOT NULL DEFAULT 0,
  balance_after integer NOT NULL DEFAULT 0,
  reason text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  user_id uuid,
  user_name text NOT NULL DEFAULT '',
  cancelled_at timestamptz,
  cancelled_by uuid,
  cancels_movement_id uuid REFERENCES public.stock_movements(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_mov_product ON public.stock_movements(product_id);
CREATE INDEX idx_mov_created ON public.stock_movements(created_at DESC);
CREATE INDEX idx_mov_doc ON public.stock_movements(document_id);
CREATE INDEX idx_mov_type ON public.stock_movements(mov_type);
GRANT SELECT ON public.stock_movements TO authenticated;
GRANT ALL ON public.stock_movements TO service_role;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mov_select" ON public.stock_movements FOR SELECT TO authenticated USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.stock_movement_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_id uuid NOT NULL REFERENCES public.stock_movements(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES public.stock_packages(id) ON DELETE CASCADE,
  quantity integer NOT NULL,
  location_from uuid,
  location_to uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_movpkg_mov ON public.stock_movement_packages(movement_id);
CREATE INDEX idx_movpkg_pkg ON public.stock_movement_packages(package_id);
GRANT SELECT ON public.stock_movement_packages TO authenticated;
GRANT ALL ON public.stock_movement_packages TO service_role;
ALTER TABLE public.stock_movement_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "movpkg_select" ON public.stock_movement_packages FOR SELECT TO authenticated USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.stock_inventory_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.stock_products(id) ON DELETE CASCADE,
  location_id uuid REFERENCES public.stock_locations(id) ON DELETE SET NULL,
  expected_qty integer NOT NULL,
  counted_qty integer NOT NULL,
  diff integer NOT NULL,
  reason text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  movement_id uuid REFERENCES public.stock_movements(id) ON DELETE SET NULL,
  user_id uuid,
  user_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_invc_created ON public.stock_inventory_counts(created_at DESC);
GRANT SELECT ON public.stock_inventory_counts TO authenticated;
GRANT ALL ON public.stock_inventory_counts TO service_role;
ALTER TABLE public.stock_inventory_counts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invc_select" ON public.stock_inventory_counts FOR SELECT TO authenticated USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin'));

-- updated_at triggers
CREATE TRIGGER trg_loc_upd BEFORE UPDATE ON public.stock_locations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_prod_upd BEFORE UPDATE ON public.stock_products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_docs_upd BEFORE UPDATE ON public.stock_documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_pkg_upd BEFORE UPDATE ON public.stock_packages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Helper functions =====
CREATE OR REPLACE FUNCTION public.sp_actor()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(NULLIF((SELECT full_name FROM public.profiles WHERE user_id = auth.uid()),''),
                  (SELECT email FROM public.profiles WHERE user_id = auth.uid()), 'Sistema')
$$;

CREATE OR REPLACE FUNCTION public.sp_require_access()
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF NOT (public.is_approved(auth.uid()) OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Usuário não aprovado';
  END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.sp_balance(_product uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(SUM(current_qty),0)::int FROM public.stock_packages
  WHERE product_id = _product AND status <> 'cancelado'
$$;

CREATE OR REPLACE FUNCTION public.sp_get_product(_catalog uuid, _name text, _size numeric, _color text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  SELECT id INTO _id FROM public.stock_products
   WHERE item_name = _name AND size_meters = _size AND color = _color;
  IF _id IS NULL THEN
    INSERT INTO public.stock_products (catalog_item_id, item_name, size_meters, color)
    VALUES (_catalog, _name, _size, _color) RETURNING id INTO _id;
  ELSIF _catalog IS NOT NULL THEN
    UPDATE public.stock_products SET catalog_item_id = COALESCE(catalog_item_id,_catalog) WHERE id = _id;
  END IF;
  RETURN _id;
END; $$;

CREATE OR REPLACE FUNCTION public.sp_touch_package(_pkg uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.stock_packages WHERE id = _pkg;
  IF r.status = 'cancelado' THEN RETURN; END IF;
  UPDATE public.stock_packages SET status =
    CASE WHEN r.current_qty = 0 THEN 'zerado'
         WHEN r.current_qty < r.initial_qty THEN 'parcial'
         ELSE 'disponivel' END
  WHERE id = _pkg;
END; $$;

-- ===== Entry =====
CREATE OR REPLACE FUNCTION public.sp_confirm_entry(_doc jsonb, _items jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _docid uuid; _it jsonb; _pk jsonb; _prod uuid; _mov uuid; _before int; _total int; _loc uuid; _code text; _pkgid uuid;
BEGIN
  PERFORM public.sp_require_access();
  INSERT INTO public.stock_documents (kind, doc_type, doc_number, doc_series, doc_date, movement_date, party, responsible, notes, user_id, user_name)
  VALUES ('entrada', COALESCE(_doc->>'doc_type','outros'), COALESCE(_doc->>'doc_number',''), COALESCE(_doc->>'doc_series',''),
          NULLIF(_doc->>'doc_date','')::date, COALESCE(NULLIF(_doc->>'movement_date','')::date, current_date),
          COALESCE(_doc->>'party',''), COALESCE(_doc->>'responsible',''), COALESCE(_doc->>'notes',''), auth.uid(), public.sp_actor())
  RETURNING id INTO _docid;

  FOR _it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _prod := public.sp_get_product(NULLIF(_it->>'catalog_item_id','')::uuid, _it->>'item_name', (_it->>'size_meters')::numeric, _it->>'color');
    _loc := NULLIF(_it->>'location_id','')::uuid;
    _before := public.sp_balance(_prod);
    _total := 0;
    INSERT INTO public.stock_movements (mov_type, product_id, quantity, document_id, party, balance_before, balance_after, notes, user_id, user_name)
    VALUES ('entrada', _prod, 0, _docid, COALESCE(_doc->>'party',''), _before, _before, COALESCE(_it->>'notes',''), auth.uid(), public.sp_actor())
    RETURNING id INTO _mov;

    FOR _pk IN SELECT * FROM jsonb_array_elements(_it->'packages') LOOP
      IF (_pk->>'qty')::int <= 0 THEN CONTINUE; END IF;
      _code := 'PAC-' || lpad(nextval('public.stock_package_seq')::text, 5, '0');
      INSERT INTO public.stock_packages (package_code, product_id, initial_qty, current_qty, location_id, entry_document_id, notes)
      VALUES (_code, _prod, (_pk->>'qty')::int, (_pk->>'qty')::int, COALESCE(NULLIF(_pk->>'location_id','')::uuid, _loc), _docid, COALESCE(_pk->>'notes',''))
      RETURNING id INTO _pkgid;
      INSERT INTO public.stock_movement_packages (movement_id, package_id, quantity) VALUES (_mov, _pkgid, (_pk->>'qty')::int);
      _total := _total + (_pk->>'qty')::int;
    END LOOP;

    UPDATE public.stock_movements SET quantity = _total, balance_after = _before + _total WHERE id = _mov;
    UPDATE public.stock_products SET last_movement_at = now() WHERE id = _prod;
  END LOOP;
  RETURN _docid;
END; $$;

-- ===== Exit =====
CREATE OR REPLACE FUNCTION public.sp_confirm_exit(_doc jsonb, _items jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _docid uuid; _it jsonb; _pk jsonb; _prod uuid; _mov uuid; _before int; _total int; _pkg record; _take int;
BEGIN
  PERFORM public.sp_require_access();
  INSERT INTO public.stock_documents (kind, doc_type, doc_number, doc_series, doc_date, movement_date, party, responsible, notes, user_id, user_name)
  VALUES ('saida', COALESCE(_doc->>'doc_type','outros'), COALESCE(_doc->>'doc_number',''), COALESCE(_doc->>'doc_series',''),
          NULLIF(_doc->>'doc_date','')::date, COALESCE(NULLIF(_doc->>'movement_date','')::date, current_date),
          COALESCE(_doc->>'party',''), COALESCE(_doc->>'responsible',''), COALESCE(_doc->>'notes',''), auth.uid(), public.sp_actor())
  RETURNING id INTO _docid;

  FOR _it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _prod := public.sp_get_product(NULLIF(_it->>'catalog_item_id','')::uuid, _it->>'item_name', (_it->>'size_meters')::numeric, _it->>'color');
    _before := public.sp_balance(_prod);
    _total := (_it->>'quantity')::int;
    IF _total <= 0 THEN RAISE EXCEPTION 'Quantidade deve ser maior que zero'; END IF;
    IF _total > _before THEN
      RAISE EXCEPTION 'Estoque insuficiente para % (disponível: %, solicitado: %)', _it->>'item_name', _before, _total;
    END IF;

    INSERT INTO public.stock_movements (mov_type, product_id, quantity, document_id, party, balance_before, balance_after, notes, user_id, user_name)
    VALUES ('saida', _prod, _total, _docid, COALESCE(_doc->>'party',''), _before, _before - _total, COALESCE(_it->>'notes',''), auth.uid(), public.sp_actor())
    RETURNING id INTO _mov;

    IF jsonb_typeof(_it->'packages') = 'array' AND jsonb_array_length(_it->'packages') > 0 THEN
      FOR _pk IN SELECT * FROM jsonb_array_elements(_it->'packages') LOOP
        _take := (_pk->>'qty')::int;
        IF _take <= 0 THEN CONTINUE; END IF;
        SELECT * INTO _pkg FROM public.stock_packages WHERE id = (_pk->>'package_id')::uuid FOR UPDATE;
        IF _pkg IS NULL OR _pkg.current_qty < _take THEN RAISE EXCEPTION 'Pacote sem quantidade suficiente'; END IF;
        UPDATE public.stock_packages SET current_qty = current_qty - _take WHERE id = _pkg.id;
        PERFORM public.sp_touch_package(_pkg.id);
        INSERT INTO public.stock_movement_packages (movement_id, package_id, quantity) VALUES (_mov, _pkg.id, -_take);
      END LOOP;
    ELSE
      -- FIFO
      DECLARE _rem int := _total;
      BEGIN
        FOR _pkg IN SELECT * FROM public.stock_packages WHERE product_id = _prod AND current_qty > 0 AND status <> 'cancelado' ORDER BY entry_date, created_at FOR UPDATE LOOP
          EXIT WHEN _rem <= 0;
          _take := LEAST(_rem, _pkg.current_qty);
          UPDATE public.stock_packages SET current_qty = current_qty - _take WHERE id = _pkg.id;
          PERFORM public.sp_touch_package(_pkg.id);
          INSERT INTO public.stock_movement_packages (movement_id, package_id, quantity) VALUES (_mov, _pkg.id, -_take);
          _rem := _rem - _take;
        END LOOP;
        IF _rem > 0 THEN RAISE EXCEPTION 'Estoque insuficiente em pacotes'; END IF;
      END;
    END IF;
    UPDATE public.stock_products SET last_movement_at = now() WHERE id = _prod;
  END LOOP;
  RETURN _docid;
END; $$;

-- ===== Adjust =====
CREATE OR REPLACE FUNCTION public.sp_adjust(_product uuid, _qty integer, _reason text, _notes text, _location uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _before int; _mov uuid; _pkg record; _rem int; _take int; _code text; _pkgid uuid;
BEGIN
  PERFORM public.sp_require_access();
  IF _reason IS NULL OR btrim(_reason) = '' THEN RAISE EXCEPTION 'Motivo é obrigatório'; END IF;
  IF _qty = 0 THEN RAISE EXCEPTION 'Quantidade deve ser diferente de zero'; END IF;
  _before := public.sp_balance(_product);
  IF _qty < 0 AND (_before + _qty) < 0 THEN RAISE EXCEPTION 'Ajuste deixaria o estoque negativo'; END IF;

  INSERT INTO public.stock_movements (mov_type, product_id, quantity, balance_before, balance_after, reason, notes, user_id, user_name)
  VALUES (CASE WHEN _qty > 0 THEN 'ajuste_positivo' ELSE 'ajuste_negativo' END, _product, abs(_qty), _before, _before + _qty, _reason, COALESCE(_notes,''), auth.uid(), public.sp_actor())
  RETURNING id INTO _mov;

  IF _qty > 0 THEN
    _code := 'PAC-' || lpad(nextval('public.stock_package_seq')::text, 5, '0');
    INSERT INTO public.stock_packages (package_code, product_id, initial_qty, current_qty, location_id, notes)
    VALUES (_code, _product, _qty, _qty, _location, 'Ajuste: ' || _reason) RETURNING id INTO _pkgid;
    INSERT INTO public.stock_movement_packages (movement_id, package_id, quantity) VALUES (_mov, _pkgid, _qty);
  ELSE
    _rem := abs(_qty);
    FOR _pkg IN SELECT * FROM public.stock_packages WHERE product_id = _product AND current_qty > 0 AND status <> 'cancelado' ORDER BY entry_date, created_at FOR UPDATE LOOP
      EXIT WHEN _rem <= 0;
      _take := LEAST(_rem, _pkg.current_qty);
      UPDATE public.stock_packages SET current_qty = current_qty - _take WHERE id = _pkg.id;
      PERFORM public.sp_touch_package(_pkg.id);
      INSERT INTO public.stock_movement_packages (movement_id, package_id, quantity) VALUES (_mov, _pkg.id, -_take);
      _rem := _rem - _take;
    END LOOP;
  END IF;
  UPDATE public.stock_products SET last_movement_at = now() WHERE id = _product;
  RETURN _mov;
END; $$;

-- ===== Transfer =====
CREATE OR REPLACE FUNCTION public.sp_transfer_package(_package uuid, _location uuid, _notes text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _pkg record; _mov uuid; _bal int;
BEGIN
  PERFORM public.sp_require_access();
  SELECT * INTO _pkg FROM public.stock_packages WHERE id = _package;
  IF _pkg IS NULL THEN RAISE EXCEPTION 'Pacote não encontrado'; END IF;
  IF _location IS NULL OR NOT EXISTS (SELECT 1 FROM public.stock_locations WHERE id = _location) THEN
    RAISE EXCEPTION 'Localização inexistente';
  END IF;
  _bal := public.sp_balance(_pkg.product_id);
  INSERT INTO public.stock_movements (mov_type, product_id, quantity, balance_before, balance_after, notes, user_id, user_name)
  VALUES ('transferencia', _pkg.product_id, _pkg.current_qty, _bal, _bal, COALESCE(_notes,''), auth.uid(), public.sp_actor())
  RETURNING id INTO _mov;
  INSERT INTO public.stock_movement_packages (movement_id, package_id, quantity, location_from, location_to)
  VALUES (_mov, _package, 0, _pkg.location_id, _location);
  UPDATE public.stock_packages SET location_id = _location WHERE id = _package;
  RETURN _mov;
END; $$;

-- ===== Inventory count =====
CREATE OR REPLACE FUNCTION public.sp_inventory_count(_product uuid, _counted integer, _reason text, _notes text, _location uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _expected int; _diff int; _mov uuid; _id uuid;
BEGIN
  PERFORM public.sp_require_access();
  _expected := public.sp_balance(_product);
  _diff := _counted - _expected;
  IF _diff <> 0 THEN
    _mov := public.sp_adjust(_product, _diff, COALESCE(NULLIF(_reason,''),'Inventário físico'), COALESCE(_notes,''), _location);
  END IF;
  INSERT INTO public.stock_inventory_counts (product_id, location_id, expected_qty, counted_qty, diff, reason, notes, movement_id, user_id, user_name)
  VALUES (_product, _location, _expected, _counted, _diff, COALESCE(NULLIF(_reason,''),'Inventário físico'), COALESCE(_notes,''), _mov, auth.uid(), public.sp_actor())
  RETURNING id INTO _id;
  RETURN _id;
END; $$;

-- ===== Cancel =====
CREATE OR REPLACE FUNCTION public.sp_cancel_movement(_movement uuid, _reason text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _m record; _mp record; _bal int; _new uuid; _pkg record;
BEGIN
  PERFORM public.sp_require_access();
  IF _reason IS NULL OR btrim(_reason) = '' THEN RAISE EXCEPTION 'Motivo é obrigatório'; END IF;
  SELECT * INTO _m FROM public.stock_movements WHERE id = _movement;
  IF _m IS NULL THEN RAISE EXCEPTION 'Movimentação não encontrada'; END IF;
  IF _m.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Movimentação já cancelada'; END IF;
  IF _m.mov_type = 'cancelamento' THEN RAISE EXCEPTION 'Não é possível cancelar um cancelamento'; END IF;

  FOR _mp IN SELECT * FROM public.stock_movement_packages WHERE movement_id = _movement LOOP
    SELECT * INTO _pkg FROM public.stock_packages WHERE id = _mp.package_id FOR UPDATE;
    IF _mp.quantity > 0 THEN
      IF _pkg.current_qty < _mp.quantity THEN
        RAISE EXCEPTION 'Pacote % já foi parcialmente utilizado; cancele as saídas relacionadas primeiro', _pkg.package_code;
      END IF;
      UPDATE public.stock_packages SET current_qty = current_qty - _mp.quantity, status = CASE WHEN current_qty - _mp.quantity = 0 THEN 'cancelado' ELSE status END WHERE id = _pkg.id;
    ELSIF _mp.quantity < 0 THEN
      UPDATE public.stock_packages SET current_qty = current_qty + abs(_mp.quantity) WHERE id = _pkg.id;
    ELSE
      UPDATE public.stock_packages SET location_id = _mp.location_from WHERE id = _pkg.id;
    END IF;
    PERFORM public.sp_touch_package(_pkg.id);
  END LOOP;

  _bal := public.sp_balance(_m.product_id);
  INSERT INTO public.stock_movements (mov_type, product_id, quantity, document_id, balance_before, balance_after, reason, user_id, user_name, cancels_movement_id)
  VALUES ('cancelamento', _m.product_id, _m.quantity, _m.document_id, _m.balance_after, _bal, _reason, auth.uid(), public.sp_actor(), _movement)
  RETURNING id INTO _new;

  UPDATE public.stock_movements SET cancelled_at = now(), cancelled_by = auth.uid() WHERE id = _movement;
  UPDATE public.stock_products SET last_movement_at = now() WHERE id = _m.product_id;
  RETURN _new;
END; $$;

CREATE OR REPLACE FUNCTION public.sp_set_min_qty(_product uuid, _min integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.sp_require_access();
  UPDATE public.stock_products SET min_qty = GREATEST(_min,0) WHERE id = _product;
END; $$;

CREATE OR REPLACE FUNCTION public.sp_upsert_location(_id uuid, _code text, _description text, _active boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _out uuid;
BEGIN
  PERFORM public.sp_require_access();
  IF _code IS NULL OR btrim(_code) = '' THEN RAISE EXCEPTION 'Código é obrigatório'; END IF;
  IF _id IS NULL THEN
    INSERT INTO public.stock_locations (code, description, active) VALUES (btrim(_code), COALESCE(_description,''), COALESCE(_active,true)) RETURNING id INTO _out;
  ELSE
    UPDATE public.stock_locations SET code = btrim(_code), description = COALESCE(_description,''), active = COALESCE(_active,true) WHERE id = _id RETURNING id INTO _out;
  END IF;
  RETURN _out;
END; $$;

GRANT EXECUTE ON FUNCTION public.sp_confirm_entry(jsonb,jsonb), public.sp_confirm_exit(jsonb,jsonb),
  public.sp_adjust(uuid,integer,text,text,uuid), public.sp_transfer_package(uuid,uuid,text),
  public.sp_inventory_count(uuid,integer,text,text,uuid), public.sp_cancel_movement(uuid,text),
  public.sp_set_min_qty(uuid,integer), public.sp_upsert_location(uuid,text,text,boolean),
  public.sp_balance(uuid), public.sp_get_product(uuid,text,numeric,text) TO authenticated;

-- ===== Seed locations + migrate current balances =====
INSERT INTO public.stock_locations (code, description) VALUES ('DEP','Depósito'), ('PATIO','Pátio')
ON CONFLICT (code) DO NOTHING;

DO $mig$
DECLARE _doc uuid; _b record; _prod uuid; _code text; _pkg uuid; _mov uuid; _loc uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.stock_balances WHERE bars_quantity > 0) THEN
    SELECT id INTO _loc FROM public.stock_locations WHERE code = 'DEP';
    INSERT INTO public.stock_documents (kind, doc_type, doc_number, notes, user_name)
    VALUES ('entrada','ajuste','SALDO-INICIAL','Saldo migrado do módulo de estoque anterior','Sistema')
    RETURNING id INTO _doc;
    FOR _b IN SELECT * FROM public.stock_balances WHERE bars_quantity > 0 LOOP
      _prod := public.sp_get_product(_b.catalog_item_id, _b.item_name, _b.size_meters, _b.color);
      _code := 'PAC-' || lpad(nextval('public.stock_package_seq')::text, 5, '0');
      INSERT INTO public.stock_packages (package_code, product_id, initial_qty, current_qty, location_id, entry_document_id, notes)
      VALUES (_code, _prod, _b.bars_quantity, _b.bars_quantity, _loc, _doc, 'Saldo inicial migrado') RETURNING id INTO _pkg;
      INSERT INTO public.stock_movements (mov_type, product_id, quantity, document_id, balance_before, balance_after, reason, user_name)
      VALUES ('entrada', _prod, _b.bars_quantity, _doc, 0, _b.bars_quantity, 'Saldo inicial migrado', 'Sistema') RETURNING id INTO _mov;
      INSERT INTO public.stock_movement_packages (movement_id, package_id, quantity) VALUES (_mov, _pkg, _b.bars_quantity);
      UPDATE public.stock_products SET last_movement_at = now() WHERE id = _prod;
    END LOOP;
  END IF;
END $mig$;