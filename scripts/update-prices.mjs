// Guarda el precio del día de cada carta en Supabase (tabla card_prices).
// Lo ejecuta GitHub Actions una vez al día (.github/workflows/prices.yml).
// Necesita las variables SUPABASE_URL y SUPABASE_SECRET_KEY (la clave secreta / service_role,
// guardada como secreto de GitHub: nunca en la web ni en el repositorio).

const API = 'https://api.tcgdex.net/v2/en';
const SUPA = (process.env.SUPABASE_URL || 'https://ommuqnczpgaaoxphrufu.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SECRET_KEY;
const SERIES = (process.env.SERIES || 'me,sv,swsh').split(',').map((s) => s.trim()).filter(Boolean);
const CONCURRENCY = Number(process.env.CONCURRENCY || 8);
const DAY = new Date().toISOString().slice(0, 10);

if (!KEY) { console.error('Falta SUPABASE_SECRET_KEY'); process.exit(1); }

const supaHeaders = {
  apikey: KEY,
  ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}),
  'Content-Type': 'application/json',
};

async function getJson(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.status === 404) return null;
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((res) => setTimeout(res, 800 * (i + 1)));
  }
  return null;
}

const num = (v) => (typeof v === 'number' && v > 0 ? Math.round(v * 100) / 100 : null);

async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

async function main() {
  // 1) Cartas de las series recientes
  const setIds = new Set();
  for (const s of SERIES) {
    const serie = await getJson(`${API}/series/${s}`);
    (serie?.sets || []).forEach((x) => setIds.add(x.id));
  }
  const ids = new Set();
  for (const id of setIds) {
    const set = await getJson(`${API}/sets/${encodeURIComponent(id)}`);
    (set?.cards || []).forEach((c) => ids.add(c.id));
  }
  // 2) Más las cartas que alguien tiene en su colección, sean del set que sean
  const r = await fetch(`${SUPA}/rest/v1/rpc/tracked_card_ids`, { method: 'POST', headers: supaHeaders, body: '{}' });
  if (r.ok) (await r.json()).forEach((x) => ids.add(typeof x === 'string' ? x : x.tracked_card_ids));
  else console.warn('No se pudieron leer las cartas de las colecciones:', r.status, await r.text());

  console.log(`${setIds.size} sets, ${ids.size} cartas. Día ${DAY}.`);

  // 3) Precio de cada carta
  const list = [...ids];
  let done = 0;
  const rows = (await pool(list, CONCURRENCY, async (id) => {
    const d = await getJson(`${API}/cards/${encodeURIComponent(id)}`);
    if (++done % 500 === 0) console.log(`  ${done}/${list.length}`);
    const cm = d?.pricing?.cardmarket;
    const tp = d?.pricing?.tcgplayer;
    if (!d || (!cm && !tp)) return null;
    const row = {
      card_id: d.id,
      set_id: d.set?.id || id.split('-').slice(0, -1).join('-'),
      day: DAY,
      cm_trend: num(cm?.trend) ?? num(cm?.avg),
      cm_trend_holo: num(cm?.['trend-holo']) ?? num(cm?.['avg-holo']),
      cm_avg30: num(cm?.avg30),
      cm_low: num(cm?.low),
      tcp_market: num(tp?.normal?.marketPrice) ?? num(tp?.holofoil?.marketPrice) ?? num(tp?.['reverse-holofoil']?.marketPrice),
    };
    return row.cm_trend || row.cm_trend_holo || row.tcp_market ? row : null;
  })).filter(Boolean);

  // 4) Guardar en lotes
  for (let i = 0; i < rows.length; i += 500) {
    const res = await fetch(`${SUPA}/rest/v1/card_prices?on_conflict=card_id,day`, {
      method: 'POST',
      headers: { ...supaHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows.slice(i, i + 500)),
    });
    if (!res.ok) { console.error('Error al guardar:', res.status, await res.text()); process.exit(1); }
  }
  console.log(`Guardados ${rows.length} precios.`);

  // 5) Avisos de bajada de precio para las listas de deseos
  const al = await fetch(`${SUPA}/rest/v1/rpc/generate_price_alerts`, { method: 'POST', headers: supaHeaders, body: '{}' });
  if (al.ok) console.log(`Avisos de precio creados: ${await al.text()}`);
  else console.warn('No se pudieron crear los avisos de precio:', al.status, await al.text());
}

main().catch((e) => { console.error(e); process.exit(1); });
