import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { Drawer } from '@base-ui/react/drawer';
import { Input } from '@base-ui/react/input';
import { Progress } from '@base-ui/react/progress';
import { Toaster, toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import NumberFlow from '@number-flow/react';
import clsx from 'clsx';
import { T, L, LOCALE } from './i18n.js';
import { Avatar, Button, HoloCard, Icon, Logo, Wordmark, Sheet, eur, reduced } from './ui.jsx';
import { Community, Forum, News, Profile, SEED_POSTS } from './pages.jsx';
import { setLangGlobal, LANG } from './i18n.js';
import { supabase, getProfile, updateProfile, getCollection, addCards, setCopies, getPriceHistory, getBinders, addBinder, removeBinder, getPosts, createPost, setLike, getFollowingIds, getWishlist, setWish, setForTrade, getNotifications, markNotificationsRead, unreadMessages, deletePost, exportMyData, deleteMyAccount, signOut, ago, isPro, setGrade } from './lib/supabase.js';
import { getCard, langName, langTag, VARIANTS, variantPrice } from './lib/tcgdex.js';
import { BinderView, NewBinderSheet, Shelf } from './binders.jsx';
import { Explore, SetPage } from './explore.jsx';
import { CollectionStats } from './stats.jsx';
import { ValueHero, Holdings, usePortfolioHistory } from './portfolio.jsx';
import { PublicProfile } from './profile.jsx';
import { loadBlocks, clearBlocks } from './moderation.jsx';
import { PacksPage } from './packs.jsx';
import { getDigital, addDigital } from './lib/supabase.js';
import { InstallBanner } from './pwa.jsx';
import { pageMeta, pathToTab, tabToPath } from './routes.js';
import { Trades } from './trades.jsx';
import { Messages } from './messages.jsx';
import { BellButton, NotificationsSheet } from './notifications.jsx';
import { Scanner, FREE_SCANS, scansUsed } from './scanner.jsx';
import { AccountMenu, BottomBar, CookieBar, Footer, GuidePage, GuidesList, Landing, LegalPage, Onboarding, ProPage, Settings, Shops } from './screens.jsx';

const card = (id, name, num, rarity, raw, p9, p10, grade, pika) => ({ id, name, num, rarity, raw, p9, p10, grade, pika, src: `/img/${id}.jpg`, lang: 'ja', setId: 'local-30th' });
const START = [
  card('zorua', 'Zorua de Hisui', '122/103', 'Art Rare', 4.3, 14, 47, 9),
  card('pikaex', 'Pikachu ex', '048/103', 'Double Rare', 3.9, 14, 47, 8),
  card('mewtwo', 'Mewtwo ex', '055/103', 'Double Rare', 2.5, 12, 38, 8.5),
  card('pika033', 'Pikachu de Teeziro', '033/103', 'Pikachu 17/30', 2.9, 13, 42, null, 17),
  card('pika037', 'Pikachu de OOYAMA', '037/103', 'Pikachu 21/30', 2.3, null, 43, null, 21),
  card('articuno', 'Articuno', '012/103', 'Holo', 1.2, 10, 32, 9),
  card('exeggutor', 'Exeggutor de Alola', '002/103', 'Holo', 0.75, null, null, null),
  card('ultraball', 'Ultra Ball', '101/103', 'Entrenador', 0.75, null, null, null),
  card('chandelure', 'Chandelure', '062/103', 'Holo', 0.4, null, null, null),
];
const DEMO = card('meowth', 'Meowth', '092/103', 'Holo', 0.4, null, null, null);
// Copias por variante, total de copias y valor
const withCopies = (c, copies, trade = c.trade ?? {}) => {
  const count = Object.values(copies).reduce((a, n) => a + n, 0);
  const worth = Object.entries(copies).reduce((a, [v, n]) => a + (variantPrice(c, v) ?? 0) * n, 0);
  const t = Object.fromEntries(Object.entries(trade).filter(([v, on]) => on && copies[v]));
  return { ...c, copies, count, worth, trade: t, forTrade: Object.keys(t).length > 0 };
};
const _eur = (n) => n == null ? '—' : n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: n < 10 ? 2 : 0, maximumFractionDigits: n < 10 ? 2 : 0 });
const SECTIONS_IN = [['carpeta', 'Carpeta'], ['explorar', 'Explorar'], ['sobres', 'Sobres'], ['intercambios', 'Intercambios'], ['comunidad', 'Comunidad'], ['foro', 'Foro'], ['noticias', 'Noticias'], ['guias', 'Guías']];
const SECTIONS_OUT = [['inicio', 'Inicio'], ['explorar', 'Explorar'], ['sobres', 'Sobres'], ['noticias', 'Noticias'], ['guias', 'Guías'], ['foro', 'Foro'], ['pro', 'Pro']];

// Pantallas principales: se quedan montadas detrás (como en una app) para cambiar al instante
// sin recargar datos ni perder filtros. Solo se monta la primera vez que se visita.
const KEEP = { carpeta: 'carpeta', comunidad: 'comunidad', foro: 'foro', noticias: 'noticias', guias: 'guias', intercambios: 'intercambios', explorar: 'explorar', cartas: 'explorar', sobres: 'sobres' };
function Screen({ on, warm, children }) {
  const [seen, setSeen] = useState(on);
  useEffect(() => { if (warm) setSeen(true); }, [warm]);
  const [fresh, setFresh] = useState(false);
  useEffect(() => { if (on) { setSeen(true); setFresh(true); const t = setTimeout(() => setFresh(false), 260); return () => clearTimeout(t); } }, [on]);
  if (!seen) return null;
  return <div className={clsx('screen', fresh && 'screen-in')} hidden={!on}>{children}</div>;
}

function Nav({ value, onChange, sections }) {
  const SECTIONS = sections;
  return (
    <Tabs.Root value={SECTIONS.some(([v]) => v === value) ? value : null} onValueChange={onChange}>
      <Tabs.List className="tabs-list" aria-label={T("Secciones")}>
        {SECTIONS.map(([v, l]) => <Tabs.Tab key={v} value={v} className="tab">{T(l)}</Tabs.Tab>)}
        <Tabs.Indicator className="tab-indicator" />
      </Tabs.List>
    </Tabs.Root>
  );
}

function Ladder({ c }) {
  const rows = [['Sin graduar', c.raw], ['PSA 9', c.p9], ['PSA 10', c.p10]];
  const max = Math.max(...rows.map((r) => r[1] ?? 0), 1);
  return (
    <div className="ladder">
      {rows.map(([l, v], i) => (
        <div className="ladder-row" key={l}>
          <span>{T(l)}</span>
          <div className="ladder-track">
            <motion.div className="ladder-bar" initial={{ width: 0 }} animate={{ width: v ? `${Math.max(4, (v / max) * 100)}%` : 0 }} transition={{ delay: 0.15 + i * 0.07, duration: 0.6, ease: [0.23, 1, 0.32, 1] }} />
          </div>
          <b>{eur(v)}</b>
        </div>
      ))}
    </div>
  );
}

