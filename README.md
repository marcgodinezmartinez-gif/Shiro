# Shiro

Web para coleccionistas de cartas: carpeta, escáner, comunidad, foro, noticias, guías y tiendas. En español e inglés.

> **Estado:** prototipo. Los datos son de ejemplo, el login y el escáner están simulados. No hay backend todavía.

## Arrancar en local

Necesitas Node 18 o superior.

```bash
npm install
npm run dev
```

Abre http://localhost:5173.

## Publicar en Vercel

1. Sube esta carpeta a un repositorio nuevo de GitHub:
   ```bash
   git init
   git add .
   git commit -m "Shiro: prototipo"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/shiro.git
   git push -u origin main
   ```
2. En [vercel.com](https://vercel.com), entra con GitHub y pulsa **Add New › Project**.
3. Elige el repositorio `shiro`. Vercel detecta Vite solo: comando `npm run build`, carpeta `dist`. Pulsa **Deploy**.
4. Para tu dominio: **Settings › Domains**, añade `shiro.cards` (o el que compres) y copia en tu registrador los registros DNS que te indique Vercel.

Cada `git push` a `main` vuelve a publicar la web sola.

## Estructura

| Archivo | Qué hay |
|---|---|
| `src/App.jsx` | Cabecera, rutas entre pestañas, carpeta, escáner y ficha de carta |
| `src/binder.jsx` | Vista de carpeta abierta y vista de lista |
| `src/pages.jsx` | Comunidad, noticias, foro y perfil |
| `src/screens.jsx` | Portada, registro, Pro, ajustes, buscador, tiendas, guías, legales, pie y barra del móvil |
| `src/ui.jsx` | Botones, carta holográfica, hojas inferiores, avatar y logo |
| `src/content.js` | Textos de las guías y de las páginas legales |
| `src/i18n.js`, `src/en.json` | Idiomas: el español es la clave y `en.json` su traducción |
| `src/brand.js` | Trazados del logo (castillo y nombre) |
| `public/img` | Fotos de las cartas |
| `public/icons` | Iconos de la app, favicon y manifest |

## Librerías

React 18, Vite, Base UI (componentes), Sonner (avisos), Motion (animaciones), NumberFlow (números animados), Geist (tipografía), cva y clsx (clases).

## Antes de abrirla al público

- Rellena los datos del titular en `src/content.js` (aviso legal y privacidad) y que lo revise un abogado.
- Conecta Supabase para cuentas, colección y comunidad, y el escáner real.
- Comprueba que el nombre y el logo no estén registrados (EUIPO y OEPM).
