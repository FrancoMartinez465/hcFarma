-- Las reseñas muestran el nombre completo y la foto de perfil del cliente.
-- `avatar` guarda la ruta dentro del bucket "avatars", nunca un enlace externo.
ALTER TABLE public.resenas ADD COLUMN IF NOT EXISTS avatar text;
GRANT SELECT (avatar) ON public.resenas TO anon;

CREATE OR REPLACE FUNCTION public.completar_nombre_resena()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  correo text;
  datos jsonb;
  del_perfil text;
BEGIN
  SELECT p.nombre INTO del_perfil FROM public.perfiles p WHERE p.user_id = NEW.user_id;
  SELECT split_part(u.email, '@', 1), u.raw_user_meta_data
  INTO correo, datos
  FROM auth.users u WHERE u.id = NEW.user_id;

  -- Se prefiere el primero que tenga nombre y apellido. El correo no se publica nunca.
  SELECT left(c.nombre, 60) INTO NEW.nombre
  FROM (
    SELECT regexp_replace(btrim(x.nombre), '\s+', ' ', 'g') AS nombre, x.orden
    FROM unnest(ARRAY[del_perfil, datos ->> 'nombre_completo', datos ->> 'full_name'])
      WITH ORDINALITY AS x (nombre, orden)
  ) c
  WHERE c.nombre <> ''
    AND c.nombre NOT LIKE '%@%'
    AND lower(c.nombre) IS DISTINCT FROM lower(correo)
    AND lower(c.nombre) <> 'cliente'
  ORDER BY (c.nombre LIKE '% %') DESC, c.orden
  LIMIT 1;
  NEW.nombre := coalesce(NEW.nombre, 'Cliente');

  NEW.avatar := substring(
    datos ->> 'avatar_url'
    FROM '/storage/v1/object/public/avatars/(' || NEW.user_id::text || '/[A-Za-z0-9_-]+\.[a-z]+)$'
  );
  RETURN NEW;
END;
$$;

-- Si el cliente cambia su nombre o su foto, sus reseñas se actualizan solas.
CREATE OR REPLACE FUNCTION public.actualizar_autor_resenas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.resenas SET nombre = nombre
  WHERE user_id = (to_jsonb(NEW) ->> TG_ARGV[0])::uuid;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.actualizar_autor_resenas() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS actualizar_autor_resenas ON public.perfiles;
CREATE TRIGGER actualizar_autor_resenas
AFTER INSERT OR UPDATE OF nombre ON public.perfiles
FOR EACH ROW EXECUTE FUNCTION public.actualizar_autor_resenas('user_id');

DROP TRIGGER IF EXISTS actualizar_autor_resenas ON auth.users;
CREATE TRIGGER actualizar_autor_resenas
AFTER UPDATE OF raw_user_meta_data ON auth.users
FOR EACH ROW
WHEN (OLD.raw_user_meta_data IS DISTINCT FROM NEW.raw_user_meta_data)
EXECUTE FUNCTION public.actualizar_autor_resenas('id');

-- Completa las reseñas que ya estaban publicadas.
UPDATE public.resenas SET nombre = nombre;
