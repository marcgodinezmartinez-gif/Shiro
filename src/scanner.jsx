// Escáner: lee con OCR (en el propio móvil) el número de la esquina y el nombre,
// busca qué sets tienen ese tamaño y propone las cartas que encajan.
import React, { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Drawer } from '@base-ui/react/drawer';
import { Progress } from '@base-ui/react/progress';
import { Button, HoloCard } from './ui.jsx';
import { T, L } from './i18n.js';
import { getSet, getSets, searchCards, langTag } from './lib/tcgdex.js';
import { GradeTool, measureBorders, centeringFrom } from './grading.jsx';
import { embed, matchCatalog, matchLocal, warmVisual } from './lib/visual.js';

const MONTH = () => new Date().toISOString().slice(0, 7);
// Sin límite de escaneos (antes 10 al mes en el plan gratis). Pon un número para volver a limitarlos.
export const FREE_SCANS = Infinity;
export function scansUsed() {
  try { const v = JSON.parse(localStorage.getItem('scans') || 'null'); return v?.m === MONTH() ? v.n : 0; } catch { return 0; }
}
function markScan() {
  try { localStorage.setItem('scans', JSON.stringify({ m: MONTH(), n: scansUsed() + 1 })); } catch {}
}

// Recorta una franja de la foto, la amplía y la deja en texto oscuro sobre fondo claro (lo que mejor lee el OCR).
// El número de las cartas modernas es blanco sobre fondo oscuro: si la franja es oscura, se invierte.
function strip(img, y0, y1, x0 = 0, x1 = 1, height = 110, mode = 'auto') {
  const W = img.naturalWidth ?? img.width, H = img.naturalHeight ?? img.height;
  const sw = W * (x1 - x0), sh = H * (y1 - y0);
  const scale = Math.min(8, height / sh);
  const c = document.createElement('canvas');
  c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.filter = 'grayscale(1) contrast(1.5)';
  g.drawImage(img, W * x0, H * y0, sw, sh, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  let sum = 0; for (let i = 0; i < px.length; i += 4) sum += px[i];
  const mean = sum / (px.length / 4);
  const inv = mean < 128;
  for (let i = 0; i < px.length; i += 4) {
    let v;
    if (mode === 'bright') v = px[i] > 200 ? 0 : 255;      // texto blanco (relleno) → negro
    else if (mode === 'dark') v = px[i] < 95 ? 0 : 255;    // texto oscuro → negro
    else if (mode === 'gray') v = px[i];
    else v = inv ? 255 - px[i] : px[i];
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  g.putImageData(d, 0, 0);
  // margen blanco alrededor: el OCR lee peor el texto pegado al borde
  const out = document.createElement('canvas');
  out.width = c.width + 40; out.height = c.height + 40;
  const o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height); o.drawImage(c, 20, 20);
  return out;
}

// Busca la carta dentro de una foto con margen (mesa, fondo): bordes rectos con proporción de carta (63×88).
// Devuelve la caja en proporción de la foto, o null si la carta ya llena la imagen o no se ve clara.
function detectCard(img) {
  const W0 = img.naturalWidth ?? img.width, H0 = img.naturalHeight ?? img.height;
  const w = 240, h = Math.round((H0 / W0) * w);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.filter = 'grayscale(1)'; g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const a = new Float32Array(w * h); for (let i = 0; i < w * h; i++) a[i] = d[i * 4];
  // gradientes y sumas acumuladas por columna (gx) y por fila (gy) para medias rápidas
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x < w - 1) gx[y * w + x] = Math.abs(a[y * w + x + 1] - a[y * w + x]);
    if (y < h - 1) gy[y * w + x] = Math.abs(a[(y + 1) * w + x] - a[y * w + x]);
  }
  const colCum = new Float32Array((h + 1) * w); // colCum[y*w+x] = suma gx de la columna x hasta la fila y
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) colCum[(y + 1) * w + x] = colCum[y * w + x] + gx[y * w + x];
  const colMean = (x, y0, y1) => (colCum[y1 * w + x] - colCum[y0 * w + x]) / Math.max(1, y1 - y0);
  const rowMean = (y, x0, x1) => { let t = 0; for (let x = x0; x < x1; x++) t += gy[y * w + x]; return t / Math.max(1, x1 - x0); };
  const cm = new Float32Array(w); for (let x = 0; x < w; x++) cm[x] = colMean(x, Math.round(h * 0.2), Math.round(h * 0.8));
  const tops = (lo, hi) => { const v = Array.from(cm); const out = []; for (let k = 0; k < 6; k++) { let bi = lo; for (let i = lo; i < hi; i++) if (v[i] > v[bi]) bi = i; out.push(bi); for (let j = Math.max(0, bi - 4); j <= bi + 4; j++) v[j] = -1; } return out; };
  let best = null;
  for (const L of tops(0, Math.round(w * 0.5))) for (const R of tops(Math.round(w * 0.5), w - 1)) {
    if (R - L < w * 0.35) continue;
    const hh = Math.round(((R - L) * 88) / 63);
    if (hh >= h + 4) continue;
    const rows = new Float32Array(h); for (let y = 0; y < h - 1; y++) rows[y] = rowMean(y, L, R);
    const pk = (y) => Math.max(rows[Math.max(0, y - 1)], rows[y], rows[Math.min(h - 2, y + 1)]);
    for (let T = 0; T < Math.max(1, h - hh); T++) {
      const B = Math.min(h - 2, T + hh);
      const side = (x) => Math.max(colMean(Math.max(0, x - 1), T, B), colMean(x, T, B), colMean(Math.min(w - 2, x + 1), T, B));
      const e = (pk(T) + pk(B) + side(L) * 3 + side(R) * 3) * (1 + (2 * (R - L)) / w);
      if (!best || e > best.e) best = { e, x0: L / w, x1: R / w, y0: T / h, y1: B / h };
    }
  }
  if (!best) return null;
  const area = (best.x1 - best.x0) * (best.y1 - best.y0);
  if (area > 0.85) return null; // la carta ya llena la foto
  const m = 0.012;
  return { x0: Math.max(0, best.x0 - m), x1: Math.min(1, best.x1 + m), y0: Math.max(0, best.y0 - m), y1: Math.min(1, best.y1 + m) };
}
function cropTo(img, b) {
  const W = img.naturalWidth ?? img.width, H = img.naturalHeight ?? img.height;
  const c = document.createElement('canvas');
  c.width = Math.round(W * (b.x1 - b.x0)); c.height = Math.round(H * (b.y1 - b.y0));
  c.getContext('2d').drawImage(img, W * b.x0, H * b.y0, c.width, c.height, 0, 0, c.width, c.height);
  return c;
}

