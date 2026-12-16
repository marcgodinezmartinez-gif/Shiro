import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { Tabs } from '@base-ui/react/tabs';
import { Progress } from '@base-ui/react/progress';
import { motion, AnimatePresence } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { T, L, LOCALE } from './i18n.js';
import { Avatar, Button, EASE, HoloCard, Icon, Sheet, eur, img } from './ui.jsx';
import { Input } from '@base-ui/react/input';
import { MoreMenu, useBlocked } from './moderation.jsx';
import { getThreads, getReplies, createReply, createThread, setVote, ago } from './lib/supabase.js';
import { getCard } from './lib/tcgdex.js';
import { getComments, addComment, deleteComment } from './lib/supabase.js';
import { LANG } from './i18n.js';

/* ---------- Comunidad ---------- */
export const SEED_POSTS = [
  { id: 'p1', who: 'Shiro', handle: 'shiro', official: true, when: 'hace 1 h', text: 'Graduar o no graduar, con números. En 30th Celebration, una Zorua AR con PSA 10 ronda los 47 €, pero con un 9 baja a 14 €. Si tu carta no es un 10 casi seguro, el coste de PSA se come la diferencia.', cards: ['zorua'], likes: 41, comments: 9, tag: 'Precios' },
  { id: 'p2', who: 'Laura', handle: 'laura.tcg', when: 'hace 3 h', text: 'Por fin el Pikachu de OOYAMA. Me faltaban cuatro de los 30 y este era el que más quería. Directo a la funda.', cards: ['pika037'], likes: 128, comments: 23, tag: 'Aperturas' },
  { id: 'p3', who: 'Dani', handle: 'dani_packs', when: 'hace 5 h', text: 'Abro dos sobres al día de la ETB hasta Reyes. Hoy: Mewtwo ex y una Ultra Ball holo. ¿Merece la pena guardar las Ultra Ball?', cards: ['mewtwo', 'ultraball'], likes: 57, comments: 14, tag: 'Aperturas' },
  { id: 'p4', who: 'Alba', handle: 'alba.collects', when: 'ayer', text: '¿Alguien en Barcelona para cambiar Pikachus de los 30? Tengo repetidos el 3, el 11 y el 26.', cards: [], likes: 19, comments: 11, tag: 'Intercambios' },
];

