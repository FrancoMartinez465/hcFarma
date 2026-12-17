DELETE FROM public.sucursal_productos AS disponibilidad
USING public.productos AS producto
WHERE disponibilidad.producto_id = producto.id
  AND (
    (
      producto.id = 'a8544c32-2071-43ea-b99a-0bf22bc1ea87'
      AND producto.nombre = 'Crema Hidratante Facial 50ml'
      AND NULLIF(BTRIM(producto.imagen_url), '') IS NULL
    )
    OR (
      producto.id = 'd1c9c7e8-0b7f-4dde-8439-b55a6169fe0c'
      AND producto.nombre = 'Protector Solar FPS 50 Toque Seco'
      AND NULLIF(BTRIM(producto.imagen_url), '') IS NULL
    )
  );

DELETE FROM public.productos AS producto
WHERE (
  (
    producto.id = 'a8544c32-2071-43ea-b99a-0bf22bc1ea87'
    AND producto.nombre = 'Crema Hidratante Facial 50ml'
  )
  OR (
    producto.id = 'd1c9c7e8-0b7f-4dde-8439-b55a6169fe0c'
    AND producto.nombre = 'Protector Solar FPS 50 Toque Seco'
  )
)
AND NULLIF(BTRIM(producto.imagen_url), '') IS NULL;