// Historial de precio (Cardmarket, tendencia) a partir de la tabla diaria
function PriceHistory({ c }) {
  const [rows, setRows] = useState(null);
  const [range, setRange] = useState(90);
  useEffect(() => {
    let live = true;
    setRows(null);
    getPriceHistory(c.id, 365).then((r) => live && setRows(r)).catch(() => live && setRows([]));
    return () => { live = false; };
  }, [c.id]);
  if (!rows) return <div className="history is-loading" aria-hidden="true" />;
  const since = new Date(Date.now() - range * 864e5).toISOString().slice(0, 10);
  const pts = rows.filter((r) => r.day >= since && r.cm_trend != null).map((r) => [r.day, Number(r.cm_trend)]);
  if (pts.length < 2) {
    return <p className="footnote">{L('El historial de precio aparecerá cuando tengamos datos de varios días.', 'Price history will appear once we have a few days of data.')}</p>;
  }
  const W = 320, H = 96, P = 4;
  const vals = pts.map((p) => p[1]);
  const min = Math.min(...vals), max = Math.max(...vals);
  const x = (i) => P + (i / (pts.length - 1)) * (W - 2 * P);
  const y = (v) => H - P - (max === min ? 0.5 : (v - min) / (max - min)) * (H - 2 * P);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
  const first = vals[0], last = vals[vals.length - 1];
  const pct = first ? ((last - first) / first) * 100 : 0;
  const fmtDay = (d) => new Date(d).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short' });
  return (
    <figure className="history">
      <figcaption>
        <span>{L('Precio en Cardmarket', 'Cardmarket price')}</span>
        <b className={pct >= 0 ? 'up' : 'down'}>{pct >= 0 ? '+' : ''}{pct.toFixed(1)} %</b>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={L(`De ${eur(first)} a ${eur(last)} en ${range} días`, `From ${eur(first)} to ${eur(last)} in ${range} days`)}>
        <path d={`${d}L${x(pts.length - 1)},${H}L${x(0)},${H}Z`} className="history-area" />
        <path d={d} className="history-line" />
        <circle cx={x(pts.length - 1)} cy={y(last)} r="3" className="history-dot" />
      </svg>
      <div className="history-axis"><span>{fmtDay(pts[0][0])} · {eur(first)}</span><span>{fmtDay(pts[pts.length - 1][0])} · {eur(last)}</span></div>
      <div className="history-ranges" role="radiogroup" aria-label={L('Periodo', 'Period')}>
        {[[30, '1M'], [90, '3M'], [365, '1A']].map(([v, l]) => <button key={v} role="radio" aria-checked={range === v} className={clsx(range === v && 'is-on')} onClick={() => setRange(v)}>{l}</button>)}
      </div>
    </figure>
  );
}

