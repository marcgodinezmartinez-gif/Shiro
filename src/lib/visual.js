// Búsqueda por imagen: huella de la foto (en el propio móvil) y cartas más parecidas del catálogo (Supabase).
import { supabase } from './supabase.js';
import { loadEmbedder, embedPixels, cosine } from './embed.js';

let ready = null;
async function engine() {
  if (!ready) ready = (async () => {
    const tf = await import('@tensorflow/tfjs');
    const wasm = await import('@tensorflow/tfjs-backend-wasm');
    wasm.setWasmPaths('/tfjs/');
    // wasm: mismo resultado que al crear el índice (la gráfica del móvil redondea distinto)
    try { await tf.setBackend('wasm'); } catch { await tf.setBackend('cpu'); }
    await tf.ready();
    await loadEmbedder(tf, '/model/model.json');
    return tf;
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
// Empieza a cargar el modelo en segundo plano (al abrir el escáner)
export const warmVisual = () => { engine().catch(() => {}); };

// source: canvas o imagen con la carta entera
export async function embed(source) {
  const tf = await engine();
  const t = tf.browser.fromPixels(source);
  try { return embedPixels(tf, t); } finally { t.dispose(); }
}

export async function matchCatalog(vec, k = 30) {
  const { data, error } = await supabase.rpc('match_cards', { q: `[${vec.map((v) => v.toFixed(5)).join(',')}]`, k });
  if (error) throw error;
  return data ?? [];
}

// Huellas de las cartas de ejemplo (fotos propias), calculadas una vez
const localCache = new Map();
export async function matchLocal(vec, localCards, load) {
  const out = [];
  for (const c of localCards) {
    if (!localCache.has(c.id)) { try { localCache.set(c.id, await embed(await load(c.src))); } catch { localCache.set(c.id, null); } }
    const e = localCache.get(c.id);
    if (e) out.push({ ...c, similarity: cosine(vec, e) });
  }
  return out.sort((a, b) => b.similarity - a.similarity);
}
