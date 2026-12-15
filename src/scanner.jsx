// Escáner: lee con OCR (en el propio móvil) el número de la esquina y el nombre,
// busca qué sets tienen ese tamaño y propone las cartas que encajan.
import React, { useEffect, useRef, useState } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { Progress } from '@base-ui/react/progress';
import { Button, HoloCard } from './ui.jsx';
import { T, L } from './i18n.js';
import { getSet, getSets } from './lib/tcgdex.js';
import { LangChips } from './binders.jsx';

const MONTH = () => new Date().toISOString().slice(0, 7);
export const FREE_SCANS = 10;
export function scansUsed() {
  try { const v = JSON.parse(localStorage.getItem('scans') || 'null'); return v?.m === MONTH() ? v.n : 0; } catch { return 0; }
}
function markScan() {
  try { localStorage.setItem('scans', JSON.stringify({ m: MONTH(), n: scansUsed() + 1 })); } catch {}
}

// Recorta una franja de la foto (en proporción) y la amplía para el OCR
function strip(img, y0, y1, x0 = 0, x1 = 1, width = 1400) {
  const sw = img.naturalWidth * (x1 - x0), sh = img.naturalHeight * (y1 - y0);
  const scale = width / sw;
  const c = document.createElement('canvas');
  c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
  const g = c.getContext('2d');
  g.filter = 'grayscale(1) contrast(1.6)';
  g.drawImage(img, img.naturalWidth * x0, img.naturalHeight * y0, sw, sh, 0, 0, c.width, c.height);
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
function parseNumber(text) {
  const t = text.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/\s+/g, ' ');
  const m = [...t.matchAll(/(\d{1,3})\s*\/\s*(\d{2,3})/g)];
  if (!m.length) return null;
  const [, n, total] = m[m.length - 1];
  return { n: parseInt(n, 10), total: parseInt(total, 10) };
}