export function Post({ p, onOpenCard, onOpenUser }) {
  const [liked, setLiked] = useState(!!p.liked);
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(p.comments ?? 0);
  const base = p.likes - (p.liked ? 1 : 0);
  const toggle = () => { const next = !liked; setLiked(next); p.onLike?.(next); };
  return (
    <motion.article layout className="post" initial={p.fresh ? { opacity: 0, y: -12 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}>
      <header className="post-head">
        {p.db && onOpenUser
          ? <button className="avatar-btn" onClick={() => onOpenUser(p.handle)} aria-label={L(`Perfil de ${p.who}`, `${p.who}'s profile`)}><Avatar name={p.who} official={p.official} /></button>
          : <Avatar name={p.who} official={p.official} />}
        <div className="post-who">
          <b>{p.db && onOpenUser ? <button className="name-link" onClick={() => onOpenUser(p.handle)}>{p.who}</button> : p.who}{p.official && <span className="verified" title={T("Cuenta oficial")}><Icon.check /></span>}</b>
          <span>@{p.handle}, {T(p.when)}</span>
        </div>
        <span className="chip">{T(p.tag)}</span>
        {p.db && !p.mine && <MoreMenu type="post" id={p.id} userId={p.userId} userName={p.who} session={!!p.uid} onAuth={p.onAuth} />}
      </header>
      <p className="post-text">{T(p.text)}</p>
      {p.cards.length > 0 && (
        <div className={clsx('post-cards', p.cards.length > 1 && 'is-multi')}>
          {p.cards.map((id) => (
            <button key={id} className="post-card" onClick={() => onOpenCard?.(id)} aria-label={T("Ver carta")}>
              <PostCardArt id={id} />
            </button>
          ))}
        </div>
      )}
      <footer className="post-actions">
        <button className={clsx('action', liked && 'is-liked')} onClick={toggle} aria-pressed={liked}>
          <motion.span animate={liked ? { scale: [1, 1.3, 1] } : { scale: 1 }} transition={{ duration: 0.35 }} style={{ display: 'grid' }}><Icon.heart fill={liked ? 'currentColor' : 'none'} /></motion.span>
          <NumberFlow value={base + (liked ? 1 : 0)} />
        </button>
        <button className={clsx('action', open && 'is-on')} onClick={() => setOpen((o) => !o)} aria-expanded={open}><Icon.chat /><span>{count}</span><span className="sr">{L('comentarios', 'comments')}</span></button>
        {p.mine && p.onDelete && <button className="action action-end" onClick={() => p.onDelete(p.id)}>{L('Borrar', 'Delete')}</button>}
      </footer>
      {open && <Comments p={p} onCount={setCount} onOpenUser={onOpenUser} />}
    </motion.article>
  );
}

function Comments({ p, onCount, onOpenUser }) {
  const [list, setList] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!p.db) { setList([]); return; }
    getComments(p.id).then(setList).catch(() => setList([]));
  }, [p.id]);
  const send = async (e) => {
    e.preventDefault();
    if (!p.uid) { p.onAuth?.(); return; }
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const c = await addComment(p.id, text.trim());
      setList((l) => [...(l ?? []), c]); onCount((n) => n + 1); setText('');
    } catch { toast(L('No se pudo comentar', 'Could not comment')); }
    setBusy(false);
  };
  const remove = async (id) => {
    try { await deleteComment(id); setList((l) => l.filter((c) => c.id !== id)); onCount((n) => Math.max(0, n - 1)); }
    catch { toast(L('No se pudo borrar', 'Could not delete')); }
  };
  const blocked = useBlocked();
  if (!p.db) return <p className="comments-note">{L('Esta publicación es de ejemplo y no admite comentarios.', 'This is a sample post and can’t be commented on.')}</p>;
  return (
    <div className="comments">
      {list === null && <p className="comments-note">{L('Cargando comentarios…', 'Loading comments…')}</p>}
      {list?.filter((c) => !blocked.has(c.user_id)).map((c) => {
        const name = c.author?.display_name || c.author?.username || 'Coleccionista';
        return (
          <div className="comment" key={c.id}>
            <Avatar name={name} size={28} />
            <div>
              <b>{c.author?.username && onOpenUser ? <button className="name-link" onClick={() => onOpenUser(c.author.username)}>{name}</button> : name}</b>
              <span className="comment-when">{ago(c.created_at, LANG)}</span>
              <p>{c.body}</p>
              {(c.user_id === p.uid || p.mine) && <button className="text-btn comment-del" onClick={() => remove(c.id)}>{L('Borrar', 'Delete')}</button>}
            </div>
            {c.user_id !== p.uid && <MoreMenu type="comment" id={c.id} userId={c.user_id} userName={name} session={!!p.uid} onAuth={p.onAuth} className="comment-more" />}
          </div>
        );
      })}
      <form className="comment-form" onSubmit={send}>
        <Input className="input" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder={p.uid ? L('Escribe un comentario', 'Write a comment') : L('Crea tu cuenta para comentar', 'Create an account to comment')} onFocus={() => { if (!p.uid) p.onAuth?.(); }} aria-label={L('Comentario', 'Comment')} />
        <Button size="sm" type="submit" disabled={!text.trim() || busy}>{L('Enviar', 'Send')}</Button>
      </form>
    </div>
  );
}

// Cartas del set de ejemplo usan imagen local; el resto (ids de TCGdex, con guion) se buscan en el catálogo.
function PostCardArt({ id }) {
  const local = !id.includes('-');
  const [c, setC] = useState(local ? { id, name: '', src: img(id) } : null);
  useEffect(() => { if (!local) getCard(id, LANG).then((x) => x && setC(x)).catch(() => {}); }, [id]);
  return c ? <HoloCard c={c} tilt={10} /> : <div className="ghost-card is-loading" />;
}

