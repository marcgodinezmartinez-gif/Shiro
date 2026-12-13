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
import { CollectionBody } from './binder.jsx';
import { AccountMenu, BottomBar, CardSearch, CookieBar, Footer, GuidePage, GuidesList, Landing, LegalPage, Onboarding, ProPage, Settings, Shops } from './screens.jsx';

const card = (id, name, num, rarity, raw, p9, p10, grade, pika) => ({ id, name, num, rarity, raw, p9, p10, grade, pika, src: `./img/${id}.jpg` });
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
const _eur = (n) => n == null ? '—' : n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: n < 10 ? 2 : 0, maximumFractionDigits: n < 10 ? 2 : 0 });
const SECTIONS_IN = [['carpeta', 'Carpeta'], ['comunidad', 'Comunidad'], ['noticias', 'Noticias'], ['foro', 'Foro'], ['guias', 'Guías'], ['tiendas', 'Tiendas']];
const SECTIONS_OUT = [['inicio', 'Inicio'], ['noticias', 'Noticias'], ['guias', 'Guías'], ['foro', 'Foro'], ['pro', 'Pro']];
const ME = { name: 'Marc', handle: 'marc' };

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

function CardDetail({ c }) {
  const g = c.grade;
  const graded = g >= 10 ? c.p10 : g >= 9 ? c.p9 : null;
  return (
    <div className="detail">
      <div className="detail-art"><HoloCard c={c} tilt={18} /></div>
      <div className="detail-info">
        <span className="pill">{T(c.rarity)}</span>
        <Drawer.Title className="d-title">{T(c.name)}</Drawer.Title>
        <Drawer.Description className="d-desc">30th Celebration, {c.num}. {L('Japonés.', 'Japanese.')}</Drawer.Description>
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
        <p className="footnote">{T("Ventas de eBay del 11 de diciembre de 2026, en euros.")}</p>
      </div>
    </div>
  );
}