function Copies({ c, onChange, onTrade }) {
  const vs = c.variants?.length ? c.variants : ['normal'];
  return (
    <div className="copies">
      <h3>{L(`Mis copias en ${langName(c.lang ?? 'en').toLowerCase()}`, `My ${langName(c.lang ?? 'en')} copies`)}</h3>
      {vs.map((v) => {
        const n = c.copies?.[v] ?? 0;
        const label = VARIANTS.find((x) => x[0] === v)?.[LANG === 'en' ? 2 : 1] ?? v;
        const price = variantPrice(c, v);
        return (
          <div className="copy-row" key={v}>
            <span className="copy-name">{label}<small>{price != null ? eur(price) : '—'}</small>
              {n > 0 && onTrade && (
                <button className={clsx('trade-toggle', c.trade?.[v] && 'is-on')} aria-pressed={!!c.trade?.[v]} onClick={() => onTrade(c, v, !c.trade?.[v])}>
                  {c.trade?.[v] ? L('Para cambio', 'For trade') : L('Marcar para cambio', 'Mark for trade')}
                </button>
              )}
            </span>
            <span className="stepper">
              <button aria-label={L(`Quitar una copia ${label}`, `Remove one ${label} copy`)} disabled={!n} onClick={() => onChange(c, v, n - 1)}>−</button>
              <b aria-live="polite">{n}</b>
              <button aria-label={L(`Añadir una copia ${label}`, `Add one ${label} copy`)} onClick={() => onChange(c, v, n + 1)}>+</button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Wish({ c, wish, onWish }) {
  const [price, setPrice] = useState(wish?.max_price ?? '');
  useEffect(() => { setPrice(wish?.max_price ?? ''); }, [wish?.max_price, c.id]);
  if (!c.tcg) return null;
  if (!wish) {
    return <Button variant="secondary" className="wish-btn" onClick={() => onWish(c, true)}><Icon.heart />{L('Añadir a mi lista de deseos', 'Add to my wishlist')}</Button>;
  }
  const save = () => {
    const v = parseFloat(String(price).replace(',', '.'));
    onWish(c, true, Number.isFinite(v) && v > 0 ? v : null);
  };
  return (
    <div className="wish">
      <div className="wish-head"><Icon.heart fill="currentColor" /><b>{L('En tu lista de deseos', 'On your wishlist')}</b><button className="text-btn" onClick={() => onWish(c, false)}>{L('Quitar', 'Remove')}</button></div>
      <label className="wish-price">
        <span>{L('Avísame si baja de', 'Tell me if it drops below')}</span>
        <Input className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder={c.raw ? String(Math.floor(c.raw)) : '10'} aria-label={L('Precio objetivo en euros', 'Target price in euros')} />
        <span>€</span>
      </label>
    </div>
  );
}

function CardDetail({ c, onCopies, onTrade, onExplore, wish, onWish }) {
  const g = c.grade;
  const graded = g >= 10 ? c.p10 : g >= 9 ? c.p9 : null;
  return (
    <div className="detail">
      <div className="detail-art"><HoloCard c={c} tilt={18} /></div>
      <div className="detail-info">
        <div className="pills">{c.rarity && <span className="pill">{T(c.rarity)}</span>}{c.lang && <span className="pill pill-lang" title={langName(c.lang)}>{langTag(c.lang)}</span>}</div>
        <Drawer.Title className="d-title">{T(c.name)}</Drawer.Title>
        <Drawer.Description className="d-desc">{c.tcg ? `${c.set}, ${c.num}.` : <>30th Celebration, {c.num}. {L('Japonés.', 'Japanese.')}</>}</Drawer.Description>
        <Ladder c={c} />
        <div className="grade">
          <div className="grade-num">{g ?? '?'}</div>
          <p>{g == null
            ? 'Aún no tiene nota. Escanéala sin funda y con luz natural para ver su estado.'
            : <>{L('Nota estimada con la foto, no oficial.', 'Estimated from the photo, not official.')} {graded != null
              ? <>{L(`Con un ${g} valdría unos ${eur(graded)}, y graduarla cuesta unos 50 €.`, `At a ${g} it would be worth about ${eur(graded)}, and grading costs about €50.`)} <strong>{T("Guárdala sin graduar por ahora.")}</strong></>
              : <>{L(`Con un ${g} se vende casi al precio sin graduar.`, `At a ${g} it sells for about the ungraded price.`)} <strong>{T("Guárdala en un toploader.")}</strong></>}</>}
          </p>
        </div>
        <p className="footnote">{c.tcg ? L('Precio de tendencia en Cardmarket, en euros. Los precios graduados aún no están disponibles para esta carta.', 'Cardmarket trend price, in euros. Graded prices are not available for this card yet.') : T("Ventas de eBay del 11 de diciembre de 2026, en euros.")}</p>
        {onCopies && <Copies c={c} onChange={onCopies} onTrade={onTrade} />}
        {onWish && !(c.count > 0) && <Wish c={c} wish={wish} onWish={onWish} />}
        {c.tcg && <PriceHistory c={c} />}
        {c.tcg && onExplore && (c.dexId?.length > 0 || c.setId) && (
          <div className="detail-links">
            {c.dexId?.length > 0 && <button className="text-btn" onClick={() => onExplore({ dexId: c.dexId[0], name: c.name })}>{L('Todas las cartas de este Pokémon', 'All cards of this Pokémon')}</button>}
            {c.setId && <button className="text-btn" onClick={() => onExplore({ setId: c.setId })}>{L(`Ver el set ${c.set}`, `View the ${c.set} set`)}</button>}
          </div>
        )}
      </div>
    </div>
  );
}


function PikaTracker({ owned, onOpen }) {
  const byNum = Object.fromEntries(owned.filter((c) => c.pika).map((c) => [c.pika, c]));
  const have = Object.keys(byNum).length;
  return (
    <div className="tracker">
      <div className="tracker-head"><b>{T("Los 30 Pikachus")}</b><span>{have} de 30</span></div>
      <div className="tracker-grid">
        {Array.from({ length: 30 }, (_, i) => {
          const c = byNum[i + 1];
          return c
            ? <button key={i} className="slot is-filled" onClick={() => onOpen(c)} aria-label={`${T(c.name)}, ${i + 1}/30`}><img src={c.src} alt="" /></button>
            : <span key={i} className="slot">{i + 1}</span>;
        })}
      </div>
    </div>
  );
}

export default function App() {
  // La pestaña vive en la URL (/set/sv03.5/es, /u/marc…) para poder compartir, volver atrás y que Google la indexe
  const [tab, setTabState] = useState(pathToTab);
  const setTab = (t) => {
    setTabState((cur) => {
      const next = typeof t === 'function' ? t(cur) : t;
      const path = tabToPath(next);
      if (location.pathname !== path || location.hash) window.history.pushState(null, '', path + location.search);
      return next;
    });
  };
  useEffect(() => {
    // Convierte enlaces antiguos con # a la dirección limpia
    if (location.hash.startsWith('#/')) window.history.replaceState(null, '', tabToPath(pathToTab()) + location.search);
    const on = () => setTabState(pathToTab());
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const [pokemon, setPokemon] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  // Al cambiar de pantalla: las principales vuelven a donde estabas; el resto empieza arriba
  React.useLayoutEffect(() => {
    const k = KEEP[tab];
    const y = k ? scrollPos.current?.[k] ?? 0 : 0;
    window.scrollTo(0, y);
    // Si se navega desde una hoja (menú «Más», notificaciones…), al cerrarse devuelve el scroll de la
    // pantalla anterior: lo volvemos a poner cuando termina de cerrarse
    if (document.querySelector('.viewport')) {
      const ts = [380, 520, 700].map((ms) => setTimeout(() => { if (!document.querySelector('.viewport')) window.scrollTo(0, y); }, ms));
      return () => ts.forEach(clearTimeout);
    }
  }, [tab]);
  const session = !!user;
  const [signup, setSignup] = useState(false);
  const [authMode, setAuthMode] = useState('signup');
  const [onbStep, setOnbStep] = useState(0);
  const [pending, setPending] = useState(() => { try { return sessionStorage.getItem('pendingDemo') === '1'; } catch { return false; } });
  const [cookies, setCookies] = useState(() => { try { return !localStorage.getItem('cookies'); } catch { return true; } });
  const [lang, setLangState] = useState(LANG);
  const setLang = (l) => { setLangGlobal(l); setLangState(l); };
  useEffect(() => { document.documentElement.lang = lang; }, []);
  useEffect(() => {
    const m = pageMeta(tab, L);
    document.title = m.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', m.desc);
    let canon = document.querySelector('link[rel="canonical"]');
    if (!canon) { canon = document.createElement('link'); canon.rel = 'canonical'; document.head.appendChild(canon); }
    canon.href = location.origin + tabToPath(tab);
  }, [tab, lang]);
  const [owned, setOwned] = useState([]);
  // Colección digital (sobres virtuales): en Supabase con sesión, en este navegador sin ella
  const readDigital = () => { try { return JSON.parse(localStorage.getItem('shiro:digital') || '[]').filter((d) => d?.card_id && d.card_id !== 'undefined'); } catch { return []; } };
  const [digital, setDigital] = useState(readDigital);
  const [fresh, setFresh] = useState(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanKey, setScanKey] = useState(0);
  const featuredList = useMemo(() => [...owned].sort((a, b) => (b.p10 ?? b.raw) - (a.p10 ?? a.raw)).slice(0, 4), [owned]);
  const [featuredId, setFeatured] = useState(null);
  const featured = featuredList.find((c) => c.id === featuredId) ?? featuredList[0] ?? START[0];
  const empty = owned.length === 0;
  const lastSel = useRef(START[0]);
  if (selected) lastSel.current = selected;
  const gridRef = useRef(null);
  const [dbPosts, setDbPosts] = useState([]);
  const [scansLeft, setScansLeft] = useState(() => FREE_SCANS - scansUsed());
  const all = [...START, DEMO];
  const ownedRef = useRef(owned); ownedRef.current = owned;
  const [binderRows, setBinderRows] = useState([]);
  const [binder, setBinder] = useState(null); // { setId, lang } abierta
  const [newBinder, setNewBinder] = useState(false);
  const isOwned = (c) => owned.some((o) => o.id === c.id && o.lang === c.lang);
  const withOwned = (c) => owned.find((o) => o.id === c.id && o.lang === c.lang) ?? c;
  const local = (id) => all.find((c) => c.id === id);
  // Carta por id e idioma: primero la tuya, luego las de ejemplo, luego TCGdex
  const resolve = async (id, l = LANG) => ownedRef.current.find((c) => c.id === id && c.lang === l)
    ?? local(id) ?? ownedRef.current.find((c) => c.id === id)
    ?? (await getCard(id, l).then((c) => c && { ...c, lang: l }).catch(() => null));
  const addPack = (cards, setId, l) => {
    const merged = new Map(digital.filter((d) => d?.card_id && d.card_id !== 'undefined').map((d) => [`${d.card_id}|${d.lang}`, { ...d }]));
    const add = new Map();
    cards.filter((c) => c?.id).forEach((c) => {
      const k = `${c.id}|${l}`;
      const a = add.get(k) ?? { card_id: c.id, lang: l, set_id: setId, qty: 0, tier: c.tier };
      a.qty++; add.set(k, a);
      const m = merged.get(k) ?? { card_id: c.id, lang: l, set_id: setId, qty: 0, tier: c.tier };
      m.qty++; merged.set(k, m);
    });
    const next = [...merged.values()];
    setDigital(next);
    if (user) addDigital([...add.values()]).catch(() => toast(L('No se pudo guardar el sobre en tu cuenta', 'Could not save the pack to your account')));
    else try { localStorage.setItem('shiro:digital', JSON.stringify(next)); } catch {}
  };

  const openCard = async (id, l) => {
    const c = await resolve(id, l ?? (id.includes('-') ? LANG : 'ja'));
    if (c) setSelected(c); else toast(L('No se pudo abrir la carta', 'Could not open the card'));
  };
  // Cabecera tipo app: al bajar, el título grande de la pantalla pasa a la barra de arriba
  const [bar, setBar] = useState({ scrolled: false, title: '' });
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const scr = document.querySelector('.main > .screen:not([hidden])');
      const h = scr?.querySelector('h1, .vhero-label');
      const gone = h ? h.getBoundingClientRect().bottom < 60 : false;
      const title = gone ? (h.classList.contains('vhero-label') ? (h.closest('.vhero')?.dataset.title || '') : h.textContent) : '';
      setBar((b) => (b.scrolled === window.scrollY > 4 && b.title === title ? b : { scrolled: window.scrollY > 4, title }));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener('scroll', on, { passive: true });
    const t = setTimeout(check, 50);
    return () => { window.removeEventListener('scroll', on); clearTimeout(t); cancelAnimationFrame(raf); };
  }, [tab, binder]);
  const scrollPos = useRef({});
  // Tras cargar, se preparan en segundo plano las pantallas principales para que abrirlas sea instantáneo
  const [warm, setWarm] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWarm(true), 1500); return () => clearTimeout(t); }, []);
  const go = (t) => {
    if (t === tab) { window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); return; } // tocar la pestaña activa: arriba del todo
    scrollPos.current[KEEP[tab] ?? tab] = window.scrollY;
    setTab(t);
  };
  const openSet = (setId, l) => { setBinder(null); go(`set:${setId}:${l || (LANG === 'en' ? 'en' : 'es')}`); };
  const openPokemon = (p) => { setPokemon(p); go('cartas'); };
  // Acceso directo «Escanear» del icono de la app
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get('scan') === '1') { q.delete('scan'); window.history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '')); setTimeout(() => { setScanKey((k) => k + 1); setScanOpen(true); }, 400); }
  }, []);
  // Vuelta del pago de Stripe: el webhook tarda unos segundos en marcar Pro
  useEffect(() => {
    const q = new URLSearchParams(location.search).get('pago');
    if (!q || !user) return;
    window.history.replaceState(null, '', location.pathname);
    if (q === 'cancelado') { toast(L('Pago cancelado. No se ha cobrado nada.', 'Checkout cancelled. Nothing was charged.')); return; }
    toast(L('¡Bienvenido a Pro! Activando tu cuenta…', 'Welcome to Pro! Activating your account…'));
    let n = 0;
    const tick = async () => {
      const p = await getProfile(user.id).catch(() => null);
      if (p) setProfile(p);
      if (!isPro(p) && ++n < 8) setTimeout(tick, 2500);
    };
    tick();
  }, [user?.id]);
  const ME = { name: profile?.display_name || profile?.username || 'Coleccionista', handle: profile?.username || '', email: user?.email };

  // ---------- Sesión ----------
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((ev, sess) => {
      setUser(sess?.user ?? null);
      if (ev === 'PASSWORD_RECOVERY') { setAuthMode('newpass'); setOnbStep(0); setSignup(true); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Filas de collection_items → una carta por id e idioma, con sus copias por variante
  const hydrate = (rows) => {
    const groups = new Map();
    rows.forEach((r) => {
      const k = `${r.card_id}|${r.lang ?? 'ja'}`;
      if (!groups.has(k)) groups.set(k, { r, copies: {}, trade: {} });
      const g = groups.get(k);
      const v = r.variant ?? 'normal';
      g.copies[v] = (g.copies[v] ?? 0) + (r.qty ?? 1);
      if (r.for_trade) g.trade[v] = true;
    });
    return Promise.all([...groups.values()].map(async ({ r, copies, trade }) => {
      const l = r.lang ?? 'ja';
      const c = local(r.card_id) ?? (await getCard(r.card_id, l).catch(() => null));
      return c && withCopies({ ...c, lang: l, setId: r.set_id ?? c.setId, grade: r.grade ?? c.grade }, copies, trade);
    })).then((list) => list.filter(Boolean));
  };
  const loadCollection = (uid = user?.id) => {
    if (!uid) return Promise.resolve();
    getBinders(uid).then(setBinderRows).catch(() => {});
    return getCollection(uid)
      .then(hydrate)
      .then(setOwned)
      .catch(() => toast(L('No se pudo cargar tu carpeta', 'Could not load your binder')));
  };

  useEffect(() => {
    if (!user) { setProfile(null); setOwned([]); setBinderRows([]); setBinder(null); setDigital(readDigital()); return; }
    getDigital().then(async (rows) => {
      // lo abierto sin cuenta se sube al entrar
      const local = readDigital();
      if (local.length) {
        try { await addDigital(local.map((d) => ({ card_id: d.card_id, lang: d.lang, set_id: d.set_id, qty: d.qty, tier: d.tier }))); localStorage.removeItem('shiro:digital'); rows = await getDigital(); } catch {}
      }
      setDigital(rows);
    }).catch(() => {});
    getProfile(user.id).then((p) => {
      setProfile(p);
      if (p && !p.onboarded) { setOnbStep(1); setSignup(true); }
    }).catch(() => {});
    loadCollection(user.id).then(() => {
      if (pending) { setPending(false); try { sessionStorage.removeItem('pendingDemo'); } catch {} setTimeout(addDemo, 600); }
    });
    setTab((t) => (t === 'inicio' ? 'carpeta' : t));
  }, [user?.id]);

  // ---------- Comunidad ----------
  const toPost = (r) => ({
    id: r.id, db: true, userId: r.user_id, who: r.author?.display_name || r.author?.username || 'Coleccionista', handle: r.author?.username || '',
    when: ago(r.created_at, lang), text: r.body, cards: r.card_ids, tag: r.tag, comments: r.post_comments?.[0]?.count ?? 0,
    uid: user?.id, onAuth: () => openAuth('signup'), onDelete: (id) => removePost(id),
    likes: r.post_likes.length, liked: !!user && r.post_likes.some((l) => l.user_id === user.id), mine: !!user && r.user_id === user.id,
    onLike: (v) => {
      if (!user) { openAuth('signup'); return; }
      setLike(r.id, v).catch(() => toast(L('No se pudo guardar el me gusta', 'Could not save the like')));
    },
  });
  const removePost = (id) => toast(L('¿Borrar esta publicación?', 'Delete this post?'), {
    description: L('No se puede deshacer.', 'This can’t be undone.'),
    action: { label: L('Borrar', 'Delete'), onClick: async () => {
      try { await deletePost(id); setDbPosts((ps) => ps.filter((p) => p.id !== id)); toast(L('Publicación borrada', 'Post deleted')); }
      catch { toast(L('No se pudo borrar', 'Could not delete')); }
    } },
  });
  const downloadData = async () => {
    try {
      const data = await exportMyData(user.id);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `shiro-mis-datos-${new Date().toISOString().slice(0, 10)}.json` });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast(L('No se pudieron descargar tus datos', 'Could not download your data')); }
  };
  const deleteAccount = async () => {
    try {
      await deleteMyAccount(user.id);
      go('inicio');
      toast(L('Tu cuenta y todos tus datos se han borrado', 'Your account and all your data have been deleted'));
      return true;
    } catch (e) {
      toast(L('No se pudo borrar la cuenta', 'Could not delete the account'), { description: e?.message });
      return false;
    }
  };
  const loadPosts = () => getPosts().then((rows) => setDbPosts(rows.map(toPost))).catch(() => {});
  const [followingIds, setFollowingIds] = useState([]);
  useEffect(() => {
    if (!user) { setFollowingIds([]); clearBlocks(); return; }
    getFollowingIds(user.id).then(setFollowingIds).catch(() => {});
    loadBlocks();
  }, [user?.id]);
  const [forumFocus, setForumFocus] = useState(null);
  // Avisos y mensajes sin leer (se consultan cada minuto)
  const [notifs, setNotifs] = useState(null);
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const refreshUnread = () => {
    if (!user) return;
    getNotifications().then((n) => { setNotifs(n); setUnreadNotifs(n.filter((x) => !x.read_at).length); }).catch(() => {});
    unreadMessages(user.id).then(setUnreadMsgs).catch(() => {});
  };
  useEffect(() => {
    if (!user) { setNotifs(null); setUnreadNotifs(0); setUnreadMsgs(0); return; }
    refreshUnread();
    const t = setInterval(refreshUnread, 60000);
    return () => clearInterval(t);
  }, [user?.id]);
  const openNotifs = () => {
    setNotifsOpen(true);
    refreshUnread();
    if (unreadNotifs) markNotificationsRead().then(() => setUnreadNotifs(0)).catch(() => {});
  };
  const pickNotif = (n) => {
    if (n.kind === 'price') openCard(n.card_id, n.lang);
    else if (n.kind === 'reply') { setForumFocus(n.ref_id); go('foro'); }
    else if (n.kind === 'comment') go('comunidad');
    else if (n.actor?.username) openUser(n.actor.username);
  };
  // Escribir a alguien desde Intercambios, con un primer mensaje ya redactado
  const [msgDraft, setMsgDraft] = useState('');
  const messageUser = (userId, u, tienen = [], buscan = []) => {
    const list = (cs) => cs.map((c) => `${c.name} (${c.set}, ${langTag(c.lang)})`).join(', ');
    let t = L('¡Hola! Te escribo desde Shiro.', 'Hi! Writing from Shiro.');
    if (tienen.length) t += ' ' + L(`Vi que tienes para cambio ${list(tienen)}.`, `I saw you have ${list(tienen)} for trade.`);
    if (buscan.length) t += ' ' + L(`Yo tengo ${list(buscan)}, que tienes en tu lista de deseos.`, `I have ${list(buscan)}, which is on your wishlist.`);
    if (tienen.length || buscan.length) t += ' ' + L('¿Te interesa un cambio?', 'Interested in a trade?');
    setMsgDraft(t);
    go(`mensajes:${userId}`);
  };
  const openUser = (h) => { if (h) { setSelected(null); go(`u:${h}`); } };
  // Coleccionistas que han publicado hace poco (para descubrir gente)
  const people = [...new Map(dbPosts.filter((p) => p.handle && p.userId !== user?.id).map((p) => [p.handle, p])).values()].slice(0, 5);
  useEffect(() => { loadPosts(); }, [user?.id, lang]);
  const posts = [...dbPosts, ...SEED_POSTS];
  const publish = async (post) => {
    try { await createPost(post); await loadPosts(); return true; }
    catch { toast(L('No se pudo publicar', 'Could not post')); return false; }
  };

  const total = owned.reduce((a, c) => a + (c.worth ?? c.raw ?? 0), 0);
  const priceHistory = usePortfolioHistory(owned);
  const best = owned.reduce((a, c) => a + (c.p10 ?? c.raw ?? 0), 0);

  const openScan = () => { setScanKey((k) => k + 1); setScanOpen(true); };
  const openAuth = (mode) => { setAuthMode(mode); setOnbStep(0); setSignup(true); };
  const logout = async () => { await signOut(); go('inicio'); toast(T("Sesión cerrada")); };
  const finishSignup = async (langs) => {
    if (!user) return;
    try { setProfile(await updateProfile(user.id, { langs, onboarded: true })); } catch {}
    go('carpeta');
  };
  const saveProfile = async (patch) => {
    try { setProfile(await updateProfile(user.id, patch)); toast(T("Cambios guardados")); }
    catch (e) { toast(L('No se pudo guardar', 'Could not save'), { description: e.code === '23505' ? L('Ese usuario ya existe.', 'That username is taken.') : undefined }); }
  };
  const save = () => {
    if (!session) {
      setScanOpen(false); setPending(true);
      try { sessionStorage.setItem('pendingDemo', '1'); } catch {}
      setTimeout(() => openAuth('signup'), 450);
      toast(T("Crea tu cuenta para guardarla"), { description: T("Es gratis y tardas un minuto.") });
      return;
    }
    setScanOpen(false);
    addDemo();
  };
  const addDemo = async () => {
    try { await addCards([{ card_id: DEMO.id }]); } catch { toast(L('No se pudo guardar la carta', 'Could not save the card')); return; }
    setOwned((o) => (o.some((c) => c.id === DEMO.id) ? o : [...o, DEMO]));
    setScansLeft((n) => Math.max(0, n - 1));
    setTab('carpeta');
    setFresh(DEMO.id);
    setTimeout(() => {
      gridRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      toast(T("Meowth está en tu carpeta"), { action: { label: T("Ver carta"), onClick: () => setSelected(DEMO) } });
    }, 350);
  };
  // Lista de deseos
  const [wishlist, setWishlist] = useState([]);
  useEffect(() => {
    if (!user) { setWishlist([]); return; }
    getWishlist(user.id).then(setWishlist).catch(() => {});
  }, [user?.id]);
  const wishFor = (c) => wishlist.find((w) => w.card_id === c.id && w.lang === (c.lang ?? LANG));
  const changeWish = async (c, on, max_price) => {
    if (!session) { setSelected(null); setTimeout(() => openAuth('signup'), 300); return; }
    const l = c.lang ?? LANG;
    const row = { card_id: c.id, lang: l, set_id: c.setId, max_price: max_price ?? null, created_at: new Date().toISOString() };
    const prev = wishlist;
    setWishlist((w) => [...w.filter((x) => !(x.card_id === c.id && x.lang === l)), ...(on ? [row] : [])]);
    try {
      await setWish(row, on);
      if (on && max_price == null && !prev.some((x) => x.card_id === c.id && x.lang === l)) toast(L(`${c.name} está en tu lista de deseos`, `${c.name} is on your wishlist`));
      if (on && max_price != null) toast(L(`Te avisaremos si baja de ${eur(max_price)}`, `We'll tell you if it drops below ${eur(max_price)}`));
    } catch { setWishlist(prev); toast(L('No se pudo guardar', 'Could not save')); }
  };
  // Marcar una variante como disponible para cambio
  const changeTrade = async (c, variant, on) => {
    const prev = owned;
    setOwned((o) => o.map((x) => (x.id === c.id && x.lang === c.lang ? withCopies(x, x.copies, { ...x.trade, [variant]: on }) : x)));
    setSelected((s) => (s && s.id === c.id ? s : s));
    try { await setForTrade({ card_id: c.id, lang: c.lang, variant }, on); }
    catch { setOwned(prev); toast(L('No se pudo guardar', 'Could not save')); }
  };
  // Cambia el número de copias de una variante (0 = quitarla)
  const changeCopies = async (c, variant, n, quiet = false) => {
    if (!session) {
      setSelected(null);
      setTimeout(() => openAuth('signup'), 300);
      toast(L('Crea tu cuenta para guardar cartas', 'Create an account to save cards'), { description: T("Es gratis y tardas un minuto.") });
      return;
    }
    const l = c.lang ?? LANG;
    const prev = owned;
    const cur = owned.find((o) => o.id === c.id && o.lang === l);
    const copies = { ...(cur?.copies ?? {}), [variant]: Math.max(0, n) };
    if (!copies[variant]) delete copies[variant];
    const next = Object.keys(copies).length ? withCopies({ ...(cur ?? c), lang: l }, copies) : null;
    setOwned((o) => {
      const rest = o.filter((x) => !(x.id === c.id && x.lang === l));
      return next ? (cur ? o.map((x) => (x === cur ? next : x)) : [...rest, next]) : rest;
    });
    if (next) setSelected((s) => (s && s.id === c.id ? next : s));
    try {
      await setCopies({ card_id: c.id, lang: l, variant, set_id: c.setId?.startsWith('local') ? null : c.setId, qty: Math.max(0, n) });
    } catch {
      setOwned(prev);
      toast(L('No se pudo guardar el cambio', 'Could not save the change'));
      return;
    }
    if (!cur && next) {
      setFresh(c.id);
      if (wishFor({ ...c, lang: l })) changeWish({ ...c, lang: l }, false);
      if (!quiet) toast(L(`${c.name} está en tu carpeta`, `${c.name} is in your binder`));
      if (c.setId && !c.setId.startsWith('local') && !binderRows.some((b) => b.set_id === c.setId && b.lang === l)) {
        addBinder(c.setId, l).then(() => setBinderRows((r) => [...r, { set_id: c.setId, lang: l, created_at: new Date().toISOString() }])).catch(() => {});
      }
    }
  };
  // Guarda de golpe lo escaneado (las repetidas suman copias)
  const addScanned = async (list) => {
    if (!session) { setScanOpen(false); setTimeout(() => openAuth('signup'), 300); toast(L('Crea tu cuenta para guardar las cartas', 'Create an account to save the cards')); return; }
    const groups = new Map();
    list.forEach((t) => { const k = t.id + '|' + t.lang; const g = groups.get(k); groups.set(k, { ...t, n: (g?.n ?? 0) + 1, grade: t.grade ?? g?.grade ?? null }); });
    let ok = 0;
    for (const t of groups.values()) {
      const c = await resolve(t.id, t.lang);
      if (!c) continue;
      const cur = ownedRef.current.find((o) => o.id === c.id && o.lang === t.lang);
      await changeCopies({ ...c, lang: t.lang }, 'normal', (cur?.copies?.normal ?? 0) + t.n, true);
      if (t.grade != null) {
        await setGrade(c.id, t.lang, t.grade).catch(() => {});
        setOwned((o) => o.map((x) => (x.id === c.id && x.lang === t.lang ? { ...x, grade: t.grade } : x)));
      }
      ok += t.n;
    }
    toast(L(`${ok} ${ok === 1 ? 'carta añadida' : 'cartas añadidas'} a tu carpeta`, `${ok} ${ok === 1 ? 'card' : 'cards'} added to your binder`));
    setScanOpen(false);
  };
  const createBinder = async (setId, l) => {
    if (!session) { setNewBinder(false); setTimeout(() => openAuth('signup'), 300); return; }
    if (binderRows.some((b) => b.set_id === setId && b.lang === l)) { setNewBinder(false); openBinder(setId, l); return; }
    try { await addBinder(setId, l); } catch (e) { toast(L('No se pudo crear la carpeta', 'Could not create the binder'), { description: e?.message }); return; }
    setBinderRows((r) => (r.some((b) => b.set_id === setId && b.lang === l) ? r : [...r, { set_id: setId, lang: l, created_at: new Date().toISOString() }]));
    setNewBinder(false);
    openBinder(setId, l);
  };
  const openBinder = (setId, l) => { setBinder({ setId, lang: l }); setTab('carpeta'); window.scrollTo({ top: 0, behavior: 'auto' }); };
  const dropBinder = async () => {
    const b = binder;
    try { await removeBinder(b.setId, b.lang); } catch { toast(L('No se pudo quitar la carpeta', 'Could not remove the binder')); return; }
    setBinderRows((r) => r.filter((x) => !(x.set_id === b.setId && x.lang === b.lang)));
    setBinder(null);
  };
  const importSample = async () => {
    try { await addCards(START.map((c) => ({ card_id: c.id, grade: c.grade }))); await loadCollection(); toast(L('Cartas de ejemplo añadidas', 'Sample cards added')); }
    catch { toast(L('No se pudieron añadir', 'Could not add them')); }
  };

  return (
    <>
      

      <div className="ambient" aria-hidden="true">
        <AnimatePresence initial={false}>
          <motion.img key={featured.id} src={featured.src} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} />
        </AnimatePresence>
      </div>

      <header className={clsx('header', bar.scrolled && 'is-scrolled', bar.title && 'has-title')}>
        <div className="header-in">
          <button className="logo" aria-label="Shiro" onClick={() => go(session ? 'carpeta' : 'inicio')}><Logo size={30} /><Wordmark height={19} /></button>
          <span className="header-title" aria-hidden="true">{bar.title}</span>
          <Nav value={tab === 'cartas' || tab.startsWith('set:') ? 'explorar' : tab} onChange={go} sections={session ? SECTIONS_IN : SECTIONS_OUT} />
          <span className="spacer" />
          <label className="search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className="sr">{T("Buscar en tu carpeta")}</span>
            <Input className="input" placeholder={T("Buscar carta")} value={query} onChange={(e) => { setQuery(e.target.value); if (tab !== 'cartas') go('cartas'); }} />
          </label>
          {session ? (<>
          <Button size="sm" onClick={openScan} className="hide-mobile">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /></svg>
            <span className="hide-xs">{T("Escanear")}</span>
          </Button>
          <BellButton count={unreadNotifs + unreadMsgs} onClick={openNotifs} />
          <AccountMenu me={ME} go={go} onLogout={logout} active={['perfil', 'ajustes'].includes(tab)} />
          </>) : (<>
            <Button size="sm" variant="ghost" onClick={() => openAuth('login')} className="hide-xs">{T("Entrar")}</Button>
            <Button size="sm" onClick={() => openAuth('signup')}>{T("Crear cuenta")}</Button>
          </>)}
        </div>
        {!session && <div className="mobile-tabs"><Nav value={tab === 'cartas' || tab.startsWith('set:') ? 'explorar' : tab} onChange={go} sections={SECTIONS_OUT} /></div>}
      </header>

      <main className="main">
        <Screen on={tab === 'carpeta'}>
        {!binder && empty && (
          <section className="hero empty-hero">
            <div className="hero-copy">
              {session && <p className="eyebrow">{L(`Hola, ${ME.name}`, `Hi, ${ME.name}`)}</p>}
              <h1 className="empty-title">{L('Tu carpeta está vacía', 'Your binder is empty')}</h1>
              <p className="hero-sub">{L('Escanea tu primera carta y empieza a ver lo que vale tu colección.', 'Scan your first card and start seeing what your collection is worth.')}</p>
              <div className="hero-actions">
                <Button size="lg" onClick={openScan}>{T("Escanear una carta")}</Button>
                <Button size="lg" variant="secondary" onClick={() => setNewBinder(true)}>{L('Crear una carpeta', 'Create a binder')}</Button>
                <Button size="lg" variant="ghost" onClick={importSample}>{L('Añadir cartas de ejemplo', 'Add sample cards')}</Button>
              </div>
              {!session && <p className="footnote">{L('Sin cuenta, tu carpeta se guarda solo en este navegador. ', 'Without an account, your binder is saved only in this browser. ')}<button className="text-btn inline" onClick={() => openAuth('signup')}>{L('Crea una cuenta', 'Create an account')}</button>{L(' para no perderla.', ' to keep it.')}</p>}
            </div>
            <div className="hero-stage"><div className="empty-fan" aria-hidden="true">{['pika033', 'zorua', 'pikaex'].map((id, i) => <img key={id} src={`/img/${id}.jpg`} alt="" style={{ '--i': i - 1 }} />)}</div></div>
          </section>
        )}
        {!binder && empty && binderRows.length > 0 && (
          <section className="collection"><Shelf binderRows={binderRows} owned={owned} onOpenBinder={openBinder} onNew={() => setNewBinder(true)} /></section>
        )}
        {binder && (
          <BinderView key={binder.setId} setId={binder.setId} lang={binder.lang} owned={owned} query={query} fresh={fresh}
            onBack={() => setBinder(null)} onLang={(l) => setBinder((b) => ({ ...b, lang: l }))}
            onOpenOwned={setSelected} onOpenMissing={(id) => openCard(id, binder.lang)} onRemoveBinder={dropBinder} />
        )}
        {!binder && <InstallBanner />}
        {!binder && !empty && (
          <>
            <section className="hero hero-portfolio">
              <div className="hero-copy">
                <ValueHero owned={owned} total={total} history={priceHistory} onScan={openScan}
                  onSearch={() => go('explorar')} onBinders={() => gridRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })}
                  onTrades={() => (session ? go('intercambios') : openAuth('signup'))} />
                <PikaTracker owned={owned} onOpen={setSelected} />
              </div>
              <div className="hero-stage">
                <button className="stage-card" onClick={() => setSelected(featured)} aria-label={T(featured.name)}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div key={featured.id} initial={{ opacity: 0, y: 16, rotate: 3 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -10, rotate: -3 }} transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}>
                      <HoloCard c={featured} tilt={20} intro />
                    </motion.div>
                  </AnimatePresence>
                </button>
                <div className="stage-meta">
                  <div><b>{T(featured.name)}</b><span>{T(featured.rarity)}</span></div>
                  <div className="stage-price"><span>{L('Hoy', 'Today')}</span><b>{eur(featured.worth ?? featured.raw)}</b></div>
                </div>
                <div className="thumbs" role="tablist" aria-label={T("Cartas destacadas")}>
                  {featuredList.map((c) => (
                    <button key={c.id + c.lang} role="tab" aria-selected={c.id === featured.id} className={clsx('thumb', c.id === featured.id && 'is-on')} onClick={() => setFeatured(c)} aria-label={T(c.name)}><img src={c.src} alt="" /></button>
                  ))}
                </div>
              </div>
            </section>
            <section className="collection" ref={gridRef}>
              <Shelf binderRows={binderRows} owned={owned} onOpenBinder={openBinder} onNew={() => setNewBinder(true)} />
            </section>
            <Holdings owned={owned} history={priceHistory} onOpen={setSelected} />
            <CollectionStats owned={owned} onOpen={setSelected} />
          </>
        )}
        </Screen>
        <Screen on={tab === 'comunidad'} warm={warm}>
        {<Community me={ME} posts={posts} onPublish={publish} attachCard={featuredList[0]} onOpenCard={openCard} onOpenUser={openUser} followingIds={followingIds} people={people} />}
        </Screen>
        <Screen on={tab === 'noticias'} warm={warm}>
        {<News />}
        </Screen>
        <Screen on={tab === 'intercambios'}>
        {(session
          ? <Trades owned={owned} wishlist={wishlist} onOpen={setSelected} onMessage={messageUser} onOpenUser={openUser} go={go} />
          : <section className="page"><div className="empty big"><b>{L('Entra para ver tus intercambios', 'Log in to see your trades')}</b><p>{L('Con una cuenta puedes guardar tu lista de deseos, marcar repetidas y encontrar con quién cambiar.', 'With an account you can keep a wishlist, mark duplicates and find people to trade with.')}</p><Button onClick={() => openAuth('signup')}>{T('Crear cuenta')}</Button></div></section>)}
        </Screen>
        <Screen on={tab === 'foro'} warm={warm}>
        {<Forum me={ME} uid={user?.id} onOpenUser={openUser} focusId={forumFocus} onFocused={() => setForumFocus(null)} onAuth={() => openAuth('signup')} />}
        </Screen>
        <Screen on={tab === 'sobres'}>
        {<PacksPage lang={lang} session={session} onAuth={() => openAuth('signup')} digital={digital} onAdd={addPack} onOpenCard={openCard} />}
        </Screen>
        <Screen on={tab === 'guias'}>
        {<GuidesList onOpen={(id) => go('guia:' + id)} />}
        </Screen>
        <Screen on={tab === 'explorar' || tab === 'cartas'} warm={warm}>
        {(
          <Explore mode={tab === 'explorar' ? 'sets' : 'cartas'} setMode={(m) => go(m === 'sets' ? 'explorar' : 'cartas')} lang={lang} owned={owned}
            query={query} setQuery={setQuery} pokemon={pokemon} onClearPokemon={() => setPokemon(null)} onOpenCard={openCard} onOpenSet={openSet} />
        )}
        </Screen>
        {!KEEP[tab] && (
        <div key={tab} className="screen screen-in">

        {(tab === 'mensajes' || tab.startsWith('mensajes:')) && (session
          ? <Messages myId={user.id} withId={tab.startsWith('mensajes:') ? tab.slice(9) : null} draft={msgDraft} onDraftUsed={() => setMsgDraft('')} onOpenUser={openUser} go={go} onUnreadChange={refreshUnread} />
          : <section className="page"><div className="empty big"><b>{L('Entra para ver tus mensajes', 'Log in to see your messages')}</b><Button onClick={() => openAuth('login')}>{T('Entrar')}</Button></div></section>)}
        {(tab.startsWith('u:') || (tab === 'perfil' && profile)) && (
          <PublicProfile key={tab} username={tab === 'perfil' ? profile.username : tab.slice(2)} myId={user?.id} session={session} hydrate={hydrate}
            followingIds={followingIds} onFollowChange={(id, on) => setFollowingIds((f) => (on ? [...f, id] : f.filter((x) => x !== id)))}
            toPost={toPost} onOpenCard={setSelected} onOpenMissing={(id, l) => openCard(id, l)} onOpenUser={openUser}
            onOpenThread={(id) => { setForumFocus(id); go('foro'); }} onAuth={() => openAuth('signup')} go={go}
            onMessage={(id) => (session ? go(`mensajes:${id}`) : openAuth('signup'))} />
        )}
        {tab === 'inicio' && <Landing onSignup={() => openAuth('signup')} onLogin={() => openAuth('login')} onTryScan={openScan} onOpenGuide={(id) => go('guia:' + id)} />}
        {tab.startsWith('guia:') && <GuidePage id={tab.slice(5)} go={go} onOpenGuide={(id) => go('guia:' + id)} />}
        {tab.startsWith('legal:') && <LegalPage doc={tab.slice(6)} />}
        {tab === 'tiendas' && <Shops />}
        {tab.startsWith('set:') && (() => {
          const [, sid, sl] = tab.split(':');
          return <SetPage key={tab} setId={sid} lang={sl || 'en'} owned={owned} session={session} onOpenCard={openCard}
            onLang={(l) => go(`set:${sid}:${l}`)} onBack={() => go('explorar')}
            hasBinder={binderRows.some((b) => b.set_id === sid && b.lang === sl)} onAddBinder={createBinder} />;
        })()}
        {tab === 'pro' && <ProPage session={session} profile={profile} onAuth={() => openAuth('signup')} />}
        {tab === 'ajustes' && !session && <section className="page"><div className="empty big"><b>{L('Entra para ver tus ajustes', 'Log in to see your settings')}</b><p>{L('El idioma de la web lo puedes cambiar abajo del todo.', 'You can change the site language at the bottom of the page.')}</p><Button onClick={() => openAuth('login')}>{T('Entrar')}</Button></div></section>}
        {tab === 'ajustes' && session && <Settings key={profile?.username} me={ME} profile={profile} onDownload={downloadData} onDeleteAccount={deleteAccount} go={go} onLogout={logout} lang={lang} setLang={setLang} onSaveProfile={saveProfile} />}

        </div>
        )}
      </main>
      <Footer go={go} onCookies={() => setCookies(true)} lang={lang} setLang={setLang} />
      {session && <BottomBar tab={tab} go={go} onScan={openScan} />}
      <CookieBar open={cookies} go={go} onDone={(c) => { setCookies(false); try { localStorage.setItem('cookies', c); } catch {} toast(T(c === 'todas' ? 'Cookies aceptadas' : 'Solo cookies necesarias')); }} />
      <Onboarding open={signup} onOpenChange={setSignup} onFinish={finishSignup} startStep={onbStep} mode={authMode} />

      <NotificationsSheet open={notifsOpen} onOpenChange={setNotifsOpen} items={notifs} unreadMessages={unreadMsgs} onPick={pickNotif} go={go} />
      <NewBinderSheet open={newBinder} onOpenChange={setNewBinder} onCreate={createBinder} defaultLang={lang === 'en' ? 'en' : 'es'} />
      <Sheet wide open={!!selected} onOpenChange={(o) => { if (!o) setSelected(null); }}>
        <CardDetail c={withOwned(selected ?? lastSel.current)} onCopies={changeCopies} onTrade={changeTrade}
          wish={wishFor(selected ?? lastSel.current)} onWish={changeWish} onExplore={(q) => { setSelected(null); q.setId ? openSet(q.setId, (selected ?? lastSel.current).lang) : openPokemon(q); }} />
      </Sheet>
      <Sheet open={scanOpen} onOpenChange={setScanOpen}>
        <Scanner key={scanKey} lang={lang} pro={isPro(profile)} localCards={[...START, DEMO]} onClose={() => setScanOpen(false)}
          onPick={(id, l) => { setScanOpen(false); setTimeout(() => openCard(id, l), 250); }}
          onAddAll={addScanned}
          onSearch={(name) => { setScanOpen(false); setPokemon(null); setQuery(name || ''); go('cartas'); }} />
      </Sheet>
      <Toaster theme="dark" position="bottom-center" toastOptions={{ style: { fontFamily: 'Geist, system-ui, sans-serif', background: '#1b1c22', border: '1px solid rgba(255,255,255,.1)', color: '#f4f4f6' } }} />
    </>
  );
}