export function Community({ me, posts, onPublish, attachCard, onOpenCard, onOpenUser, followingIds, people }) {
  const [text, setText] = useState('');
  const [attach, setAttach] = useState(false);
  const [filter, setFilter] = useState('todo');
  const following = new Set(followingIds ?? []);
  const blocked = useBlocked();
  const list = posts.filter((p) => !blocked.has(p.userId)).filter((p) => filter === 'todo' || (filter === 'siguiendo' ? p.db && following.has(p.userId) : p.tag === filter));
  const [busy, setBusy] = useState(false);
  const publish = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    const ok = await onPublish({ body: text.trim(), card_ids: attach && attachCard ? [attachCard.id] : [], tag: attach ? 'Aperturas' : 'Charla' });
    setBusy(false);
    if (ok) { setText(''); setAttach(false); toast(T("Publicado"), { description: T("Ya lo ve la comunidad.") }); }
  };
  return (
    <section className="page feed-layout">
      <div className="feed">
        <h1>{T("Comunidad")}</h1>
        <p className="lead">{T("Aperturas, dudas y cambios entre coleccionistas.")}</p>
        <div className="composer">
          <Avatar name={me.name} />
          <div className="composer-body">
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={T("¿Qué te ha salido hoy?")} rows={2} />
            {attach && (
              <div className="composer-attach">
                <img src={attachCard?.src} alt="" />
                <span>{attachCard ? `${T(attachCard.name)}, ${L('de tu carpeta', 'from your binder')}` : ''}</span>
                <button onClick={() => setAttach(false)} aria-label={T("Quitar carta")}>×</button>
              </div>
            )}
            <div className="composer-bar">
              <button className="action" onClick={() => setAttach(true)} disabled={attach || !attachCard}><Icon.card /><span>{T("Añadir carta")}</span></button>
              <Button size="sm" onClick={publish} disabled={!text.trim() || busy}>{T("Publicar")}</Button>
            </div>
          </div>
        </div>
        <Tabs.Root value={filter} onValueChange={setFilter}>
          <Tabs.List className="seg seg-scroll" aria-label={T("Filtrar")}>
            {[['todo', 'Todo'], ['siguiendo', L('Siguiendo', 'Following')], ['Aperturas', 'Aperturas'], ['Precios', 'Precios'], ['Intercambios', 'Intercambios']].map(([v, l]) => <Tabs.Tab key={v} value={v} className="seg-tab">{T(l)}</Tabs.Tab>)}
            <Tabs.Indicator className="seg-indicator" />
          </Tabs.List>
        </Tabs.Root>
        <div className="posts">
          <AnimatePresence initial={false}>
            {list.map((p) => <Post key={p.id} p={p} onOpenCard={onOpenCard} onOpenUser={onOpenUser} />)}
          </AnimatePresence>
        </div>
        {filter === 'siguiendo' && list.length === 0 && (
          <div className="empty"><b>{following.size ? L('Las personas que sigues aún no han publicado', 'People you follow haven’t posted yet') : L('Aún no sigues a nadie', 'You don’t follow anyone yet')}</b><p>{L('Toca el nombre de alguien en la comunidad o en el foro para ver su perfil y seguirle.', 'Tap someone’s name in the community or forum to see their profile and follow them.')}</p></div>
        )}
        <p className="footnote">{T("Publicaciones de ejemplo, salvo las tuyas.")}</p>
      </div>
      <aside className="side">
        {people?.length > 0 && (
          <div className="panel">
            <b className="panel-title">{L('Coleccionistas activos', 'Active collectors')}</b>
            {people.map((u) => (
              <button key={u.handle} className="trend" onClick={() => onOpenUser(u.handle)}>
                <Avatar name={u.who} size={30} />
                <span><b>{u.who}</b><span>@{u.handle}</span></span>
              </button>
            ))}
          </div>
        )}
        <div className="panel">
          <b className="panel-title">{T("Lo más buscado hoy")}</b>
          {[['pika037', 'Pikachu de OOYAMA', '21/30'], ['zorua', 'Zorua de Hisui AR', '122/103'], ['pikaex', 'Pikachu ex', '048/103']].map(([id, n, num], i) => (
            <button key={id} className="trend" onClick={() => onOpenCard?.(id)}>
              <span className="trend-rank">{i + 1}</span>
              <img src={img(id)} alt="" />
              <span><b>{T(n)}</b><span>{num}</span></span>
            </button>
          ))}
        </div>
        <div className="panel">
          <b className="panel-title">{T("Cómo funciona")}</b>
          <p className="panel-text">{T("Cada día publicamos un post con precios y novedades del set. El resto lo escribe la comunidad.")}</p>
        </div>
      </aside>
    </section>
  );
}

