// Pestañas internas ↔ direcciones limpias (/set/sv03.5/es, /u/marc, /guias/primera-compra…)
// Así cada página tiene su propia URL que Google puede indexar y la gente puede compartir.
const PREFIX = { 'set': 'set', 'u': 'u', 'mensajes': 'mensajes', 'guia': 'guias', 'legal': 'legal' };
const BACK = Object.fromEntries(Object.entries(PREFIX).map(([k, v]) => [v, k]));

export function tabToPath(tab) {
  if (!tab || tab === 'inicio') return '/';
  const i = tab.indexOf(':');
  if (i < 0) return '/' + tab;
  const kind = tab.slice(0, i);
  const rest = tab.slice(i + 1).split(':').map(encodeURIComponent).join('/');
  return `/${PREFIX[kind] ?? kind}/${rest}`;
}

export function pathToTab(loc = window.location) {
  // Enlaces antiguos con almohadilla (#/set:sv03.5:es)
  if (loc.hash.startsWith('#/')) {
    try { return decodeURIComponent(loc.hash.slice(2)) || 'inicio'; } catch { return 'inicio'; }
  }
  const parts = loc.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  if (!parts.length) return 'inicio';
  const [first, ...rest] = parts;
  if (rest.length && BACK[first]) return `${BACK[first]}:${rest.join(':')}`;
  if (first === 'guias' && !rest.length) return 'guias';
  return first;
}

// Título y descripción de cada página (pestaña del navegador y resultados de Google)
export function pageMeta(tab, L) {
  const site = 'Shiro';
  const [kind, a, b] = tab.split(':');
  if (kind === 'set') return { title: L(`${a} (${b?.toUpperCase()}): valor, cartas y precios`, `${a} (${b?.toUpperCase()}): value, cards and prices`), desc: L('Lista completa del set con precios de Cardmarket, las cartas más caras y el valor del set completo.', 'Full set list with Cardmarket prices, the most valuable cards and the complete set value.') };
  if (kind === 'u') return { title: L(`@${a}, coleccionista en Shiro`, `@${a}, collector on Shiro`), desc: L(`Colección, carpetas y publicaciones de @${a}.`, `Collection, binders and posts by @${a}.`) };
  const map = {
    inicio: [L('Shiro: tu colección de cartas Pokémon, con precios', 'Shiro: your Pokémon card collection, with prices'), L('Escanea tus cartas, ordénalas en carpetas por set e idioma, sigue su precio y cambia con otros coleccionistas.', 'Scan your cards, sort them in binders by set and language, track prices and trade with other collectors.')],
    explorar: [L('Todos los sets de Pokémon TCG', 'Every Pokémon TCG set'), L('Explora todos los sets en español, inglés y japonés, con su valor y sus cartas más caras.', 'Browse every set in Spanish, English and Japanese, with their value and most valuable cards.')],
    cartas: [L('Buscador de cartas Pokémon', 'Pokémon card search'), L('Busca cualquier carta por nombre, tipo, rareza o ilustrador y mira su precio.', 'Find any card by name, type, rarity or illustrator and check its price.')],
    comunidad: [L('Comunidad', 'Community'), L('Aperturas, dudas y cambios entre coleccionistas de cartas Pokémon.', 'Pulls, questions and trades between Pokémon card collectors.')],
    foro: [L('Foro', 'Forum'), L('Preguntas y respuestas sobre compras, graduación, cartas japonesas y falsificaciones.', 'Questions and answers on buying, grading, Japanese cards and fakes.')],
    sobres: [L('Simulador de sobres Pokémon TCG', 'Pokémon TCG pack simulator'), L('Abre sobres virtuales de cualquier set con probabilidades parecidas a las reales y guarda lo que salga.', 'Open virtual packs from any set with near-real odds and keep what you pull.')],
    guias: [L('Guías para coleccionistas', 'Collector guides'), L('Lo que conviene saber antes de gastar en cartas Pokémon.', 'What to know before spending on Pokémon cards.')],
    noticias: [L('Noticias', 'News'), L('Novedades del juego de cartas Pokémon.', 'Pokémon TCG news.')],
    pro: ['Shiro Pro', L('Escaneos ilimitados y más herramientas para coleccionistas.', 'Unlimited scans and more collector tools.')],
  };
  const m = map[kind];
  return m ? { title: kind === 'inicio' ? m[0] : `${m[0]} · ${site}`, desc: m[1] } : { title: site, desc: map.inicio[1] };
}
