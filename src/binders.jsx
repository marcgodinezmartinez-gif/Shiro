// Carpetas por set e idioma: estantería, carpeta abierta y alta de carpeta nueva.
import React, { useEffect, useMemo, useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { Drawer } from '@base-ui/react/drawer';
import { Input } from '@base-ui/react/input';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import clsx from 'clsx';
import { Button, HoloCard, Icon, Logo, Sheet, eur } from './ui.jsx';
import { T, L, LOCALE } from './i18n.js';
import { CARD_LANGS, getSet, getSets, langName, langTag, logoFallback } from './lib/tcgdex.js';
import { CollectionBody, ListView, Pocket } from './binder.jsx';

// La carpeta de ejemplo (30th Celebration japonés, imágenes locales)
export const LOCAL_SET = { id: 'local-30th', name: '30th Celebration', total: 103, logo: null };
export const keyOf = (setId, lang) => `${setId}|${lang}`;

// Nombre, logo y tamaño de cada set, por idioma (de la lista de sets, con caché)
function useSetMeta(langs) {
  const [meta, setMeta] = useState({});
  const wanted = [...new Set(langs)].sort().join(',');
  useEffect(() => {
    let live = true;
    wanted.split(',').filter(Boolean).forEach((l) => {
      getSets(l).then((list) => {
        if (!live) return;
        setMeta((m) => ({ ...m, ...Object.fromEntries(list.map((s) => [keyOf(s.id, l), s])) }));
      }).catch(() => {});
    });
    return () => { live = false; };
  }, [wanted]);
  return meta;
}

export function LangChips({ value, onChange, label }) {
  return (
    <div className="lang-chips" role="radiogroup" aria-label={label}>
      {CARD_LANGS.map(([code, name, tag]) => (
        <button key={code} role="radio" aria-checked={value === code} className={clsx('lang-chip', value === code && 'is-on')} onClick={() => onChange(code)} title={name}>
          {tag}
        </button>
      ))}
    </div>
  );
}

/* ---------- Estantería: una carpeta por set e idioma ---------- */
export function Shelf({ binderRows, owned, onOpenBinder, onNew, readOnly, title }) {
  const groups = useMemo(() => {
    const map = new Map();
    const touch = (setId, lang, t) => {
      const k = keyOf(setId, lang);
      if (!map.has(k)) map.set(k, { setId, lang, cards: [], t });
      return map.get(k);
    };
    binderRows.forEach((b) => touch(b.set_id, b.lang, b.created_at));
    owned.forEach((c) => { if (c.setId) touch(c.setId, c.lang, '').cards.push(c); });
    return [...map.values()];
  }, [binderRows, owned]);
  const meta = useSetMeta(groups.filter((g) => g.setId !== LOCAL_SET.id).map((g) => g.lang));

  return (
    <>
      <div className="coll-head">
        <h2>{title ?? L('Mis carpetas', 'My binders')}</h2>
        {!readOnly && <Button variant="secondary" onClick={onNew}>{L('Nueva carpeta', 'New binder')}</Button>}
      </div>
      {groups.length === 0 ? (
        readOnly ? (
          <div className="empty"><b>{L('Aún no tiene carpetas', 'No binders yet')}</b></div>
        ) : (
        <div className="empty">
          <b>{L('Aún no tienes carpetas', 'No binders yet')}</b>
          <p>{L('Crea una por cada set que coleccionas, en el idioma de tus cartas.', 'Create one for each set you collect, in the language of your cards.')}</p>
          <Button onClick={onNew}>{L('Crear mi primera carpeta', 'Create my first binder')}</Button>
        </div>
        )
      ) : (
        <div className="shelf">
          {groups.map((g) => {
            const m = g.setId === LOCAL_SET.id ? LOCAL_SET : meta[keyOf(g.setId, g.lang)];
            const total = m?.total ?? null;
            const have = g.cards.length;
            const value = g.cards.reduce((a, c) => a + (c.worth ?? c.raw ?? 0), 0);
            const pct = total ? Math.min(100, (have / total) * 100) : 0;
            return (
              <button key={keyOf(g.setId, g.lang)} className="binder-tile" onClick={() => onOpenBinder(g.setId, g.lang)}>
                <span className="binder-spine" aria-hidden="true" />
                <span className="binder-logo">
                  {m?.logo ? <img src={m.logo} alt="" loading="lazy" onError={logoFallback} /> : g.setId === LOCAL_SET.id ? <Logo size={34} /> : <span className="binder-logo-ph" />}
                </span>
                <span className="binder-name">{m?.name ?? g.setId}</span>
                <span className="binder-lang">{langTag(g.lang)} · {langName(g.lang)}</span>
                <span className="binder-meter" aria-hidden="true"><span style={{ width: `${Math.max(pct, have ? 3 : 0)}%` }} /></span>
                <span className="binder-stats">
                  <span>{total ? L(`${have} de ${total}`, `${have} of ${total}`) : L(`${have} cartas`, `${have} cards`)}</span>
                  <b>{value ? eur(value) : ''}</b>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ---------- Carpeta abierta ---------- */
const PER_SPREAD = 18;

function MissingPocket({ c, onOpen }) {
  return (
    <button className="pocket is-missing-card" onClick={() => onOpen(c)} aria-label={L(`${c.name}, ${c.num}. No la tienes`, `${c.name}, ${c.num}. Missing`)}>
      {c.src ? <img src={c.src} alt="" loading="lazy" /> : null}
      <span className="pocket-num">{c.localId}</span>
    </button>
  );
}

export function BinderView({ setId, lang, owned, query, fresh, onBack, onLang, onOpenOwned, onOpenMissing, onRemoveBinder, title: ownerTitle, backLabel }) {
  const local = setId === LOCAL_SET.id;
  const [set, setSet] = useState(null);
  const [state, setState] = useState('loading');
  const [view, setView] = useState('carpeta');
  const [show, setShow] = useState('todas');
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (local) return;
    let live = true;
    setState('loading'); setPage(0);
    getSet(setId, lang)
      .then((s) => { if (!live) return; setSet(s); setState(s ? 'done' : 'missing'); })
      .catch(() => live && setState('error'));
    return () => { live = false; };
  }, [setId, lang, local]);

  const mine = owned.filter((c) => c.setId === setId && c.lang === lang);
  const byId = new Map(mine.map((c) => [c.id, c]));
  const value = mine.reduce((a, c) => a + (c.worth ?? c.raw ?? 0), 0);
  const title = local ? LOCAL_SET.name : set?.name ?? '';
  const total = local ? LOCAL_SET.total : set?.total ?? 0;

  const q = query.trim().toLowerCase();
  const slots = (set?.cards ?? [])
    .filter((c) => !q || c.name.toLowerCase().includes(q) || c.localId.toLowerCase().includes(q))
    .filter((c) => show === 'todas' || (show === 'tengo' ? byId.has(c.id) : !byId.has(c.id)));
  const pages = Math.max(1, Math.ceil(slots.length / PER_SPREAD));
  const p = Math.min(page, pages - 1);
  const shown = slots.slice(p * PER_SPREAD, p * PER_SPREAD + PER_SPREAD);
  useEffect(() => { setPage(0); }, [show, q]);

  return (
    <section className="page binder-page">
      <button className="back-link" onClick={onBack}>← {backLabel ?? L('Mis carpetas', 'My binders')}</button>
      {ownerTitle && <p className="binder-owner">{ownerTitle}</p>}
      <header className="binder-head">
        <div className="binder-head-title">
          {set?.logo ? <img className="binder-head-logo" src={set.logo} alt="" onError={logoFallback} /> : null}
          <div>
            <h1>{title || L('Cargando…', 'Loading…')}</h1>
            <p className="lead">{set?.serie ? `${set.serie}. ` : ''}{L(`Edición en ${langName(lang).toLowerCase()}.`, `${langName(lang)} edition.`)}</p>
          </div>
        </div>
        {!local && <LangChips value={lang} onChange={onLang} label={L('Idioma de la carpeta', 'Binder language')} />}
      </header>

      <dl className="cp-stats binder-stats-row">
        <div>
          <dt>{L('Completado', 'Completed')}</dt>
          <dd><NumberFlow value={mine.length} /><span className="of"> / {total || '—'}</span></dd>
          <div className="meter" aria-hidden="true"><span style={{ width: `${total ? Math.max((mine.length / total) * 100, mine.length ? 2 : 0) : 0}%` }} /></div>
        </div>
        <div>
          <dt>{L('Valor sin graduar', 'Ungraded value')}</dt>
          <dd><NumberFlow value={Math.round(value * 100) / 100} locales={LOCALE()} format={{ style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }} /></dd>
        </div>
      </dl>

      {local ? (
        <CollectionBody owned={mine} query={query} onOpen={onOpenOwned} fresh={fresh} />
      ) : state === 'loading' ? (
        <div className="spread" aria-busy="true">{[0, 1].map((i) => <div className="page-sheet" key={i}>{Array.from({ length: 9 }, (_, j) => <div key={j} className="pocket is-empty"><div className="ghost-card is-loading" /></div>)}</div>)}</div>
      ) : state !== 'done' ? (
        <div className="empty">
          <b>{state === 'missing' ? L(`Este set no existe en ${langName(lang).toLowerCase()}`, `This set isn't available in ${langName(lang)}`) : L('No se pudo cargar el set', 'Could not load the set')}</b>
          <p>{state === 'missing' ? L('Prueba con otro idioma o crea la carpeta desde la lista de sets de ese idioma.', 'Try another language, or create the binder from that language’s set list.') : L('Revisa tu conexión y vuelve a intentarlo.', 'Check your connection and try again.')}</p>
        </div>
      ) : (
        <>
          <div className="coll-head">
            <Tabs.Root value={show} onValueChange={setShow}>
              <Tabs.List className="seg" aria-label={T('Mostrar')}>
                <Tabs.Tab value="todas" className="seg-tab">{T('Todas')}</Tabs.Tab>
                <Tabs.Tab value="tengo" className="seg-tab">{T('Las tengo')}</Tabs.Tab>
                <Tabs.Tab value="faltan" className="seg-tab">{T('Me faltan')}</Tabs.Tab>
                <Tabs.Indicator className="seg-indicator" />
              </Tabs.List>
            </Tabs.Root>
            <Tabs.Root value={view} onValueChange={setView}>
              <Tabs.List className="seg" aria-label={L('Vista', 'View')}>
                <Tabs.Tab value="carpeta" className="seg-tab">{L('Carpeta', 'Binder')}</Tabs.Tab>
                <Tabs.Tab value="lista" className="seg-tab">{L('Lista', 'List')}</Tabs.Tab>
                <Tabs.Indicator className="seg-indicator" />
              </Tabs.List>
            </Tabs.Root>
          </div>

          {slots.length === 0 ? (
            <div className="empty"><b>{show === 'tengo' ? L('Aún no tienes cartas de este set', 'No cards from this set yet') : L('No hay cartas que coincidan', 'No matching cards')}</b><p>{L('Toca un hueco de la carpeta para añadir esa carta.', 'Tap an empty pocket to add that card.')}</p></div>
          ) : view === 'lista' ? (
            <ListView cards={mine.filter((c) => slots.some((s) => s.id === c.id))} onOpen={onOpenOwned} />
          ) : (
            <>
              <div className="spread">
                {[shown.slice(0, 9), shown.slice(9, 18)].map((pg, pi) => (
                  <div className="page-sheet" key={pi}>
                    {Array.from({ length: 9 }, (_, i) => {
                      const s = pg[i];
                      if (!s) return <div key={`e${i}`} className="pocket is-empty" />;
                      const o = byId.get(s.id);
                      return o
                        ? <Pocket key={s.id} c={o} onOpen={onOpenOwned} fresh={fresh} />
                        : <MissingPocket key={s.id} c={s} onOpen={(c) => onOpenMissing(c.id)} />;
                    })}
                  </div>
                ))}
                <div className="rings" aria-hidden="true"><i /><i /><i /></div>
              </div>
              <div className="spread-foot">
                <span>{L(`Páginas ${p * 2 + 1} y ${p * 2 + 2} de ${pages * 2}`, `Pages ${p * 2 + 1} and ${p * 2 + 2} of ${pages * 2}`)}</span>
                <span className="pager">
                  <Button size="sm" variant="ghost" onClick={() => setPage(p - 1)} disabled={p === 0}>{L('Anterior', 'Previous')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setPage(p + 1)} disabled={p >= pages - 1}>{L('Siguiente', 'Next')}</Button>
                </span>
              </div>
            </>
          )}
          <p className="footnote">{L('Los huecos en gris son cartas que te faltan. Toca uno para ver la carta y añadirla.', 'Grey pockets are cards you’re missing. Tap one to see the card and add it.')}</p>
        </>
      )}
      {onRemoveBinder && mine.length === 0 && !local && (
        <button className="text-btn danger" onClick={onRemoveBinder}>{L('Quitar esta carpeta', 'Remove this binder')}</button>
      )}
    </section>
  );
}

/* ---------- Nueva carpeta ---------- */
export function NewBinderSheet({ open, onOpenChange, onCreate, defaultLang }) {
  const [lang, setLang] = useState(defaultLang);
  const [sets, setSets] = useState({ lang: null, list: [], state: 'idle' });
  const [q, setQ] = useState('');
  useEffect(() => {
    if (!open) return;
    let live = true;
    setSets((s) => ({ ...s, state: 'loading' }));
    getSets(lang)
      .then((list) => live && setSets({ lang, list, state: 'done' }))
      .catch(() => live && setSets({ lang, list: [], state: 'error' }));
    return () => { live = false; };
  }, [open, lang]);
  const ql = q.trim().toLowerCase();
  const list = sets.list.filter((s) => !ql || s.name.toLowerCase().includes(ql) || s.id.toLowerCase().includes(ql));

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <div className="new-binder">
        <Drawer.Title className="d-title">{L('Nueva carpeta', 'New binder')}</Drawer.Title>
        <Drawer.Description className="d-desc">{L('Elige el idioma de tus cartas y el set.', 'Pick the language of your cards and the set.')}</Drawer.Description>
        <LangChips value={lang} onChange={(l) => { setLang(l); }} label={L('Idioma de las cartas', 'Card language')} />
        <label className="search">
          <Icon.search />
          <span className="sr">{L('Buscar set', 'Search set')}</span>
          <Input className="input" placeholder={L('Nombre del set, por ejemplo Destined Rivals', 'Set name, for example Destined Rivals')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="set-list" aria-busy={sets.state === 'loading'}>
          {sets.state === 'error' && <p className="muted">{L('No se pudo cargar la lista de sets.', 'Could not load the set list.')}</p>}
          {sets.state === 'done' && list.length === 0 && <p className="muted">{L('Ningún set se llama así.', 'No set matches that name.')}</p>}
          {list.slice(0, 120).map((s) => (
            <button key={s.id} className="set-row" onClick={() => onCreate(s.id, lang)}>
              <span className="set-row-logo">{s.logo ? <img src={s.logo} alt="" loading="lazy" onError={logoFallback} /> : null}</span>
              <span className="set-row-name">{s.name}</span>
              <span className="set-row-count">{s.total ? L(`${s.total} cartas`, `${s.total} cards`) : ''}</span>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
