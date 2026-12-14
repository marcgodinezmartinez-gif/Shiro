// Explorar: directorio de sets, página pública de cada set y buscador de cartas con filtros.
import React, { useEffect, useMemo, useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { Input } from '@base-ui/react/input';
import clsx from 'clsx';
import { Button, HoloCard, Icon, eur } from './ui.jsx';
import { T, L, LOCALE } from './i18n.js';
import { getRarities, getSet, getSets, getTypes, langName, logoFallback, queryCards } from './lib/tcgdex.js';
import { getSetPrices } from './lib/supabase.js';
import { LangChips } from './binders.jsx';

const defaultCardLang = (lang) => (lang === 'en' ? 'en' : 'es');
const ownedKey = (id, l) => `${id}|${l}`;

/* ---------- Directorio de sets ---------- */
export function SetsDirectory({ lang, onOpenSet }) {
  const [cl, setCl] = useState(defaultCardLang(lang));
  const [q, setQ] = useState('');
  const [sets, setSets] = useState({ list: [], state: 'loading' });
  useEffect(() => {
    let live = true;
    setSets((s) => ({ ...s, state: 'loading' }));
    getSets(cl).then((list) => live && setSets({ list, state: 'done' })).catch(() => live && setSets({ list: [], state: 'error' }));
    return () => { live = false; };
  }, [cl]);
  const ql = q.trim().toLowerCase();
  const list = sets.list.filter((s) => !ql || s.name.toLowerCase().includes(ql) || s.id.toLowerCase().includes(ql));
  return (
    <>
      <div className="explore-controls">
        <LangChips value={cl} onChange={setCl} label={L('Idioma de las cartas', 'Card language')} />
        <label className="search">
          <Icon.search />
          <span className="sr">{L('Buscar set', 'Search set')}</span>
          <Input className="input" placeholder={L('Nombre o código del set', 'Set name or code')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      {sets.state === 'error' && <div className="empty"><b>{L('No se pudo cargar la lista de sets', 'Could not load the set list')}</b><p>{L('Revisa tu conexión y vuelve a intentarlo.', 'Check your connection and try again.')}</p></div>}
      {sets.state === 'loading' && <div className="set-grid" aria-busy="true">{Array.from({ length: 12 }, (_, i) => <div key={i} className="set-card is-loading" />)}</div>}
      {sets.state === 'done' && (
        list.length === 0
          ? <div className="empty"><b>{L('Ningún set se llama así', 'No set matches that name')}</b><p>{L('Prueba con el código, por ejemplo sv03.5.', 'Try the code, for example sv03.5.')}</p></div>
          : (
            <div className="set-grid">
              {list.map((s) => (
                <button key={s.id} className="set-card" onClick={() => onOpenSet(s.id, cl)}>
                  <span className="set-card-logo">{s.logo ? <img src={s.logo} alt="" loading="lazy" onError={logoFallback} /> : <span className="binder-logo-ph" />}</span>
                  <span className="set-card-name">{s.name}</span>
                  <span className="set-card-meta">{s.total ? L(`${s.total} cartas`, `${s.total} cards`) : ''}<span className="muted"> · {s.id}</span></span>
                </button>
              ))}
            </div>
          )
      )}
    </>
  );
}

/* ---------- Página pública de un set ---------- */
export function SetPage({ setId, lang, owned, session, onOpenCard, onLang, onAddBinder, onBack, hasBinder }) {
  const [set, setSet] = useState(null);
  const [state, setState] = useState('loading');
  const [prices, setPrices] = useState(new Map());
  const [show, setShow] = useState('todas');
  const [sort, setSort] = useState('num');

  useEffect(() => {
    let live = true;
    setState('loading');
    getSet(setId, lang).then((s) => { if (!live) return; setSet(s); setState(s ? 'done' : 'missing'); }).catch(() => live && setState('error'));
    return () => { live = false; };
  }, [setId, lang]);
  useEffect(() => {
    let live = true;
    getSetPrices(setId).then((rows) => live && setPrices(new Map(rows.map((r) => [r.card_id, r])))).catch(() => {});
    return () => { live = false; };
  }, [setId]);

  const mine = new Set(owned.filter((c) => c.lang === lang).map((c) => c.id));
  const priceOf = (id) => {
    const p = prices.get(id);
    const v = p?.cm_trend ?? p?.cm_trend_holo;
    return v != null ? Number(v) : null;
  };
  const cards = set?.cards ?? [];
  const total = cards.reduce((a, c) => a + (priceOf(c.id) ?? 0), 0);
  const priced = cards.filter((c) => priceOf(c.id) != null).length;
  const chase = useMemo(() => [...cards].filter((c) => priceOf(c.id) != null).sort((a, b) => priceOf(b.id) - priceOf(a.id)).slice(0, 10), [cards, prices]);
  const have = cards.filter((c) => mine.has(c.id)).length;
  const haveValue = cards.filter((c) => mine.has(c.id)).reduce((a, c) => a + (priceOf(c.id) ?? 0), 0);
  const list = cards
    .filter((c) => show === 'todas' || (show === 'tengo' ? mine.has(c.id) : !mine.has(c.id)))
    .sort((a, b) => (sort === 'precio' ? (priceOf(b.id) ?? -1) - (priceOf(a.id) ?? -1) : 0));
  const priceDay = [...prices.values()][0]?.day;

  return (
    <section className="page set-page">
      {onBack && <button className="back-link" onClick={onBack}>← {L('Todos los sets', 'All sets')}</button>}
      <header className="binder-head">
        <div className="binder-head-title">
          {set?.logo ? <img className="binder-head-logo" src={set.logo} alt="" onError={logoFallback} /> : null}
          <div>
            <h1>{set?.name ?? (state === 'loading' ? L('Cargando…', 'Loading…') : setId)}</h1>
            <p className="lead">
              {[set?.serie, set?.releaseDate && new Date(set.releaseDate).toLocaleDateString(LOCALE(), { year: 'numeric', month: 'long' }), set && L(`${set.total} cartas`, `${set.total} cards`)].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <LangChips value={lang} onChange={onLang} label={L('Idioma del set', 'Set language')} />
      </header>

      {state === 'done' && (
        <>
          <dl className="set-stats">
            <div>
              <dt>{L('Valor del set completo', 'Complete set value')}</dt>
              <dd>{priced ? eur(Math.round(total)) : '—'}</dd>
              <small>{priced ? L(`Suma de ${priced} cartas con precio en Cardmarket.`, `Sum of ${priced} cards priced on Cardmarket.`) : L('Aún no hay precios guardados para este set.', 'No saved prices for this set yet.')}</small>
            </div>
            {session && (
              <div>
                <dt>{L('Tu progreso', 'Your progress')}</dt>
                <dd>{have}<span className="of"> / {cards.length}</span></dd>
                <div className="meter" aria-hidden="true"><span style={{ width: `${cards.length ? Math.max((have / cards.length) * 100, have ? 2 : 0) : 0}%` }} /></div>
                <small>{have ? L(`Lo que tienes vale ${eur(haveValue)}.`, `What you own is worth ${eur(haveValue)}.`) : L('Aún no tienes cartas de este set.', 'You have no cards from this set yet.')}</small>
              </div>
            )}
            <div className="set-stats-cta">
              {hasBinder
                ? <span className="muted">{L('Ya tienes una carpeta de este set.', 'You already have a binder for this set.')}</span>
                : <Button onClick={() => onAddBinder(setId, lang)}>{L(`Crear carpeta en ${langName(lang).toLowerCase()}`, `Create ${langName(lang)} binder`)}</Button>}
            </div>
          </dl>

          {chase.length > 0 && (
            <>
              <h2 className="sub-h">{L('Las más caras', 'Most valuable')}</h2>
              <div className="chase-row">
                {chase.map((c, i) => (
                  <button key={c.id} className="chase-card" onClick={() => onOpenCard(c.id, lang)}>
                    <span className="chase-rank">{i + 1}</span>
                    <HoloCard c={c} tilt={10} />
                    <span className="tile-meta"><span>{c.name}</span><b>{eur(priceOf(c.id))}</b></span>
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="coll-head">
            <h2 className="sub-h">{L('Lista del set', 'Set checklist')}</h2>
            <div className="row-gap">
              {session && (
                <Tabs.Root value={show} onValueChange={setShow}>
                  <Tabs.List className="seg" aria-label={T('Mostrar')}>
                    <Tabs.Tab value="todas" className="seg-tab">{T('Todas')}</Tabs.Tab>
                    <Tabs.Tab value="tengo" className="seg-tab">{T('Las tengo')}</Tabs.Tab>
                    <Tabs.Tab value="faltan" className="seg-tab">{T('Me faltan')}</Tabs.Tab>
                    <Tabs.Indicator className="seg-indicator" />
                  </Tabs.List>
                </Tabs.Root>
              )}
              <Tabs.Root value={sort} onValueChange={setSort}>
                <Tabs.List className="seg" aria-label={L('Ordenar', 'Sort')}>
                  <Tabs.Tab value="num" className="seg-tab">{L('Número', 'Number')}</Tabs.Tab>
                  <Tabs.Tab value="precio" className="seg-tab">{L('Precio', 'Price')}</Tabs.Tab>
                  <Tabs.Indicator className="seg-indicator" />
                </Tabs.List>
              </Tabs.Root>
            </div>
          </div>
          <div className="grid">
            {list.map((c) => (
              <button key={c.id} className={clsx('tile', session && !mine.has(c.id) && 'is-missing')} onClick={() => onOpenCard(c.id, lang)}>
                <HoloCard c={c} tilt={10} />
                {mine.has(c.id) && <span className="tile-new">{T('La tienes')}</span>}
                <span className="tile-meta"><span>{c.name}</span><b>{priceOf(c.id) != null ? eur(priceOf(c.id)) : c.num}</b></span>
              </button>
            ))}
          </div>
          <p className="footnote">{priceDay ? L(`Precios de tendencia en Cardmarket del ${new Date(priceDay).toLocaleDateString(LOCALE())}, en euros. Datos e imágenes de TCGdex.`, `Cardmarket trend prices from ${new Date(priceDay).toLocaleDateString(LOCALE())}, in euros. Data and images from TCGdex.`) : L('Datos e imágenes de TCGdex.', 'Data and images from TCGdex.')}</p>
        </>
      )}
      {state === 'loading' && <div className="grid" aria-busy="true">{Array.from({ length: 12 }, (_, i) => <div key={i} className="tile"><div className="ghost-card is-loading" /></div>)}</div>}
      {(state === 'missing' || state === 'error') && (
        <div className="empty">
          <b>{state === 'missing' ? L(`Este set no existe en ${langName(lang).toLowerCase()}`, `This set isn't available in ${langName(lang)}`) : L('No se pudo cargar el set', 'Could not load the set')}</b>
          <p>{state === 'missing' ? L('Prueba con otro idioma.', 'Try another language.') : L('Revisa tu conexión y vuelve a intentarlo.', 'Check your connection and try again.')}</p>
        </div>
      )}
    </section>
  );
}

/* ---------- Buscador de cartas con filtros ---------- */
export function CardExplorer({ lang, owned, query, setQuery, pokemon, onOpenCard, onClearPokemon }) {
  const [cl, setCl] = useState(defaultCardLang(lang));
  const [types, setTypes] = useState([]);
  const [rarities, setRarities] = useState([]);
  const [f, setF] = useState({ types: '', rarity: '', illustrator: '' });
  const [res, setRes] = useState({ list: [], page: 1, more: false, state: 'idle' });
  const name = query.trim();
  const dexId = pokemon?.dexId;
  const active = name.length >= 2 || dexId || f.types || f.rarity || f.illustrator.trim().length >= 3;
  const own = new Set(owned.map((c) => ownedKey(c.id, c.lang)));

  useEffect(() => {
    getTypes(cl).then(setTypes).catch(() => setTypes([]));
    getRarities(cl).then(setRarities).catch(() => setRarities([]));
    setF((x) => ({ ...x, types: '', rarity: '' }));
  }, [cl]);

  const filters = { name: dexId ? '' : name, dexId, types: f.types, rarity: f.rarity, illustrator: f.illustrator.trim() };
  const fkey = JSON.stringify([filters, cl]);
  useEffect(() => {
    if (!active) { setRes({ list: [], page: 1, more: false, state: 'idle' }); return; }
    const ctl = new AbortController();
    setRes((r) => ({ ...r, state: 'loading' }));
    const t = setTimeout(() => {
      queryCards(filters, cl, 1, ctl.signal)
        .then((list) => setRes({ list, page: 1, more: list.length >= 50, state: 'done' }))
        .catch((e) => { if (e.name !== 'AbortError') setRes({ list: [], page: 1, more: false, state: 'error' }); });
    }, 300);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [fkey]);

  const loadMore = () => {
    const next = res.page + 1;
    setRes((r) => ({ ...r, state: 'more' }));
    queryCards(filters, cl, next)
      .then((list) => setRes((r) => ({ list: [...r.list, ...list.filter((c) => !r.list.some((x) => x.id === c.id))], page: next, more: list.length >= 50, state: 'done' })))
      .catch(() => setRes((r) => ({ ...r, state: 'done', more: false })));
  };

  return (
    <>
      {pokemon && (
        <div className="pokemon-head">
          <h2>{L(`Todas las cartas de ${pokemon.name}`, `Every ${pokemon.name} card`)}</h2>
          <button className="text-btn" onClick={onClearPokemon}>{L('Quitar filtro', 'Clear filter')}</button>
        </div>
      )}
      <div className="explore-controls">
        <LangChips value={cl} onChange={setCl} label={L('Idioma de las cartas', 'Card language')} />
        <div className="filters">
          {!pokemon && (
            <label className="search filter-name">
              <Icon.search />
              <span className="sr">{L('Nombre', 'Name')}</span>
              <Input className="input" placeholder={L('Nombre, por ejemplo Charizard', 'Name, for example Charizard')} value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          )}
          <label className="field-inline">
            <span className="sr">{L('Tipo', 'Type')}</span>
            <select className="input select" value={f.types} onChange={(e) => setF({ ...f, types: e.target.value })}>
              <option value="">{L('Cualquier tipo', 'Any type')}</option>
              {types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="field-inline">
            <span className="sr">{L('Rareza', 'Rarity')}</span>
            <select className="input select" value={f.rarity} onChange={(e) => setF({ ...f, rarity: e.target.value })}>
              <option value="">{L('Cualquier rareza', 'Any rarity')}</option>
              {rarities.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label className="field-inline">
            <span className="sr">{L('Ilustrador', 'Illustrator')}</span>
            <Input className="input" placeholder={L('Ilustrador', 'Illustrator')} value={f.illustrator} onChange={(e) => setF({ ...f, illustrator: e.target.value })} />
          </label>
        </div>
      </div>

      {!active ? (
        <div className="empty"><b>{L('Busca por nombre o usa los filtros', 'Search by name or use the filters')}</b><p>{L('Por ejemplo: todas las Special Illustration Rare de tipo Fuego.', 'For example: every Fire-type Special Illustration Rare.')}</p></div>
      ) : res.state === 'error' ? (
        <div className="empty"><b>{L('No se pudo buscar', 'Search failed')}</b><p>{L('Revisa tu conexión y vuelve a intentarlo.', 'Check your connection and try again.')}</p></div>
      ) : res.state === 'loading' && !res.list.length ? (
        <div className="grid" aria-busy="true">{Array.from({ length: 12 }, (_, i) => <div key={i} className="tile"><div className="ghost-card is-loading" /></div>)}</div>
      ) : res.list.length === 0 && res.state === 'done' ? (
        <div className="empty"><b>{L('Ninguna carta cumple esos filtros', 'No card matches those filters')}</b><p>{L('Quita algún filtro o prueba en otro idioma.', 'Remove a filter or try another language.')}</p></div>
      ) : (
        <>
          <p className="result-count" aria-live="polite">{L(`${res.list.length}${res.more ? '+' : ''} cartas`, `${res.list.length}${res.more ? '+' : ''} cards`)}</p>
          <div className={clsx('grid', res.state === 'loading' && 'is-stale')}>
            {res.list.map((c) => (
              <button key={c.id} className="tile" onClick={() => onOpenCard(c.id, cl)}>
                <HoloCard c={c} tilt={12} />
                {own.has(ownedKey(c.id, cl)) && <span className="tile-new">{T('La tienes')}</span>}
                <span className="tile-meta"><span>{c.name}</span><b>{c.localId}</b></span>
              </button>
            ))}
          </div>
          {res.more && <div className="load-more"><Button variant="secondary" onClick={loadMore} disabled={res.state === 'more'}>{L('Cargar más', 'Load more')}</Button></div>}
          <p className="footnote">{L('Datos e imágenes de TCGdex.', 'Data and images from TCGdex.')}</p>
        </>
      )}
    </>
  );
}

/* ---------- Pestaña Explorar ---------- */
export function Explore({ mode, setMode, lang, owned, query, setQuery, pokemon, onClearPokemon, onOpenCard, onOpenSet }) {
  return (
    <section className="page">
      <div className="explore-head">
        <h1>{L('Explorar', 'Explore')}</h1>
        <Tabs.Root value={mode} onValueChange={setMode}>
          <Tabs.List className="seg" aria-label={L('Qué explorar', 'What to explore')}>
            <Tabs.Tab value="sets" className="seg-tab">{L('Sets', 'Sets')}</Tabs.Tab>
            <Tabs.Tab value="cartas" className="seg-tab">{L('Cartas', 'Cards')}</Tabs.Tab>
            <Tabs.Indicator className="seg-indicator" />
          </Tabs.List>
        </Tabs.Root>
      </div>
      <p className="lead">{mode === 'sets'
        ? L('Todos los sets publicados, con su valor y sus cartas más caras.', 'Every released set, with its value and most valuable cards.')
        : L('Busca cualquier carta por nombre, tipo, rareza o ilustrador.', 'Find any card by name, type, rarity or illustrator.')}</p>
      {mode === 'sets'
        ? <SetsDirectory lang={lang} onOpenSet={onOpenSet} />
        : <CardExplorer lang={lang} owned={owned} query={query} setQuery={setQuery} pokemon={pokemon} onOpenCard={onOpenCard} onClearPokemon={onClearPokemon} />}
    </section>
  );
}
