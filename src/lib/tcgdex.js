// Catálogo de cartas: API pública de TCGdex (https://tcgdex.dev). Sin clave.
const API = 'https://api.tcgdex.net/v2';
const CACHE_DAYS = 3;

// Idiomas de carta. Los occidentales comparten ids de carta; el japonés tiene sets propios.
export const CARD_LANGS = [
  ['es', 'Español', 'ES'], ['en', 'English', 'EN'], ['ja', '日本語', 'JP'],
  ['fr', 'Français', 'FR'], ['de', 'Deutsch', 'DE'], ['it', 'Italiano', 'IT'], ['pt', 'Português', 'PT'],
];
const WESTERN = new Set(['es', 'en', 'fr', 'de', 'it', 'pt']);
export const langTag = (l) => CARD_LANGS.find((x) => x[0] === l)?.[2] ?? String(l).toUpperCase();
export const langName = (l) => CARD_LANGS.find((x) => x[0] === l)?.[1] ?? l;
export const cardLang = (l) => (CARD_LANGS.some((x) => x[0] === l) ? l : 'en');
export const img = (base, q = 'high') => (base ? `${base}/${q}.webp` : null);
export const logoUrl = (base) => (base ? `${base}.webp` : null);

const enc = encodeURIComponent;

function cached(key) {
  try {
    const hit = JSON.parse(localStorage.getItem(key) || 'null');
    if (hit && Date.now() - hit.t < CACHE_DAYS * 864e5) return hit.v;
  } catch {}
  return undefined;
}
function store(key, v) {
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch {}
}

async function get(path, signal) {
  const r = await fetch(API + path, { signal });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('tcgdex ' + r.status);
  return r.json();
}

// Búsqueda por nombre. Devuelve fichas breves.
// En idiomas occidentales, si falta la imagen se usa la inglesa (mismo id de carta).
export async function searchCards(q, lang, signal) {
  const L = cardLang(lang);
  const qs = `?name=${enc(q)}&pagination:itemsPerPage=60`;
  const fetchL = (l) => get(`/${l}/cards${qs}`, signal).then((d) => d || []);
  const withEn = WESTERN.has(L) && L !== 'en';
  const [main, en] = await Promise.all([fetchL(L), withEn ? fetchL('en').catch(() => []) : null]);
  const enImg = new Map((en || []).map((c) => [c.id, c.image]));
  return main
    .map((c) => ({ ...c, image: c.image || enImg.get(c.id) }))
    .filter((c) => c.image)
    .map((c) => ({ id: c.id, name: c.name, localId: c.localId, src: img(c.image, 'low') }));
}

// Lista de sets de un idioma, del más reciente al más antiguo.
export async function getSets(lang) {
  const L = cardLang(lang);
  const key = `tcgdex:sets:${L}`;
  const hit = cached(key);
  if (hit) return hit;
  const list = (await get(`/${L}/sets`)) || [];
  const v = [...list].reverse().map((s) => ({ id: s.id, name: s.name, logo: logoUrl(s.logo), total: s.cardCount?.total ?? null, official: s.cardCount?.official ?? null }));
  store(key, v);
  return v;
}

const fmtNum = (localId, total) => (total && /^\d+$/.test(localId) ? `${String(localId).padStart(String(total).length, '0')}/${total}` : localId);

// Un set con todas sus cartas, en orden.
export async function getSet(id, lang) {
  const L = cardLang(lang);
  const key = `tcgdex:set:${L}:${id}`;
  const hit = cached(key);
  if (hit) return hit;
  let d = await get(`/${L}/sets/${enc(id)}`);
  if (!d) return null;
  let enImgs = new Map();
  if (WESTERN.has(L) && L !== 'en' && (!d.logo || d.cards?.some((c) => !c.image))) {
    const en = await get(`/en/sets/${enc(id)}`).catch(() => null);
    enImgs = new Map((en?.cards || []).map((c) => [c.id, c.image]));
    if (!d.logo && en?.logo) d = { ...d, logo: en.logo };
  }
  const official = d.cardCount?.official ?? null;
  const v = {
    id: d.id, name: d.name, logo: logoUrl(d.logo), serie: d.serie?.name ?? '', releaseDate: d.releaseDate ?? null,
    official, total: d.cardCount?.total ?? d.cards?.length ?? 0,
    cards: (d.cards || []).map((c) => {
      const image = c.image || enImgs.get(c.id);
      return { id: c.id, name: c.name, localId: c.localId, num: fmtNum(c.localId, official), src: img(image, 'low'), setId: d.id };
    }),
  };
  store(key, v);
  return v;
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
  return {
    id: d.id,
    name: d.name,
    num: fmtNum(d.localId, d.set?.cardCount?.official),
    rarity: d.rarity || d.category || '',
    set: d.set?.name || '',
    setId: d.set?.id || null,
    raw: price(d.pricing),
    p9: null, p10: null, grade: null,
    src: img(d.image) || null,
    tcg: true,
  };
}

export async function getCard(id, lang) {
  const L = cardLang(lang);
  const key = `tcgdex:card:${L}:${id}`;
  const hit = cached(key);
  if (hit) return hit;
  let d = await get(`/${L}/cards/${enc(id)}`);
  if (WESTERN.has(L) && L !== 'en' && (!d || !d.image || !d.pricing)) {
    const en = await get(`/en/cards/${enc(id)}`).catch(() => null);
    d = d ? { ...d, image: d.image || en?.image, pricing: d.pricing || en?.pricing } : en;
  }
  if (!d) return null;
  const c = toCard(d);
  store(key, c);
  return c;
}
