-- Inventory & Material Tracking — initial schema
-- Run via Supabase SQL Editor or: supabase db push (when linked)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE public.user_role AS ENUM ('admin', 'warehouse_staff', 'engineer');
CREATE TYPE public.request_status AS ENUM ('pending', 'approved', 'rejected', 'fulfilled', 'cancelled');

-- ---------------------------------------------------------------------------
-- Profiles (authorization lives here — not in user_metadata)
-- ---------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  role public.user_role NOT NULL DEFAULT 'engineer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX profiles_role_idx ON public.profiles (role);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
    )
  );

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY "profiles_update_own_non_role"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()) AND role = (SELECT pr.role FROM public.profiles pr WHERE pr.id = (SELECT auth.uid())));

CREATE POLICY "profiles_admin_update"
  ON public.profiles FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
    )
  )
  WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- Projects (optional grouping for jobs / sites)
-- ---------------------------------------------------------------------------
CREATE TABLE public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projects_read_authenticated"
  ON public.projects FOR SELECT TO authenticated USING (true);

CREATE POLICY "projects_write_staff"
  ON public.projects FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  );

-- ---------------------------------------------------------------------------
-- Materials
-- ---------------------------------------------------------------------------
CREATE TABLE public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  unit TEXT NOT NULL DEFAULT 'ea',
  reorder_level NUMERIC NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  quantity_on_hand NUMERIC NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX materials_sku_idx ON public.materials (sku);
CREATE INDEX materials_low_stock_idx ON public.materials (quantity_on_hand, reorder_level);

ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "materials_select_authenticated"
  ON public.materials FOR SELECT TO authenticated USING (true);

CREATE POLICY "materials_write_staff"
  ON public.materials FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  );

CREATE POLICY "materials_update_staff"
  ON public.materials FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  );

CREATE POLICY "materials_delete_admin"
  ON public.materials FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
    )
  );

-- ---------------------------------------------------------------------------
-- Inventory transactions (stock in / out) — drives quantity_on_hand
-- ---------------------------------------------------------------------------
CREATE TABLE public.inventory_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES public.materials (id) ON DELETE RESTRICT,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('stock_in', 'stock_out')),
  quantity NUMERIC NOT NULL CHECK (quantity > 0),
  reference TEXT,
  project_id UUID REFERENCES public.projects (id) ON DELETE SET NULL,
  notes TEXT,
  created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX inventory_transactions_material_idx ON public.inventory_transactions (material_id);
CREATE INDEX inventory_transactions_created_idx ON public.inventory_transactions (created_at DESC);

ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "inventory_transactions_select_authenticated"
  ON public.inventory_transactions FOR SELECT TO authenticated USING (true);

CREATE POLICY "inventory_transactions_insert_staff"
  ON public.inventory_transactions FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  );

CREATE OR REPLACE FUNCTION public.validate_inventory_transaction()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  current_qty NUMERIC;
BEGIN
  IF NEW.transaction_type = 'stock_out' THEN
    SELECT m.quantity_on_hand INTO current_qty
    FROM public.materials m
    WHERE m.id = NEW.material_id
    FOR UPDATE;
    IF current_qty IS NULL THEN
      RAISE EXCEPTION 'Material not found';
    END IF;
    IF current_qty < NEW.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for stock_out';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_inventory_transaction()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.transaction_type = 'stock_in' THEN
    UPDATE public.materials
    SET quantity_on_hand = quantity_on_hand + NEW.quantity,
        updated_at = NOW()
    WHERE id = NEW.material_id;
  ELSIF NEW.transaction_type = 'stock_out' THEN
    UPDATE public.materials
    SET quantity_on_hand = quantity_on_hand - NEW.quantity,
        updated_at = NOW()
    WHERE id = NEW.material_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER inventory_transactions_validate
  BEFORE INSERT ON public.inventory_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_inventory_transaction();

CREATE TRIGGER inventory_transactions_apply
  AFTER INSERT ON public.inventory_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.apply_inventory_transaction();

-- ---------------------------------------------------------------------------
-- Material requests & line items
-- ---------------------------------------------------------------------------
CREATE TABLE public.material_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  project_id UUID REFERENCES public.projects (id) ON DELETE SET NULL,
  status public.request_status NOT NULL DEFAULT 'pending',
  requested_by UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  reviewed_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  requester_notes TEXT,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.material_request_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.material_requests (id) ON DELETE CASCADE,
  material_id UUID NOT NULL REFERENCES public.materials (id) ON DELETE RESTRICT,
  quantity NUMERIC NOT NULL CHECK (quantity > 0),
  quantity_fulfilled NUMERIC NOT NULL DEFAULT 0 CHECK (quantity_fulfilled >= 0)
);

CREATE INDEX material_requests_status_idx ON public.material_requests (status);
CREATE INDEX material_request_items_request_idx ON public.material_request_items (request_id);

ALTER TABLE public.material_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_request_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "material_requests_select"
  ON public.material_requests FOR SELECT TO authenticated
  USING (
    requested_by = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  );

CREATE POLICY "material_requests_insert_engineer"
  ON public.material_requests FOR INSERT TO authenticated
  WITH CHECK (requested_by = (SELECT auth.uid()));

CREATE POLICY "material_requests_update_owner_pending"
  ON public.material_requests FOR UPDATE TO authenticated
  USING (requested_by = (SELECT auth.uid()) AND status = 'pending')
  WITH CHECK (requested_by = (SELECT auth.uid()) AND status IN ('pending', 'cancelled'));

CREATE POLICY "material_requests_update_staff"
  ON public.material_requests FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  );

CREATE POLICY "material_request_items_select"
  ON public.material_request_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.material_requests r
      WHERE r.id = request_id
        AND (
          r.requested_by = (SELECT auth.uid())
          OR EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
          )
        )
    )
  );

CREATE POLICY "material_request_items_insert"
  ON public.material_request_items FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.material_requests r
      WHERE r.id = request_id AND r.requested_by = (SELECT auth.uid()) AND r.status = 'pending'
    )
  );

CREATE POLICY "material_request_items_update_staff"
  ON public.material_request_items FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'warehouse_staff')
    )
  );

CREATE POLICY "material_request_items_delete_owner_draft"
  ON public.material_request_items FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.material_requests r
      WHERE r.id = request_id AND r.requested_by = (SELECT auth.uid()) AND r.status = 'pending'
    )
  );

-- ---------------------------------------------------------------------------
-- Auth: auto-create profile on signup
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'engineer'::public.user_role
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Promote your first admin in SQL Editor, e.g.:
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'you@company.com';