/* ---------- Noticias ---------- */
const NEWS = [
  { id: 'n1', date: '4 dic', cat: 'Lanzamientos', title: 'La Binder Collection de 30th Celebration ya está en tiendas', body: 'Salió el 4 de diciembre en Estados Unidos a 31,99 $. Es una carpeta del aniversario con sobres incluidos, pensada para guardar el set.', src: 'Pokémon.com e ICv2', feature: true },
  { id: 'n2', date: '4 dic', cat: 'Lanzamientos', title: 'Latas ex del 30 aniversario: Sylveon ex y Greninja ex', body: 'Dos latas a 21,99 $ cada una. Se retrasaron desde agosto y llegaron junto a la carpeta.', src: 'ICv2' },
  { id: 'n3', date: '4 dic', cat: 'Lanzamientos', title: 'Unova Heavy Hitters Premium Collection', body: 'Colección premium con legendarios y singulares de Teselia, a 59,99 $.', src: 'ICv2' },
  { id: 'n4', date: '11 dic', cat: 'Japón', title: 'Accesorios exclusivos en los Pokémon Center de Japón', body: 'Desde el 11 de diciembre, fundas, cajas y tapetes nuevos en tienda física y online.', src: 'Pokezentrum' },
  { id: 'n5', date: '11 dic', cat: 'Lanzamientos', title: 'Mazo de Liga Mega Greninja ex', body: 'Mazo listo para jugar, en el calendario de lanzamientos de diciembre.', src: 'Pokémon.com' },
  { id: 'n6', date: '16 dic', cat: 'TCG Pocket', title: 'Legend of the Silver Ocean llega a TCG Pocket con Lugia ex', body: 'El último sobre temático de 2026 en la app, con Lugia ex y Piplup ex.', src: 'Pocket Gamer' },
];

