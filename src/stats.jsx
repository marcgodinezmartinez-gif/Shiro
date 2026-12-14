// Estadísticas de la colección: evolución del valor, cartas top, reparto por set y rareza, exportar.
import React, { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Button, eur } from './ui.jsx';
import { T, L, LOCALE } from './i18n.js';
import { getHistoryFor } from './lib/supabase.js';
import { VARIANTS, langTag, variantPrice } from './lib/tcgdex.js';

const worth = (c) => c.worth ?? c.raw ?? 0;

function Bars({ rows, fmt }) {
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <ul className="bars">
      {rows.map(([label, v]) => (
        <li key={label}>
          <span className="bars-label">{label}</span>
          <span className="bars-track"><span style={{ width: `${Math.max(2, (v / max) * 100)}%` }} /></span>
          <b>{fmt(v)}</b>
        </li>
      ))}
    </ul>
  );
}

function ValueTrend({ owned }) {
  const [series, setSeries] = useState(null);
  const ids = owned.filter((c) => c.tcg).map((c) => c.id);
  const key = ids.join(',');
  useEffect(() => {
    let live = true;
    if (!ids.length) { setSeries([]); return; }
    getHistoryFor([...new Set(ids)], 90).then((rows) => {
      if (!live) return;
      // Valor de la colección actual cada día: precio de ese día × copias de cada variante
      const byDay = new Map();
      rows.forEach((r) => {
        owned.filter((c) => c.id === r.card_id).forEach((c) => {
          Object.entries(c.copies ?? { normal: 1 }).forEach(([v, n]) => {
            const p = v === 'reverse' ? r.cm_trend_holo ?? r.cm_trend : r.cm_trend;
            if (p == null) return;
            byDay.set(r.day, (byDay.get(r.day) ?? 0) + Number(p) * n);
          });
        });
      });
      setSeries([...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])));
    }).catch(() => live && setSeries([]));
    return () => { live = false; };
  }, [key]);

  if (!series) return <div className="history is-loading" aria-hidden="true" />;
  if (series.length < 2) return <p className="muted small">{L('La evolución aparecerá cuando tengamos precios de varios días.', 'The trend will appear once we have a few days of prices.')}</p>;
  const W = 600, H = 120, P = 4;
  const vals = series.map((s) => s[1]);
  const min = Math.min(...vals), max = Math.max(...vals);
  const x = (i) => P + (i / (series.length - 1)) * (W - 2 * P);
  const y = (v) => H - P - (max === min ? 0.5 : (v - min) / (max - min)) * (H - 2 * P);
  const d = series.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(s[1]).toFixed(1)}`).join('');
  const first = vals[0], last = vals[vals.length - 1];
  const pct = first ? ((last - first) / first) * 100 : 0;
  const fmtDay = (d) => new Date(d).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short' });
  return (
    <figure className="history trend">
      <figcaption><span>{L(`Últimos ${series.length} días con precio`, `Last ${series.length} days with prices`)}</span><b className={pct >= 0 ? 'up' : 'down'}>{pct >= 0 ? '+' : ''}{pct.toFixed(1)} %</b></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={L(`El valor pasó de ${eur(first)} a ${eur(last)}`, `Value went from ${eur(first)} to ${eur(last)}`)}>
        <path d={`${d}L${x(series.length - 1)},${H}L${x(0)},${H}Z`} className="history-area" />
        <path d={d} className="history-line" />
      </svg>
      <div className="history-axis"><span>{fmtDay(series[0][0])} · {eur(first)}</span><span>{fmtDay(series[series.length - 1][0])} · {eur(last)}</span></div>
    </figure>
  );
}

function exportCsv(owned) {
  const head = ['nombre', 'set', 'numero', 'idioma', 'variante', 'copias', 'precio_unidad_eur', 'valor_eur', 'id'];
  const lines = [head];
  owned.forEach((c) => Object.entries(c.copies ?? { normal: 1 }).forEach(([v, n]) => {
    const p = variantPrice(c, v);
    lines.push([c.name, c.set || '30th Celebration', c.num, langTag(c.lang ?? 'ja'), VARIANTS.find((x) => x[0] === v)?.[1] ?? v, n, p ?? '', p != null ? (p * n).toFixed(2) : '', c.id]);
  }));
  const csv = lines.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `shiro-coleccion-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CollectionStats({ owned, onOpen }) {
  const top = useMemo(() => [...owned].sort((a, b) => worth(b) - worth(a)).slice(0, 5), [owned]);
  const bySet = useMemo(() => {
    const m = new Map();
    owned.forEach((c) => { const k = c.set || '30th Celebration'; m.set(k, (m.get(k) ?? 0) + worth(c)); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [owned]);
  const byRarity = useMemo(() => {
    const m = new Map();
    owned.forEach((c) => { const k = T(c.rarity || L('Sin rareza', 'No rarity')); m.set(k, (m.get(k) ?? 0) + (c.count ?? 1)); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [owned]);
  const copies = owned.reduce((a, c) => a + (c.count ?? 1), 0);

  return (
    <section className="stats">
      <div className="coll-head">
        <h2>{L('Estadísticas', 'Stats')}</h2>
        <Button variant="ghost" onClick={() => exportCsv(owned)}>{L('Exportar CSV', 'Export CSV')}</Button>
      </div>
      <p className="muted small">{L(`${owned.length} cartas distintas y ${copies} copias en total.`, `${owned.length} unique cards and ${copies} copies in total.`)}</p>
      <div className="stats-grid">
        <div className="stats-card wide">
          <h3>{L('Evolución del valor', 'Value over time')}</h3>
          <ValueTrend owned={owned} />
        </div>
        <div className="stats-card">
          <h3>{L('Tus cartas más valiosas', 'Your most valuable cards')}</h3>
          <ol className="top-list">
            {top.map((c) => (
              <li key={c.id + c.lang}>
                <button onClick={() => onOpen(c)}>
                  <img src={c.src} alt="" loading="lazy" />
                  <span><b>{T(c.name)}</b><small>{c.set || '30th Celebration'} · {langTag(c.lang ?? 'ja')}{c.count > 1 ? ` · ×${c.count}` : ''}</small></span>
                  <strong>{eur(worth(c))}</strong>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="stats-card">
          <h3>{L('Valor por set', 'Value by set')}</h3>
          <Bars rows={bySet} fmt={(v) => eur(Math.round(v))} />
          <h3 className={clsx('mt')}>{L('Copias por rareza', 'Copies by rarity')}</h3>
          <Bars rows={byRarity} fmt={(v) => v} />
        </div>
      </div>
    </section>
  );
}
