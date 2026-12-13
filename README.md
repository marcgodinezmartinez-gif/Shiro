# Shiro

Web para coleccionistas de cartas: carpeta, escáner, comunidad, foro, noticias, guías y tiendas. En español e inglés.

> **Estado:** cuentas, carpeta, comunidad y foro ya guardan en Supabase. El escáner, los precios y las cartas del set siguen siendo de ejemplo.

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

## Supabase (una sola vez)

1. **Base de datos:** en Supabase › **SQL Editor** › **New query**, pega `supabase/migrations/0001_init.sql` y pulsa **Run**. Crea las tablas, los permisos (RLS) y el almacén de fotos.
2. **Direcciones permitidas:** en **Authentication › URL Configuration**, pon en **Site URL** la dirección de Vercel (o tu dominio) y añade en **Redirect URLs** esa misma dirección y `http://localhost:5173`.
3. **Entrar con correo:** funciona tal cual (enlace mágico). Para producción conviene configurar un SMTP propio en **Authentication › Emails**, porque el de Supabase tiene un límite bajo de envíos por hora.
4. **Google:** en **Authentication › Providers › Google**, activa y pega el Client ID y Secret que crees en Google Cloud Console (tipo «Aplicación web», URI de redirección: la que te muestra Supabase).
5. **Apple:** necesita cuenta de desarrollador de Apple (99 $/año). Si no la tienes, deja Apple desactivado y quita el botón.

La URL y la clave publicable ya van en el código (`src/lib/supabase.js`) y también se pueden poner como variables en Vercel (ver `.env.example`). Nunca pongas la `service_role` key en el frontend.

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
| `src/lib/supabase.js` | Cliente de Supabase y todas las consultas |
| `supabase/migrations` | Esquema de la base de datos |
| `public/img` | Fotos de las cartas |
| `public/icons` | Iconos de la app, favicon y manifest |

## Librerías

React 18, Vite, Base UI (componentes), Sonner (avisos), Motion (animaciones), NumberFlow (números animados), Geist (tipografía), cva y clsx (clases).

## Antes de abrirla al público

- Rellena los datos del titular en `src/content.js` (aviso legal y privacidad) y que lo revise un abogado.
- Conecta Supabase para cuentas, colección y comunidad, y el escáner real.
- Comprueba que el nombre y el logo no estén registrados (EUIPO y OEPM).
