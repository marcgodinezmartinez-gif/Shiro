import React, { useMemo, useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import clsx from 'clsx';
import { Button, HoloCard, Icon, eur } from './ui.jsx';
import { T, L, LOCALE } from './i18n.js';

// Huecos conocidos del set que todavía no tienes (para la segunda página)
const GAPS = [['006', 'Moltres'], ['049', 'Zapdos'], ['018', 'Pikachu 18/30'], ['019', 'Pikachu 19/30'], ['074', 'Snorlax'], ['088', 'Eevee']];
const SET_SIZE = 103;

export function Pocket({ c, gap, onOpen, fresh }) {
  if (!c) {
    return (
      <div className="pocket is-empty">
        {gap && <span className="pocket-gap"><b>{gap[0]}</b>{T(gap[1])}</span>}
      </div>
    );
  }
  return (
    <motion.button
      className="pocket"
      onClick={() => onOpen(c)}
      aria-label={`${T(c.name)}, ${c.num}`}
      initial={c.id === fresh ? { opacity: 0, y: -24, scale: 0.96 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
    >
      <HoloCard c={c} tilt={8} />
      <span className="pocket-sheen" aria-hidden="true" />
      {c.grade != null && <span className="pocket-grade" title={T('Nota estimada')}>{c.grade}</span>}
      {c.count > 1 && <span className="pocket-qty" title={L(`${c.count} copias`, `${c.count} copies`)}>×{c.count}</span>}
    </motion.button>
  );
}

function Spread({ cards, onOpen, fresh }) {
  const slots = [...cards];
  const gaps = [...GAPS];
  while (slots.length < 18) slots.push(null);
  const pages = [slots.slice(0, 9), slots.slice(9, 18)];
  return (
    <div className="spread">
      {pages.map((page, pi) => (
        <div className="page-sheet" key={pi}>
          {page.map((c, i) => <Pocket key={c?.id ?? `e${pi}${i}`} c={c} gap={!c ? gaps.shift() : null} onOpen={onOpen} fresh={fresh} />)}
        </div>
      ))}
      <div className="rings" aria-hidden="true"><i /><i /><i /></div>
    </div>
  );
}

export function ListView({ cards, onOpen }) {
  const [by, setBy] = useState('raw');
  const sorted = useMemo(() => [...cards].sort((a, b) => by === 'num' ? a.num.localeCompare(b.num) : (b[by] ?? -1) - (a[by] ?? -1)), [cards, by]);
  const th = (k, label, cls) => (
    <th className={cls} aria-sort={by === k ? 'descending' : 'none'}>
      <button className={clsx('th-btn', by === k && 'is-on')} onClick={() => setBy(k)}>{label}</button>
    </th>
  );
  return (
    <div className="table-wrap">
      <table className="ctable">
        <thead>
          <tr>
            <th className="c-img"><span className="sr">{T('Imagen')}</span></th>
            {th('num', L('Carta', 'Card'))}
            <th className="c-hide">{L('Rareza', 'Rarity')}</th>
            {th('grade', L('Nota', 'Grade'), 'num')}
            {th('raw', L('Sin graduar', 'Ungraded'), 'num')}
            {th('p10', 'PSA 10', 'num c-hide')}
          </tr>
        </thead>
        <tbody>
          {sorted.map((c) => (
            <tr key={c.id} onClick={() => onOpen(c)}>
              <td className="c-img"><img src={c.src} alt="" /></td>
              <td><button className="row-link" onClick={(e) => { e.stopPropagation(); onOpen(c); }}>{T(c.name)}</button><span className="row-sub">{c.num}</span></td>
              <td className="c-hide muted">{T(c.rarity)}</td>
              <td className="num">{c.grade ?? <span className="muted">—</span>}</td>
              <td className="num strong">{eur(c.raw)}</td>
              <td className="num c-hide">{c.p10 ? eur(c.p10) : <span className="muted">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CollectionPage({ owned, query, onOpen, onScan, fresh }) {
  const [view, setView] = useState('carpeta');
  const q = query.trim().toLowerCase();
  const shown = owned.filter((c) => !q || T(c.name).toLowerCase().includes(q) || c.num.includes(q));
  const total = owned.reduce((a, c) => a + c.raw, 0);
  const best = owned.reduce((a, c) => a + (c.p10 ?? c.raw), 0);
  const pikas = owned.filter((c) => c.pika).length;
  const pct = Math.round((owned.length / SET_SIZE) * 100);
  return (
    <section className="cp">
      <header className="cp-head">
        <div>
          <p className="cp-set"><span className="set-dot" aria-hidden="true" /><span>30th Celebration<span className="muted">{L(', edición japonesa', ', Japanese edition')}</span></span></p>
          <h1 className="display">{L('Mi carpeta', 'My binder')}</h1>
        </div>
        <div className="cp-actions">
          <Tabs.Root value={view} onValueChange={setView}>
            <Tabs.List className="seg" aria-label={L('Vista', 'View')}>
              <Tabs.Tab value="carpeta" className="seg-tab">{L('Carpeta', 'Binder')}</Tabs.Tab>
              <Tabs.Tab value="lista" className="seg-tab">{L('Lista', 'List')}</Tabs.Tab>
              <Tabs.Indicator className="seg-indicator" />
            </Tabs.List>
          </Tabs.Root>
        </div>
      </header>

      <dl className="cp-stats">
        <div>
          <dt>{L('Valor sin graduar', 'Ungraded value')}</dt>
          <dd><NumberFlow value={Math.round(total * 100) / 100} locales={LOCALE()} format={{ style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }} /></dd>
        </div>
        <div>
          <dt>{L('Completado', 'Completed')}</dt>
          <dd><NumberFlow value={owned.length} /><span className="of"> / {SET_SIZE}</span></dd>
          <div className="meter" aria-hidden="true"><span style={{ width: `${Math.max(pct, 2)}%` }} /></div>
        </div>
        <div>
          <dt>{L('Pikachus del 30 aniversario', '30th anniversary Pikachus')}</dt>
          <dd><NumberFlow value={pikas} /><span className="of"> / 30</span></dd>
          <div className="ticks" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => <i key={i} className={clsx(owned.some((c) => c.pika === i + 1) && 'on')} />)}</div>
        </div>
        <div>
          <dt>{L('Si todo fuera PSA 10', 'If it were all PSA 10')}</dt>
          <dd className="muted-num">≈ {eur(Math.round(best))}</dd>
        </div>
      </dl>

      {shown.length === 0 ? (
        <div className="empty"><b>{T('Ninguna carta se llama así')}</b><p>{T('Prueba con otro nombre o escanéala para añadirla.')}</p></div>
      ) : view === 'carpeta' ? (
        <>
          <Spread cards={shown} onOpen={onOpen} fresh={fresh} />
          <div className="spread-foot">
            <span>{L('Páginas 1 y 2', 'Pages 1 and 2')}</span>
            <span className="muted">{L('Los huecos son cartas del set que aún no tienes.', 'Empty pockets are set cards you don’t have yet.')}</span>
          </div>
        </>
      ) : (
        <ListView cards={shown} onOpen={onOpen} />
      )}
    </section>
  );
}

export function CollectionBody({ owned, query, onOpen, fresh }) {
  const [view, setView] = useState('carpeta');
  const q = query.trim().toLowerCase();
  const shown = owned.filter((c) => !q || T(c.name).toLowerCase().includes(q) || c.num.includes(q));
  return (
    <>
      <div className="coll-head">
        <h2>{T('Colección')}</h2>
        <Tabs.Root value={view} onValueChange={setView}>
          <Tabs.List className="seg" aria-label={L('Vista', 'View')}>
            <Tabs.Tab value="carpeta" className="seg-tab">{L('Carpeta', 'Binder')}</Tabs.Tab>
            <Tabs.Tab value="lista" className="seg-tab">{L('Lista', 'List')}</Tabs.Tab>
            <Tabs.Indicator className="seg-indicator" />
          </Tabs.List>
        </Tabs.Root>
      </div>
      {shown.length === 0
        ? <div className="empty"><b>{T('Ninguna carta se llama así')}</b><p>{T('Prueba con otro nombre o escanéala para añadirla.')}</p></div>
        : view === 'carpeta'
          ? <><Spread cards={shown} onOpen={onOpen} fresh={fresh} /><div className="spread-foot"><span>{L('Páginas 1 y 2', 'Pages 1 and 2')}</span><span className="muted">{L('Los huecos son cartas del set que aún no tienes.', 'Empty pockets are set cards you don’t have yet.')}</span></div></>
          : <ListView cards={shown} onOpen={onOpen} />}
    </>
  );
}
