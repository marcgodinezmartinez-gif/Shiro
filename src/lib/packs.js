// Simulador de sobres: qué cartas salen en un sobre de un set, con probabilidades parecidas a las reales.
// Fuentes de las tasas: aperturas recopiladas por TCGplayer/PokéBeach/Card Codex (Escarlata y Púrpura),
// Elite Fourum (Espada y Escudo, Sol y Luna) y tiendas japonesas (cajas de 30 sobres de 5 cartas).

// Niveles de rareza, del más común al más raro
export const TIERS = ['C', 'U', 'R', 'RR', 'ACE', 'IR', 'UR', 'SIR', 'HR'];
export const TIER_LABEL = (L) => ({
  C: L('Común', 'Common'), U: L('Infrecuente', 'Uncommon'), R: L('Rara', 'Rare'), RR: L('Doble rara', 'Double rare'),
  ACE: 'ACE SPEC', IR: L('Ilustración rara', 'Illustration rare'), UR: L('Ultra rara', 'Ultra rare'),
  SIR: L('Ilustración rara especial', 'Special illustration rare'), HR: L('Hiper rara', 'Hyper rare'),
});

// Rareza de TCGdex (o japonesa) → nivel
export function tierOf(r) {
  const s = String(r || '').toLowerCase();
  if (!s || s === 'none') return null;
  if (/ace spec/.test(s)) return 'ACE';
  if (/special illustration|special art|character super|\bsar\b|super rare|\bsr\b/.test(s)) return 'SIR';
  if (/hyper|secret|gold|rainbow|\bur\b|\bmur\b|mega hyper|black white rare|crown/.test(s)) return 'HR';
  if (/illustration|art rare|\bar\b|character rare|\bchr\b|shiny rare|classic/.test(s)) return 'IR';
  if (/ultra|full art|shiny ultra/.test(s)) return 'UR';
  if (/double|\brr\b|holo rare v|rare holo v\b|rare holo v |vmax|vstar|holo (ex|gx|lv)|rare holo (ex|gx|lv)|radiant|amazing|prime|legend|break/.test(s)) return 'RR';
  if (/uncommon|peu commune|poco común|non comune|incomum|\bu\b/.test(s)) return 'U';
  if (/^common|commune|común|comune|comum|\bc\b/.test(s)) return 'C';
  if (/rare|rara|\br\b|holo/.test(s)) return 'R';
  return null;
}

// Si no se conoce la rareza, se estima por el número: por encima del total oficial están las cartas secretas
function guessTier(c, official, total) {
  const n = parseInt(c.localId, 10);
  if (!official || !Number.isFinite(n)) return 'C';
  if (n > official) {
    const extra = Math.max(1, total - official), k = (n - official) / extra;
    return k > 0.85 ? 'HR' : k > 0.5 ? 'SIR' : k > 0.2 ? 'UR' : 'IR';
  }
  const k = n / official;
  return k > 0.9 ? 'RR' : k > 0.8 ? 'R' : k > 0.5 ? 'U' : 'C';
}

// Época del set → receta del sobre
export function eraOf(set, lang) {
  const id = String(set.id).toLowerCase(), serie = String(set.serie || '').toLowerCase();
  if (id === '30th' || id === 'm6a' || /30th|30 aniversario|30\. ?jahr/i.test(set.name || '')) return 'cel30';
  if (lang === 'ja') return 'jp';
  if (/^(sv|me)/.test(id) || /scarlet|escarlata|écarlate|mega/.test(serie)) return 'sv';
  if (/^swsh|^cel25|^pgo/.test(id) || /sword|espada/.test(serie)) return 'swsh';
  return 'classic';
}

// Probabilidad por sobre de cada nivel en la ranura «golpe» (el resto, la carta base de esa ranura)
const RATES = {
  // Escarlata y Púrpura / Megaevolución (10 cartas): 4 C, 3 U, 2 holo inversas (la 2.ª puede ser IR/SIR,
  // la 1.ª ACE SPEC) y 1 rara (R, RR 1/6, UR 1/15, HR 1/189)
  sv: { rare: { RR: 1 / 6, UR: 1 / 15, HR: 1 / 189 }, rev2: { IR: 1 / 13, SIR: 1 / 87 }, rev1: { ACE: 1 / 20 } },
  // Espada y Escudo (10 cartas): 5 C, 3 U, 1 inversa y 1 rara (V/VMAX ~1/7, completa ~1/30, secreta ~1/70)
  swsh: { rare: { RR: 1 / 7, UR: 1 / 30, HR: 1 / 70, SIR: 1 / 120 }, rev2: { IR: 1 / 12 } },
  // Sets anteriores: 1 rara (holo o EX/GX ~1/10, completa ~1/40, secreta ~1/90)
  classic: { rare: { RR: 1 / 10, UR: 1 / 40, HR: 1 / 90 } },
  // Japón (5 cartas): 3 C, 1 U y la quinta: RR ~1/6, AR ~1/12, SR ~1/30, SAR ~1/45, UR ~1/200
  jp: { rare: { RR: 1 / 6, IR: 1 / 12, SIR: 1 / 30 + 1 / 45, HR: 1 / 200 } },
  // 30th Celebration (5 cartas, todas holo): 2 C/U, 1 hueco que puede ser Ilustración rara (~1/5),
  // 1 rara (Doble rara ~1/5, Ilustración rara especial ~1/21, Futurista ~1/120) y 1 Pikachu (#023-052) en cada sobre
  cel30: { slot3: { IR: 1 / 5 }, rare: { RR: 1 / 5, SIR: 1 / 21, HR: 1 / 120 } },
};

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const any = (...lists) => lists.find((l) => l?.length) ?? [];

