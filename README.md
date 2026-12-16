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

1. **Base de datos:** en Supabase › **SQL Editor** › **New query**, pega `supabase/migrations/0001_init.sql` y pulsa **Run**. Después haz lo mismo con `0002_carpetas.sql` (carpetas por set e idioma, y registro con usuario).
2. **Direcciones permitidas:** en **Authentication › URL Configuration**, pon en **Site URL** la dirección de Vercel (o tu dominio) y añade en **Redirect URLs** esa dirección con `/**` al final y `http://localhost:5173/**`.
3. **Usuario y contraseña:** en **Authentication › Sign In / Providers › Email**, deja activados **Enable email provider** y **Confirm email**. En la sección de contraseñas, pon la longitud mínima en 8. Para producción conviene un SMTP propio en **Authentication › Emails**, porque el de Supabase envía pocos correos por hora.

5. **Variantes y precios:** ejecuta también `0003_variantes_precios.sql`.
6. **Precios diarios:** en Supabase › **Project Settings › API Keys**, copia la clave **secret** (o la antigua `service_role`). En GitHub › tu repo › **Settings › Secrets and variables › Actions › New repository secret**, créala con el nombre `SUPABASE_SECRET_KEY`. Luego, en la pestaña **Actions**, abre «Precios diarios» y pulsa **Run workflow** para la primera carga. A partir de ahí se ejecuta sola cada día.

7. **Perfiles y seguir:** ejecuta `0004_perfiles_seguir.sql`.

8. **Comentarios y borrar cuenta:** ejecuta `0005_comentarios_cuenta.sql`.

9. **Deseos, intercambios, mensajes y avisos:** ejecuta `0006_deseos_intercambios.sql`.
10. **Permisos de tabla:** ejecuta `0007_permisos.sql` (arregla «No se pudo crear la carpeta» y otros 403).
11. **Moderación:** ejecuta `0008_moderacion.sql`. Los reportes los ves en Table Editor → `reports_pending`.

La URL y la clave publicable ya van en el código (`src/lib/supabase.js`) y también se pueden poner como variables en Vercel (ver `.env.example`). Nunca pongas la `service_role` key en el frontend.

## Estructura

| Archivo | Qué hay |
|---|---|
| `src/App.jsx` | Cabecera, rutas entre pestañas, carpeta, escáner y ficha de carta |
| `src/binders.jsx` | Carpetas por set e idioma: estantería, carpeta abierta, carpeta nueva |
| `src/binder.jsx` | Bolsillos de carpeta y vista de lista |
| `src/lib/tcgdex.js` | Catálogo de cartas y sets (TCGdex) |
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

## Cobro de Pro con Stripe

1. Ejecuta `supabase/migrations/0009_pro.sql` en Supabase.
2. En Stripe → **Productos**, crea «Shiro Pro» con dos precios recurrentes: 3,99 €/mes y 34,99 €/año. Copia los dos `price_…`.
3. En Stripe → **Desarrolladores → Webhooks**, añade el endpoint `https://TU-DOMINIO/api/stripe-webhook` con los eventos
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` y `customer.subscription.deleted`. Copia el `whsec_…`.
4. En Stripe → **Configuración → Portal de clientes**, actívalo (para que puedan cancelar y cambiar la tarjeta).
5. En Vercel → **Settings → Environment Variables** añade:
   - `STRIPE_SECRET_KEY` (sk_live_… o sk_test_… para probar)
   - `STRIPE_WEBHOOK_SECRET` (whsec_…)
   - `STRIPE_PRICE_MONTHLY` y `STRIPE_PRICE_YEARLY` (price_…)
   - `SUPABASE_SECRET_KEY` (la clave secreta de Supabase; solo aquí, nunca en el código)
   - `SITE_URL` (tu dominio, sin barra final)
6. Redespliega en Vercel. Prueba primero en modo test con la tarjeta 4242 4242 4242 4242.

## Escáner por imagen (búsqueda visual)

1. Ejecuta `supabase/migrations/0010_busqueda_visual.sql` en Supabase (activa pgvector y crea `card_vectors` y `match_cards`).
2. En GitHub → **Actions → «Índice visual del escáner» → Run workflow**. Cada ejecución añade hasta 15 000 cartas
   (inglés y japonés) y tarda 1–3 horas; lánzala 2–3 veces seguidas hasta que diga «Cartas nuevas a procesar: 0».
   Después se ejecuta sola cada noche para añadir las cartas nuevas.
3. Mientras el índice esté vacío, el escáner sigue funcionando con la lectura del número.

El modelo (`public/model`, MobileNetV2 de nsfwjs, MIT) y la matriz de proyección (`src/lib/embed.js`) deben ser
los mismos en la web y en el índice: si se cambia cualquiera de los dos, hay que vaciar `card_vectors` y regenerarlo.

## Sobres (simulador)

1. Ejecuta `supabase/migrations/0011_sobres.sql` en Supabase (crea `digital_cards` y la función `add_digital`).
2. Sin cuenta, la colección digital se guarda en el navegador; al entrar se sube a la cuenta.
3. Las probabilidades están en `src/lib/packs.js` (`RATES`) por época: Escarlata y Púrpura / Megaevolución, Espada y Escudo, anteriores y japonés.
