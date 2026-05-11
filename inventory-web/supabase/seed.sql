-- Demo seed data for ForgeStock (run AFTER migrations).
-- Safe to re-run: uses ON CONFLICT where uniqueness applies.
--
-- Run in Supabase Dashboard → SQL Editor (runs as superuser, bypasses RLS).
-- Local CLI: `supabase db reset` applies migrations then this file if configured in config.toml.

INSERT INTO public.projects (name, code)
VALUES
  ('Main plant retrofit', 'PRJ-001'),
  ('Field service — North', 'PRJ-002')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.materials (sku, name, description, unit, reorder_level, quantity_on_hand)
VALUES
  ('BOLT-M8-40', 'Hex bolt M8 x 40', 'Zinc plated', 'ea', 200, 150),
  ('CABLE-4C-1.5', 'Control cable 4x1.5mm²', 'Shielded', 'm', 500, 420),
  ('CONDUIT-20', 'PVC conduit 20mm', 'Grey', 'm', 100, 95),
  ('LABEL-KIT-A', 'Cable label kit type A', NULL, 'kit', 10, 4),
  ('FUSE-10A', 'Cartridge fuse 10A gG', 'IEC 60269', 'ea', 50, 48)
ON CONFLICT (sku) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  unit = EXCLUDED.unit,
  reorder_level = EXCLUDED.reorder_level;

-- Note: Users and profiles come from Supabase Auth + trigger handle_new_user.
-- Promote roles after first signup, e.g.:
--   UPDATE public.profiles SET role = 'admin' WHERE email = 'you@company.com';
