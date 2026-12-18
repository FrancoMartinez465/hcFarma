CREATE OR REPLACE FUNCTION public.get_producto_detalle(p_id uuid)
RETURNS TABLE (
  id uuid,
  nombre text,
  marca text,
  descripcion text,
  precio numeric,
  precio_oferta numeric,
  requiere_receta boolean,
  categoria_nombre text,
  categoria_slug text,
  fotos text[],
  sucursales json
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    p.id,
    p.nombre,
    p.marca,
    p.descripcion,
    p.precio,
    p.precio_oferta,
    p.requiere_receta,
    c.nombre AS categoria_nombre,
    c.slug AS categoria_slug,
    COALESCE(
      (
        SELECT (array_agg(url))[1:3]
        FROM unnest(pip.imagenes_urls) AS url
        WHERE url IS NOT NULL AND url <> ''
      ),
      CASE
        WHEN p.imagen_url IS NOT NULL AND p.imagen_url <> '' THEN ARRAY[p.imagen_url]
        ELSE ARRAY[]::text[]
      END
    ) AS fotos,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'sucursal_id', s.id,
            'sucursal_nombre', s.nombre
          )
          ORDER BY s.nombre
        )
        FROM public.sucursal_productos sp
        JOIN public.sucursales s ON s.id = sp.sucursal_id
        WHERE sp.producto_id = p.id
          AND s.activa = true
      ),
      '[]'::json
    ) AS sucursales
  FROM public.productos p
  LEFT JOIN public.categorias c
    ON c.id = p.categoria_id
    AND c.activa = true
  LEFT JOIN public.productos_imagenes_publicas pip ON pip.id = p.id
  WHERE p.id = p_id
    AND p.activo = true;
$$;

REVOKE ALL ON FUNCTION public.get_producto_detalle(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_producto_detalle(uuid) TO anon, authenticated;
