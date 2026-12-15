// Huella visual de una carta: la usan igual la web (al escanear) y el indexador (para el catálogo).
// MobileNetV2 (pesos de nsfwjs, MIT) recortado a sus capas de rasgos, proyectado a 512 dimensiones.
export const DIM = 512;
const FULL = 1856; // 1280 (final) + 576 (bloque 13)

// Matriz de proyección fija: la misma en todas partes (generador con semilla, operaciones enteras exactas)
let P = null;
function projection(tf) {
  if (P) return P;
  let a = 0x5f3759df;
  const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const m = new Float32Array(FULL * DIM);
  for (let i = 0; i < m.length; i++) m[i] = Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  P = tf.keep(tf.tensor2d(m, [FULL, DIM])); // se conserva entre llamadas
  return P;
}

let model = null;
export async function loadEmbedder(tf, url) {
  if (!model) model = await tf.loadLayersModel(url);
  return model;
}

// pixels: tensor [alto, ancho, 3] (0-255) con la carta entera, de canto a canto
export function embedPixels(tf, pixels) {
  return tf.tidy(() => {
    const x = tf.image.resizeBilinear(pixels.toFloat(), [224, 224]).div(255).expandDims(0);
    const [a, b] = model.predict(x);
    const bb = b.mean([1, 2]);
    const v = tf.concat([a.div(a.norm()), bb.div(bb.norm())], 1);
    const p = tf.matMul(v.div(v.norm()), projection(tf));
    return Array.from(p.div(p.norm()).dataSync());
  });
}

export const cosine = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
