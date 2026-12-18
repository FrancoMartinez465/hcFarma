ALTER TABLE public.promociones
  ADD COLUMN IF NOT EXISTS imagenes_urls text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS sucursal_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[];

UPDATE public.promociones
SET sucursal_ids = COALESCE(
  (
    SELECT array_agg(s.id ORDER BY s.nombre)
    FROM public.sucursales s
    WHERE s.activa = true
  ),
  ARRAY[]::uuid[]
)
WHERE cardinality(sucursal_ids) = 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'promociones_imagenes_urls_max_dos'
      AND conrelid = 'public.promociones'::regclass
  ) THEN
    ALTER TABLE public.promociones
      ADD CONSTRAINT promociones_imagenes_urls_max_dos
      CHECK (cardinality(imagenes_urls) <= 2);
  END IF;
END
$$;
