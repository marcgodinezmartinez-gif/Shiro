// Tu colección como una cartera: valor, variación, gráfica, accesos rápidos, reparto y lista de cartas.
// Patrones tomados de apps de inversión (Revolut, N26, OKX, Crypto.com, Kraken) y adaptados a Shiro.
import React, { useEffect, useMemo, useState } from 'react';
import NumberFlow from '@number-flow/react';
import clsx from 'clsx';
import { Button, eur } from './ui.jsx';
import { T, L, LOCALE } from './i18n.js';
import { getHistoryFor } from './lib/supabase.js';
import { langTag } from './lib/tcgdex.js';
import { exportCsv } from './stats.jsx';

const worth = (c) => c.worth ?? c.raw ?? 0;
const RANGES = () => [[7, L('7D', '1W')], [30, '1M'], [90, '3M'], [365, L('1A', '1Y')]];
const HIDE = 'shiro:hideValue';
const pct = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toLocaleString(LOCALE(), { maximumFractionDigits: 1 })} %`;
const money = (v) => `${v >= 0 ? '+' : '−'}${eur(Math.abs(v))}`;

// Precio diario de cada carta de la colección → valor total por día y precio por carta y día
export function usePortfolioHistory(owned) {
  const [rows, setRows] = useState(null);
  const ids = [...new Set(owned.filter((c) => c.tcg).map((c) => c.id))];
  const key = ids.sort().join(',');
  useEffect(() => {
    let live = true;
    if (!ids.length) { setRows([]); return; }
    getHistoryFor(ids, 365).then((r) => live && setRows(r)).catch(() => live && setRows([]));
    return () => { live = false; };
  }, [key]);
  return useMemo(() => {
    if (!rows) return { loading: true, series: [], byCard: new Map() };
    const byCard = new Map();
    rows.forEach((r) => {
      if (!byCard.has(r.card_id)) byCard.set(r.card_id, []);
      byCard.get(r.card_id).push(r);
    });
    byCard.forEach((list) => list.sort((a, b) => a.day.localeCompare(b.day)));
    const byDay = new Map();
    rows.forEach((r) => {
      owned.filter((c) => c.id === r.card_id).forEach((c) => {
        Object.entries(c.copies ?? { normal: 1 }).forEach(([v, n]) => {
          const p = v === 'reverse' ? r.cm_trend_holo ?? r.cm_trend : r.cm_trend;
          if (p != null) byDay.set(r.day, (byDay.get(r.day) ?? 0) + Number(p) * n);
        });
      });
    });
    return { loading: false, series: [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])), byCard };
  }, [rows, owned]);
}

// Variación del precio de una carta en los últimos N días
function cardChange(list, days) {
  if (!list?.length) return null;
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const first = list.find((r) => r.day >= since && r.cm_trend != null);
  const last = [...list].reverse().find((r) => r.cm_trend != null);
  if (!first || !last || first === last || !Number(first.cm_trend)) return null;
  return (Number(last.cm_trend) - Number(first.cm_trend)) / Number(first.cm_trend) * 100;
}

const Icon = {
  eye: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>,
  eyeOff: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.7-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>,
  scan: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10" /></svg>,
  search: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  binder: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3v18M12 9h4M12 13h4" /></svg>,
  swap: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M7 7h12l-3-3M17 17H5l3 3" /></svg>,
};

/* ---------- Cabecera de valor ---------- */
export function ValueHero({ owned, total, history, onScan, onSearch, onBinders, onTrades }) {
  const [range, setRange] = useState(30);
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(HIDE) === '1'; } catch { return false; } });
  const toggle = () => setHidden((h) => { try { localStorage.setItem(HIDE, h ? '0' : '1'); } catch {} return !h; });

  const since = new Date(Date.now() - range * 864e5).toISOString().slice(0, 10);
  const pts = history.series.filter(([d]) => d >= since);
  const first = pts[0]?.[1];
  const last = pts[pts.length - 1]?.[1];
  const delta = pts.length >= 2 ? last - first : null;
  const deltaPct = first ? (delta / first) * 100 : null;
  const rangeLabel = { 7: L('7 días', '7 days'), 30: L('1 mes', '1 month'), 90: L('3 meses', '3 months'), 365: L('1 año', '1 year') }[range];

  // Gráfica: solo días con precio guardado (las cartas sin historial no cuentan en la línea)
  const line = pts.map((p) => p[1]);
  const W = 600, H = 120, P = 6;
  const min = Math.min(...line), max = Math.max(...line);
  const x = (i) => P + (i / Math.max(1, line.length - 1)) * (W - 2 * P);
  const y = (v) => H - P - (max === min ? 0.5 : (v - min) / (max - min)) * (H - 2 * P);
  const d = line.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const up = (delta ?? 0) >= 0;
  const copies = owned.reduce((a, c) => a + (c.count ?? 1), 0);

  return (
    <div className="vhero" data-title={hidden ? '' : eur(Math.round(total * 100) / 100)}>
      <div className="vhero-label">
        <span>{L('Valor de tu colección', 'Collection value')}</span>
        <button className="icon-btn" onClick={toggle} aria-pressed={hidden} aria-label={hidden ? L('Mostrar el valor', 'Show value') : L('Ocultar el valor', 'Hide value')}>{hidden ? Icon.eyeOff : Icon.eye}</button>
      </div>
      <div className="big-value" aria-live="polite">
        {hidden ? <span className="masked">•••• €</span> : <NumberFlow value={Math.round(total * 100) / 100} locales={LOCALE()} format={{ style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }} />}
      </div>
      <p className={clsx('vhero-delta', delta != null && (up ? 'is-up' : 'is-down'))}>
        {delta != null && Math.abs(delta) >= 0.005
          ? <><span aria-hidden="true">{up ? '▲' : '▼'}</span> {hidden ? '••••' : money(delta)} ({pct(deltaPct)}) <span className="muted">· {rangeLabel}</span></>
          : <span className="muted">{L(`${owned.length} cartas, ${copies} copias. Precio de hoy en Cardmarket.`, `${owned.length} cards, ${copies} copies. Today's Cardmarket price.`)}</span>}
      </p>

      {line.length >= 3 ? (
        <figure className="vhero-chart">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={L(`Evolución del valor en ${rangeLabel}`, `Value over ${rangeLabel}`)}>
            <defs><linearGradient id="vh-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={up ? '#2FD27F' : '#FF6B7A'} stopOpacity=".28" /><stop offset="1" stopColor={up ? '#2FD27F' : '#FF6B7A'} stopOpacity="0" /></linearGradient></defs>
            <path d={`${d}L${x(line.length - 1)},${H}L${x(0)},${H}Z`} fill="url(#vh-fill)" />
            <path d={d} fill="none" stroke={up ? '#2FD27F' : '#FF6B7A'} strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <circle cx={x(line.length - 1)} cy={y(line[line.length - 1])} r="4" fill={up ? '#2FD27F' : '#FF6B7A'} />
          </svg>
        </figure>
      ) : (
        <p className="vhero-note">{history.loading ? L('Cargando la evolución…', 'Loading history…') : L('La gráfica de tu colección aparece cuando tenemos precios de varios días.', 'Your collection chart appears once we have a few days of prices.')}</p>
      )}
      <div className="vhero-ranges" role="radiogroup" aria-label={L('Periodo', 'Period')}>
        {RANGES().map(([v, l]) => <button key={v} role="radio" aria-checked={range === v} className={clsx(range === v && 'is-on')} onClick={() => setRange(v)}>{l}</button>)}
      </div>

      <nav className="qactions" aria-label={L('Acciones rápidas', 'Quick actions')}>
        <button onClick={onScan}><span className="qa-ico is-main">{Icon.scan}</span>{L('Escanear', 'Scan')}</button>
        <button onClick={onSearch}><span className="qa-ico">{Icon.search}</span>{L('Buscar', 'Search')}</button>
        <button onClick={onBinders}><span className="qa-ico">{Icon.binder}</span>{L('Carpetas', 'Binders')}</button>
        <button onClick={onTrades}><span className="qa-ico">{Icon.swap}</span>{L('Cambios', 'Trades')}</button>
      </nav>
    </div>
  );
}

