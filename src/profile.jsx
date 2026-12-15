// Perfil público de un coleccionista: vitrina, carpetas, publicaciones, temas del foro y seguir.
import React, { useEffect, useMemo, useState } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { Button, HoloCard, Avatar, Sheet, eur } from './ui.jsx';
import { T, L, LOCALE } from './i18n.js';
import { getFollowCounts, getFollowList, getPosts, getProfileByUsername, getThreads, getUserBinders, getUserCollection, setFollow, ago } from './lib/supabase.js';
import { BinderView, Shelf } from './binders.jsx';
import { Post } from './pages.jsx';
import { MoreMenu } from './moderation.jsx';
import { LANG } from './i18n.js';

export function PublicProfile({ username, myId, session, hydrate, followingIds, onFollowChange, toPost, onOpenCard, onOpenMissing, onOpenUser, onOpenThread, onAuth, go, onMessage }) {
  const [prof, setProf] = useState(null);
  const [state, setState] = useState('loading');
  const [cards, setCards] = useState([]);
  const [binderRows, setBinderRows] = useState([]);
  const [posts, setPosts] = useState([]);
  const [threads, setThreads] = useState([]);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [binder, setBinder] = useState(null);
  const [list, setList] = useState(null); // 'followers' | 'following'
  const [people, setPeople] = useState([]);
  const [busy, setBusy] = useState(false);

  const isMe = prof && prof.id === myId;
  const iFollow = prof && (followingIds ?? []).includes(prof.id);
  const canSeeCollection = prof && (isMe || prof.show_collection);
  const canSeeValue = prof && (isMe || prof.show_value);

  useEffect(() => {
    let live = true;
    setState('loading'); setBinder(null);
    getProfileByUsername(username).then(async (p) => {
      if (!live) return;
      if (!p) { setState('missing'); return; }
      setProf(p); setState('done');
      getFollowCounts(p.id).then((c) => live && setCounts(c)).catch(() => {});
      getPosts({ userId: p.id }).then((rows) => live && setPosts(rows.map(toPost))).catch(() => {});
      getThreads({ userId: p.id }).then((rows) => live && setThreads(rows)).catch(() => {});
      if (p.show_collection || p.id === myId) {
        getUserBinders(p.id).then((b) => live && setBinderRows(b)).catch(() => {});
        getUserCollection(p.id).then(hydrate).then((c) => live && setCards(c)).catch(() => {});
      }
    }).catch(() => live && setState('error'));
    return () => { live = false; };
  }, [username, myId]);

  useEffect(() => {
    if (!list || !prof) return;
    setPeople([]);
    getFollowList(prof.id, list).then(setPeople).catch(() => setPeople([]));
  }, [list, prof?.id]);

  const show = useMemo(() => [...cards].sort((a, b) => (b.worth ?? b.raw ?? 0) - (a.worth ?? a.raw ?? 0)).slice(0, 3), [cards]);
  const value = cards.reduce((a, c) => a + (c.worth ?? c.raw ?? 0), 0);
  const copies = cards.reduce((a, c) => a + (c.count ?? 1), 0);

  const follow = async () => {
    if (!session) { onAuth(); return; }
    setBusy(true);
    const on = !iFollow;
    try {
      await setFollow(prof.id, on);
      setCounts((c) => ({ ...c, followers: Math.max(0, c.followers + (on ? 1 : -1)) }));
      onFollowChange(prof.id, on);
    } catch { /* el botón vuelve a su estado */ }
    setBusy(false);
  };

  if (state === 'loading') return <section className="page"><div className="profile-skeleton" aria-busy="true" /></section>;
  if (state !== 'done') {
    return (
      <section className="page">
        <div className="empty big">
          <b>{state === 'missing' ? L('Este perfil no existe o es privado', 'This profile doesn’t exist or is private') : L('No se pudo cargar el perfil', 'Could not load the profile')}</b>
          <p>{state === 'missing' ? L(`No hay ningún coleccionista público con el usuario @${username}.`, `There’s no public collector with the username @${username}.`) : L('Revisa tu conexión y vuelve a intentarlo.', 'Check your connection and try again.')}</p>
          <Button variant="secondary" onClick={() => go('comunidad')}>{L('Ir a la comunidad', 'Go to the community')}</Button>
        </div>
      </section>
    );
  }

  if (binder) {
    return (
      <BinderView key={binder.setId + binder.lang} setId={binder.setId} lang={binder.lang} owned={cards} query="" readOnly
        title={L(`Carpeta de ${prof.display_name || prof.username}`, `${prof.display_name || prof.username}'s binder`)}
        onBack={() => setBinder(null)} backLabel={L(`Perfil de @${prof.username}`, `@${prof.username}'s profile`)}
        onLang={(l) => setBinder((b) => ({ ...b, lang: l }))} onOpenOwned={onOpenCard} onOpenMissing={(id) => onOpenMissing(id, binder.lang)} />
    );
  }

  const name = prof.display_name || prof.username;
  const since = new Date(prof.created_at).toLocaleDateString(LOCALE(), { month: 'long', year: 'numeric' });
  return (
    <section className="page profile">
      {show[0] && <div className="profile-banner" aria-hidden="true"><img src={show[0].src} alt="" /></div>}
      <div className="profile-head">
        <Avatar name={name} size={92} />
        <div className="profile-id">
          <h1>{name}</h1>
          <p className="profile-handle"><span>@{prof.username}</span><span>{L(`Coleccionista desde ${since}`, `Collector since ${since}`)}</span></p>
          {prof.bio && <p className="profile-bio">{prof.bio}</p>}
        </div>
        {isMe
          ? <Button variant="secondary" onClick={() => go('ajustes')}>{T('Editar perfil')}</Button>
          : (
            <div className="row-gap">
              <Button variant={iFollow ? 'secondary' : 'primary'} onClick={follow} disabled={busy} aria-pressed={!!iFollow}>{iFollow ? L('Siguiendo', 'Following') : L('Seguir', 'Follow')}</Button>
              <Button variant="secondary" onClick={() => onMessage(prof.id)}>{L('Mensaje', 'Message')}</Button>
              <MoreMenu type="user" id={prof.id} userId={prof.id} userName={name} session={!!session} onAuth={onAuth} />
            </div>
          )}
      </div>

      <dl className="profile-stats">
        <div><dt>{T('Cartas')}</dt><dd>{canSeeCollection ? cards.length : '—'}</dd></div>
        <div><dt>{L('Copias', 'Copies')}</dt><dd>{canSeeCollection ? copies : '—'}</dd></div>
        <div><dt>{T('Valor')}</dt><dd>{canSeeCollection && canSeeValue ? eur(Math.round(value)) : '—'}</dd></div>
        <div><dt><button className="name-link" onClick={() => setList('followers')}>{T('Seguidores')}</button></dt><dd>{counts.followers}</dd></div>
        <div><dt><button className="name-link" onClick={() => setList('following')}>{L('Siguiendo', 'Following')}</button></dt><dd>{counts.following}</dd></div>
      </dl>

      {canSeeCollection ? (
        <>
          {show.length > 0 && (
            <div className="panel showcase-panel">
              <div className="panel-row"><b className="panel-title">{T('Vitrina')}</b></div>
              <div className="showcase">
                {show.map((c, i) => (
                  <button key={c.id + c.lang} className="showcase-card" style={{ '--i': i - 1 }} onClick={() => onOpenCard(c)} aria-label={c.name}>
                    <HoloCard c={c} tilt={16} />
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="profile-section">
            <Shelf binderRows={binderRows} owned={cards} onOpenBinder={(setId, l) => setBinder({ setId, lang: l })} readOnly
              title={isMe ? L('Mis carpetas', 'My binders') : L('Sus carpetas', 'Binders')} />
          </div>
        </>
      ) : (
        <div className="empty"><b>{L('Colección privada', 'Private collection')}</b><p>{L(`${name} ha decidido no enseñar su colección.`, `${name} has chosen not to show their collection.`)}</p></div>
      )}

      <h2 className="profile-h">{isMe ? T('Mis publicaciones') : L('Publicaciones', 'Posts')}</h2>
      {posts.length
        ? <div className="posts">{posts.map((p) => <Post key={p.id} p={p} onOpenCard={(id) => onOpenMissing(id)} onOpenUser={onOpenUser} />)}</div>
        : <div className="empty"><b>{isMe ? T('Aún no has publicado nada') : L('Aún no ha publicado nada', 'No posts yet')}</b>{isMe && <><p>{T('Enseña tu última apertura o pregunta lo que quieras.')}</p><Button variant="secondary" size="sm" onClick={() => go('comunidad')}>{T('Ir a la comunidad')}</Button></>}</div>}

      {threads.length > 0 && (
        <>
          <h2 className="profile-h">{L('Temas en el foro', 'Forum topics')}</h2>
          <ul className="profile-threads">
            {threads.map((t) => (
              <li key={t.id}>
                <button onClick={() => onOpenThread(t.id)}>
                  <b>{t.title}</b>
                  <span>{T(t.category)} · {L(`${t.replies?.[0]?.count ?? 0} respuestas`, `${t.replies?.[0]?.count ?? 0} replies`)} · {ago(t.last_activity, LANG)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <Sheet open={!!list} onOpenChange={(o) => { if (!o) setList(null); }}>
        <Drawer.Title className="d-title">{list === 'followers' ? L(`Seguidores de ${name}`, `${name}'s followers`) : L(`${name} sigue a`, `${name} follows`)}</Drawer.Title>
        <div className="people-list">
          {people.length === 0
            ? <p className="muted">{list === 'followers' ? L('Aún no le sigue nadie.', 'No followers yet.') : L('Aún no sigue a nadie.', 'Not following anyone yet.')}</p>
            : people.map((u) => (
              <button key={u.username} className="trend" onClick={() => { setList(null); onOpenUser(u.username); }}>
                <Avatar name={u.display_name || u.username} size={34} />
                <span><b>{u.display_name || u.username}</b><span>@{u.username}</span></span>
              </button>
            ))}
        </div>
      </Sheet>
    </section>
  );
}
