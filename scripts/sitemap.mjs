// Genera public/sitemap.xml y public/robots.txt antes de cada build (lo ejecuta "npm run build").
// Incluye las páginas principales y la página de cada set en español e inglés.
import { writeFileSync } from 'node:fs';

const SITE = (process.env.SITE_URL || 'https://shiro-two.vercel.app').replace(/\/$/, '');
const pages = ['/', '/explorar', '/cartas', '/comunidad', '/foro', '/guias', '/noticias', '/pro'];

async function sets(lang) {
  try {
    const r = await fetch(`https://api.tcgdex.net/v2/${lang}/sets`);
    if (!r.ok) return [];
    return (await r.json()).filter((s) => !/^(A|B)\d+[a-z]?$/i.test(s.id) && !/^P-[AB]$/i.test(s.id)).map((s) => `/set/${encodeURIComponent(s.id)}/${lang}`);
  } catch { return []; }
}

const urls = [...pages, ...(await sets('es')), ...(await sets('en'))];
const today = new Date().toISOString().slice(0, 10);
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
writeFileSync('public/sitemap.xml', xml);
writeFileSync('public/robots.txt', `User-agent: *\nAllow: /\nDisallow: /mensajes\nDisallow: /ajustes\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`sitemap.xml con ${urls.length} páginas para ${SITE}`);
