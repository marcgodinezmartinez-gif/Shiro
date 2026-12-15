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

export function Scanner({ lang, onPick, onSearch, onClose }) {
  const [cl, setCl] = useState(lang === 'en' ? 'en' : 'es');
  const [step, setStep] = useState('pick'); // pick | reading | results | fail | limit
  const [photo, setPhoto] = useState(null);
  const [progress, setProgress] = useState(0);
  const [read, setRead] = useState({ name: '', num: null });
  const [cands, setCands] = useState([]);
  const fileRef = useRef(null);
  const galleryRef = useRef(null);
  const left = Math.max(0, FREE_SCANS - scansUsed());
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const run = async (file) => {
    if (!file) return;
    if (left <= 0) { setStep('limit'); return; }
    const url = URL.createObjectURL(file);
    setPhoto(url); setStep('reading'); setProgress(5);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const { createWorker } = await import('tesseract.js');
      setProgress(15);
      const worker = await createWorker(cl === 'ja' ? ['eng', 'jpn'] : ['eng'], 1, {
        logger: (m) => { if (m.status === 'recognizing text') setProgress((p) => Math.max(p, 20 + Math.round(m.progress * 60))); },
      });
      // Número: franja inferior (izquierda en sets modernos, derecha en antiguos)
      const bottom = await worker.recognize(strip(img, 0.86, 1));
      // Nombre: franja superior
      const top = await worker.recognize(strip(img, 0.02, 0.13, 0.05, 0.75));
      await worker.terminate();
      markScan();
      setProgress(85);
      const num = parseNumber(bottom.data.text);
      const name = top.data.text.split('\n').map((x) => x.trim()).filter((x) => x.length > 2).sort((a, b) => b.length - a.length)[0] ?? '';
      setRead({ name, num });
      if (!num) { setStep('fail'); return; }

      // Sets con ese número de cartas oficiales, y la carta con ese número en cada uno
      const sets = (await getSets(cl)).filter((s) => s.official === num.total || s.total === num.total).slice(0, 14);
      const found = (await Promise.all(sets.map(async (s) => {
        const full = await getSet(s.id, cl).catch(() => null);
        const c = full?.cards.find((x) => parseInt(x.localId, 10) === num.n);
        return c && { ...c, setName: full.name, score: similarity(name, c.name) };
      }))).filter(Boolean).sort((a, b) => b.score - a.score);
      setProgress(100);
      setCands(found.slice(0, 6));
      setStep(found.length ? 'results' : 'fail');
    } catch (e) {
      setStep('fail');
    }
  };

  return (
    <div className="scanner">
      <Drawer.Title className="d-title">{T('Escanear una carta')}</Drawer.Title>
      <Drawer.Description className="d-desc">{L('Haz una foto de la carta entera, de frente y sin reflejos. Leemos el nombre y el número de la esquina.', 'Take a photo of the whole card, straight on and without glare. We read the name and the corner number.')}</Drawer.Description>

      {step === 'pick' && (
        <>
          <LangChips value={cl} onChange={setCl} label={L('Idioma de la carta', 'Card language')} />
          <div className="viewfinder" onClick={() => fileRef.current?.click()}>
            <span className="vf-hint">{L('Toca para hacer la foto', 'Tap to take the photo')}</span>
          </div>
          <input ref={fileRef} className="sr" type="file" accept="image/*" capture="environment" tabIndex={-1} aria-hidden="true" onChange={(e) => { run(e.target.files?.[0]); e.target.value = ''; }} />
          <input ref={galleryRef} className="sr" type="file" accept="image/*" tabIndex={-1} aria-hidden="true" onChange={(e) => { run(e.target.files?.[0]); e.target.value = ''; }} />
          <div className="scan-actions">
            <Button size="lg" onClick={() => fileRef.current?.click()}>{L('Hacer foto', 'Take photo')}</Button>
            <Button size="lg" variant="secondary" onClick={() => galleryRef.current?.click()}>{L('Elegir de la galería', 'Choose from gallery')}</Button>
          </div>
          <p className="footnote center">{L(`Te quedan ${left} escaneos gratis este mes.`, `You have ${left} free scans left this month.`)}</p>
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
          <p className="scan-read">{L('Hemos leído', 'We read')} <b>{read.name || '—'}</b>{read.num ? ` · ${read.num.n}/${read.num.total}` : ''}. {L('¿Cuál es tu carta?', 'Which one is your card?')}</p>
          <div className="scan-cands">
            {cands.map((c) => (
              <button key={c.id} className="tile" onClick={() => onPick(c.id, cl)}>
                <HoloCard c={c} tilt={8} />
                <span className="tile-meta"><span>{c.name}</span><b>{c.setName}</b></span>
              </button>
            ))}
          </div>
          <div className="scan-actions">
            <Button variant="secondary" onClick={() => { setStep('pick'); setCands([]); }}>{L('Escanear otra', 'Scan another')}</Button>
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
