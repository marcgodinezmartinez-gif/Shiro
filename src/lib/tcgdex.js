// Catálogo de cartas: API pública de TCGdex (https://tcgdex.dev). Sin clave.
const API = 'https://api.tcgdex.net/v2';
const CACHE_DAYS = 3;

export const tcgLang = (lang) => (lang === 'es' ? 'es' : 'en');
export const img = (base, q = 'high') => (base ? `${base}/${q}.webp` : null);

async function get(path) {
  const r = await fetch(API + path);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('tcgdex ' + r.status);
  return r.json();
}

// Búsqueda por nombre. Devuelve fichas breves: { id, localId, name, image }.
// Las cartas en español a veces no tienen imagen: se completa con la inglesa.
export async function searchCards(q, lang, signal) {
  const L = tcgLang(lang);
  const qs = `?name=${encodeURIComponent(q)}&pagination:itemsPerPage=60`;
  const fetchL = (l) => fetch(`${API}/${l}/cards${qs}`, { signal }).then((r) => (r.ok ? r.json() : []));
  const [main, en] = await Promise.all([fetchL(L), L === 'en' ? null : fetchL('en').catch(() => [])]);
  const enImg = new Map((en || []).map((c) => [c.id, c.image]));
  const list = (main?.length ? main : en || []).map((c) => ({ ...c, image: c.image || enImg.get(c.id) }));
  return list.filter((c) => c.image).map((c) => ({ id: c.id, name: c.name, localId: c.localId, src: img(c.image, 'low'), big: img(c.image) }));
}

// Precio orientativo de Cardmarket en euros (tendencia o media).
const price = (p) => {
  const cm = p?.cardmarket;
  if (!cm) return null;
  const v = cm.trend ?? cm.avg ?? cm['trend-holo'] ?? cm['avg-holo'] ?? cm.avg30;
  return typeof v === 'number' && v > 0 ? Math.round(v * 100) / 100 : null;
};

// Convierte la ficha completa de TCGdex al formato de carta de la app.
export function toCard(d) {
  const total = d.set?.cardCount?.official;
  return {
    id: d.id,
    name: d.name,
    num: total && /^\d+$/.test(d.localId) ? `${String(d.localId).padStart(String(total).length, '0')}/${total}` : d.localId,
    rarity: d.rarity || d.category || '',
    set: d.set?.name || '',
    raw: price(d.pricing),
    p9: null, p10: null, grade: null,
    src: img(d.image) || img(d.image, 'low'),
    tcg: true,
  };
}

export async function getCard(id, lang) {
  const L = tcgLang(lang);
  const key = `tcgdex:${L}:${id}`;
  try {
    const hit = JSON.parse(localStorage.getItem(key) || 'null');
    if (hit && Date.now() - hit.t < CACHE_DAYS * 864e5) return hit.c;
  } catch {}
  let d = await get(`/${L}/cards/${encodeURIComponent(id)}`);
  if (L !== 'en' && (!d || !d.image)) {
    const en = await get(`/en/cards/${encodeURIComponent(id)}`);
    d = d ? { ...d, image: d.image || en?.image, pricing: d.pricing || en?.pricing } : en;
  }
  if (!d) return null;
  const c = toCard(d);
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), c })); } catch {}
  return c;
}
