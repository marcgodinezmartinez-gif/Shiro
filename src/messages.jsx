// Mensajes privados entre coleccionistas (para cerrar intercambios).
import React, { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Avatar, Button } from './ui.jsx';
import { L, LOCALE } from './i18n.js';
import { LANG } from './i18n.js';
import { MoreMenu, useBlocked } from './moderation.jsx';
import { ago, getConversations, getMessagesWith, getProfileById, markRead, sendMessage } from './lib/supabase.js';

export function Messages({ myId, withId, draft, onDraftUsed, onOpenUser, go, onUnreadChange }) {
  const [convs, setConvs] = useState(null);
  const blocked = useBlocked();
  const [other, setOther] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  const loadConvs = () => getConversations(myId).then((c) => { setConvs(c); onUnreadChange?.(); }).catch(() => setConvs([]));
  useEffect(() => { loadConvs(); const t = setInterval(loadConvs, 20000); return () => clearInterval(t); }, [myId]);

  useEffect(() => {
    if (!withId) { setOther(null); return; }
    let live = true;
    getProfileById(withId).then((p) => live && setOther(p)).catch(() => {});
    const load = () => getMessagesWith(withId).then((m) => {
      if (!live) return;
      setMsgs(m);
      if (m.some((x) => x.recipient === myId && !x.read_at)) markRead(withId, myId).then(loadConvs);
    }).catch(() => {});
    load();
    const t = setInterval(load, 8000);
    return () => { live = false; clearInterval(t); };
  }, [withId]);

  useEffect(() => { if (draft && withId) { setText(draft); onDraftUsed?.(); } }, [draft, withId]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const m = await sendMessage(withId, text.trim());
      setMsgs((x) => [...x, m]); setText(''); loadConvs();
    } catch { /* se queda el texto para reintentar */ }
    setBusy(false);
  };

  const name = (p) => p?.display_name || p?.username || '…';
  return (
    <section className="page messages-page">
      <h1>{L('Mensajes', 'Messages')}</h1>
      <div className={clsx('inbox', withId && 'has-thread')}>
        <aside className="inbox-list" aria-label={L('Conversaciones', 'Conversations')}>
          {convs === null && <p className="muted small">{L('Cargando…', 'Loading…')}</p>}
          {convs?.length === 0 && !withId && <div className="empty"><b>{L('Aún no tienes mensajes', 'No messages yet')}</b><p>{L('Escribe a alguien desde su perfil o desde Intercambios.', 'Message someone from their profile or from Trades.')}</p><Button variant="secondary" onClick={() => go('intercambios')}>{L('Ver intercambios', 'See trades')}</Button></div>}
          {convs?.filter((c) => !blocked.has(c.id)).map((c) => (
            <button key={c.id} className={clsx('conv', c.id === withId && 'is-on')} onClick={() => go(`mensajes:${c.id}`)}>
              <Avatar name={name(c)} size={38} />
              <span className="conv-text"><b>{name(c)}</b><span>{c.last.sender === myId ? L('Tú: ', 'You: ') : ''}{c.last.body}</span></span>
              <span className="conv-side"><small>{ago(c.last.created_at, LANG)}</small>{c.unread > 0 && <span className="badge-dot">{c.unread}</span>}</span>
            </button>
          ))}
        </aside>
        <div className="chat">
          {!withId ? (
            <p className="muted chat-empty">{L('Elige una conversación.', 'Pick a conversation.')}</p>
          ) : (
            <>
              <header className="chat-head">
                <button className="back-link inbox-back" onClick={() => go('mensajes')}>←</button>
                <Avatar name={name(other)} size={34} />
                <b>{other ? <button className="name-link" onClick={() => onOpenUser(other.username)}>{name(other)}</button> : '…'}</b>
                {other && <span className="muted small">@{other.username}</span>}
                {other && <MoreMenu type="user" id={withId} userId={withId} userName={name(other)} session onAuth={() => {}} className="chat-more" />}
              </header>
              <div className="chat-body" aria-live="polite">
                {msgs.length === 0 && <p className="muted small center">{L('Empieza la conversación. Di qué carta te interesa y qué ofreces a cambio.', 'Start the conversation. Say which card you want and what you offer.')}</p>}
                {msgs.map((m) => (
                  <div key={m.id} className={clsx('bubble', m.sender === myId ? 'is-mine' : 'is-theirs')}>
                    <p>{m.body}</p>
                    <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString(LOCALE(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{m.sender === myId && m.read_at ? ` · ${L('Leído', 'Read')}` : ''}</time>
                  </div>
                ))}
                <div ref={endRef} />
              </div>
              <form className="chat-form" onSubmit={send}>
                <textarea className="input textarea" rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e); }} placeholder={L('Escribe un mensaje', 'Write a message')} aria-label={L('Mensaje', 'Message')} />
                <Button type="submit" disabled={!text.trim() || busy}>{L('Enviar', 'Send')}</Button>
              </form>
            </>
          )}
        </div>
      </div>
      <p className="footnote">{L('Consejo: para cambios por correo, usad envío certificado y fotos de las cartas antes de enviar.', 'Tip: for trades by post, use tracked shipping and share photos of the cards before sending.')}</p>
    </section>
  );
}
