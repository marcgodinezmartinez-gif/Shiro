// Rellena la tabla card_vectors con la huella visual de cada carta del catálogo de TCGdex.
// Lo ejecuta GitHub Actions (.github/workflows/visual-index.yml). Es incremental: cada vez sigue
// por donde lo dejó, hasta MAX cartas nuevas por ejecución.
// Necesita SUPABASE_URL y SUPABASE_SECRET_KEY (secreto de GitHub, nunca en la web).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-wasm';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';
import { loadEmbedder, embedPixels } from '../src/lib/embed.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SUPA = (process.env.SUPABASE_URL || 'https://ommuqnczpgaaoxphrufu.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SECRET_KEY;
const LANGS = (process.env.LANGS || 'en,ja').split(',').map((s) => s.trim()).filter(Boolean);
const MAX = Number(process.env.MAX || 15000);
const CONCURRENCY = Number(process.env.CONCURRENCY || 8);
if (!KEY) { console.error('Falta SUPABASE_SECRET_KEY'); process.exit(1); }
const H = { apikey: KEY, ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}), 'Content-Type': 'application/json' };

const isPocket = (id) => /^(A|B)\d+[a-z]?$/i.test(id) || /^P-(A|B)$/i.test(id);
async function getJson(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.status === 404) return null; if (r.ok) return await r.json(); } catch {}
    await new Promise((res) => setTimeout(res, 800 * (i + 1)));
  }
  return null;
}
async function existing() {
  const have = new Set();
  for (let off = 0; ; off += 1000) {
    const r = await fetch(`${SUPA}/rest/v1/card_vectors?select=card_id,lang&order=card_id&offset=${off}&limit=1000`, { headers: H });
    if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
    const rows = await r.json();
    rows.forEach((x) => have.add(`${x.card_id}|${x.lang}`));
    if (rows.length < 1000) return have;
  }
}
async function save(rows) {
  const r = await fetch(`${SUPA}/rest/v1/card_vectors?on_conflict=card_id,lang`, {
    method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows),
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
}

// Modelo desde los archivos de la web (los mismos que usa el escáner)
setWasmPaths(path.join(ROOT, 'node_modules/@tensorflow/tfjs-backend-wasm/dist/') + '/');
await tf.setBackend('wasm'); await tf.ready();
const dir = path.join(ROOT, 'public/model');
const j = JSON.parse(fs.readFileSync(path.join(dir, 'model.json')));
const w = fs.readFileSync(path.join(dir, 'weights.bin'));
await loadEmbedder(tf, { load: async () => ({ modelTopology: j.modelTopology, weightSpecs: j.weightsManifest[0].weights, weightData: w.buffer.slice(w.byteOffset, w.byteOffset + w.byteLength) }) });

const have = await existing();
console.log(`Ya en el índice: ${have.size}`);
let done = 0, failed = 0;
const pending = [];
for (const lang of LANGS) {
  const sets = (await getJson(`https://api.tcgdex.net/v2/${lang}/sets`)) ?? [];
  for (const s of sets.filter((x) => !isPocket(x.id)).reverse()) { // primero los sets más recientes
    if (pending.length >= MAX) break;
    const full = await getJson(`https://api.tcgdex.net/v2/${lang}/sets/${s.id}`);
    for (const c of full?.cards ?? []) {
      if (!c.image || have.has(`${c.id}|${lang}`)) continue;
      pending.push({ c, lang, set: full });
      if (pending.length >= MAX) break;
    }
  }
}
console.log(`Cartas nuevas a procesar: ${pending.length}`);

let batch = [];
async function work(item) {
  const { c, lang, set } = item;
  try {
    const r = await fetch(`${c.image}/low.webp`);
    if (!r.ok) throw new Error(String(r.status));
    const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const t = tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3]);
    const emb = embedPixels(tf, t); t.dispose();
    batch.push({ card_id: c.id, lang, set_id: set.id, local_id: String(c.localId), set_total: set.cardCount?.official ?? null, name: c.name, image: c.image, emb: `[${emb.map((v) => v.toFixed(5)).join(',')}]` });
    done++;
  } catch { failed++; }
  if (batch.length >= 100) { const b = batch; batch = []; await save(b); console.log(`Guardadas ${done} (fallos ${failed})`); }
}
for (let i = 0; i < pending.length; i += CONCURRENCY) await Promise.all(pending.slice(i, i + CONCURRENCY).map(work));
if (batch.length) await save(batch);
console.log(`Listo: ${done} nuevas, ${failed} fallos. Total en el índice: ${have.size + done}`);
