// Nota estimada a partir de la foto: centrado medido (líneas automáticas que se pueden corregir con el dedo)
// y estado de esquinas, bordes y superficie. Orientativa: no sustituye a PSA.
import React, { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Button } from './ui.jsx';
import { L } from './i18n.js';

// Topes de PSA por centrado frontal (lado peor)
const CAPS = [[55, 10], [60, 9], [65, 8], [70, 7], [80, 6], [85, 5], [90, 4]];
export const centeringCap = (worst) => (CAPS.find(([m]) => worst <= m)?.[1] ?? 3);

// Bordes de la carta (exterior) y del marco (interior) en cada lado, en proporción de la imagen
export function measureBorders(img) {
  const W0 = img.naturalWidth ?? img.width, H0 = img.naturalHeight ?? img.height;
  const W = 600, H = Math.round((H0 / W0) * W);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  const px = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  // perfil de color desde el canto hacia dentro, promediado en el 30 % central del lado
  const profile = (side) => {
    const k = Math.round((side === 'l' || side === 'r' ? W : H) * 0.16), out = [];
    for (let s = 0; s < k; s++) {
      let r = 0, gg = 0, b = 0, n = 0;
      if (side === 'l' || side === 'r') {
        const x = side === 'l' ? s : W - 1 - s;
        for (let y = Math.round(H * 0.35); y < H * 0.65; y += 2) { const p = px(x, y); r += p[0]; gg += p[1]; b += p[2]; n++; }
      } else {
        const y = side === 't' ? s : H - 1 - s;
        for (let x = Math.round(W * 0.35); x < W * 0.65; x += 2) { const p = px(x, y); r += p[0]; gg += p[1]; b += p[2]; n++; }
      }
      out.push([r / n, gg / n, b / n]);
    }
    return out;
  };
  const find = (side) => {
    const p = profile(side), n = p.length, lum = p.map((v) => (v[0] + v[1] + v[2]) / 3);
    let o = 0, best = -1;
    for (let i = 0; i < Math.round(n * 0.35); i++) { const gv = Math.abs(lum[i + 1] - lum[i]); if (gv > best) { best = gv; o = i + 1; } }
    const ref = [0, 1, 2].map((ch) => { const v = p.slice(o + 2, o + 8).map((x) => x[ch]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] ?? 0; });
    const dist = (v) => Math.hypot(v[0] - ref[0], v[1] - ref[1], v[2] - ref[2]);
    let inner = null;
    for (let i = o + 8; i < n - 4; i++) if ([0, 1, 2, 3].every((j) => dist(p[i + j]) > 40)) { inner = i; break; }
    const len = side === 'l' || side === 'r' ? W : H;
    return { outer: o / len, inner: (inner ?? Math.min(n - 1, o + Math.round(len * 0.035))) / len, sure: inner != null };
  };
  const l = find('l'), r = find('r'), t = find('t'), b = find('b');
  const bw = [l.inner - l.outer, r.inner - r.outer, t.inner - t.outer, b.inner - b.outer];
  // fiable si se encontró el marco en los cuatro lados y ningún borde es absurdo (0,5 % a 9 %)
  const ok = [l, r, t, b].every((x) => x.sure) && bw.every((v) => v > 0.005 && v < 0.09);
  return {
    ok,
    lines: { ol: l.outer, il: l.inner, or: 1 - r.outer, ir: 1 - r.inner, ot: t.outer, it: t.inner, ob: 1 - b.outer, ib: 1 - b.inner },
  };
}

export function centeringFrom(lines) {
  const L_ = Math.max(0.0001, lines.il - lines.ol), R_ = Math.max(0.0001, lines.or - lines.ir);
  const T_ = Math.max(0.0001, lines.it - lines.ot), B_ = Math.max(0.0001, lines.ob - lines.ib);
  const lr = Math.round((100 * L_) / (L_ + R_)), tb = Math.round((100 * T_) / (T_ + B_));
  const worst = Math.max(lr, 100 - lr, tb, 100 - tb);
  return { lr, tb, worst, cap: centeringCap(worst) };
}

const COND = () => [
  [10, L('Perfecto', 'Perfect')],
  [8, L('Un detalle', 'A small flaw')],
  [6, L('Desgaste visible', 'Visible wear')],
];