export function News() {
  const [cat, setCat] = useState('todas');
  const [open, setOpen] = useState(null);
  const last = useRef(NEWS[0]);
  if (open) last.current = open;
  const feat = NEWS.find((n) => n.feature);
  const rest = NEWS.filter((n) => !n.feature && (cat === 'todas' || n.cat === cat));
  return (
    <section className="page">
      <h1>{T("Noticias")}</h1>
      <p className="lead">{T("Lanzamientos y novedades del TCG, resumidos en español.")}</p>
      <button className="news-hero" onClick={() => setOpen(feat)}>
        <div className="news-hero-copy">
          <span className="chip">{T(feat.cat)}, {T(feat.date)}</span>
          <h2>{T(feat.title)}</h2>
          <p>{T(feat.body)}</p>
        </div>
        <div className="fan" aria-hidden="true">
          {['pika033', 'pikaex', 'pika037'].map((id, i) => <img key={id} src={img(id)} alt="" style={{ '--i': i - 1 }} />)}
        </div>
      </button>
      <div className="section-head" style={{ marginTop: 40 }}>
        <h2>{T("Más noticias")}</h2>
        <Tabs.Root value={cat} onValueChange={setCat}>
          <Tabs.List className="seg seg-scroll" aria-label={T("Categoría")}>
            {[['todas', 'Todas'], ['Lanzamientos', 'Lanzamientos'], ['Japón', 'Japón'], ['TCG Pocket', 'TCG Pocket']].map(([v, l]) => <Tabs.Tab key={v} value={v} className="seg-tab">{T(l)}</Tabs.Tab>)}
            <Tabs.Indicator className="seg-indicator" />
          </Tabs.List>
        </Tabs.Root>
      </div>
      <div className="news-list">
        <AnimatePresence initial={false} mode="popLayout">
          {rest.map((n) => (
            <motion.button layout key={n.id} className="news-row" onClick={() => setOpen(n)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              <span className="news-date">{T(n.date)}</span>
              <span className="news-body"><b>{T(n.title)}</b><span>{T(n.body)}</span></span>
              <span className="chip">{T(n.cat)}</span>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <span className="chip">{T(last.current.cat)}, {T(last.current.date)}</span>
        <Drawer.Title className="d-title">{T(last.current.title)}</Drawer.Title>
        <Drawer.Description className="article">{T(last.current.body)}</Drawer.Description>
        <p className="footnote">{L('Fuente', 'Source')}: {T(last.current.src)}. {L('Precios y fechas de Estados Unidos.', 'US prices and dates.')}</p>
      </Sheet>
    </section>
  );
}

/* ---------- Foro ---------- */
const CATS = [['todo', 'Todo'], ['Compras', 'Compras'], ['Graduar', 'Graduar'], ['Japonés y chino', 'Japonés y chino'], ['Falsificaciones', 'Falsificaciones'], ['Intercambios', 'Intercambios']];
const THREADS = [
  { id: 't1', cat: 'Compras', title: '¿Es buena una ETB de Wallapop a 90 €?', who: 'Marta', replies: 14, votes: 32, last: 'hace 20 min', solved: true, body: 'Veo varias ETB de 30th Celebration en Wallapop a 90 € en español. En Cardmarket la más barata me sale a 109 € con envío. ¿Qué miro para saber que no está abierta y vuelta a cerrar?', answers: [['Rubén', 'Pide fotos del film por las esquinas: el original tiene el logo de Pokémon repetido en el plástico. Si el film está liso o muy brillante, fuera.'], ['Laura', 'Y paga siempre por Wallapop Envíos, nunca por Bizum. Si el vendedor insiste en Bizum, mala señal.']] },
  { id: 't2', cat: 'Graduar', title: '¿Compensa graduar una Zorua AR con un 9?', who: 'Pablo', replies: 8, votes: 21, last: 'hace 1 h', body: 'La saqué de la ETB y la veo muy centrada, pero tiene una marca mínima en el borde de atrás.', answers: [['Shiro', 'Con un 9 se vende por unos 14 € y graduarla cuesta unos 50 €. Solo compensa si crees que es un 10.']] },
  { id: 't3', cat: 'Japonés y chino', title: '¿El set CSV9C chino equivale a Evoluciones Prismáticas?', who: 'Alba', replies: 5, votes: 9, last: 'hace 3 h', body: 'Compré un paquete chino y los números no me cuadran con la versión inglesa.', answers: [['Dani', 'No es uno a uno. Los sets chinos mezclan cartas de varios sets japoneses, así que la numeración cambia.']] },
  { id: 't4', cat: 'Falsificaciones', title: 'Cómo distinguir un sobre japonés falso', who: 'Carlos', replies: 31, votes: 77, last: 'ayer', pinned: true, body: 'Recopilo aquí lo que vamos aprendiendo. Añadid fotos si encontráis alguno.', answers: [['Rubén', 'El texto del reverso del sobre falso suele tener una tipografía más gruesa y el corte superior es recto en vez de dentado.']] },
  { id: 't5', cat: 'Intercambios', title: 'Busco Pikachu 18/30 y 19/30, ofrezco repetidos', who: 'Sergio', replies: 3, votes: 4, last: 'ayer', body: 'Tengo repetidos el 5 y el 12. Zona Madrid o por correo certificado.', answers: [] },
];

const CAT_OPTIONS = ['Compras', 'Graduar', 'Japonés y chino', 'Falsificaciones', 'Intercambios'];
const nameOf = (a) => a?.display_name || a?.username || 'Coleccionista';

export function Forum({ me, uid, onOpenUser, focusId, onFocused, onAuth }) {
  const who = (name, handle) => (handle && onOpenUser ? <button className="name-link" onClick={(e) => { e.stopPropagation(); setOpen(null); onOpenUser(handle); }}>{name}</button> : name);
  const [cat, setCat] = useState('todo');
  const [open, setOpen] = useState(null);
  const [voted, setVoted] = useState({});
  const [replies, setReplies] = useState({});
  const [draft, setDraft] = useState('');
  const [db, setDb] = useState([]);
  const [dbAnswers, setDbAnswers] = useState([]);
  const [compose, setCompose] = useState(false);
  const [nt, setNt] = useState({ category: 'Compras', title: '', body: '' });
  const last = useRef(THREADS[0]);
  if (open) last.current = open;

  const load = () => getThreads().then((rows) => setDb(rows.map((r) => ({
    id: r.id, db: true, cat: r.category, title: r.title, body: r.body, solved: r.solved,
    who: nameOf(r.author), handle: r.author?.username, userId: r.user_id, replies: r.replies?.[0]?.count ?? 0,
    votes: r.thread_votes.length, wasVoted: r.thread_votes.some((v) => v.user_id === uid),
    last: ago(r.last_activity, LANG), answers: [],
  })))).catch(() => {});
  useEffect(() => { load(); }, [uid]);

  const blocked = useBlocked();
  const all = [...db.filter((x) => !blocked.has(x.userId)), ...THREADS];
  const list = all.filter((t) => cat === 'todo' || t.cat === cat).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  const t = last.current;
  const answers = (t.db ? dbAnswers : [...t.answers, ...(replies[t.id] ?? [])]).filter((a) => !blocked.has(a[4]));

  useEffect(() => {
    if (!focusId) return;
    const x = db.find((d) => d.id === focusId);
    if (x) { openThread(x); onFocused?.(); }
  }, [focusId, db]);
  const openThread = (x) => {
    setOpen(x);
    if (x.db) { setDbAnswers([]); getReplies(x.id).then((rs) => setDbAnswers(rs.map((r) => [nameOf(r.author), r.body, r.author?.username, r.id, r.user_id]))).catch(() => {}); }
  };
  const isVoted = (x) => voted[x.id] ?? !!x.wasVoted;
  const vote = (x) => {
    const next = !isVoted(x);
    setVoted((v) => ({ ...v, [x.id]: next }));
    if (x.db) setVote(x.id, next).catch(() => { setVoted((v) => ({ ...v, [x.id]: !next })); toast(L('No se pudo votar', 'Could not vote')); });
  };
  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    if (t.db) {
      try { await createReply(t.id, body); setDbAnswers((a) => [...a, [me.name, body]]); load(); }
      catch { toast(L('No se pudo publicar la respuesta', 'Could not post the reply')); return; }
    } else {
      setReplies((r) => ({ ...r, [t.id]: [...(r[t.id] ?? []), [me.name, body]] }));
    }
    setDraft('');
    toast(T("Respuesta publicada"));
  };
  const submitThread = async () => {
    try {
      await createThread({ category: nt.category, title: nt.title.trim(), body: nt.body.trim() });
      setCompose(false); setNt({ category: 'Compras', title: '', body: '' }); load();
      toast(L('Tema publicado', 'Topic posted'));
    } catch { toast(L('No se pudo publicar el tema', 'Could not post the topic'), { description: L('El título necesita al menos 5 letras.', 'The title needs at least 5 characters.') }); }
  };
  const valueOf = (x) => x.votes - (x.wasVoted ? 1 : 0) + (isVoted(x) ? 1 : 0);

  return (
    <section className="page">
      <div className="section-head"><div><h1>{T("Foro")}</h1><p className="lead" style={{ marginBottom: 0 }}>{T("Pregunta antes de pagar.")}</p></div><Button onClick={() => setCompose(true)}>{T("Nuevo tema")}</Button></div>
      <div className="forum">
        <nav className="cats" aria-label={T("Categorías")}>
          {CATS.map(([v, l]) => {
            const n = v === 'todo' ? all.length : all.filter((x) => x.cat === v).length;
            return <button key={v} className={clsx('cat', cat === v && 'is-on')} onClick={() => setCat(v)}><span>{T(l)}</span><span className="cat-n">{n}</span></button>;
          })}
        </nav>
        <div className="threads">
          {list.map((x) => (
            <div className="thread" key={x.id}>
              <button className={clsx('vote', isVoted(x) && 'is-on')} onClick={() => vote(x)} aria-label={T("Votar")} aria-pressed={isVoted(x)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 5 4 15h16z" /></svg>
                <NumberFlow value={valueOf(x)} />
              </button>
              <button className="thread-main" onClick={() => openThread(x)}>
                <span className="thread-title">{x.pinned && <span className="chip chip-pin">{T("Fijado")}</span>}{x.solved && <span className="chip chip-ok">{T("Resuelto")}</span>}{!x.db && <span className="chip">{L('Ejemplo', 'Example')}</span>}<b>{x.db ? x.title : T(x.title)}</b></span>
                <span className="thread-meta"><Avatar name={x.who} size={20} />{x.who} {L('en', 'in')} {T(x.cat)}. {L('Última actividad', 'Last activity')} {x.db ? x.last : T(x.last)}.</span>
              </button>
              <span className="replies"><Icon.chat width="15" height="15" />{x.replies + (replies[x.id]?.length ?? 0)}</span>
            </div>
          ))}
        </div>
      </div>

      <Sheet wide open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <span className="chip">{T(t.cat)}</span>
        <Drawer.Title className="d-title">{t.db ? t.title : T(t.title)}</Drawer.Title>
        <div className="op"><Avatar name={t.who} size={28} /><b>{t.db ? who(t.who, t.handle) : t.who}</b><span>{T("pregunta")}</span>
          {t.db && t.userId !== uid && <MoreMenu type="thread" id={t.id} userId={t.userId} userName={t.who} session={!!uid} onAuth={onAuth} className="op-more" />}</div>
        <Drawer.Description className="article">{t.db ? t.body : T(t.body)}</Drawer.Description>
        <div className="answers">
          <b className="answers-title">{answers.length ? L(`${answers.length} respuestas`, `${answers.length} replies`) : T('Aún no hay respuestas')}</b>
          {answers.map(([w, a, h, rid, ruid], i) => (
            <div className="answer" key={i}>
              <Avatar name={w} size={32} official={w === 'Shiro'} />
              <div><b>{t.db ? who(w, h) : w}</b><p>{t.db ? a : T(a)}</p></div>
              {t.db && rid && ruid !== uid && <MoreMenu type="reply" id={rid} userId={ruid} userName={w} session={!!uid} onAuth={onAuth} className="answer-more" />}
            </div>
          ))}
        </div>
        <div className="reply">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={T("Escribe una respuesta")} rows={2} />
          <Button onClick={send} disabled={!draft.trim()}>{T("Responder")}</Button>
        </div>
      </Sheet>

      <Sheet open={compose} onOpenChange={setCompose}>
        <Drawer.Title className="d-title">{T("Nuevo tema")}</Drawer.Title>
        <Drawer.Description className="d-desc">{L('Pregunta con detalle: precio, idioma y fotos ayudan a que te respondan antes.', 'Ask in detail: price, language and photos help people answer sooner.')}</Drawer.Description>
        <div className="auth" style={{ marginTop: 18 }}>
          <div className="choices">
            {CAT_OPTIONS.map((c) => (
              <button key={c} className={clsx('choice', nt.category === c && 'is-on')} onClick={() => setNt((v) => ({ ...v, category: c }))} aria-pressed={nt.category === c}>
                <span>{T(c)}</span><span className="choice-check"><Icon.check /></span>
              </button>
            ))}
          </div>
          <label className="field"><span>{L('Título', 'Title')}</span><Input className="input input-lg" value={nt.title} maxLength={160} onChange={(e) => setNt((v) => ({ ...v, title: e.target.value }))} placeholder={L('¿Es buena esta caja a 90 €?', 'Is this box a good deal at €90?')} /></label>
          <label className="field"><span>{L('Detalles', 'Details')}</span><textarea className="input input-lg textarea" rows={4} value={nt.body} maxLength={5000} onChange={(e) => setNt((v) => ({ ...v, body: e.target.value }))} /></label>
          <Button size="lg" onClick={submitThread} disabled={nt.title.trim().length < 5}>{L('Publicar tema', 'Post topic')}</Button>
        </div>
      </Sheet>
    </section>
  );
}

/* ---------- Perfil ---------- */
export function Profile({ me, owned, posts, scansLeft, onOpenCard, go }) {
  const total = owned.reduce((a, c) => a + (c.worth ?? c.raw ?? 0), 0);
  const mine = posts.filter((p) => p.mine);
  const show = useMemo(() => [...owned].sort((a, b) => (b.p10 ?? 0) - (a.p10 ?? 0)).slice(0, 3), [owned]);
  const pikas = owned.filter((c) => c.pika).length;
  const badges = [
    ['Primera carta', 'Añadiste tu primera carta', true],
    ['Ojo fino', 'Una carta con nota 9', owned.some((c) => c.grade >= 9)],
    ['Cazador de Pikachus', L(`${pikas} de los 30 Pikachus`, `${pikas} of the 30 Pikachus`), pikas >= 2],
    ['Primer post', 'Publica en la comunidad', mine.length > 0],
    ['Diez de treinta', 'Consigue 10 Pikachus', pikas >= 10],
    ['Graduada', 'Gradúa una carta en PSA', false],
  ];
  return (
    <section className="page profile">
      <div className="profile-banner" aria-hidden="true"><img src={img(show[0]?.id ?? 'zorua')} alt="" /></div>
      <div className="profile-head">
        <Avatar name={me.name} size={92} />
        <div className="profile-id">
          <h1>{me.name}</h1>
          <p>@{me.handle}. {L('Coleccionista desde diciembre de 2026.', 'Collector since December 2026.')}</p>
        </div>
        <Button variant="secondary">{T("Editar perfil")}</Button>
      </div>

      <dl className="profile-stats">
        <div><dt>{T("Cartas")}</dt><dd><NumberFlow value={owned.length} /></dd></div>
        <div><dt>{T("Valor")}</dt><dd><NumberFlow value={Math.round(total)} locales={LOCALE()} format={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }} /></dd></div>
        <div><dt>{T("Publicaciones")}</dt><dd><NumberFlow value={mine.length} /></dd></div>
        <div><dt>{T("Seguidores")}</dt><dd>0</dd></div>
      </dl>

      <div className="profile-grid">
        <div className="panel showcase-panel">
          <div className="panel-row"><b className="panel-title">{T("Vitrina")}</b><button className="link" onClick={() => go('carpeta')}>{T("Ver carpeta")}</button></div>
          <div className="showcase">
            {show.map((c, i) => (
              <button key={c.id} className="showcase-card" style={{ '--i': i - 1 }} onClick={() => onOpenCard(c.id)} aria-label={c.name}>
                <HoloCard c={c} tilt={16} />
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          {Number.isFinite(scansLeft) && <div className="panel">
            <Progress.Root value={scansLeft} max={10} className="progress">
              <Progress.Label className="panel-title">{T("Escaneos gratis este mes")}</Progress.Label>
              <span className="progress-value">{L(`Te quedan ${scansLeft} de 10`, `${scansLeft} of 10 left`)}</span>
              <Progress.Track className="progress-track"><Progress.Indicator className="progress-ind" /></Progress.Track>
            </Progress.Root>
            <p className="panel-text">{T("Con Pro escaneas sin límite y ves el histórico de precios de cada carta.")}</p>
            <Button variant="secondary" size="sm">{T("Ver Pro")}</Button>
          </div>}
          <div className="panel">
            <b className="panel-title">{T("Logros")}</b>
            <div className="badges">
              {badges.map(([t, d, ok]) => (
                <div key={t} className={clsx('badge', ok && 'is-on')}>
                  <span className="badge-ico">{ok ? <Icon.check /> : <Icon.lock />}</span>
                  <span><b>{T(t)}</b><span>{T(d)}</span></span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <h2 style={{ margin: '40px 0 16px' }}>{T("Mis publicaciones")}</h2>
      {mine.length
        ? <div className="posts">{mine.map((p) => <Post key={p.id} p={p} onOpenCard={onOpenCard} />)}</div>
        : <div className="empty"><b>{T("Aún no has publicado nada")}</b><p>{T("Enseña tu última apertura o pregunta lo que quieras.")}</p><Button variant="secondary" size="sm" onClick={() => go('comunidad')}>{T("Ir a la comunidad")}</Button></div>}
    </section>
  );
}

/* ---------- Guías y tiendas ---------- */
export function Guides() {
  return (
    <section className="page">
      <h1>{T("Guías")}</h1>
      <p className="lead">{T("Lo que conviene saber antes de gastar.")}</p>
      <div className="guides">
        {[['pika037', 'Tu primera compra sin pagar de más', '8 min'], ['ultraball', 'Cómo saber si una caja está manipulada', '6 min'], ['zorua', 'Cuándo compensa graduar en PSA', '7 min'], ['articuno', 'Comprar cartas japonesas desde España', '10 min']].map(([i, t, m]) => (
          <button className="guide" key={t}>
            <span className="guide-art"><img src={img(i)} alt="" /></span>
            <b>{T(t)}</b><span>{m} {L('de lectura', 'read')}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Shops() {
  return (
    <section className="page">
      <h1>{T("Tiendas")}</h1>
      <p className="lead">{T("Torneos, prereleases y quedadas cerca de ti.")}</p>
      <div className="empty big"><b>{T("Aún no hay tiendas en tu zona")}</b><p>{T("Cuando una tienda publique un evento, aparecerá aquí.")}</p><Button>{T("Tengo una tienda")}</Button></div>
    </section>
  );
}
