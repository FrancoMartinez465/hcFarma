-- La importación usa la columna "Rubro" (o "Categoría") como categoría del producto.
-- Si la categoría no existe, la crea. No modifica nada hasta que se importa una lista.
CREATE OR REPLACE FUNCTION public.importar_productos_masivo(p_items jsonb, p_activar_en_todas_sucursales boolean DEFAULT true)
 RETURNS TABLE(actualizados integer, creados integer, omitidos integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_item record;
  v_prod_id uuid;
  v_existe boolean;
  v_categoria_id uuid;
  v_categoria_clave text;
  v_actualizados integer := 0;
  v_creados integer := 0;
  v_omitidos integer := 0;
BEGIN
  IF NOT public.es_admin() THEN
    RAISE EXCEPTION 'No autorizado.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Formato de datos inválido.';
  END IF;

  FOR v_item IN
    SELECT
      trim(r.codigo) AS codigo,
      NULLIF(trim(r.nombre), '') AS nombre,
      NULLIF(trim(r.marca), '') AS marca,
      NULLIF(trim(r.codigo_barras), '') AS codigo_barras,
      NULLIF(trim(r.categoria), '') AS categoria,
      r.precio
    FROM jsonb_to_recordset(p_items) AS r(
      codigo text,
      nombre text,
      marca text,
      codigo_barras text,
      categoria text,
      precio numeric
    )
  LOOP
    IF v_item.codigo IS NULL OR v_item.codigo = '' OR v_item.precio IS NULL OR v_item.precio < 0 THEN
      v_omitidos := v_omitidos + 1;
      CONTINUE;
    END IF;

    SELECT id INTO v_prod_id FROM public.productos WHERE codigo = v_item.codigo;
    v_existe := FOUND;

    IF NOT v_existe AND v_item.nombre IS NULL THEN
      v_omitidos := v_omitidos + 1;
      CONTINUE;
    END IF;

    -- "Perfumeria", "PERFUMERÍA" y "Perfumería" son la misma categoría.
    v_categoria_id := NULL;
    IF v_item.categoria IS NOT NULL THEN
      v_categoria_clave := trim(BOTH '-' FROM regexp_replace(
        translate(lower(v_item.categoria), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun'), '[^a-z0-9]+', '-', 'g'));
      IF v_categoria_clave <> '' THEN
        SELECT c.id INTO v_categoria_id
        FROM public.categorias c
        WHERE c.slug = v_categoria_clave
          OR trim(BOTH '-' FROM regexp_replace(
            translate(lower(c.nombre), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun'), '[^a-z0-9]+', '-', 'g')) = v_categoria_clave
        ORDER BY c.activa DESC, c.orden
        LIMIT 1;

        IF v_categoria_id IS NULL THEN
          INSERT INTO public.categorias (nombre, slug, orden, activa)
          SELECT v_item.categoria, v_categoria_clave, COALESCE(max(c.orden), 0) + 1, true
          FROM public.categorias c
          RETURNING id INTO v_categoria_id;
        END IF;
      END IF;
    END IF;

    IF v_existe THEN
      UPDATE public.productos
      SET
        precio = v_item.precio,
        nombre = COALESCE(v_item.nombre, nombre),
        marca = COALESCE(v_item.marca, marca),
        codigo_barras = COALESCE(v_item.codigo_barras, codigo_barras),
        -- La categoría elegida a mano en el panel no se pisa.
        categoria_id = COALESCE(categoria_id, v_categoria_id),
        updated_at = now()
      WHERE id = v_prod_id;

      v_actualizados := v_actualizados + 1;
    ELSE
      INSERT INTO public.productos (codigo, codigo_barras, nombre, marca, categoria_id, precio, activo)
      VALUES (v_item.codigo, v_item.codigo_barras, v_item.nombre, v_item.marca, v_categoria_id, v_item.precio, true)
      RETURNING id INTO v_prod_id;

      IF p_activar_en_todas_sucursales THEN
        INSERT INTO public.sucursal_productos (sucursal_id, producto_id, disponible, stock)
        SELECT id, v_prod_id, true, 10
        FROM public.sucursales
        WHERE activa = true
        ON CONFLICT (sucursal_id, producto_id) DO NOTHING;
      END IF;

      v_creados := v_creados + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_actualizados, v_creados, v_omitidos;
END;
$function$;
