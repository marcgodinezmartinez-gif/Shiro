// Campana de avisos: bajadas de precio, comentarios, respuestas, seguidores y mensajes sin leer.
import React from 'react';
import { Drawer } from '@base-ui/react/drawer';
import clsx from 'clsx';
import { Avatar, Button, Sheet, eur } from './ui.jsx';
import { L } from './i18n.js';
import { LANG } from './i18n.js';
import { ago } from './lib/supabase.js';

export const Bell = (p) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...p}><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>;

export function BellButton({ count, onClick }) {
  return (
    <button className="bell" onClick={onClick} aria-label={count ? L(`Avisos, ${count} nuevos`, `Notifications, ${count} new`) : L('Avisos', 'Notifications')}>
      <Bell />
      {count > 0 && <span className="bell-count">{count > 9 ? '9+' : count}</span>}
    </button>
  );
}

function text(n) {
  const who = n.actor?.display_name || n.actor?.username || L('Alguien', 'Someone');
  switch (n.kind) {
    case 'price': return L(`Una carta de tu lista de deseos ha bajado a ${eur(Number(n.data?.price))} (tu objetivo: ${eur(Number(n.data?.max))}).`, `A card on your wishlist dropped to ${eur(Number(n.data?.price))} (your target: ${eur(Number(n.data?.max))}).`);
    case 'comment': return L(`${who} ha comentado tu publicación: «${n.data?.text ?? ''}»`, `${who} commented on your post: "${n.data?.text ?? ''}"`);
    case 'reply': return L(`${who} ha respondido a tu tema: «${n.data?.text ?? ''}»`, `${who} replied to your topic: "${n.data?.text ?? ''}"`);
    case 'follow': return L(`${who} ha empezado a seguirte.`, `${who} started following you.`);
    default: return L('Tienes un aviso nuevo.', 'You have a new notification.');
  }
}

export function NotificationsSheet({ open, onOpenChange, items, unreadMessages, onPick, go }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <Drawer.Title className="d-title">{L('Avisos', 'Notifications')}</Drawer.Title>
      {unreadMessages > 0 && (
        <button className="notif is-new" onClick={() => { onOpenChange(false); go('mensajes'); }}>
          <span className="notif-ico">✉</span>
          <span><b>{L(`${unreadMessages} mensajes sin leer`, `${unreadMessages} unread messages`)}</b></span>
        </button>
      )}
      {items === null && <p className="muted small">{L('Cargando…', 'Loading…')}</p>}
      {items?.length === 0 && !unreadMessages && <p className="muted">{L('No tienes avisos. Te avisaremos cuando alguien te comente, te siga o baje de precio una carta que buscas.', 'No notifications. We’ll let you know when someone comments, follows you, or a card you want gets cheaper.')}</p>}
      <div className="notif-list">
        {items?.map((n) => (
          <button key={n.id} className={clsx('notif', !n.read_at && 'is-new')} onClick={() => { onOpenChange(false); onPick(n); }}>
            {n.actor ? <Avatar name={n.actor.display_name || n.actor.username} size={32} /> : <span className="notif-ico">€</span>}
            <span><span className="notif-text">{text(n)}</span><small>{ago(n.created_at, LANG)}</small></span>
          </button>
        ))}
      </div>
      <div className="notif-foot"><Button variant="ghost" size="sm" onClick={() => { onOpenChange(false); go('ajustes'); }}>{L('Elegir qué avisos recibo', 'Choose which notifications I get')}</Button></div>
    </Sheet>
  );
}
