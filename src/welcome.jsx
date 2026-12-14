// Pantalla de bienvenida: arrastras el punto hacia arriba y las cartas salen disparadas.
import React, { useEffect, useRef, useState } from 'react';
import { Button } from './ui.jsx';
import { L } from './i18n.js';

// x, y en proporción de la pantalla; w = ancho en px para un móvil de 390; r = giro; f = tipo de flotación; d = duración
const CARDS = [
  ['mewtwo', 0.50, 0.53, 124, 3, 3, 9], ['zorua', 0.18, 0.48, 100, -12, 1, 7], ['pikaex', 0.82, 0.47, 98, 10, 2, 8],
  ['pika033', 0.31, 0.67, 78, 8, 2, 7], ['articuno', 0.70, 0.67, 80, -9, 1, 8], ['chandelure', 0.05, 0.64, 60, 14, 3, 6],
  ['pika037', 0.96, 0.63, 60, -14, 1, 7], ['exeggutor', 0.07, 0.05, 50, -10, 2, 6], ['meowth', 0.93, 0.05, 50, 12, 3, 7],
];
const SEEN = 'shiro:welcome';

export function Welcome({ onSignup, onLogin, onTryScan }) {
  const ref = useRef(null);
  const [size, setSize] = useState({ w: 390, h: 760 });
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const seen = (() => { try { return localStorage.getItem(SEEN) === '1'; } catch { return false; } })();
  const [phase, setPhase] = useState(seen || reduce ? 'scene' : 'idle'); // idle | burst | scene
  const [p, setP] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [ptr, setPtr] = useState(null);
  const startedAt = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const range = Math.min(430, size.h * 0.55);
  const dotX = size.w / 2;
  const dotY = size.h - 96 - p * range;
  const k = Math.min(Math.max(size.w / 390, 1), 1.7);

  const burst = () => {
    setDragging(false);
    setPhase('burst');
    try { localStorage.setItem(SEEN, '1'); } catch {}
    setTimeout(() => setPhase('scene'), 650);
  };
  const down = (e) => {
    if (phase !== 'idle') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    startedAt.current = Date.now();
    setDragging(true);
  };
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    if (dragging) setP(Math.max(0, Math.min(1, (r.bottom - e.clientY - 96) / range)));
    else if (phase === 'scene' && e.pointerType !== 'touch') setPtr({ x: e.clientX - r.left, y: e.clientY - r.top });
  };
  const up = () => {
    if (!dragging) return;
    // Un toque corto también vale
    if (p > 0.35 || Date.now() - startedAt.current < 220) burst();
    else { setDragging(false); setP(0); }
  };

  const open = phase !== 'idle';
  return (
    <section ref={ref} className={`welcome is-${phase}`} style={{ '--p': p }} onPointerMove={move} onPointerLeave={() => setPtr(null)} aria-label={L('Bienvenida', 'Welcome')}>
      <div className="w-cards" aria-hidden="true">
        {CARDS.map(([id, xp, yp, w0, rot, f, d], i) => {
          const w = w0 * k, x = xp * size.w, y = yp * size.h;
          let tx = 0, ty = 0, s = 1, r = rot;
          if (phase === 'idle') { tx = dotX - x; ty = dotY - y + 40; s = 0.3 + p * 0.2; tx += (i - 4) * 10 * p; r = rot * 0.4 + (i - 4) * 7 * p; }
          else if (phase === 'scene' && ptr) {
            const dx = x - ptr.x, dy = y - ptr.y, dist = Math.hypot(dx, dy) || 1, R = 150 + w / 2;
            if (dist < R) { const m = ((R - dist) / R) * 40; tx = (dx / dist) * m; ty = (dy / dist) * m; }
          }
          const delay = phase === 'burst' ? i * 0.035 : 0;
          return (
            <div key={i} className="w-card" style={{
              left: x - w / 2, top: y - (w * 88) / 63 / 2, width: w,
              transform: `translate(${tx}px, ${ty}px) rotate(${r}deg) scale(${s})`,
              transition: dragging ? 'none' : `transform ${phase === 'scene' ? '.6s' : '1s'} cubic-bezier(.2,1.25,.3,1) ${delay}s, opacity .4s ease ${delay}s`,
              opacity: phase === 'idle' ? Math.min(1, p * 2.2) : 1,
              zIndex: Math.round(w),
            }}>
              <div className="w-float" style={{ animation: `wfloat${f} ${d}s ease-in-out ${-i * 0.8}s infinite alternate` }}>
                <img src={`/img/${id}.jpg`} alt="" draggable="false" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="w-copy">
        <h1>{L('Shiro, donde tus cartas cobran vida', 'Shiro, where your cards come alive')}</h1>
        <p>{L('Escanéalas, ordénalas por set e idioma y descubre cuánto vale tu colección.', 'Scan them, sort them by set and language, and see what your collection is worth.')}</p>
      </div>

      <div className="w-cta">
        <Button size="lg" className="w-primary" onClick={onSignup}>{L('Crear cuenta', 'Create account')}</Button>
        <Button size="lg" variant="secondary" className="w-secondary" onClick={onLogin}>{L('Ya tengo cuenta', 'I have an account')}</Button>
        <button className="w-link" onClick={onTryScan}>{L('Probar el escáner sin cuenta', 'Try the scanner without an account')}</button>
      </div>

      {!open || phase === 'burst' ? (
        <>
          <div className="w-glow" style={{ opacity: open ? 0 : 1 - p * 0.5 }} aria-hidden="true" />
          <p className="w-hint" style={{ opacity: open ? 0 : 1 - p }}>{L('Desliza hacia arriba para empezar', 'Swipe up to get started')}</p>
          <button className="w-dot" aria-label={L('Empezar', 'Get started')}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); burst(); } }}
            style={{ left: dotX, top: dotY, transform: `translate(-50%, -50%) scale(${open ? 0 : 1 + p * 0.15})`, transition: dragging ? 'none' : 'transform .5s cubic-bezier(.2,1.4,.3,1), top .5s cubic-bezier(.2,1.4,.3,1)' }}>
            <span className="w-dot-ring" /><span className="w-dot-core" />
          </button>
          {phase === 'burst' && <span className="w-flash" style={{ left: dotX, top: dotY }} aria-hidden="true" />}
        </>
      ) : null}
    </section>
  );
}