// Pantalla de nota: foto con las 8 líneas arrastrables, esquinas ampliadas y estado
export function GradeTool({ src, initial, onSave, onCancel }) {
  const [lines, setLines] = useState(initial?.lines ?? null);
  const [auto, setAuto] = useState(initial?.auto ?? null);
  const [corners, setCorners] = useState(initial?.corners ?? 10);
  const [surface, setSurface] = useState(initial?.surface ?? 10);
  const [ratio, setRatio] = useState(88 / 63);
  const box = useRef(null);
  const drag = useRef(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => {
      setRatio(i.naturalHeight / i.naturalWidth);
      if (!lines) { const m = measureBorders(i); setLines(m.lines); setAuto(m.ok); }
    };
    i.src = src;
  }, [src]);

  const move = (e) => {
    const k = drag.current; if (!k || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const v = k[1] === 'l' || k[1] === 'r' ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height;
    setLines((ls) => ({ ...ls, [k]: Math.min(1, Math.max(0, v)) }));
  };
  const stop = () => { drag.current = null; };

  const c = lines && centeringFrom(lines);
  const grade = c ? Math.min(c.cap, corners, surface) : null;
  const cornerStyle = (x, y) => ({ backgroundImage: `url(${src})`, backgroundSize: '520% auto', backgroundPosition: `${x}% ${y}%` });

  return (
    <div className="grade-tool">
      <p className="gt-help">{auto === false
        ? L('No hemos encontrado bien el marco en esta foto. Arrastra las líneas: rojas al canto de la carta y azules al borde interior del marco.', 'We couldn’t find the frame clearly. Drag the lines: red to the card edge, blue to the inner edge of the frame.')
        : L('Hemos colocado las líneas solas. Si alguna no cae en su sitio, arrástrala: rojas al canto, azules al marco.', 'We placed the lines for you. If one is off, drag it: red to the edge, blue to the frame.')}</p>
      <div className="gt-photo" ref={box} style={{ aspectRatio: `1 / ${ratio}` }} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}>
        <img src={src} alt={L('Tu carta', 'Your card')} draggable={false} />
        {lines && Object.entries(lines).map(([k, v]) => (
          <button key={k} type="button" aria-label={k} className={clsx('gt-line', k[1] === 'l' || k[1] === 'r' ? 'is-v' : 'is-h', k[0] === 'o' ? 'is-outer' : 'is-inner')}
            style={k[1] === 'l' || k[1] === 'r' ? { left: `${v * 100}%` } : { top: `${v * 100}%` }}
            onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); drag.current = k; }}
            onPointerMove={move} onPointerUp={stop} />
        ))}
      </div>
      {c && (
        <div className="gt-center">
          <div><span>{L('Izquierda / derecha', 'Left / right')}</span><b>{c.lr}/{100 - c.lr}</b></div>
          <div><span>{L('Arriba / abajo', 'Top / bottom')}</span><b>{c.tb}/{100 - c.tb}</b></div>
          <div><span>{L('Por centrado, como mucho', 'Centering allows up to')}</span><b>PSA {c.cap}</b></div>
        </div>
      )}
      <h3 className="gt-h">{L('Esquinas', 'Corners')}</h3>
      <div className="gt-corners" aria-hidden="true">
        {[[0, 0], [100, 0], [0, 100], [100, 100]].map(([x, y]) => <span key={`${x}${y}`} style={cornerStyle(x, y)} />)}
      </div>
      <div className="seg-choice" role="radiogroup" aria-label={L('Esquinas', 'Corners')}>
        {COND().map(([v, l]) => <button key={v} role="radio" aria-checked={corners === v} className={clsx(corners === v && 'is-on')} onClick={() => setCorners(v)}>{l}</button>)}
      </div>
      <h3 className="gt-h">{L('Bordes y superficie', 'Edges and surface')}</h3>
      <p className="gt-help small">{L('Mírala con luz de lado: rayas, puntos blancos en los bordes o abolladuras bajan la nota.', 'Look at it with side light: scratches, white spots on the edges or dents lower the grade.')}</p>
      <div className="seg-choice" role="radiogroup" aria-label={L('Bordes y superficie', 'Edges and surface')}>
        {COND().map(([v, l]) => <button key={v} role="radio" aria-checked={surface === v} className={clsx(surface === v && 'is-on')} onClick={() => setSurface(v)}>{l}</button>)}
      </div>
      <div className="gt-result">
        <span>{L('Nota estimada', 'Estimated grade')}</span>
        <b>{grade != null ? `≈ PSA ${grade}` : '—'}</b>
        <small>{L('Orientativa, no oficial. El centrado se mide en la foto; el resto lo eliges tú.', 'A guide, not official. Centering is measured on the photo; you set the rest.')}</small>
      </div>
      <div className="scan-actions">
        <Button size="lg" disabled={grade == null} onClick={() => onSave({ grade, lines, auto, corners, surface })}>{L('Guardar nota', 'Save grade')}</Button>
        <Button size="lg" variant="secondary" onClick={onCancel}>{L('Volver', 'Back')}</Button>
      </div>
    </div>
  );
}
