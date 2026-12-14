import React, { useEffect, useRef, useState } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { cva } from 'class-variance-authority';
import clsx from 'clsx';
import { LOCALE } from './i18n.js';
import { BRAND } from './brand.js';

export const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const EASE = [0.23, 1, 0.32, 1];

const button = cva('btn', {
  variants: {
    variant: { primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost' },
    size: { sm: 'btn-sm', md: 'btn-md', lg: 'btn-lg' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});
export const Button = ({ variant, size, className, ...p }) => <button type="button" className={clsx(button({ variant, size }), className)} {...p} />;

export const eur = (n) => n == null ? '—' : n.toLocaleString(LOCALE(), { style: 'currency', currency: 'EUR', minimumFractionDigits: n < 10 ? 2 : 0, maximumFractionDigits: n < 10 ? 2 : 0 });
export const img = (id) => `./img/${id}.jpg`;

/* Carta con brillo holográfico que sigue al dedo o al ratón */
export function HoloCard({ c, className, tilt = 14, intro = false }) {
  const ref = useRef(null);
  const frame = useRef(0);
  const set = (x, y, o) => {
    const el = ref.current; if (!el) return;
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
    el.style.setProperty('--rx', `${(0.5 - y) * tilt}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * tilt}deg`);
    el.style.setProperty('--o', o);
  };
  const move = (e) => {
    if (reduced) return;
    const r = ref.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => { ref.current?.classList.add('is-active'); set(x, y, 1); });
  };
  const leave = () => { cancelAnimationFrame(frame.current); ref.current?.classList.remove('is-active'); set(0.5, 0.5, 0); };
  useEffect(() => {
    if (!intro || reduced) return;
    let start; let id;
    const step = (t) => {
      start ??= t;
      const p = Math.min(1, (t - start) / 1600);
      set(0.15 + 0.7 * p, 0.3 + 0.25 * Math.sin(p * Math.PI * 2), Math.sin(p * Math.PI));
      if (p < 1) id = requestAnimationFrame(step); else set(0.5, 0.5, 0);
    };
    const delay = setTimeout(() => { id = requestAnimationFrame(step); }, 350);
    return () => { clearTimeout(delay); cancelAnimationFrame(id); };
  }, [intro, c.id]);
  // Si la imagen en un idioma no existe, se prueba la inglesa; si tampoco, un hueco con el nombre
  const [src, setSrc] = useState(c.src);
  useEffect(() => { setSrc(c.src); }, [c.src]);
  const fail = () => {
    const en = src && src.replace(/assets\.tcgdex\.net\/(es|fr|de|it|pt)\//, 'assets.tcgdex.net/en/');
    setSrc(en && en !== src ? en : null);
  };
  if (!src) {
    return (
      <div className={clsx('holo holo-missing', className)}>
        <span><b>{c.name}</b>{c.num || c.localId ? <small>{c.num || c.localId}</small> : null}</span>
      </div>
    );
  }
  return (
    <div ref={ref} className={clsx('holo', className)} onPointerMove={move} onPointerLeave={leave} onPointerCancel={leave}>
      <img src={src} alt={c.name} draggable="false" decoding="async" loading="lazy" onError={fail} />
      <span className="holo-shine" />
      <span className="holo-glare" />
    </div>
  );
}

export function Sheet({ open, onOpenChange, wide, children }) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Backdrop className="backdrop" />
        <Drawer.Viewport className="viewport">
          <Drawer.Popup className={clsx('popup', wide && 'popup-wide')}>
            <div className="handle" />
            <Drawer.Content>{children}</Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

const HUES = { L: 330, D: 200, A: 140, M: 40, P: 260, S: 0, R: 20, C: 180 };
export function Avatar({ name, size = 38, official }) {
  const l = name[0].toUpperCase();
  return official
    ? <span className="avatar official" style={{ width: size, height: size }} aria-hidden="true"><Logo size={size * 0.72} small={size < 40} /></span>
    : <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4, '--h': HUES[l] ?? 220 }} aria-hidden="true">{l}</span>;
}

export const Logo = ({ size = 22, small = size < 28 }) => (
  <svg width={size} height={size} viewBox="0 0 256 256" aria-hidden="true">
    <defs><linearGradient id="shiro-holo" gradientUnits="userSpaceOnUse" x1="122.5" y1="82" x2="133.5" y2="97"><stop offset="0" stopColor="#FF4F8B" /><stop offset="0.3" stopColor="#FFB224" /><stop offset="0.55" stopColor="#2FD27F" /><stop offset="0.8" stopColor="#2E9BFF" /><stop offset="1" stopColor="#8B5CFF" /></linearGradient></defs>
    <g transform="translate(0 -10)"><path fill="currentColor" d={small ? BRAND.castleSmall : BRAND.castle} /><path fill="url(#shiro-holo)" d={BRAND.holo} /></g>
  </svg>
);
export const Wordmark = ({ height = 18 }) => {
  const [, , w, h] = BRAND.wordVB.split(' ').map(Number);
  return <svg height={height} width={(height * w) / h} viewBox={BRAND.wordVB} role="img" aria-label="Shiro"><path fill="currentColor" d={BRAND.word} /></svg>;
};

export const Icon = {
  heart: (p) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...p}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>,
  chat: (p) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...p}><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l.9-4.4A8 8 0 1 1 20 12Z" /></svg>,
  image: (p) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...p}><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>,
  card: (p) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...p}><rect x="6" y="3" width="12" height="18" rx="2" /></svg>,
  check: (p) => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" {...p}><path d="m5 12 5 5L20 7" /></svg>,
  lock: (p) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>,
  scan: (p) => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...p}><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /></svg>,
  search: (p) => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
};