export function Scanner({ lang, pro, onPick, onAddAll, onSearch, onClose }) {
  const [cl, setCl] = useState(lang === 'en' ? 'en' : 'es');
  const [step, setStep] = useState('pick'); // pick | reading | results | fail | limit
  const [photo, setPhoto] = useState(null);
  const [progress, setProgress] = useState(0);
  const [read, setRead] = useState({ name: '', num: null });
  const [cands, setCands] = useState([]);
  const [tray, setTray] = useState([]); // cartas escaneadas en esta sesión
  const [cam, setCam] = useState('idle'); // idle | on | denied | none
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const galleryRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const workerRef = useRef(null);
  const left = pro ? Infinity : Math.max(0, FREE_SCANS - scansUsed());

  const stopCam = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; };
  const startCam = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setCam('none'); return; }
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      streamRef.current = st;
      setCam('on');
    } catch (e) { setCam(e?.name === 'NotFoundError' ? 'none' : 'denied'); }
  };
  useEffect(() => { if (step === 'pick' && cam === 'on' && videoRef.current && streamRef.current) { videoRef.current.srcObject = streamRef.current; videoRef.current.play().catch(() => {}); } }, [step, cam]);
  useEffect(() => { if (step !== 'pick') stopCam(); else if (cam === 'on' && !streamRef.current) startCam(); }, [step]);
  useEffect(() => () => { stopCam(); workerRef.current?.then((w) => w.terminate()).catch(() => {}); }, []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const getWorker = async () => {
    const langs = cl === 'ja' ? ['eng', 'jpn'] : ['eng'];
    if (workerRef.current && workerRef.current.langs === langs.join()) return workerRef.current;
    workerRef.current?.then((w) => w.terminate()).catch(() => {});
    const { createWorker } = await import('tesseract.js');
    const p = createWorker(langs, 1, { logger: (m) => { if (m.status === 'recognizing text') setProgress((v) => Math.max(v, 20 + Math.round(m.progress * 60))); } });
    p.langs = langs.join();
    workerRef.current = p;
    return p;
  };

  // Foto del vídeo: solo la zona de la guía (proporción de carta)
  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const vw = v.videoWidth, vh = v.videoHeight;
    // misma caja que .live-guide (76 % de alto, centrada al 44 %), con un margen del 4 %
    const gh = vh * 0.8, gw = gh * 63 / 88;
    const w = Math.min(gw, vw * 0.94), h = w * 88 / 63;
    const cy = vh * 0.44;
    const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
    c.getContext('2d').drawImage(v, (vw - w) / 2, Math.max(0, cy - h / 2), w, h, 0, 0, c.width, c.height);
    c.toBlob((b) => b && run(b), 'image/jpeg', 0.92);
  };

  const run = async (file) => {
    if (!file) return;
    if (left <= 0) { setStep('limit'); return; }
    const url = URL.createObjectURL(file);
    setPhoto(url); setStep('reading'); setProgress(5);
    try {
      const img = await loadImg(url);
      const worker = await getWorker();
      setProgress((v) => Math.max(v, 15));
      const bottom = await worker.recognize(strip(img, 0.86, 1));
      const top = await worker.recognize(strip(img, 0.02, 0.13, 0.05, 0.75));
      markScan();
      setProgress(85);
      const num = parseNumber(bottom.data.text);
      const name = top.data.text.split('\n').map((x) => x.trim()).filter((x) => x.length > 2).sort((a, b) => b.length - a.length)[0] ?? '';
      setRead({ name, num });
      if (!num) { setStep('fail'); return; }

      const sets = (await getSets(cl)).filter((s) => s.official === num.total || s.total === num.total).slice(0, 14);
      let found = (await Promise.all(sets.map(async (s) => {
        const full = await getSet(s.id, cl).catch(() => null);
        const c = full?.cards.find((x) => parseInt(x.localId, 10) === num.n);
        return c && { ...c, setName: full.name, score: similarity(name, c.name) };
      }))).filter(Boolean);
      // Desempate por imagen: compara la ilustración de la foto con la de cada candidata
      if (found.length > 1) {
        let mine = null; try { mine = dhash(img); } catch {}
        if (mine) {
          found = await Promise.all(found.map(async (c) => {
            try { const ci = await loadImg(c.src ?? c.img); return { ...c, look: hashSim(mine, dhash(ci)) }; } catch { return c; }
          }));
        }
      }
      found.sort((a, b) => (b.score * 0.6 + (b.look ?? 0.5) * 0.4) - (a.score * 0.6 + (a.look ?? 0.5) * 0.4));
      setProgress(100);
      setCands(found.slice(0, 6));
      setStep(found.length ? 'results' : 'fail');
    } catch (e) {
      workerRef.current = null; // si el lector falló, se vuelve a crear en el siguiente intento
      setStep('fail');
    }
  };

  const keep = (c) => { setTray((t) => [...t, { id: c.id, lang: cl, name: c.name, src: c.src, setName: c.setName }]); setCands([]); setStep('pick'); };
  const saveAll = async () => { setSaving(true); await onAddAll(tray); setSaving(false); setTray([]); };

  const Tray = () => tray.length > 0 && (
    <div className="scan-tray">
      <div className="scan-tray-list" aria-label={L('Escaneadas', 'Scanned')}>
        {tray.map((t, i) => (
          <button key={i} className="scan-tray-item" onClick={() => setTray((x) => x.filter((_, j) => j !== i))} aria-label={L(`Quitar ${t.name}`, `Remove ${t.name}`)}>
            <img src={t.src} alt="" /><span aria-hidden="true">×</span>
          </button>
        ))}
      </div>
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

      {step === 'pick' && (
        <>
          <LangChips value={cl} onChange={setCl} label={L('Idioma de la carta', 'Card language')} />
          {cam === 'on' ? (
            <div className="live">
              <video ref={videoRef} playsInline muted autoPlay aria-label={L('Vista de la cámara', 'Camera view')} />
              <div className="live-guide" aria-hidden="true"><i /><i /><i /><i /></div>
              <button className="shutter" onClick={capture} aria-label={L('Escanear esta carta', 'Scan this card')}><span /></button>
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
          <Tray />
          <p className="footnote center">{pro ? L('Escaneos ilimitados con Pro.', 'Unlimited scans with Pro.') : L(`Te quedan ${left} escaneos gratis este mes.`, `You have ${left} free scans left this month.`)}</p>
        </>
      )}
      {step === 'reading' && (
        <>
          <div className="viewfinder has-card is-reading">{photo && <img src={photo} alt={L('Tu foto', 'Your photo')} />}</div>
          <Progress.Root value={progress} className="progress">
            <Progress.Label className="sr">{L('Leyendo la carta', 'Reading the card')}</Progress.Label>
            <Progress.Track className="progress-track"><Progress.Indicator className="progress-ind" /></Progress.Track>
          </Progress.Root>
          <p className="footnote center">{progress < 20 ? L('Preparando el lector. La primera vez tarda un poco más.', 'Getting the reader ready. The first time takes a little longer.') : L('Leyendo el nombre y el número…', 'Reading the name and number…')}</p>
        </>
      )}

      {step === 'results' && (
        <>
          <p className="scan-read">{L('Hemos leído', 'We read')} <b>{read.name || '—'}</b>{read.num ? ` · ${read.num.n}/${read.num.total}` : ''}. {L('Toca tu carta para apuntarla y seguir escaneando.', 'Tap your card to add it to the list and keep scanning.')}</p>
          <div className="scan-cands">
            {cands.map((c) => (
              <button key={c.id} className="tile" onClick={() => keep(c)}>
                <HoloCard c={c} tilt={8} />
                <span className="tile-meta"><span>{c.name}</span><b>{c.setName}</b></span>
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
          <p>{read.num ? L('No encontramos ninguna carta con ese número en este idioma. Prueba con otro idioma o búscala a mano.', 'No card with that number in this language. Try another language or search manually.') : L('Prueba con más luz, sin funda y con la carta ocupando toda la foto.', 'Try with more light, without the sleeve and with the card filling the photo.')}</p>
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
