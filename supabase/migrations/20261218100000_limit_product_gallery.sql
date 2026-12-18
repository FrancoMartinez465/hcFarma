DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'productos_imagenes_urls_max_dos'
      AND conrelid = 'public.productos'::regclass
  ) THEN
    ALTER TABLE public.productos
      ADD CONSTRAINT productos_imagenes_urls_max_dos
      CHECK (cardinality(imagenes_urls) <= 2)
      NOT VALID;
  END IF;
END
$$;
