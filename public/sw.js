// Shiro · service worker: carga rápida, funciona con mala cobertura y guarda el lector del escáner.
const VERSION = 'shiro-' + (new URL(location.href).searchParams.get('v') || 'v1');
const SHELL = `${VERSION}-shell`, STATIC = `${VERSION}-static`;
// Estas no dependen de la versión: el lector del escáner y las imágenes de cartas no se vuelven a descargar
const TESS = 'shiro-tess', IMAGES = 'shiro-images', DATA = 'shiro-data', KEEP = [TESS, IMAGES, DATA];
// el modelo de huellas cambia poco: se guarda aparte por versión del archivo


self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icons/icon-192.png'])));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (!k.startsWith(VERSION) && !KEEP.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

// La web pide activar la versión nueva cuando el usuario pulsa «Actualizar»
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

async function trim(name, max) {
  const c = await caches.open(name), keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}
const cacheFirst = async (req, name) => {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') (await caches.open(name)).put(req, res.clone());
  return res;
};
const staleWhileRevalidate = async (req, name, max) => {
  const c = await caches.open(name);
  const hit = await c.match(req);
  const net = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); trim(name, max); } return res; }).catch(() => hit);
  return hit || net;
};
const networkFirst = async (req, name, fallback) => {
  try {
    const res = await fetch(req);
    if (res.ok) (await caches.open(name)).put(req, res.clone());
    return res;
  } catch {
    return (await caches.match(req)) || (fallback && (await caches.match(fallback))) || Response.error();
  }
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Nunca cachear: funciones de pago, Supabase (datos y sesión), analítica
  if (url.pathname.startsWith('/api/') || url.hostname.endsWith('supabase.co') || url.pathname.startsWith('/_vercel')) return;

  if (url.origin === location.origin) {
    // Páginas: siempre la versión más nueva; sin conexión, la última guardada
    if (req.mode === 'navigate') { e.respondWith(networkFirst(req, SHELL, '/')); return; }
    // Archivos con huella (no cambian), el lector del escáner, iconos y cartas de ejemplo
    if (/^\/(tess|tfjs|model)\//.test(url.pathname)) { e.respondWith(cacheFirst(req, TESS)); return; }
    if (/^\/(assets|icons|img)\//.test(url.pathname)) { e.respondWith(cacheFirst(req, STATIC)); return; }
    return;
  }
  // Imágenes de cartas y logos de sets
  // (el escáner las pide en modo CORS para comparar dibujos: esas van directas a la red, nunca la copia opaca)
  if (url.hostname === 'assets.tcgdex.net') { if (req.mode === 'cors') return; e.respondWith(staleWhileRevalidate(req, IMAGES, 600)); return; }
  // Catálogo de cartas: lo último que haya; sin conexión, lo guardado
  if (url.hostname === 'api.tcgdex.net') { e.respondWith(networkFirst(req, DATA)); return; }
  // Tipografía
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(staleWhileRevalidate(req, STATIC, 30)); }
});
