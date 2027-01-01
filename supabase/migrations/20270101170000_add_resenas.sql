-- Reseñas que dejan los clientes en la página: una por cliente y por sucursal.
CREATE TABLE IF NOT EXISTS public.resenas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  sucursal_id uuid NOT NULL REFERENCES public.sucursales (id) ON DELETE CASCADE,
  nombre text NOT NULL,
  puntuacion smallint NOT NULL CHECK (puntuacion BETWEEN 1 AND 5),
  comentario text CHECK (char_length(btrim(comentario)) BETWEEN 1 AND 600),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sucursal_id)
);

-- Hasta 3 fotos: se guarda el nombre de cada archivo del bucket "resenas", nunca un enlace externo.
ALTER TABLE public.resenas
  ADD COLUMN IF NOT EXISTS fotos text[] NOT NULL DEFAULT '{}',
  DROP CONSTRAINT IF EXISTS resenas_fotos_check;
ALTER TABLE public.resenas
  ADD CONSTRAINT resenas_fotos_check CHECK (
    cardinality(fotos) <= 3
    AND array_position(fotos, NULL) IS NULL
    AND array_to_string(fotos, ' ') ~ '^([0-9a-f-]{36}\.jpg( |$))*$'
  );

CREATE INDEX IF NOT EXISTS resenas_recientes ON public.resenas (created_at DESC);

-- El nombre público sale del perfil, como "Ana P.": nunca se publica el apellido ni el correo.
CREATE OR REPLACE FUNCTION public.completar_nombre_resena()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  completo text;
  correo text;
  partes text[];
BEGIN
  SELECT btrim(p.nombre) INTO completo FROM public.perfiles p WHERE p.user_id = NEW.user_id;
  SELECT split_part(u.email, '@', 1) INTO correo FROM auth.users u WHERE u.id = NEW.user_id;

  IF coalesce(completo, '') = '' OR completo LIKE '%@%' OR lower(completo) = lower(correo) THEN
    NEW.nombre := 'Cliente';
  ELSE
    partes := regexp_split_to_array(completo, '\s+');
    NEW.nombre := left(partes[1], 30);
    IF array_length(partes, 1) > 1 THEN
      NEW.nombre := NEW.nombre || ' ' || upper(left(partes[array_length(partes, 1)], 1)) || '.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.completar_nombre_resena() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS completar_nombre_resena ON public.resenas;
CREATE TRIGGER completar_nombre_resena
BEFORE INSERT OR UPDATE ON public.resenas
FOR EACH ROW EXECUTE FUNCTION public.completar_nombre_resena();

ALTER TABLE public.resenas ENABLE ROW LEVEL SECURITY;

-- Supabase da todos los permisos por defecto: se dejan solo los necesarios.
REVOKE ALL ON public.resenas FROM anon, authenticated;
GRANT SELECT (id, sucursal_id, nombre, puntuacion, comentario, fotos, created_at)
  ON public.resenas TO anon;
GRANT SELECT, DELETE ON public.resenas TO authenticated;
GRANT INSERT (sucursal_id, puntuacion, comentario, fotos) ON public.resenas TO authenticated;
GRANT UPDATE (puntuacion, comentario, fotos) ON public.resenas TO authenticated;

DROP POLICY IF EXISTS "Todos pueden ver las reseñas" ON public.resenas;
CREATE POLICY "Todos pueden ver las reseñas"
ON public.resenas FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cada cliente deja su reseña" ON public.resenas;
CREATE POLICY "Cada cliente deja su reseña"
ON public.resenas FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Cada cliente edita su reseña" ON public.resenas;
CREATE POLICY "Cada cliente edita su reseña"
ON public.resenas FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "El cliente o un administrador elimina la reseña" ON public.resenas;
CREATE POLICY "El cliente o un administrador elimina la reseña"
ON public.resenas FOR DELETE TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.admins WHERE admins.user_id = auth.uid())
);

-- Fotos de las reseñas: la página las achica y las sube en JPG.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('resenas', 'resenas', true, 2097152, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Los clientes suben fotos de sus reseñas" ON storage.objects;
CREATE POLICY "Los clientes suben fotos de sus reseñas"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'resenas' AND name ~ '^[0-9a-f-]{36}\.jpg$');

-- Para borrar un archivo, Supabase también pide permiso para verlo.
DROP POLICY IF EXISTS "El cliente o un administrador ve los archivos de reseñas" ON storage.objects;
CREATE POLICY "El cliente o un administrador ve los archivos de reseñas"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'resenas'
  AND (
    owner_id = auth.uid()::text
    OR EXISTS (SELECT 1 FROM public.admins WHERE admins.user_id = auth.uid())
  )
);

DROP POLICY IF EXISTS "El cliente o un administrador borra fotos de reseñas" ON storage.objects;
CREATE POLICY "El cliente o un administrador borra fotos de reseñas"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'resenas'
  AND (
    owner_id = auth.uid()::text
    OR EXISTS (SELECT 1 FROM public.admins WHERE admins.user_id = auth.uid())
  )
);