/* ---------- Reparto por set y lista de cartas ---------- */
const COLORS = ['#FF4F8B', '#FFB224', '#2FD27F', '#2E9BFF', '#8B5CFF', '#8E8F99'];

export function Holdings({ owned, history, onOpen }) {
  const [all, setAll] = useState(false);
  const [sort, setSort] = useState('valor');
  const total = owned.reduce((a, c) => a + worth(c), 0);
  const groups = useMemo(() => {
    const m = new Map();
    owned.forEach((c) => { const k = c.set || '30th Celebration'; m.set(k, (m.get(k) ?? 0) + worth(c)); });
    const list = [...m.entries()].sort((a, b) => b[1] - a[1]);
    const top = list.slice(0, 5);
    const rest = list.slice(5).reduce((a, [, v]) => a + v, 0);
    return rest > 0 ? [...top, [L('Otros sets', 'Other sets'), rest]] : top;
  }, [owned]);
  const rows = useMemo(() => owned.map((c) => ({ c, v: worth(c), ch: cardChange(history.byCard.get(c.id), 30) }))
    .sort((a, b) => (sort === 'cambio' ? (b.ch ?? -1e9) - (a.ch ?? -1e9) : sort === 'nombre' ? a.c.name.localeCompare(b.c.name) : b.v - a.v)), [owned, history, sort]);
  const shown = all ? rows : rows.slice(0, 8);

  return (
    <section className="holdings">
      {total > 0 && (
        <div className="alloc">
          <div className="coll-head"><h2>{L('Reparto por set', 'By set')}</h2></div>
          <div className="alloc-bar" role="img" aria-label={groups.map(([k, v]) => `${k} ${Math.round((v / total) * 100)} %`).join(', ')}>
            {groups.map(([k, v], i) => <span key={k} style={{ width: `${(v / total) * 100}%`, background: COLORS[i] }} />)}
          </div>
          <ul className="alloc-list">
            {groups.map(([k, v], i) => (
              <li key={k}><i style={{ background: COLORS[i] }} aria-hidden="true" /><span>{k}</span><b>{eur(v)}</b><em>{Math.round((v / total) * 100)} %</em></li>
            ))}
          </ul>
        </div>
      )}

      <div className="coll-head">
        <h2>{L('Tus cartas', 'Your cards')}</h2>
        <div className="row-gap">
          <label className="sort-select"><span className="sr">{L('Ordenar', 'Sort')}</span>
            <select className="input select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="valor">{L('Más valiosas', 'Most valuable')}</option>
              <option value="cambio">{L('Más suben (1 mes)', 'Biggest gainers (1M)')}</option>
              <option value="nombre">{L('Nombre', 'Name')}</option>
            </select>
          </label>
          <Button variant="ghost" size="sm" onClick={() => exportCsv(owned)}>{L('Exportar CSV', 'Export CSV')}</Button>
        </div>
      </div>
      <ul className="hold-list">
        {shown.map(({ c, v, ch }) => (
          <li key={c.id + c.lang}>
            <button onClick={() => onOpen(c)}>
              <img src={c.src} alt="" loading="lazy" />
              <span className="hold-name"><b>{T(c.name)}</b><small>{c.set || '30th Celebration'} · {langTag(c.lang ?? 'ja')}{c.count > 1 ? ` · ×${c.count}` : ''}</small></span>
              <span className="hold-val"><b>{eur(v)}</b>{ch != null && <small className={ch >= 0 ? 'is-up' : 'is-down'}>{pct(ch)}</small>}</span>
            </button>
          </li>
        ))}
      </ul>
      {rows.length > 8 && <div className="load-more"><Button variant="secondary" onClick={() => setAll((a) => !a)}>{all ? L('Ver menos', 'Show less') : L(`Ver las ${rows.length}`, `Show all ${rows.length}`)}</Button></div>}
    </section>
  );
}
