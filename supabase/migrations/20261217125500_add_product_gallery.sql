ALTER TABLE public.productos
  ADD COLUMN IF NOT EXISTS imagenes_urls text[] NOT NULL DEFAULT ARRAY[]::text[];

CREATE OR REPLACE VIEW public.productos_imagenes_publicas
WITH (security_barrier = true)
AS
SELECT id, imagenes_urls
FROM public.productos
WHERE activo = true;

GRANT SELECT ON public.productos_imagenes_publicas TO anon, authenticated;
