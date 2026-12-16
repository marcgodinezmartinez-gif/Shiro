// Sobres: elige un set, abre sobres virtuales con probabilidades parecidas a las reales y lo que salga
// se guarda en tu colección digital (aparte de tus cartas físicas).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import clsx from 'clsx';
import { toast } from 'sonner';
import { Button, HoloCard, eur } from './ui.jsx';
import { L } from './i18n.js';
import { getSets, getSet, getSetRarities, logoFallback, langTag, cardLang, img } from './lib/tcgdex.js';
import { getLatestPrices } from './lib/supabase.js';
import { openPack, TIER_LABEL, isHit, eraOf } from './lib/packs.js';
import { BinderView } from './binders.jsx';

const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const hue = (id) => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
// Imagen de TCGdex: primero en el idioma elegido; si TCGdex no la tiene, la inglesa (misma ilustración)
const toEn = (u) => u?.replace(/assets\.tcgdex\.net\/(es|fr|de|it|pt)\//, 'assets.tcgdex.net/en/');
const sized = (u, q) => u?.replace(/\/(low|high)\.(webp|png|jpg)$/, `/${q}.webp`);
function CardImg({ c, q = 'high', className }) {
  const first = sized(c.src, q);
  const [src, setSrc] = useState(first);
  useEffect(() => { setSrc(first); }, [first]);
  const fail = () => { const en = toEn(src); setSrc(en && en !== src ? en : null); };
  if (!src) return <div className={clsx('pk-ph', className)}><b>{c.name}</b><small>{c.localId}</small></div>;
  return <img className={className} src={src} alt={c.name} draggable="false" decoding="async" onError={fail} />;
}

const GLOW = { RR: '#8fd0ff', ACE: '#ff7ad9', IR: '#7cf3c0', UR: '#c9b6ff', SIR: '#ffcf5c', HR: '#ffd700' };

export function PacksPage({ lang, session, onAuth, digital, onAdd, onOpenCard }) {
  const [view, setView] = useState('abrir'); // abrir | digital
  const [sets, setSets] = useState(null);
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState(null); // { set, cards }
  const [loading, setLoading] = useState(null); // progreso 0-1 al preparar un set
  const [pack, setPack] = useState(null); // cartas del sobre abierto
  const [stage, setStage] = useState('closed'); // closed | tearing | reveal | summary
  const [idx, setIdx] = useState(0);
  const [prices, setPrices] = useState({});
  const [binder, setBinder] = useState(null); // { setId, lang }
  const cl = cardLang(lang);

  useEffect(() => { getSets(cl).then((s) => setSets(s.filter((x) => (x.official ?? x.total ?? 0) >= 20))).catch(() => setSets([])); }, [cl]);

  const choose = async (s) => {
    setLoading(0);
    try {
      const [own, rar] = await Promise.all([getSet(s.id, cl).catch(() => getSet(s.id, 'en').catch(() => null)), getSetRarities(s.id, cl, (p) => setLoading(p)).catch(() => new Map())]);
      // si TCGdex aún no tiene el set completo en este idioma, se usa el inglés (mismas cartas e ilustraciones)
      let set = own, useLang = cl;
      if ((set?.cards?.length ?? 0) < 10 && cl !== 'en' && cl !== 'ja') { set = await getSet(s.id, 'en').catch(() => null); useLang = 'en'; }
      // imagen y rareza: la del set y, si falta, la de la ficha de cada carta en TCGdex
      const cards = (set?.cards ?? []).filter((c) => c?.id).map((c) => {
        const info = rar.get(c.id) || {};
        return { ...c, name: c.name || info.name || c.localId, src: c.src || img(info.image, 'low'), rarity: info.rarity ?? null };
      }).filter((c) => c.src);
      if (cards.length < 10) throw new Error('empty');
      if (useLang !== cl) toast(L('Este set aún no está completo en tu idioma: se abre en inglés', 'This set isn’t complete in your language yet: opening it in English'));
      setChosen({ set, cards, lang: useLang });
      setStage('closed'); setPack(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch { toast(L('TCGdex aún no tiene las cartas de este set con imagen', 'TCGdex doesn’t have this set’s cards with images yet')); }
    setLoading(null);
  };

  const owned = useMemo(() => new Set(digital.map((d) => `${d.card_id}|${d.lang}`)), [digital]);
  const open = () => {
    const pl = chosen.lang ?? cl;
    const p = openPack(chosen.set, chosen.cards, pl).filter((c) => c?.id).map((c) => ({ ...c, isNew: !owned.has(`${c.id}|${pl}`) }));
    setPack(p); setIdx(0); setPrices({});
    setStage(reduced ? 'reveal' : 'tearing');
    if (!reduced) setTimeout(() => setStage('reveal'), 650);
    p.forEach((c) => { const i = new Image(); i.src = sized(c.src, 'high'); });
    onAdd(p, chosen.set.id, pl); // se guarda ya, aunque cierres antes de verlas todas
    getLatestPrices([...new Set(p.map((c) => c.id))]).then((rows) => setPrices(Object.fromEntries(rows.map((r) => [r.card_id, r])))).catch(() => {});
  };
  const next = () => (idx < pack.length - 1 ? setIdx(idx + 1) : setStage('summary'));
  const priceOf = (c) => { const r = prices[c.id]; return r ? Number((c.reverse ? r.cm_trend_holo : null) ?? r.cm_trend ?? 0) : null; };
  const packValue = pack?.reduce((a, c) => a + (priceOf(c) ?? 0), 0) ?? 0;

  // ---------- Colección digital ----------
  const digitalSets = useMemo(() => {
    const m = new Map();
    digital.forEach((d) => { const k = `${d.set_id}|${d.lang}`; const g = m.get(k) ?? { setId: d.set_id, lang: d.lang, cards: 0, copies: 0 }; g.cards++; g.copies += d.qty; m.set(k, g); });
    return [...m.values()];
  }, [digital]);
  const setInfo = (id) => sets?.find((s) => s.id === id);

  if (binder) {
    const ownedCards = digital.filter((d) => d.set_id === binder.setId && d.lang === binder.lang).map((d) => ({ id: d.card_id, lang: d.lang, setId: d.set_id, count: d.qty }));
    return (
      <BinderView setId={binder.setId} lang={binder.lang} owned={ownedCards} query="" backLabel={L('Colección digital', 'Digital collection')}
        title={L('Colección digital', 'Digital collection')} onBack={() => setBinder(null)} onLang={(l) => setBinder({ ...binder, lang: l })}
        onOpenOwned={(c) => onOpenCard(c.id, binder.lang)} onOpenMissing={(c) => onOpenCard(c.id, binder.lang)} />
    );
  }

  return (
    <section className="page packs">
      <header className="page-head">
        <h1>{L('Sobres', 'Packs')}</h1>
        {!(view === 'abrir' && chosen) && <p className="lead">{L('Abre sobres virtuales de cualquier set, con probabilidades parecidas a las de un sobre de verdad. Lo que salga va a tu colección digital.', 'Open virtual packs from any set, with odds close to real packs. Whatever you pull goes to your digital collection.')}</p>}
      </header>
      <div className="seg-choice packs-tabs" role="tablist">
        <button role="tab" aria-selected={view === 'abrir'} className={clsx(view === 'abrir' && 'is-on')} onClick={() => setView('abrir')}>{L('Abrir sobres', 'Open packs')}</button>
        <button role="tab" aria-selected={view === 'digital'} className={clsx(view === 'digital' && 'is-on')} onClick={() => setView('digital')}>{L(`Colección digital · ${digital.length}`, `Digital collection · ${digital.length}`)}</button>
      </div>
      {!session && <p className="packs-note">{L('Sin cuenta, tu colección digital se guarda solo en este navegador. ', 'Without an account, your digital collection is saved only in this browser. ')}<button className="text-btn inline" onClick={onAuth}>{L('Crea una cuenta', 'Create an account')}</button>{L(' para no perderla.', ' to keep it.')}</p>}

      {view === 'digital' && (
        digitalSets.length ? (
          <div className="pk-grid">
            {digitalSets.map((g) => {
              const s = setInfo(g.setId);
              return (
                <button key={g.setId + g.lang} className="pk-set" onClick={() => setBinder({ setId: g.setId, lang: g.lang })}>
                  {s?.logo ? <img src={s.logo} alt="" onError={logoFallback} /> : <span className="pk-noimg">{g.setId}</span>}
                  <b>{s?.name ?? g.setId} · {langTag(g.lang)}</b>
                  <small>{L(`${g.cards} de ${s?.total ?? '—'} cartas · ${g.copies} copias`, `${g.cards} of ${s?.total ?? '—'} cards · ${g.copies} copies`)}</small>
                </button>
              );
            })}
          </div>
        ) : <div className="empty big"><b>{L('Aún no has abierto ningún sobre', 'You haven’t opened any packs yet')}</b><p>{L('Elige un set en «Abrir sobres» y prueba suerte.', 'Pick a set in “Open packs” and try your luck.')}</p></div>
      )}

      {view === 'abrir' && !chosen && (
        <>
          <input className="input input-lg pk-search" placeholder={L('Buscar set…', 'Search set…')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={L('Buscar set', 'Search set')} />
          {loading != null && <div className="pk-loading" role="status"><span style={{ width: `${Math.round(loading * 100)}%` }} />{L('Preparando el sobre…', 'Preparing the pack…')}</div>}
          {!sets ? <p className="muted">{L('Cargando sets…', 'Loading sets…')}</p> : (
            <div className="pk-grid">
              {sets.filter((s) => !q || s.name.toLowerCase().includes(q.toLowerCase())).slice(0, 60).map((s) => (
                <button key={s.id} className="pk-set" disabled={loading != null} onClick={() => choose(s)}>
                  {s.logo ? <img src={s.logo} alt="" loading="lazy" onError={logoFallback} /> : <span className="pk-noimg">{s.name}</span>}
                  <b>{s.name}</b>
                  <small>{L(`${s.total ?? '—'} cartas`, `${s.total ?? '—'} cards`)}</small>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {view === 'abrir' && chosen && (
        <div className="pk-stage">
          <button className="back-link" onClick={() => { setChosen(null); setPack(null); setStage('closed'); }}>← {L('Elegir otro set', 'Pick another set')}</button>

          {(stage === 'closed' || stage === 'tearing') && (
            <div className="pk-open">
              <button className={clsx('pk-pack', stage === 'tearing' && 'is-tearing')} style={{ '--h': hue(chosen.set.id) }} onClick={open} disabled={stage === 'tearing'} aria-label={L('Abrir sobre', 'Open pack')}>
                <span className="pk-top" aria-hidden="true" />
                <span className="pk-body">
                  {chosen.set.logo ? <img src={chosen.set.logo} alt="" onError={logoFallback} /> : <b>{chosen.set.name}</b>}
                  <small>{['jp', 'cel30'].includes(eraOf(chosen.set, chosen.lang ?? cl)) ? L('5 cartas', '5 cards') : L('10 cartas', '10 cards')}</small>
                </span>
              </button>
              <p className="pk-hint">{L('Toca el sobre para abrirlo', 'Tap the pack to open it')}</p>
              <p className="footnote center">{L('Probabilidades aproximadas según aperturas reales publicadas. Las cartas son digitales: no tienen valor de cambio.', 'Approximate odds based on published real openings. Cards are digital: they have no trade value.')}</p>
            </div>
          )}

          {stage === 'reveal' && pack && (
            <div className="pk-reveal">
              <p className="pk-count">{idx + 1} / {pack.length}</p>
              <button className="pk-card-btn" onClick={next} aria-label={L('Siguiente carta', 'Next card')}>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div key={idx} className={clsx('pk-card', isHit(pack[idx].tier) && 'is-hit')} style={{ '--glow': GLOW[pack[idx].tier] ?? 'transparent' }}
                    initial={reduced ? false : { opacity: 0, y: 40, rotateY: 90, scale: 0.92 }} animate={{ opacity: 1, y: 0, rotateY: 0, scale: 1 }}
                    exit={reduced ? undefined : { opacity: 0, x: -120, rotate: -8, transition: { duration: 0.22 } }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
                    {isHit(pack[idx].tier) ? <HoloCard c={{ ...pack[idx], src: sized(pack[idx].src, 'high') }} tilt={18} /> : <CardImg c={pack[idx]} q="high" />}
                  </motion.div>
                </AnimatePresence>
              </button>
              <p className={clsx('pk-tag', isHit(pack[idx].tier) && 'is-hit')}>
                {pack[idx].pika ? 'Pikachu' : pack[idx].reverse ? L('Holo inversa', 'Reverse holo') : TIER_LABEL(L)[pack[idx].tier]}{pack[idx].isNew ? ` · ${L('Nueva', 'New')}` : ''}
              </p>
              <div className="pk-actions">
                <Button variant="ghost" onClick={() => setStage('summary')}>{L('Ver todas', 'Show all')}</Button>
                <Button onClick={next}>{idx < pack.length - 1 ? L('Siguiente', 'Next') : L('Ver resumen', 'See summary')}</Button>
              </div>
            </div>
          )}

          {stage === 'summary' && pack && (
            <div className="pk-summary">
              <div className="pk-sum-head">
                <span>{L('Valor del sobre (Cardmarket)', 'Pack value (Cardmarket)')}</span>
                <b>{Object.keys(prices).length ? eur(packValue) : '—'}</b>
              </div>
              <div className="pk-sum-grid">
                {pack.map((c, i) => (
                  <button key={i} className={clsx('pk-mini', isHit(c.tier) && 'is-hit')} style={{ '--glow': GLOW[c.tier] ?? 'transparent' }} onClick={() => onOpenCard(c.id, chosen.lang ?? cl)}>
                    <CardImg c={c} q="low" />
                    {c.isNew && <em>{L('Nueva', 'New')}</em>}
                    <small>{c.pika ? 'Pikachu' : c.reverse ? L('Inversa', 'Reverse') : TIER_LABEL(L)[c.tier]}{priceOf(c) ? ` · ${eur(priceOf(c))}` : ''}</small>
                  </button>
                ))}
              </div>
              <div className="pk-actions">
                <Button variant="secondary" onClick={() => { setView('digital'); setStage('closed'); }}>{L('Ver colección digital', 'See digital collection')}</Button>
                <Button onClick={() => { setStage('closed'); setPack(null); }}>{L('Abrir otro sobre', 'Open another pack')}</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