// Huella de la imagen (dHash 9x8 de la zona de la ilustración) para comparar la foto con las candidatas
function dhash(src, x0 = 0.08, y0 = 0.1, x1 = 0.92, y1 = 0.52) {
  const w = src.naturalWidth ?? src.width, h = src.naturalHeight ?? src.height;
  const c = document.createElement('canvas'); c.width = 9; c.height = 8;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.filter = 'grayscale(1)';
  g.drawImage(src, w * x0, h * y0, w * (x1 - x0), h * (y1 - y0), 0, 0, 9, 8);
  const d = g.getImageData(0, 0, 9, 8).data; // falla si la imagen no permite leerla (CORS)
  const bits = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(d[(y * 9 + x) * 4] > d[(y * 9 + x + 1) * 4] ? 1 : 0);
  return bits;
}
const hashSim = (a, b) => (a && b ? a.filter((v, i) => v === b[i]).length / a.length : null);
const loadImg = (url) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = url; });

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
// Parecido entre el nombre leído y el de la carta (0 a 1)
function similarity(read, name) {
  const a = norm(read), b = norm(name);
  if (!a || !b) return 0;
  if (a.includes(b)) return 1;
  const words = b.split(' ').filter((w) => w.length > 1);
  const hits = words.filter((w) => a.includes(w)).length;
  return words.length ? hits / words.length : 0;
}

// Saca "número/total" del texto leído, tolerando errores típicos del OCR
function allNumbers(text) {
  const t = text.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/\s+/g, ' ');
  const out = [...t.matchAll(/(\d{1,3})\s*\/\s*(\d{2,3})/g)]
    .map(([, n, total]) => ({ n: parseInt(n, 10), total: parseInt(total, 10), long: n.length === 3 && total.length === 3 }));
  // La barra a veces sale como 7, 1, 2 o 4: «11227103» → 122/103 (cuenta menos en la votación)
  if (!out.length) {
    for (const tok of t.match(/\d{6,8}/g) ?? []) {
      const m = tok.match(/(\d{3})[1247](\d{3})$/);
      if (m) out.push({ n: parseInt(m[1], 10), total: parseInt(m[2], 10), long: true, weak: true });
    }
  }
  // sets pequeños (McDonald's, promos de 15 cartas…): solo números dentro del total
  return out.filter((x) => x.n > 0 && (x.total >= 20 ? x.n <= x.total + 150 : x.total >= 5 && x.n <= x.total));
}
function parseNumber(text) {
  const t = text.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/\s+/g, ' ');
  const all = [...t.matchAll(/(\d{1,3})\s*\/\s*(\d{2,3})/g)]
    .map(([, n, total]) => ({ n: parseInt(n, 10), total: parseInt(total, 10), long: n.length === 3 && total.length === 3 }))
    .filter((x) => x.n > 0 && (x.total >= 20 ? x.n <= x.total + 150 : x.total >= 5 && x.n <= x.total));
  // el número de la carta va primero; preferimos el formato 001/165 a subnumeraciones como 17/30
  return all.find((x) => x.long) ?? all[0] ?? null;
}
// Totales que el OCR suele confundir (3↔5↔8, 0↔8, 1↔7): probamos todos
const CONFUSE = { 0: '068', 1: '17', 2: '27', 3: '358', 4: '49', 5: '3568', 6: '0568', 7: '127', 8: '03568', 9: '489' };
function totalVariants(total) {
  const ds = String(total).split('');
  let out = [''];
  ds.forEach((d) => { out = out.flatMap((p) => (CONFUSE[d] ?? d).split('').map((x) => p + x)); });
  return new Set(out.map(Number));
}

