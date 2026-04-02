
-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- Create invoice status enum
CREATE TYPE public.invoice_status AS ENUM ('enviada', 'em_andamento', 'recebida');

-- Create paint color enum
CREATE TYPE public.paint_color AS ENUM ('branca', 'preta', 'amadeirado', 'natural', 'preto_microtexturizado');

-- ============================================
-- PROFILES TABLE
-- ============================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  approved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ============================================
-- USER_ROLES TABLE
-- ============================================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL DEFAULT 'user',
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- ============================================
-- ITEMS_CATALOG TABLE
-- ============================================
CREATE TABLE public.items_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  extrusora TEXT NOT NULL DEFAULT '',
  theoretical_weight NUMERIC(10,4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.items_catalog ENABLE ROW LEVEL SECURITY;

-- ============================================
-- ITEM_SIZES TABLE
-- ============================================
CREATE TABLE public.item_sizes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID REFERENCES public.items_catalog(id) ON DELETE CASCADE NOT NULL,
  size_meters NUMERIC(8,3) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.item_sizes ENABLE ROW LEVEL SECURITY;

-- ============================================
-- INVOICES TABLE
-- ============================================
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  company TEXT NOT NULL,
  painting_company TEXT NOT NULL,
  total_weight NUMERIC(12,3) NOT NULL DEFAULT 0,
  total_divergence_index NUMERIC(8,4) NOT NULL DEFAULT 0,
  status invoice_status NOT NULL DEFAULT 'enviada',
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

-- ============================================
-- INVOICE_ITEMS TABLE
-- ============================================
CREATE TABLE public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE CASCADE NOT NULL,
  catalog_item_id UUID REFERENCES public.items_catalog(id) NOT NULL,
  item_name TEXT NOT NULL,
  color paint_color NOT NULL,
  size_meters NUMERIC(8,3) NOT NULL,
  weight NUMERIC(12,3) NOT NULL DEFAULT 0,
  bar_quantity INTEGER NOT NULL DEFAULT 0,
  theoretical_weight NUMERIC(10,4) NOT NULL DEFAULT 0,
  theoretical_total_weight NUMERIC(12,3) NOT NULL DEFAULT 0,
  divergence_index NUMERIC(8,4) NOT NULL DEFAULT 0,
  pending_quantity INTEGER NOT NULL DEFAULT 0,
  received_quantity INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RECEIVING_ENTRIES TABLE
-- ============================================
CREATE TABLE public.receiving_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_item_id UUID REFERENCES public.invoice_items(id) ON DELETE CASCADE NOT NULL,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE CASCADE NOT NULL,
  packages INTEGER NOT NULL,
  bars_per_package INTEGER NOT NULL,
  total_bars INTEGER NOT NULL,
  notes TEXT DEFAULT '',
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.receiving_entries ENABLE ROW LEVEL SECURITY;

-- ============================================
-- SECURITY DEFINER FUNCTIONS
-- ============================================
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_approved(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = _user_id AND approved = true
  )
$$;

-- ============================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_items_catalog_updated_at BEFORE UPDATE ON public.items_catalog FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_invoice_items_updated_at BEFORE UPDATE ON public.invoice_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, approved)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.email, ''),
    false
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- RLS POLICIES - PROFILES
-- ============================================
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can update any profile" ON public.profiles FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

-- ============================================
-- RLS POLICIES - USER_ROLES
-- ============================================
CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all roles" ON public.user_roles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can manage roles" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- ============================================
-- RLS POLICIES - ITEMS_CATALOG
-- ============================================
CREATE POLICY "Approved users can view items" ON public.items_catalog FOR SELECT USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert items" ON public.items_catalog FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update items" ON public.items_catalog FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete items" ON public.items_catalog FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- ============================================
-- RLS POLICIES - ITEM_SIZES
-- ============================================
CREATE POLICY "Approved users can view sizes" ON public.item_sizes FOR SELECT USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert sizes" ON public.item_sizes FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update sizes" ON public.item_sizes FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete sizes" ON public.item_sizes FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- ============================================
-- RLS POLICIES - INVOICES
-- ============================================
CREATE POLICY "Approved users can view invoices" ON public.invoices FOR SELECT USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert invoices" ON public.invoices FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update invoices" ON public.invoices FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete invoices" ON public.invoices FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- ============================================
-- RLS POLICIES - INVOICE_ITEMS
-- ============================================
CREATE POLICY "Approved users can view invoice items" ON public.invoice_items FOR SELECT USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert invoice items" ON public.invoice_items FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update invoice items" ON public.invoice_items FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete invoice items" ON public.invoice_items FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- ============================================
-- RLS POLICIES - RECEIVING_ENTRIES
-- ============================================
CREATE POLICY "Approved users can view receiving entries" ON public.receiving_entries FOR SELECT USING (public.is_approved(auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert receiving entries" ON public.receiving_entries FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update receiving entries" ON public.receiving_entries FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete receiving entries" ON public.receiving_entries FOR DELETE USING (public.has_role(auth.uid(), 'admin'));