// cards: [{ id, localId, name, src, rarity }] del set; devuelve las cartas del sobre en orden de apertura
export function openPack(set, cards, lang) {
  const era = eraOf(set, lang);
  const by = Object.fromEntries(TIERS.map((t) => [t, []]));
  cards.forEach((c) => by[tierOf(c.rarity) ?? guessTier(c, set.official, set.total)].push(c));
  // si el set no tiene comunes/infrecuentes reconocibles (sets especiales), se usan las disponibles
  const base = any(by.C, by.U, cards);
  const unc = any(by.U, base);
  const rares = any(by.R, by.RR, unc);
  const pool = any([...by.C, ...by.U, ...by.R], base);

  // sorteo de una ranura: prueba los niveles raros de más raro a más común; si el set no tiene ese nivel, se salta
  const roll = (table, fallback) => {
    for (const t of ['HR', 'SIR', 'UR', 'IR', 'ACE', 'RR']) {
      const p = table?.[t];
      if (p && by[t].length && Math.random() < p) return { card: pick(by[t]), tier: t };
    }
    return fallback();
  };
  const out = [];
  const add = (card, tier, extra = {}) => out.push({ ...card, tier, ...extra });
  if (era === 'cel30') {
    const isPika = (c) => { const n = parseInt(c.localId, 10); return n >= 23 && n <= 52 && /pikachu/i.test(c.name || 'pikachu'); };
    const pikas = cards.filter(isPika);
    const notPika = (l) => l.filter((c) => !isPika(c));
    const cu = any(notPika([...by.C, ...by.U]), base);
    for (let i = 0; i < (lang === 'ja' ? 3 : 2); i++) { const c = pick(cu); add(c, by.U.includes(c) ? 'U' : 'C'); }
    const a = roll(RATES.cel30.slot3, () => ({ card: pick(cu), tier: 'C' }));
    add(a.card, a.tier);
    const r = roll(RATES.cel30.rare, () => ({ card: pick(any(notPika(by.R), notPika(by.RR), cu)), tier: 'R' }));
    add(r.card, r.tier);
    if (pikas.length) add(pick(pikas), 'R', { pika: true }); else add(pick(cu), 'C');
    const rk = (x) => (x.pika ? 2.5 : TIERS.indexOf(x.tier));
    return out.sort((x, y) => rk(x) - rk(y));
  }
  const nC = era === 'jp' ? 3 : era === 'sv' ? 4 : 5;
  for (let i = 0; i < nC; i++) add(pick(base), 'C');
  for (let i = 0; i < (era === 'jp' ? 1 : 3); i++) add(pick(unc), 'U');
  if (era === 'sv') {
    const a = roll(RATES.sv.rev1, () => ({ card: pick(pool), tier: 'REV' }));
    add(a.card, a.tier, { reverse: a.tier === 'REV' });
    const b = roll(RATES.sv.rev2, () => ({ card: pick(pool), tier: 'REV' }));
    add(b.card, b.tier, { reverse: b.tier === 'REV' });
  } else if (era !== 'jp') {
    const b = roll(RATES[era].rev2, () => ({ card: pick(pool), tier: 'REV' }));
    add(b.card, b.tier, { reverse: b.tier === 'REV' });
  }
  const r = roll(RATES[era].rare, () => ({ card: pick(rares), tier: 'R' }));
  add(r.card, r.tier);
  // la carta más rara, la última (como al abrir un sobre de verdad)
  const rank = (t) => (t === 'REV' ? 1.5 : TIERS.indexOf(t));
  const tail = out.slice(nC).sort((x, y) => rank(x.tier) - rank(y.tier));
  return [...out.slice(0, nC), ...tail];
}

export const isHit = (t) => ['RR', 'ACE', 'IR', 'UR', 'SIR', 'HR'].includes(t);