// Idioma de una carta occidental por la etiqueta de los PS: HP (inglés), PS (español, italiano, portugués), PV (francés), KP (alemán)
async function westernLang(worker, img, prefer) {
  await worker.setParameters({ tessedit_char_whitelist: 'HPSVK', tessedit_pageseg_mode: '11' });
  let t = '';
  for (const mode of ['dark', 'gray']) t += ' ' + (await worker.recognize(strip(img, 0.02, 0.1, 0.5, 0.86, 90, mode))).data.text;
  t = t.toUpperCase();
  if (/\bKP\b|KP/.test(t)) return 'de';
  if (/PV/.test(t)) return 'fr';
  if (/PS/.test(t)) return ['es', 'it', 'pt'].includes(prefer) ? prefer : 'es';
  return 'en';
}
// Seguridad (0-100) según lo parecida que es la mejor y lo lejos que queda la siguiente carta distinta
const visualConf = (s1, s2) => Math.round(100 * (Math.min(1, Math.max(0, (s1 - 0.82) / 0.12)) * 0.55 + Math.min(1, Math.max(0, (s1 - s2) / 0.08)) * 0.45));

export function Scanner({ lang, pro, localCards = [], onPick, onAddAll, onSearch, onClose }) {
  const cl = lang === 'en' ? 'en' : 'es'; // solo para desempatar: el idioma real sale de la carta que encaja
  const [step, setStep] = useState('pick'); // pick | reading | results | fail | limit
  const [photo, setPhoto] = useState(null);
  const [progress, setProgress] = useState(0);
  const [read, setRead] = useState({ name: '', num: null });
  const [cands, setCands] = useState([]);
  const [tray, setTray] = useState([]); // cartas escaneadas en esta sesión
  const [cam, setCam] = useState('idle'); // idle | on | off | denied | none
  const [stream, setStream] = useState(null);
  const [torch, setTorch] = useState(null); // null = el móvil no tiene linterna controlable
  const [saving, setSaving] = useState(false);
  const [gradeIdx, setGradeIdx] = useState(null);
  const fileRef = useRef(null);
  const galleryRef = useRef(null);
  const videoRef = useRef(null);
  const workerRef = useRef(null);
  const shotRef = useRef(null);
  const left = pro ? Infinity : Math.max(0, FREE_SCANS - scansUsed());

  const stopCam = () => { setStream((st) => { st?.getTracks().forEach((t) => t.stop()); return null; }); };
  const startCam = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setCam('none'); return; }
    try {
      // la mayor resolución que dé el móvil (si no llega a 4K, usa la máxima que tenga)
      const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
      const track = st.getVideoTracks()[0];
      const caps = track.getCapabilities?.() ?? {};
      const adv = [];
      if (caps.focusMode?.includes('continuous')) adv.push({ focusMode: 'continuous' });
      if (adv.length) track.applyConstraints({ advanced: adv }).catch(() => {});
      setTorch(caps.torch ? false : null);
      setStream(st);
      setCam('on');
    } catch (e) { setCam(e?.name === 'NotFoundError' ? 'none' : 'denied'); }
  };
  const toggleTorch = () => {
    const track = stream?.getVideoTracks()[0];
    if (!track) return;
    const next = !torch;
    track.applyConstraints({ advanced: [{ torch: next }] }).then(() => setTorch(next)).catch(() => setTorch(null));
  };
  // Conecta la cámara al vídeo cada vez que el vídeo vuelve a estar en pantalla (evita la pantalla negra)
  useEffect(() => {
    const v = videoRef.current;
    if (step === 'pick' && v && stream && v.srcObject !== stream) { v.srcObject = stream; v.play().catch(() => {}); }
  }, [step, stream, cam, gradeIdx]);
  // Al cerrar el escáner se apaga la cámara
  useEffect(() => () => { setStream((st) => { st?.getTracks().forEach((t) => t.stop()); return null; }); workerRef.current?.then((w) => w.terminate()).catch(() => {}); }, []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  useEffect(() => { warmVisual(); }, []);
  const getWorker = async () => {
    const langs = ['eng'];
    if (workerRef.current && workerRef.current.langs === langs.join()) return workerRef.current;
    workerRef.current?.then((w) => w.terminate()).catch(() => {});
    const { createWorker } = await import('tesseract.js');
    const p = createWorker(langs, 1, { workerPath: '/tess/worker.min.js', corePath: '/tess/core', langPath: '/tess/lang', logger: (m) => { if (m.status === 'recognizing text') setProgress((v) => Math.max(v, 20 + Math.round(m.progress * 60))); } });
    p.langs = langs.join();
    workerRef.current = p;
    return p;
  };

  // Foto del vídeo: exactamente lo que se ve dentro del marco, a la resolución real de la cámara
  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const vw = v.videoWidth, vh = v.videoHeight, bw = v.clientWidth, bh = v.clientHeight;
    const scale = Math.max(bw / vw, bh / vh); // object-fit: cover
    const sx = (vw - bw / scale) / 2, sy = (vh - bh / scale) / 2;
    // marco: 76 % del alto, centrado en horizontal y al 44 % en vertical (ver .live-guide), con un 3 % de margen
    const gh = bh * 0.76 * 1.03, gw = gh * 63 / 88;
    const gx = (bw - gw) / 2, gy = bh * 0.44 - gh / 2;
    const x = sx + gx / scale, y = sy + gy / scale, w = gw / scale, h = gh / scale;
    const c = document.createElement('canvas');
    c.width = Math.round(w); c.height = Math.round(h);
    c.getContext('2d').drawImage(v, Math.max(0, x), Math.max(0, y), w, h, 0, 0, c.width, c.height);
    c.toBlob((b) => b && run(b), 'image/jpeg', 0.95);
  };

  const run = async (file) => {
    if (!file) return;
    if (left <= 0) { setStep('limit'); return; }
    const url = URL.createObjectURL(file);
    setPhoto(url); setStep('reading'); setProgress(5);
    try {
      const photoImg = await loadImg(url);
      // Si la carta no llena la foto (galería), la recortamos para que las zonas del número coincidan
      let img = photoImg;
      try { const box = detectCard(photoImg); if (box) img = cropTo(photoImg, box); } catch {}
      // Foto de la carta (recortada) para la nota y una primera estimación del centrado
      try {
        const W = img.naturalWidth ?? img.width, H = img.naturalHeight ?? img.height, k = Math.min(1, 1000 / W);
        const cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const m = measureBorders(cv);
        // Solo damos nota automática si la medición es coherente; descentrados fuertes en una foto suelen ser
        // errores de medición (reflejos, marcos holográficos), así que en ese caso pedimos revisarla
        const cc = m.ok ? centeringFrom(m.lines) : null;
        // Seguridad de la nota: solo medimos el centrado (esquinas y superficie no se ven bien en una foto), así que nunca pasa del 60 %
        const gConf = cc ? Math.round(Math.max(20, 60 - Math.max(0, cc.worst - 55) * 2)) : null;
        shotRef.current = { src: cv.toDataURL('image/jpeg', 0.88), g: { lines: m.lines, auto: !!(cc && cc.worst <= 62) }, grade: cc && cc.worst <= 62 ? cc.cap : null, gradeConf: cc && cc.worst <= 62 ? gConf : null };
      } catch { shotRef.current = null; }
      const worker = await getWorker();
      setProgress((v) => Math.max(v, 15));

      let counted = false;
      // 1) Búsqueda por imagen en todo el catálogo (y en tus cartas de ejemplo)
      let visual = [];
      try {
        const vec = await embed(img);
        const [cat, loc] = await Promise.all([matchCatalog(vec, 30).catch(() => []), matchLocal(vec, localCards, loadImg)]);
        const setNames = new Map();
        for (const lg of [...new Set(cat.map((r) => r.lang))]) (await getSets(lg).catch(() => [])).forEach((x) => setNames.set(`${lg}|${x.id}`, x.name));
        visual = [
          ...cat.map((r) => ({ id: r.card_id, lang: r.lang, name: r.name, localId: r.local_id, setTotal: r.set_total, src: `${r.image}/low.webp`, setName: setNames.get(`${r.lang}|${r.set_id}`) ?? r.set_id, similarity: r.similarity })),
          ...loc.map((c) => ({ ...c, local: true, lang: c.lang ?? 'ja', localId: String(parseInt(c.num, 10)), setTotal: parseInt((c.num || '').split('/')[1], 10), setName: '30th Celebration' })),
        ].sort((a, b) => b.similarity - a.similarity);
      } catch {}
      setProgress((v) => Math.max(v, 35));
      const pickVisual = async (top, conf) => {
        // cartas occidentales comparten dibujo: el idioma lo decide la etiqueta de los PS
        const lang = top.local || top.lang === 'ja' ? top.lang : await westernLang(worker, img, cl);
        if (!counted) markScan();
        const alts = visual.filter((c, i, a) => a.findIndex((x) => x.id === c.id && x.lang === c.lang) === i).slice(0, 6)
          .map((c) => ({ ...c, conf: visualConf(c.similarity, top === c ? (visual.find((x) => x.id !== top.id)?.similarity ?? 0) : top.similarity) }));
        setRead({ name: '', num: top.localId ? { n: parseInt(top.localId, 10), total: top.setTotal } : null });
        keep({ ...top, lang, conf }, alts);
      };
      if (visual.length) {
        const top = visual[0], next = visual.find((x) => x.id !== top.id);
        const conf = visualConf(top.similarity, next?.similarity ?? 0);
        if (conf >= 70) { await pickVisual(top, conf); setProgress(100); return; }
      }

      // Varias lecturas rápidas de la zona del número (distintos recortes, contrastes y modos) y votación
      const votes = new Map();
      const vote = (text, w = 1) => {
        allNumbers(text).forEach((x) => { const k = `${x.n}/${x.total}`; votes.set(k, { ...x, v: (votes.get(k)?.v ?? 0) + w * (x.long ? 2 : 1) * (x.weak ? 0.5 : 1) }); });
      };
      const zones = [[0.928, 0.962, 0.15, 0.45], [0.918, 0.958, 0.12, 0.47], [0.936, 0.972, 0.12, 0.47]];
      const modes = ['gray', 'dark', 'bright', 'auto'];
      let step_ = 0;
      for (const psm of ['7', '11']) {
        await worker.setParameters({ tessedit_char_whitelist: '0123456789/', tessedit_pageseg_mode: psm });
        for (const [y0, y1, x0, x1] of zones) for (const mode of modes) {
          vote((await worker.recognize(strip(img, y0, y1, x0, x1, 90, mode))).data.text);
          setProgress(20 + Math.round((++step_ / 24) * 50));
        }
        if ([...votes.values()].some((x) => x.v >= 6)) break; // ya hay un claro ganador
      }
      // Cartas antiguas (número abajo a la derecha) o foto con margen: toda la mitad de abajo
      if (![...votes.values()].some((x) => x.long)) {
        await worker.setParameters({ tessedit_pageseg_mode: '11' });
        for (const mode of ['gray', 'bright', 'dark']) vote((await worker.recognize(strip(photoImg, 0.55, 1, 0, 1, 1500, mode))).data.text);
        for (const mode of ['gray', 'dark']) vote((await worker.recognize(strip(img, 0.92, 0.99, 0.5, 0.98, 90, mode))).data.text);
      }
      const ranked = [...votes.values()].sort((a, b) => b.v - a.v);
      // 2) Si la imagen dudaba, el número decide entre las candidatas visuales
      if (visual.length && ranked.length) {
        const nset = new Set(ranked.slice(0, 3).map((x) => x.n));
        const hit = visual.slice(0, 15).find((c) => nset.has(parseInt(c.localId, 10)));
        if (hit) {
          const next = visual.find((x) => x.id !== hit.id);
          await pickVisual(hit, Math.max(75, visualConf(hit.similarity, next?.similarity ?? 0)));
          setProgress(100); return;
        }
      }
      const num = ranked[0] ?? null;
      // Nombre: franja superior, texto libre
      await worker.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '6' });
      const top = await worker.recognize(strip(img, 0.025, 0.085, 0.12, 0.72, 90));
      markScan(); counted = true;
      setProgress(85);
      const name = top.data.text.split('\n').map((x) => x.trim()).filter((x) => x.length > 2).sort((a, b) => b.length - a.length)[0] ?? '';
      setRead({ name, num });
      // readNumber: si leímos el número y nada encaja, la carta no está; si no leímos nada, es la foto
      const showVisual = (readNumber = false) => {
        const list = visual.filter((c, i, a) => a.findIndex((x) => x.id === c.id && x.lang === c.lang) === i).slice(0, 6);
        const t = list[0], nx = list[1];
        const withConf = list.map((c, i) => ({ ...c, conf: visualConf(c.similarity, i === 0 ? nx?.similarity ?? 0 : t.similarity) }));
        setProgress(100);
        // Nada se parece de verdad: la carta no está en el catálogo
        if (!t || t.similarity < 0.86 || withConf[0].conf < 25) { setStep(readNumber ? 'missing' : 'fail'); return; }
        setCands(withConf); setStep('results');
      };
      if (!num && visual.length) { showVisual(); return; }
      if (!num) {
        // Sin número legible: buscamos por el nombre leído
        const q = norm(name).split(' ').filter((w) => w.length > 2).slice(0, 2).join(' ');
        const byName = q.length >= 3 ? await searchCards(q, cl).catch(() => []) : [];
        setProgress(100);
        setCands(byName.slice(0, 6).map((c) => ({ ...c, setName: c.id.split('-')[0].toUpperCase() })));
        setStep(byName.length ? 'results' : 'fail');
        return;
      }

      // Totales y números más votados (y sus confusiones típicas) → cartas candidatas en esos sets
      const topTotals = [...new Set(ranked.slice(0, 3).map((x) => x.total))];
      const want = new Set(topTotals.flatMap((t) => [...totalVariants(t)]));
      const nums = new Map();
      ranked.slice(0, 4).forEach((x, i) => { if (!nums.has(x.n)) nums.set(x.n, 1 - i * 0.2); });
      // y los números que se parecen al más votado (1↔7, 3↔8…), por si el OCR confundió un dígito
      ranked.slice(0, 2).forEach((x) => totalVariants(x.n).forEach((v) => { if (!nums.has(v)) nums.set(v, 0.3); }));
      // Busca en el idioma elegido; si no aparece, en japonés y en inglés (la carta puede ser de otro idioma)
      const findIn = async (lg) => {
        const sets = (await getSets(lg).catch(() => [])).filter((s) => want.has(s.official) || want.has(s.total)).slice(0, 20);
        return (await Promise.all(sets.map(async (s) => {
          const full = await getSet(s.id, lg).catch(() => null);
          return (full?.cards ?? []).filter((x) => nums.has(parseInt(x.localId, 10)))
            .map((c) => ({ ...c, lang: lg, setName: full.name, score: similarity(name, c.name) * 0.5 + nums.get(parseInt(c.localId, 10)) * 0.5 + (topTotals.includes(s.official) || topTotals.includes(s.total) ? 0.2 : 0) }));
        }))).flat();
      };
      // Candidatas en todos los idiomas a la vez (la misma numeración existe en sets de varios idiomas):
      // decide el parecido del dibujo, no el primer set que encaje
      const order = [...new Set([cl, 'ja', 'en', 'es', 'fr', 'de', 'it', 'pt'])];
      let found = (await Promise.all(order.map(findIn))).flat().map((c) => ({ ...c, score: c.score + (c.lang === cl ? 0.05 : 0) }));
      // Cartas de la colección de ejemplo (fotos propias, 30th Celebration japonesa)
      localCards.forEach((c) => {
        const [n, t] = (c.num || '').split('/').map((x) => parseInt(x, 10));
        if (nums.has(n) && want.has(t)) found.push({ ...c, local: true, localId: String(n), setName: '30th Celebration', lang: c.lang ?? 'ja', score: similarity(name, c.name) * 0.5 + nums.get(n) * 0.5 + (topTotals.includes(t) ? 0.2 : 0) });
      });
      found.sort((a, b) => b.score - a.score);
      found = [...found.filter((c) => c.local), ...found.filter((c) => !c.local).slice(0, 24)];
      if (found.length >= 1) {
        let mine = null; try { mine = dhash(img); } catch {}
        if (mine) {
          found = await Promise.all(found.map(async (c) => {
            try {
              const u = c.src ?? c.img;
              const ci = await loadImg(c.local ? u : `${u}${u.includes('?') ? '&' : '?'}scan=1`);
              let cc = ci; try { const bx = detectCard(ci); if (bx) cc = cropTo(ci, bx); } catch {} // fotos con margen: recortamos igual que la tuya
              return { ...c, look: Math.max(hashSim(mine, dhash(ci)), hashSim(mine, dhash(cc))) };
            } catch { return c; }
          }));
        }
      }
      const rank = (c) => c.score * 0.4 + (c.look ?? 0.5) * 0.6;
      found.sort((a, b) => rank(b) - rank(a));
      setProgress(100);
      setCands(found.slice(0, 6));
      // Seguridad de la identificación (0-100): parecido del dibujo, distancia con la segunda y fuerza de la lectura del número
      const [a1, a2] = found;
      const votesTop = ranked[0]?.v ?? 0;
      const conf = (c, next) => {
        const look = c.look ?? 0.5, gap = next ? Math.max(0, look - (next.look ?? 0.5)) : 0.3;
        return Math.round(100 * Math.min(1, Math.max(0, (look - 0.5) / 0.45 * 0.6 + Math.min(1, gap / 0.3) * 0.25 + Math.min(1, votesTop / 8) * 0.15)));
      };
      found = found.map((c, i) => ({ ...c, conf: conf(c, i === 0 ? a2 : a1) }));
      setCands(found.slice(0, 6));
      const sure = a1 && (a1.look ?? 0) >= 0.72 && (!a2 || (a1.look ?? 0) - (a2.look ?? 0) >= 0.15);
      const alone = a1 && !a2 && ranked[0]?.v >= 4 && (a1.look == null || a1.look >= 0.65);
      if (sure || alone || found[0].conf >= 75) { keep(found[0], found.slice(0, 6)); return; }
      if (!found.length && visual.length) { showVisual(true); return; }
      setStep(found.length ? 'results' : 'missing');
    } catch (e) {
      workerRef.current = null; // si el lector falló, se vuelve a crear en el siguiente intento
      setStep('fail');
    }
  };

  // Apunta la carta en la lista y vuelve a la cámara. Si fue automático, se guarda la alternativa por si hay que cambiarla.
  const [last, setLast] = useState(null);
  const keep = (c, alts = null) => {
    const sh = shotRef.current;
    const item = { id: c.id, lang: c.lang ?? cl, name: c.name, src: c.src, setName: c.setName, conf: c.conf, shot: sh?.src, g: sh?.g, grade: sh?.grade ?? null, gradeConf: sh?.gradeConf ?? null, gradeAuto: true };
    setTray((t) => [...t, item]);
    setLast(alts ? { item, alts } : null);
    setCands([]); setStep('pick');
  };
  const change = () => { // «No es esta»: quita la última y enseña las demás opciones
    if (!last) return;
    setTray((t) => t.filter((x) => x !== last.item));
    setCands(last.alts); setLast(null); setStep('results');
  };
  const saveAll = async () => { setSaving(true); await onAddAll(tray); setSaving(false); setTray([]); };

  const Tray = () => tray.length > 0 && (
    <div className="scan-tray">
      <div className="scan-tray-list" aria-label={L('Escaneadas', 'Scanned')}>
        {tray.map((t, i) => (
          <div key={i} className="scan-tray-item">
            <button className="sti-card" onClick={() => t.shot && setGradeIdx(i)} aria-label={L(`Nota de ${t.name}`, `Grade ${t.name}`)}>
              <img src={t.src} alt="" />
              <em className={clsx(t.grade == null && 'is-empty')}>{t.grade != null ? `${t.gradeAuto ? '≈' : ''}${t.grade}` : L('Nota', 'Grade')}</em>
            </button>
            <button className="sti-x" onClick={() => setTray((x) => x.filter((_, j) => j !== i))} aria-label={L(`Quitar ${t.name}`, `Remove ${t.name}`)}>×</button>
          </div>
        ))}
      </div>
      <p className="footnote">{L('Toca una carta para ver o ajustar su nota. ≈ es solo por centrado; «Nota» significa que conviene revisarla.', 'Tap a card to see or adjust its grade. ≈ is centering only; “Grade” means it needs a quick check.')}</p>
      <Button size="lg" className="full" disabled={saving} onClick={saveAll}>
        {saving ? L('Guardando…', 'Saving…') : L(`Añadir ${tray.length} ${tray.length === 1 ? 'carta' : 'cartas'} a mi carpeta`, `Add ${tray.length} ${tray.length === 1 ? 'card' : 'cards'} to my binder`)}
      </Button>
    </div>
  );

  return (
    <div className="scanner">
      <Drawer.Title className="d-title">{T('Escanear una carta')}</Drawer.Title>
      <Drawer.Description className="d-desc">{cam === 'on'
        ? L('Encaja la carta en el marco, de frente y sin reflejos, y pulsa el botón.', 'Fit the card in the frame, straight on and without glare, then press the button.')
        : L('Haz una foto de la carta entera, de frente y sin reflejos. Leemos el nombre y el número de la esquina.', 'Take a photo of the whole card, straight on and without glare. We read the name and the corner number.')}</Drawer.Description>

      {gradeIdx != null && tray[gradeIdx] && (
        <GradeTool key={gradeIdx} src={tray[gradeIdx].shot} initial={tray[gradeIdx].g}
          onCancel={() => setGradeIdx(null)}
          onSave={(r) => { setTray((t) => t.map((x, j) => (j === gradeIdx ? { ...x, grade: r.grade, gradeAuto: false, g: r } : x))); setGradeIdx(null); }} />
      )}
      {gradeIdx == null && step === 'pick' && (
        <>
          {cam === 'on' ? (
            <div className="live">
              <video ref={videoRef} playsInline muted autoPlay aria-label={L('Vista de la cámara', 'Camera view')} />
              <div className="live-guide" aria-hidden="true"><i /><i /><i /><i /></div>
              <button className="shutter" onClick={capture} aria-label={L('Escanear esta carta', 'Scan this card')}><span /></button>
              {torch !== null && <button className={clsx('torch', torch && 'is-on')} onClick={toggleTorch} aria-pressed={torch} aria-label={L('Linterna', 'Flashlight')}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M7 2h10l-2 6H9L7 2ZM9 8v12a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2V8" /></svg></button>}
            </div>
          ) : (
            <button className="viewfinder" onClick={() => (cam === 'idle' ? startCam() : fileRef.current?.click())}>
              <span className="vf-hint">{cam === 'idle' ? L('Toca para abrir la cámara', 'Tap to open the camera')
                : cam === 'denied' ? L('Sin permiso de cámara: haz una foto o elige una de la galería.', 'No camera permission: take a photo or pick one from the gallery.')
                : L('Toca para hacer la foto', 'Tap to take the photo')}</span>
            </button>
          )}
          <input ref={fileRef} className="sr" type="file" accept="image/*" capture="environment" tabIndex={-1} aria-hidden="true" onChange={(e) => { run(e.target.files?.[0]); e.target.value = ''; }} />
          <input ref={galleryRef} className="sr" type="file" accept="image/*" tabIndex={-1} aria-hidden="true" onChange={(e) => { run(e.target.files?.[0]); e.target.value = ''; }} />
          <div className="scan-actions">
            {cam === 'on'
              ? <Button size="lg" variant="secondary" onClick={() => { stopCam(); setCam('off'); }}>{L('Cerrar cámara', 'Close camera')}</Button>
              : <Button size="lg" onClick={() => (cam === 'idle' ? startCam() : fileRef.current?.click())}>{cam === 'idle' ? L('Abrir cámara', 'Open camera') : L('Hacer foto', 'Take photo')}</Button>}
            <Button size="lg" variant="secondary" onClick={() => galleryRef.current?.click()}>{L('Elegir de la galería', 'Choose from gallery')}</Button>
          </div>
          {last && (
            <div className="scan-auto" role="status">
              <img src={last.item.src} alt="" />
              <span><b>{last.item.name}</b><small>{last.item.setName} · {langTag(last.item.lang)}{last.item.conf != null ? ` · ${L(`${last.item.conf} % seguro`, `${last.item.conf}% sure`)}` : ''}</small>
                <small>{last.item.grade != null ? L(`Nota ≈ PSA ${last.item.grade} (${last.item.gradeConf} % fiable, solo centrado)`, `Grade ≈ PSA ${last.item.grade} (${last.item.gradeConf}% reliable, centering only)`) : L('Nota: tócala abajo para revisarla', 'Grade: tap it below to check')}</small></span>
              <button className="text-btn" onClick={change}>{L('No es esta', 'Not this one')}</button>
            </div>
          )}
          <Tray />
          {Number.isFinite(left) && <p className="footnote center">{pro ? L('Escaneos ilimitados con Pro.', 'Unlimited scans with Pro.') : L(`Te quedan ${left} escaneos gratis este mes.`, `You have ${left} free scans left this month.`)}</p>}
        </>
      )}
      {gradeIdx == null && step === 'reading' && (
        <>
          <div className="viewfinder has-card is-reading">{photo && <img src={photo} alt={L('Tu foto', 'Your photo')} />}</div>
          <Progress.Root value={progress} className="progress">
            <Progress.Label className="sr">{L('Leyendo la carta', 'Reading the card')}</Progress.Label>
            <Progress.Track className="progress-track"><Progress.Indicator className="progress-ind" /></Progress.Track>
          </Progress.Root>
          <p className="footnote center">{progress < 20 ? L('Preparando el lector. La primera vez tarda un poco más.', 'Getting the reader ready. The first time takes a little longer.') : L('Leyendo el nombre y el número…', 'Reading the name and number…')}</p>
        </>
      )}

      {gradeIdx == null && step === 'missing' && (
        <div className="sent">
          <b>{L('Esta carta no está en nuestro catálogo', 'This card isn’t in our catalog')}</b>
          <p>{L('Shiro usa el catálogo de TCGdex y esta carta (o su set) aún no aparece. Si es de un set recién salido, puede tardar unos días en llegar.', 'Shiro uses the TCGdex catalog and this card (or its set) isn’t there yet. New sets can take a few days to arrive.')}</p>
          {photo && <img className="missing-photo" src={photo} alt={L('Tu foto', 'Your photo')} />}
          <div className="scan-actions">
            <Button onClick={() => { setStep('pick'); setCands([]); }}>{L('Escanear otra', 'Scan another')}</Button>
            <Button variant="ghost" onClick={() => onSearch('')}>{L('Buscar a mano', 'Search manually')}</Button>
          </div>
        </div>
      )}
      {gradeIdx == null && step === 'results' && (
        <>
          <p className="scan-read">{L('Hemos leído', 'We read')} <b>{[(/^[\p{L}][\p{L}\s'.-]{2,}$/u.test(read.name.trim()) && /\p{L}{4,}/u.test(read.name)) ? read.name.trim() : null, read.num ? `${String(read.num.n).padStart(3, '0')}/${read.num.total}` : null].filter(Boolean).join(' · ') || '—'}</b>. {L('Toca tu carta para apuntarla y seguir escaneando.', 'Tap your card to add it to the list and keep scanning.')}</p>
          <div className="scan-cands">
            {cands.map((c) => (
              <button key={c.id} className="tile" onClick={() => keep(c)}>
                <HoloCard c={c} tilt={8} />
                <span className="tile-meta"><span>{c.name}</span><b>{c.setName} · {langTag(c.lang ?? cl)}</b>{c.conf != null && <small className="tile-conf">{L(`${c.conf} % de parecido`, `${c.conf}% match`)}</small>}</span>
              </button>
            ))}
          </div>
          <div className="scan-actions">
            <Button variant="secondary" onClick={() => { setStep('pick'); setCands([]); }}>{L('No era esta: repetir', 'Not it: try again')}</Button>
            <Button variant="ghost" onClick={() => onSearch(read.name)}>{L('No es ninguna: buscar a mano', 'None of these: search manually')}</Button>
          </div>
        </>
      )}

      {step === 'fail' && (
        <div className="sent">
          <b>{L('No hemos podido leer la carta', 'We couldn’t read the card')}</b>
          <p>{read.num ? L('Hemos leído el número, pero no encontramos ninguna carta que se parezca en ningún idioma. Puede que su set aún no esté en el catálogo: búscala a mano.', 'We read the number but found no matching card in any language. Its set may not be in the catalog yet: search manually.') : L('Prueba con más luz, sin funda y con la carta ocupando toda la foto.', 'Try with more light, without the sleeve and with the card filling the photo.')}</p>
          <div className="scan-actions">
            <Button onClick={() => { setStep('pick'); setCands([]); }}>{L('Volver a intentarlo', 'Try again')}</Button>
            <Button variant="ghost" onClick={() => onSearch(read.name)}>{L('Buscar a mano', 'Search manually')}</Button>
          </div>
        </div>
      )}

      {step === 'limit' && (
        <div className="sent">
          <b>{L('Has usado tus 10 escaneos de este mes', 'You’ve used your 10 scans this month')}</b>
          <p>{L('Puedes seguir añadiendo cartas desde Explorar, gratis y sin límite. Con Pro los escaneos son ilimitados.', 'You can keep adding cards from Explore, free and unlimited. Pro gives you unlimited scans.')}</p>
          <div className="scan-actions">
            <Button onClick={() => onSearch('')}>{L('Ir a Explorar', 'Go to Explore')}</Button>
            <Button variant="ghost" onClick={onClose}>{L('Cerrar', 'Close')}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
