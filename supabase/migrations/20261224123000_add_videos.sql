CREATE TABLE IF NOT EXISTS public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL CHECK (char_length(btrim(titulo)) BETWEEN 1 AND 80),
  enlace text UNIQUE,
  portada_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Cada video es un archivo subido o un enlace a una red social o a Google Drive.
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS archivo_url text,
  ALTER COLUMN enlace DROP NOT NULL,
  DROP CONSTRAINT IF EXISTS videos_archivo_o_enlace,
  DROP CONSTRAINT IF EXISTS videos_enlace_check;
ALTER TABLE public.videos
  ADD CONSTRAINT videos_enlace_check CHECK (
    enlace ~ '^https://(www\.instagram\.com|www\.tiktok\.com|drive\.google\.com)/'
  ),
  ADD CONSTRAINT videos_archivo_o_enlace CHECK (num_nonnulls(archivo_url, enlace) = 1);

ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.videos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.videos TO authenticated;

DROP POLICY IF EXISTS "Todos pueden ver los videos" ON public.videos;
CREATE POLICY "Todos pueden ver los videos"
ON public.videos
FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Los administradores gestionan los videos" ON public.videos;
CREATE POLICY "Los administradores gestionan los videos"
ON public.videos
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.admins WHERE admins.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.admins WHERE admins.user_id = auth.uid()));

-- Archivos de video y sus portadas, de hasta 20 MB cada uno.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'videos',
  'videos',
  true,
  20971520,
  ARRAY['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Los administradores gestionan los archivos de video" ON storage.objects;
CREATE POLICY "Los administradores gestionan los archivos de video"
ON storage.objects
FOR ALL
TO authenticated
USING (
  bucket_id = 'videos'
  AND EXISTS (SELECT 1 FROM public.admins WHERE admins.user_id = auth.uid())
)
WITH CHECK (
  bucket_id = 'videos'
  AND EXISTS (SELECT 1 FROM public.admins WHERE admins.user_id = auth.uid())
);
