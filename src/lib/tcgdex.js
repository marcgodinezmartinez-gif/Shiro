// Catálogo de cartas: API pública de TCGdex (https://tcgdex.dev). Sin clave.
const API = 'https://api.tcgdex.net/v2';
const CACHE_DAYS = 3;

// Idiomas de carta. Los occidentales comparten ids de carta; el japonés tiene sets propios.
export const CARD_LANGS = [
  ['es', 'Español', 'ES'], ['en', 'English', 'EN'], ['ja', '日本語', 'JP'],
  ['fr', 'Français', 'FR'], ['de', 'Deutsch', 'DE'], ['it', 'Italiano', 'IT'], ['pt', 'Português', 'PT'],
];
const WESTERN = new Set(['es', 'en', 'fr', 'de', 'it', 'pt']);
// Sets de Pokémon TCG Pocket (juego de móvil): no son cartas físicas
export const isPocket = (id) => /^(A|B)\d+[a-z]?$/i.test(id) || /^P-[AB]$/i.test(id);
const pocketCard = (cardId) => isPocket(String(cardId).split('-').slice(0, -1).join('-'));
export const langTag = (l) => CARD_LANGS.find((x) => x[0] === l)?.[2] ?? String(l).toUpperCase();
// Nombre del idioma en el idioma de la web (los chips muestran el nombre nativo)
const LANG_NAMES = {
  es: { es: 'español', en: 'inglés', ja: 'japonés', fr: 'francés', de: 'alemán', it: 'italiano', pt: 'portugués' },
  en: { es: 'Spanish', en: 'English', ja: 'Japanese', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese' },
};
export const langName = (l) => {
  const ui = (typeof localStorage !== 'undefined' && localStorage.getItem('lang')) || (typeof navigator !== 'undefined' && navigator.language?.startsWith('es') ? 'es' : 'en');
  const n = LANG_NAMES[ui === 'en' ? 'en' : 'es'][l] ?? l;
  return n.charAt(0).toUpperCase() + n.slice(1);
};
export const cardLang = (l) => (CARD_LANGS.some((x) => x[0] === l) ? l : 'en');
export const img = (base, q = 'high') => (base ? `${base}/${q}.webp` : null);
export const logoUrl = (base) => (base ? `${base}.webp` : null);
// <img onError>: si el logo en un idioma no existe, prueba el inglés; si tampoco, lo oculta
export const logoFallback = (e) => {
  const el = e.currentTarget;
  const en = el.src.replace(/assets\.tcgdex\.net\/(es|fr|de|it|pt)\//, 'assets.tcgdex.net/en/');
  if (en !== el.src) el.src = en; else el.style.visibility = 'hidden';
};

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
    .filter((c) => c.image && !pocketCard(c.id))
    .map((c) => ({ id: c.id, name: c.name, localId: c.localId, src: img(c.image, 'low') }));
}

// Lista de sets de un idioma, del más reciente al más antiguo.
export async function getSets(lang) {
  const L = cardLang(lang);
  const key = `tcgdex:sets2:${L}`;
  const hit = cached(key);
  if (hit) return hit;
  const list = (await get(`/${L}/sets`)) || [];
  // Logos que faltan en un idioma: se toman del inglés
  if (WESTERN.has(L) && L !== 'en' && list.some((x) => !x.logo)) {
    const en = (await get('/en/sets').catch(() => [])) || [];
    const logos = new Map(en.map((x) => [x.id, x.logo]));
    list.forEach((x) => { if (!x.logo) x.logo = logos.get(x.id); });
  }
  const v = [...list].reverse().filter((s) => !isPocket(s.id)).map((s) => ({ id: s.id, name: s.name, logo: logoUrl(s.logo), total: s.cardCount?.total ?? null, official: s.cardCount?.official ?? null }));
  store(key, v);
  return v;
}

const fmtNum = (localId, total) => (total && /^\d+$/.test(localId) ? `${String(localId).padStart(String(total).length, '0')}/${total}` : localId);

// Un set con todas sus cartas, en orden.
export async function getSet(id, lang) {
  const L = cardLang(lang);
  const key = `tcgdex:set2:${L}:${id}`;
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
const num = (v) => (typeof v === 'number' && v > 0 ? Math.round(v * 100) / 100 : null);
const price = (p) => {
  const cm = p?.cardmarket;
  if (!cm) return null;
  return num(cm.trend) ?? num(cm.avg) ?? num(cm['trend-holo']) ?? num(cm['avg-holo']) ?? num(cm.avg30);
};
const priceHolo = (p) => num(p?.cardmarket?.['trend-holo']) ?? num(p?.cardmarket?.['avg-holo']);

export const VARIANTS = [
  ['normal', 'Normal', 'Normal'], ['reverse', 'Reverse holo', 'Reverse holo'], ['holo', 'Holo', 'Holo'],
  ['firstEdition', '1ª edición', '1st edition'], ['wPromo', 'Promo W', 'W promo'],
];

// Convierte la ficha completa de TCGdex al formato de carta de la app.
export function toCard(d) {
  const variants = Object.entries(d.variants || {}).filter(([, v]) => v).map(([k]) => k).filter((k) => VARIANTS.some((x) => x[0] === k));
  return {
    id: d.id,
    name: d.name,
    num: fmtNum(d.localId, d.set?.cardCount?.official),
    rarity: d.rarity || d.category || '',
    set: d.set?.name || '',
    setId: d.set?.id || null,
    raw: price(d.pricing),
    rawHolo: priceHolo(d.pricing),
    usd: num(d.pricing?.tcgplayer?.normal?.marketPrice) ?? num(d.pricing?.tcgplayer?.holofoil?.marketPrice) ?? num(d.pricing?.tcgplayer?.['reverse-holofoil']?.marketPrice),
    p9: null, p10: null, grade: null,
    src: img(d.image) || null,
    variants: variants.length ? variants : ['normal'],
    dexId: d.dexId || [],
    illustrator: d.illustrator || '',
    types: d.types || [],
    category: d.category || '',
    tcg: true,
  };
}

// Precio de una copia según su variante (reverse holo tiene su propio precio en Cardmarket)
export const variantPrice = (c, variant) => (variant === 'reverse' ? c.rawHolo ?? c.raw : c.raw);

export async function getCard(id, lang) {
  const L = cardLang(lang);
  const key = `tcgdex:card2:${L}:${id}`;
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

// Búsqueda con filtros: { name, dexId, rarity, types, illustrator }. Página de 60.
export async function queryCards(f, lang, page = 1, signal) {
  const L = cardLang(lang);
  const p = new URLSearchParams();
  if (f.name) p.set('name', f.name);
  if (f.dexId) p.set('dexId', `eq:${f.dexId}`);
  if (f.rarity) p.set('rarity', `eq:${f.rarity}`);
  if (f.types) p.set('types', f.types);
  if (f.illustrator) p.set('illustrator', f.illustrator);
  p.set('pagination:page', String(page));
  p.set('pagination:itemsPerPage', '60');
  const list = (await get(`/${L}/cards?${p.toString()}`, signal)) || [];
  let enImg = new Map();
  if (WESTERN.has(L) && L !== 'en' && list.some((c) => !c.image)) {
    const en = (await get(`/en/cards?${p.toString()}`, signal).catch(() => [])) || [];
    enImg = new Map(en.map((c) => [c.id, c.image]));
  }
  return list.filter((c) => !pocketCard(c.id)).map((c) => ({ id: c.id, name: c.name, localId: c.localId, src: img(c.image || enImg.get(c.id), 'low') })).filter((c) => c.src);
}

async function listOf(kind, lang) {
  const L = cardLang(lang);
  const key = `tcgdex:${kind}:${L}`;
  const hit = cached(key);
  if (hit) return hit;
  const v = ((await get(`/${L}/${kind}`)) || []).filter((x) => typeof x === 'string' && x.trim());
  store(key, v);
  return v;
}
export const getRarities = (lang) => listOf('rarities', lang);
export const getTypes = (lang) => listOf('types', lang);

// Rareza de cada carta de un set (para el simulador de sobres). En los idiomas occidentales las cartas
// comparten id, así que se usa el inglés (las rarezas vienen con el mismo nombre en todos los sets).
export async function getSetRarities(setId, lang, onProgress) {
  const L = cardLang(lang) === 'ja' ? 'ja' : 'en';
  const key = `tcgdex:rar2:${L}:${setId}`;
  const hit = cached(key);
  if (hit) return new Map(hit);
  // si el set no está en inglés (o en japonés) en TCGdex, se usa el del idioma pedido
  let src = L;
  let set = await get(`/${L}/sets/${enc(setId)}`).catch(() => null);
  if (!set?.cards?.length) { src = cardLang(lang); set = await get(`/${src}/sets/${enc(setId)}`).catch(() => null); }
  const ids = (set?.cards ?? []).map((c) => c.id).filter(Boolean);
  const out = [];
  let done = 0;
  for (let i = 0; i < ids.length; i += 12) {
    const part = await Promise.all(ids.slice(i, i + 12).map((id) => get(`/${src}/cards/${enc(id)}`).catch(() => null)));
    part.forEach((d, j) => out.push([ids[i + j], { rarity: d?.rarity ?? null, image: d?.image ?? null, name: d?.name ?? null }]));
    done += part.length; onProgress?.(done / ids.length);
  }
  store(key, out);
  return new Map(out);
}
