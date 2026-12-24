// Función de Vercel que responde /p/:id (ver vercel.json).
// WhatsApp, Facebook y X no ejecutan JavaScript: leen estas etiquetas para armar
// la tarjeta con foto y precio. A la persona se la manda a la web con el producto abierto.

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const escapar = (texto) =>
  String(texto).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

const pesos = (monto) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(monto);

async function consultar(ruta, opciones = {}) {
  const clave = process.env.VITE_SUPABASE_ANON_KEY;
  const respuesta = await fetch(`${process.env.VITE_SUPABASE_URL}/rest/v1/${ruta}`, {
    ...opciones,
    headers: {
      apikey: clave,
      Authorization: `Bearer ${clave}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(4000),
  });
  if (!respuesta.ok) throw new Error(`Supabase respondió ${respuesta.status}`);
  return respuesta.json();
}

async function buscarProducto(id) {
  const [detalle, conProducto] = await Promise.all([
    consultar('rpc/get_producto_detalle', { method: 'POST', body: JSON.stringify({ p_id: id }) }),
    consultar(`sucursal_productos?select=sucursal_id&producto_id=eq.${id}&disponible=eq.true`),
  ]);
  if (!detalle[0]) return null;

  const ids = conProducto.map((fila) => fila.sucursal_id);
  const disponibleEn = (detalle[0].sucursales ?? [])
    .filter((s) => ids.includes(s.sucursal_id))
    .map((s) => s.sucursal_nombre.replace(/^hc\s*farma\s*/i, ''));
  return { ...detalle[0], disponibleEn };
}

export async function GET(request) {
  const url = new URL(request.url);
  const host = request.headers.get('x-forwarded-host') ?? url.host;
  const protocolo = request.headers.get('x-forwarded-proto') ?? 'https';
  const origen = `${protocolo}://${host}`;

  const pedido = url.searchParams.get('id') ?? url.pathname.split('/').filter(Boolean).pop() ?? '';
  const id = UUID.test(pedido) ? pedido : null;

  let producto = null;
  let fallo = false;
  if (id) {
    try {
      producto = await buscarProducto(id);
    } catch (error) {
      // Sin la tarjeta, el enlace igual tiene que funcionar.
      fallo = true;
      console.error('No se pudo leer el producto compartido:', error);
    }
  }

  let titulo = 'HC Farma | Farmacias en Córdoba';
  let descripcion = 'Mirá el catálogo y hacé tu pedido por WhatsApp.';
  if (producto) {
    const { precio, precio_oferta: oferta } = producto;
    const enOferta = oferta !== null && oferta >= 0 && oferta < precio;
    const descuento = enOferta ? Math.round((1 - oferta / precio) * 100) : 0;
    const rebaja = descuento > 0 ? `${descuento}% OFF` : 'en oferta';
    titulo = producto.nombre;
    // El precio va primero porque los chats cortan la descripción.
    const textoPrecio = enOferta
      ? `${pesos(oferta)} (${rebaja}, antes ${pesos(precio)})`
      : pesos(precio);
    const lugares = new Intl.ListFormat('es', { type: 'conjunction' }).format(
      producto.disponibleEn
    );
    descripcion = lugares
      ? `${textoPrecio}. Disponible en HC Farma ${lugares}.`
      : `${textoPrecio}. Pedilo por WhatsApp en HC Farma, Córdoba.`;
  }

  const foto = producto?.fotos?.[0];
  const imagen = foto || `${origen}/compartir.png`;
  const enlace = id ? `${origen}/p/${id}` : `${origen}/`;
  const destino = id ? `/?producto=${id}` : '/';

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapar(titulo)}</title>
    <meta name="description" content="${escapar(descripcion)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="HC Farma" />
    <meta property="og:locale" content="es_AR" />
    <meta property="og:title" content="${escapar(titulo)}" />
    <meta property="og:description" content="${escapar(descripcion)}" />
    <meta property="og:image" content="${escapar(imagen)}" />
    <meta property="og:url" content="${escapar(enlace)}" />
    <meta name="twitter:card" content="${foto ? 'summary' : 'summary_large_image'}" />
    <script>location.replace(${JSON.stringify(destino)});</script>
  </head>
  <body>
    <p><a href="${destino}">Ver el producto en HC Farma</a></p>
  </body>
</html>
`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': fallo ? 'no-store' : 'public, max-age=0, s-maxage=300',
    },
  });
}
