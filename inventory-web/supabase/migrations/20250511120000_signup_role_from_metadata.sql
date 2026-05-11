-- Allow non-admin role from signup user_metadata; ignore spoofed admin.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta_role text := NEW.raw_user_meta_data->>'role';
  assigned public.user_role;
BEGIN
  IF meta_role IN ('engineer', 'warehouse_staff') THEN
    assigned := meta_role::public.user_role;
  ELSE
    assigned := 'engineer'::public.user_role;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    assigned
  );
  RETURN NEW;
END;
$$;
