-- Foto de fondo opcional para el banner. Sin ella, el fondo toma los colores de la imagen principal.
ALTER TABLE public.promociones
  ADD COLUMN IF NOT EXISTS fondo_url text;

NOTIFY pgrst, 'reload schema';
