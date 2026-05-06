-- Conferences (Conferencia) tables
CREATE TABLE public.conferences (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conference_date DATE NOT NULL DEFAULT CURRENT_DATE,
  painting_company TEXT NOT NULL,
  conferente TEXT NOT NULL,
  color_count INTEGER NOT NULL DEFAULT 0,
  pallet_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pendente',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.conference_pallets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conference_id UUID NOT NULL REFERENCES public.conferences(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.conference_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pallet_id UUID NOT NULL REFERENCES public.conference_pallets(id) ON DELETE CASCADE,
  catalog_item_id UUID,
  item_name TEXT NOT NULL,
  size_meters NUMERIC NOT NULL,
  color TEXT NOT NULL,
  packages_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_bars INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.conferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conference_pallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conference_items ENABLE ROW LEVEL SECURITY;

-- Conferences policies (approved users full access since standard users do conferencia)
CREATE POLICY "Approved view conferences" ON public.conferences FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved insert conferences" ON public.conferences FOR INSERT WITH CHECK (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved update conferences" ON public.conferences FOR UPDATE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved delete conferences" ON public.conferences FOR DELETE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));

CREATE POLICY "Approved view pallets" ON public.conference_pallets FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved insert pallets" ON public.conference_pallets FOR INSERT WITH CHECK (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved update pallets" ON public.conference_pallets FOR UPDATE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved delete pallets" ON public.conference_pallets FOR DELETE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));

CREATE POLICY "Approved view conf_items" ON public.conference_items FOR SELECT USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved insert conf_items" ON public.conference_items FOR INSERT WITH CHECK (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved update conf_items" ON public.conference_items FOR UPDATE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));
CREATE POLICY "Approved delete conf_items" ON public.conference_items FOR DELETE USING (is_approved(auth.uid()) OR has_role(auth.uid(),'admin'));

CREATE TRIGGER trg_conferences_updated_at BEFORE UPDATE ON public.conferences FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();