// Intercambios: coincidencias con otros coleccionistas, lista de deseos y cartas para cambio.
import React, { useEffect, useMemo, useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import clsx from 'clsx';
import { Avatar, Button, HoloCard, eur } from './ui.jsx';
import { T, L } from './i18n.js';
import { getCard, langTag } from './lib/tcgdex.js';
import { getLatestPrices, getTradeMatches } from './lib/supabase.js';

// Carga las fichas de TCGdex de una lista de {card_id, lang}
function useCards(items) {
  const [map, setMap] = useState(new Map());
  const key = items.map((x) => `${x.card_id}|${x.lang}`).sort().join(',');
  useEffect(() => {
    let live = true;
    Promise.all(items.map((x) => getCard(x.card_id, x.lang).then((c) => c && [`${x.card_id}|${x.lang}`, { ...c, lang: x.lang }]).catch(() => null)))
      .then((rows) => live && setMap(new Map(rows.filter(Boolean))));
    return () => { live = false; };
  }, [key]);
  return map;
}

function MiniCard({ c, onOpen, children }) {
  if (!c) return <div className="mini-card"><div className="ghost-card is-loading" /></div>;
  return (
    <button className="mini-card" onClick={() => onOpen(c)}>
      <HoloCard c={c} tilt={8} />
      <span className="mini-meta"><b>{c.name}</b><small>{c.set} · {langTag(c.lang)}</small>{children}</span>
    </button>
  );
}

function Matches({ onOpen, onMessage, onOpenUser, hasWish, hasTrade, go }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { getTradeMatches().then(setRows).catch(() => setRows([])); }, []);
  const cards = useCards(rows ?? []);
  const people = useMemo(() => {
    const m = new Map();
    (rows ?? []).forEach((r) => {
      if (!m.has(r.user_id)) m.set(r.user_id, { ...r, tienen: [], buscan: [] });
      m.get(r.user_id)[r.direction].push(`${r.card_id}|${r.lang}`);
    });
    // Primero quien tiene algo que quieres y además busca algo tuyo
    return [...m.values()].sort((a, b) => (b.tienen.length && b.buscan.length) - (a.tienen.length && a.buscan.length) || (b.tienen.length + b.buscan.length) - (a.tienen.length + a.buscan.length));
  }, [rows]);

  if (!rows) return <div className="grid" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="tile"><div className="ghost-card is-loading" /></div>)}</div>;
  if (!people.length) {
    return (
      <div className="empty">
        <b>{L('Aún no hay coincidencias', 'No matches yet')}</b>
        <p>{!hasWish && !hasTrade
          ? L('Añade cartas a tu lista de deseos y marca tus repetidas como «para cambio». Te enseñaremos quién tiene lo que buscas y quién busca lo que tienes.', 'Add cards to your wishlist and mark your duplicates "for trade". We’ll show who has what you want and who wants what you have.')
          : !hasWish ? L('Añade a tu lista de deseos las cartas que buscas.', 'Add the cards you’re looking for to your wishlist.')
            : !hasTrade ? L('Marca como «para cambio» las copias que no necesitas, desde la ficha de cada carta.', 'Mark the copies you don’t need as "for trade", from each card’s page.')
              : L('Nadie tiene todavía lo que buscas. Te avisaremos aquí cuando aparezca.', 'Nobody has what you want yet. It will show up here when it does.')}</p>
        <Button variant="secondary" onClick={() => go('cartas')}>{L('Buscar cartas', 'Find cards')}</Button>
      </div>
    );
  }
  return (
    <div className="matches">
      {people.map((u) => {
        const name = u.display_name || u.username;
        return (
          <article className="match" key={u.user_id}>
            <header>
              <button className="avatar-btn" onClick={() => onOpenUser(u.username)}><Avatar name={name} size={40} /></button>
              <div><b><button className="name-link" onClick={() => onOpenUser(u.username)}>{name}</button></b><span>@{u.username}</span></div>
              {u.tienen.length > 0 && u.buscan.length > 0 && <span className="chip chip-good">{L('Cambio posible', 'Trade possible')}</span>}
              <Button size="sm" onClick={() => onMessage(u.user_id, u, u.tienen.map((k) => cards.get(k)).filter(Boolean), u.buscan.map((k) => cards.get(k)).filter(Boolean))}>{L('Escribir', 'Message')}</Button>
            </header>
            {u.tienen.length > 0 && (
              <>
                <h4>{L('Tiene lo que buscas', 'Has what you want')}</h4>
                <div className="mini-row">{u.tienen.map((k) => <MiniCard key={k} c={cards.get(k)} onOpen={onOpen} />)}</div>
              </>
            )}
            {u.buscan.length > 0 && (
              <>
                <h4>{L('Busca lo que tienes para cambio', 'Wants what you have for trade')}</h4>
                <div className="mini-row">{u.buscan.map((k) => <MiniCard key={k} c={cards.get(k)} onOpen={onOpen} />)}</div>
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}

function WishlistView({ wishlist, onOpen, go }) {
  const cards = useCards(wishlist);
  const [prices, setPrices] = useState(new Map());
  const key = wishlist.map((w) => w.card_id).join(',');
  useEffect(() => { getLatestPrices([...new Set(wishlist.map((w) => w.card_id))]).then((r) => setPrices(new Map(r.map((x) => [x.card_id, x])))).catch(() => {}); }, [key]);
  if (!wishlist.length) {
    return <div className="empty"><b>{L('Tu lista de deseos está vacía', 'Your wishlist is empty')}</b><p>{L('Abre cualquier carta que no tengas y toca «Añadir a mi lista de deseos». Puedes poner un precio y te avisamos si baja.', 'Open any card you don’t own and tap "Add to my wishlist". Set a price and we’ll tell you if it drops.')}</p><Button variant="secondary" onClick={() => go('cartas')}>{L('Buscar cartas', 'Find cards')}</Button></div>;
  }
  const total = wishlist.reduce((a, w) => a + (Number(prices.get(w.card_id)?.cm_trend) || 0), 0);
  return (
    <>
      <p className="muted small">{L(`${wishlist.length} cartas. Comprarlas todas costaría unos ${eur(Math.round(total))} en Cardmarket.`, `${wishlist.length} cards. Buying them all would cost about ${eur(Math.round(total))} on Cardmarket.`)}</p>
      <div className="grid">
        {wishlist.map((w) => {
          const k = `${w.card_id}|${w.lang}`;
          const p = prices.get(w.card_id)?.cm_trend;
          const hit = w.max_price && p != null && Number(p) <= Number(w.max_price);
          return (
            <MiniCard key={k} c={cards.get(k)} onOpen={onOpen}>
              <span className={clsx('wish-line', hit && 'is-hit')}>{p != null ? eur(Number(p)) : '—'}{w.max_price ? ` · ${L('objetivo', 'target')} ${eur(Number(w.max_price))}` : ''}</span>
            </MiniCard>
          );
        })}
      </div>
    </>
  );
}

function ForTradeView({ owned, onOpen }) {
  const list = owned.filter((c) => c.forTrade);
  if (!list.length) return <div className="empty"><b>{L('No tienes cartas para cambio', 'No cards for trade')}</b><p>{L('En la ficha de una carta que tengas, toca «Marcar para cambio» junto a la variante que te sobra.', 'On a card you own, tap "Mark for trade" next to the variant you don’t need.')}</p></div>;
  return (
    <div className="grid">
      {list.map((c) => (
        <MiniCard key={c.id + c.lang} c={c} onOpen={onOpen}>
          <span className="wish-line">{Object.keys(c.trade).map((v) => `${v === 'reverse' ? 'Reverse' : v === 'holo' ? 'Holo' : v === 'firstEdition' ? '1ª ed.' : 'Normal'} ×${c.copies[v]}`).join(' · ')}</span>
        </MiniCard>
      ))}
    </div>
  );
}

export function Trades({ owned, wishlist, onOpen, onMessage, onOpenUser, go }) {
  const [tab, setTab] = useState('coincidencias');
  return (
    <section className="page">
      <div className="explore-head">
        <h1>{L('Intercambios', 'Trades')}</h1>
        <Tabs.Root value={tab} onValueChange={setTab}>
          <Tabs.List className="seg seg-scroll" aria-label={L('Sección', 'Section')}>
            <Tabs.Tab value="coincidencias" className="seg-tab">{L('Coincidencias', 'Matches')}</Tabs.Tab>
            <Tabs.Tab value="deseos" className="seg-tab">{L(`Lista de deseos (${wishlist.length})`, `Wishlist (${wishlist.length})`)}</Tabs.Tab>
            <Tabs.Tab value="cambio" className="seg-tab">{L('Para cambio', 'For trade')}</Tabs.Tab>
            <Tabs.Indicator className="seg-indicator" />
          </Tabs.List>
        </Tabs.Root>
      </div>
      <p className="lead">{tab === 'coincidencias'
        ? L('Gente que tiene lo que buscas o busca lo que te sobra.', 'People who have what you want or want what you have spare.')
        : tab === 'deseos' ? L('Las cartas que buscas, con su precio actual.', 'The cards you’re after, with their current price.')
          : L('Las copias que has marcado para cambiar.', 'The copies you’ve marked for trade.')}</p>
      {tab === 'coincidencias' && <Matches onOpen={onOpen} onMessage={onMessage} onOpenUser={onOpenUser} hasWish={wishlist.length > 0} hasTrade={owned.some((c) => c.forTrade)} go={go} />}
      {tab === 'deseos' && <WishlistView wishlist={wishlist} onOpen={onOpen} go={go} />}
      {tab === 'cambio' && <ForTradeView owned={owned} onOpen={onOpen} />}
    </section>
  );
}
