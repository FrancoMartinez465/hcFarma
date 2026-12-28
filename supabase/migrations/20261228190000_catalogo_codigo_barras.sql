-- Suma el código de barras a la vista del catálogo para poder buscar con lector.
-- No modifica productos. Se puede correr más de una vez.
BEGIN;

CREATE OR REPLACE VIEW public.productos_publicos AS
SELECT
  id,
  codigo,
  nombre,
  marca,
  descripcion,
  categoria_id,
  precio,
  precio_oferta,
  imagen_url,
  requiere_receta,
  activo,
  updated_at,
  codigo_barras
FROM public.productos
WHERE activo = true;

-- La vista saltea RLS: tiene que quedar solo para leer.
REVOKE ALL ON public.productos_publicos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.productos_publicos TO anon, authenticated;

COMMIT;

-- Comprobación: cuántos productos activos ya tienen código de barras.
SELECT count(*) AS productos, count(codigo_barras) AS con_codigo_de_barras
FROM public.productos_publicos;
