import EN from './en.json';
export let LANG = (() => { try { return localStorage.getItem('lang') || (navigator.language?.startsWith('es') ? 'es' : 'en'); } catch { return 'es'; } })();
export const setLangGlobal = (l) => { LANG = l; try { localStorage.setItem('lang', l); } catch {} document.documentElement.lang = l; };
export const T = (s) => (LANG === 'en' ? (EN[s] ?? s) : s);
export const LOCALE = () => (LANG === 'en' ? 'en-IE' : 'es-ES');
export const L = (es, en) => (LANG === 'en' ? en : es);
