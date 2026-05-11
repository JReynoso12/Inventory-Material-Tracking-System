-- Optional catalog price used to auto-fill purchase order slips.
ALTER TABLE public.materials
  ADD COLUMN IF NOT EXISTS default_unit_price numeric(14, 4);

COMMENT ON COLUMN public.materials.default_unit_price IS 'Optional default unit price in PHP (₱) for PO generation.';