function Scanner({ owned, onSave, onClose }) {
  const [step, setStep] = useState('pick');
  const [value, setValue] = useState(0);
  const timer = useRef();
  useEffect(() => () => clearInterval(timer.current), []);
  const already = owned.some((c) => c.id === DEMO.id);
  const run = () => {
    setStep('reading'); setValue(0);
    let v = 0;
    timer.current = setInterval(() => {
      v = Math.min(100, v + 7 + Math.random() * 10);
      setValue(Math.round(v));
      if (v >= 100) { clearInterval(timer.current); setTimeout(() => setStep('found'), 200); }
    }, 120);
  };
  return (
    <div className="scanner">
      <Drawer.Title className="d-title">{T("Escanear una carta")}</Drawer.Title>
      <Drawer.Description className="d-desc">{T("Encuadra la carta entera. Leemos el set y el número de la esquina.")}</Drawer.Description>
      <div className={clsx('viewfinder', step !== 'pick' && 'has-card', step === 'reading' && 'is-reading')}>
        <i className="corner tl" /><i className="corner tr" /><i className="corner bl" /><i className="corner br" />
        <AnimatePresence>
          {step !== 'pick' && (
            <motion.img key="shot" src={DEMO.src} alt="Foto de ejemplo de un Meowth" initial={{ opacity: 0, scale: 0.9, rotate: -4 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }} />
          )}
        </AnimatePresence>
        {step === 'pick' && <span className="vf-hint">{T("Tu carta aquí")}</span>}
        {step === 'reading' && <span className="scanline" />}
      </div>

      {step === 'pick' && (
        <div className="scan-actions">
          <Button size="lg" onClick={run} disabled={already}>{already ? 'El ejemplo ya está en tu carpeta' : 'Probar con una carta de ejemplo'}</Button>
          <p className="footnote center">{T("La cámara llegará con la versión real.")}</p>
        </div>
      )}
      {step === 'reading' && (
        <Progress.Root value={value} className="progress">
          <Progress.Label className="progress-label">{T("Leyendo la carta")}</Progress.Label>
          <Progress.Value className="progress-value" />
          <Progress.Track className="progress-track"><Progress.Indicator className="progress-ind" /></Progress.Track>
        </Progress.Root>
      )}
      {step === 'found' && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}>
          <div className="found">
            <div><b>{T(DEMO.name)}</b><span>30th Celebration, {DEMO.num}. {L('Holo, japonés.', 'Holo, Japanese.')}</span></div>
            <strong>{eur(DEMO.raw)}</strong>
          </div>
          <div className="row-2">
            <Button variant="secondary" size="lg" onClick={onClose}>{T("Descartar")}</Button>
            <Button size="lg" onClick={onSave}>{T("Guardar en la carpeta")}</Button>
          </div>
        </motion.div>
      )}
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
  const [tab, setTab] = useState('inicio');
  const [session, setSession] = useState(false);
  const [signup, setSignup] = useState(false);
  const [pending, setPending] = useState(false);
  const [cookies, setCookies] = useState(true);
  const [lang, setLangState] = useState(LANG);
  const setLang = (l) => { setLangGlobal(l); setLangState(l); };
  useEffect(() => { document.documentElement.lang = lang; }, []);
  const [owned, setOwned] = useState(START);
  const [fresh, setFresh] = useState(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('valor');
  const [selected, setSelected] = useState(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanKey, setScanKey] = useState(0);
  const featuredList = START.slice(0, 4);
  const [featured, setFeatured] = useState(featuredList[0]);
  const lastSel = useRef(START[0]);
  if (selected) lastSel.current = selected;
  const gridRef = useRef(null);
  const [posts, setPosts] = useState(SEED_POSTS);
  const [scansLeft, setScansLeft] = useState(7);
  const all = [...START, DEMO];
  const openCard = (id) => setSelected(all.find((c) => c.id === id) ?? null);
  const go = (t) => { setTab(t); window.scrollTo({ top: 0, behavior: 'auto' }); };

  const total = owned.reduce((a, c) => a + c.raw, 0);
  const best = owned.reduce((a, c) => a + (c.p10 ?? c.raw), 0);
  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    const l = owned.filter((c) => !q || c.name.toLowerCase().includes(q));
    return sort === 'valor' ? [...l].sort((a, b) => b.raw - a.raw) : [...l].reverse();
  }, [owned, q, sort]);

  const openScan = () => { setScanKey((k) => k + 1); setScanOpen(true); };
  const login = (t = 'carpeta') => { setSession(true); go(t); };
  const logout = () => { setSession(false); go('inicio'); toast(T("Sesión cerrada")); };
  const finishSignup = () => { login('carpeta'); if (pending) { setPending(false); setTimeout(addDemo, 500); } };
  const save = () => {
    if (!session) { setScanOpen(false); setPending(true); setTimeout(() => setSignup(true), 450); toast(T("Crea tu cuenta para guardarla"), { description: T("Es gratis y tardas un minuto.") }); return; }
    setScanOpen(false);
    addDemo();
  };
  const addDemo = () => {
    setOwned((o) => [...o, DEMO]);
    setScansLeft((n) => Math.max(0, n - 1));
    setTab('carpeta');
    setFresh(DEMO.id);
    setSort('recientes');
    setTimeout(() => {
      gridRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      toast(T("Meowth está en tu carpeta"), { description: T("Sube el valor de tu colección a") + ' ' + eur(total + DEMO.raw) + '.', action: { label: T("Ver carta"), onClick: () => setSelected(DEMO) } });
    }, 350);
  };

  return (
    <>
      

      <div className="ambient" aria-hidden="true">
        <AnimatePresence initial={false}>
          <motion.img key={featured.id} src={featured.src} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} />
        </AnimatePresence>
      </div>

      <header className="header">
        <div className="header-in">
          <button className="logo" aria-label="Shiro" onClick={() => go(session ? 'carpeta' : 'inicio')}><Logo size={30} /><Wordmark height={19} /></button>
          <Nav value={tab} onChange={go} sections={session ? SECTIONS_IN : SECTIONS_OUT} />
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
          <AccountMenu me={ME} go={go} onLogout={logout} active={['perfil', 'ajustes'].includes(tab)} />
          </>) : (<>
            <Button size="sm" variant="ghost" onClick={() => login()} className="hide-xs">{T("Entrar")}</Button>
            <Button size="sm" onClick={() => setSignup(true)}>{T("Crear cuenta")}</Button>
          </>)}
        </div>
        {!session && <div className="mobile-tabs"><Nav value={tab} onChange={go} sections={SECTIONS_OUT} /></div>}
      </header>

      <main className="main">
       <AnimatePresence mode="wait" initial={false}>
       <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
        {tab === 'carpeta' && (
          <>
            <section className="hero">
              <div className="hero-copy">
                <p className="eyebrow">{T("Tu carpeta vale")}</p>
                <div className="big-value"><NumberFlow value={Math.round(total * 100) / 100} locales={LOCALE()} format={{ style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }} /></div>
                <p className="hero-sub">{L(`${owned.length} cartas de 30th Celebration. Si todas sacaran un PSA 10, serían unos ${eur(Math.round(best))}.`, `${owned.length} cards from 30th Celebration. If they all got a PSA 10, they'd be worth about ${eur(Math.round(best))}.`)}</p>
                <div className="hero-actions">
                  <Button size="lg" onClick={openScan}>{T("Escanear una carta")}</Button>
                  <Button size="lg" variant="secondary" onClick={() => gridRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })}>{T("Ver colección")}</Button>
                </div>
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
                  <div className="stage-price"><span>{T("PSA 10")}</span><b>{eur(featured.p10)}</b></div>
                </div>
                <div className="thumbs" role="tablist" aria-label={T("Cartas destacadas")}>
                  {featuredList.map((c) => (
                    <button key={c.id} role="tab" aria-selected={c.id === featured.id} className={clsx('thumb', c.id === featured.id && 'is-on')} onClick={() => setFeatured(c)} aria-label={T(c.name)}><img src={c.src} alt="" /></button>
                  ))}
                </div>
              </div>
            </section>
            <section className="collection" ref={gridRef}>
              <CollectionBody owned={owned} query={query} onOpen={setSelected} fresh={fresh} />
            </section>
          </>
        )}

        {tab === 'comunidad' && <Community me={ME} posts={posts} setPosts={setPosts} onOpenCard={openCard} />}
        {tab === 'noticias' && <News />}
        {tab === 'foro' && <Forum me={ME} />}
        {tab === 'inicio' && <Landing onSignup={() => setSignup(true)} onLogin={() => login()} onTryScan={openScan} onOpenGuide={(id) => go('guia:' + id)} />}
        {tab === 'guias' && <GuidesList onOpen={(id) => go('guia:' + id)} />}
        {tab.startsWith('guia:') && <GuidePage id={tab.slice(5)} go={go} onOpenGuide={(id) => go('guia:' + id)} />}
        {tab.startsWith('legal:') && <LegalPage doc={tab.slice(6)} />}
        {tab === 'tiendas' && <Shops />}
        {tab === 'cartas' && <CardSearch owned={owned} query={query} setQuery={setQuery} onOpenCard={openCard} />}
        {tab === 'pro' && <ProPage />}
        {tab === 'ajustes' && <Settings me={ME} go={go} onLogout={logout} lang={lang} setLang={setLang} />}
        {tab === 'perfil' && <Profile me={ME} owned={owned} posts={posts} scansLeft={scansLeft} onOpenCard={openCard} go={go} />}
       </motion.div>
       </AnimatePresence>
      </main>
      <Footer go={go} onCookies={() => setCookies(true)} lang={lang} setLang={setLang} />
      {session && <BottomBar tab={tab} go={go} onScan={openScan} />}
      <CookieBar open={cookies} go={go} onDone={(c) => { setCookies(false); toast(T(c === 'todas' ? 'Cookies aceptadas' : 'Solo cookies necesarias')); }} />
      <Onboarding open={signup} onOpenChange={setSignup} onFinish={finishSignup} />

      <Sheet wide open={!!selected} onOpenChange={(o) => { if (!o) setSelected(null); }}>
        <CardDetail c={selected ?? lastSel.current} />
      </Sheet>
      <Sheet open={scanOpen} onOpenChange={setScanOpen}>
        <Scanner key={scanKey} owned={owned} onSave={save} onClose={() => setScanOpen(false)} />
      </Sheet>
      <Toaster theme="dark" position="bottom-center" toastOptions={{ style: { fontFamily: 'Geist, system-ui, sans-serif', background: '#1b1c22', border: '1px solid rgba(255,255,255,.1)', color: '#f4f4f6' } }} />
    </>
  );
}
