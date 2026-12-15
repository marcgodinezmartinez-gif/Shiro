// Reportar contenido y bloquear usuarios.
import React, { useState, useSyncExternalStore } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { Menu } from '@base-ui/react/menu';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Button, Sheet } from './ui.jsx';
import { L } from './i18n.js';
import { reportContent, getBlocks, setBlock } from './lib/supabase.js';

// Lista de bloqueados compartida por toda la web
let blocked = new Set();
const subs = new Set();
const emit = () => subs.forEach((f) => f());
export const loadBlocks = () => getBlocks().then((ids) => { blocked = new Set(ids); emit(); }).catch(() => {});
export const clearBlocks = () => { blocked = new Set(); emit(); };
const setLocal = (id, on) => { const n = new Set(blocked); on ? n.add(id) : n.delete(id); blocked = n; emit(); };
export const useBlocked = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => blocked);
export const isBlocked = (id) => !!id && blocked.has(id);

const REASONS = () => [
  ['spam', L('Spam o publicidad', 'Spam or advertising')],
  ['estafa', L('Estafa o intento de timo', 'Scam or fraud attempt')],
  ['falsificacion', L('Vende cartas falsas', 'Selling fake cards')],
  ['acoso', L('Acoso o insultos', 'Harassment or insults')],
  ['inapropiado', L('Contenido inapropiado', 'Inappropriate content')],
  ['otro', L('Otro motivo', 'Something else')],
];
const WHAT = () => ({ post: L('esta publicación', 'this post'), comment: L('este comentario', 'this comment'), thread: L('este tema', 'this topic'), reply: L('esta respuesta', 'this reply'), user: L('a este usuario', 'this user'), message: L('este mensaje', 'this message') });

const Dots = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>;

// Botón «···» con Reportar y, si hay autor, Bloquear. Sin sesión, pide entrar.
export function MoreMenu({ type, id, userId, userName, session, onAuth, className }) {
  const [sheet, setSheet] = useState(false);
  const blockedNow = useBlocked().has(userId);
  const need = (fn) => () => (session ? fn() : onAuth?.());
  const block = async () => {
    const was = blockedNow; setLocal(userId, !was);
    try { await setBlock(userId, !was); toast(was ? L(`Has desbloqueado a ${userName}`, `You unblocked ${userName}`) : L(`Has bloqueado a ${userName}. Ya no verás lo que publique.`, `You blocked ${userName}. You won't see their posts anymore.`)); }
    catch (e) { setLocal(userId, was); toast(L('No se pudo guardar', 'Could not save'), { description: e?.message }); }
  };
  if (!id) return null;
  return (
    <>
      <Menu.Root>
        <Menu.Trigger className={clsx('more-btn', className)} aria-label={L('Más opciones', 'More options')}><Dots /></Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6} align="end" className="menu-pos">
            <Menu.Popup className="menu">
              <Menu.Item className="menu-item" onClick={need(() => setSheet(true))}>{type === 'user' ? L('Reportar usuario', 'Report user') : L('Reportar', 'Report')}</Menu.Item>
              {userId && <Menu.Item className="menu-item danger" onClick={need(block)}>{blockedNow ? L(`Desbloquear a ${userName}`, `Unblock ${userName}`) : L(`Bloquear a ${userName}`, `Block ${userName}`)}</Menu.Item>}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <ReportSheet open={sheet} onOpenChange={setSheet} type={type} id={id} userId={userId} />
    </>
  );
}

function ReportSheet({ open, onOpenChange, type, id, userId }) {
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await reportContent({ type, id, userId, reason, details: details.trim() });
      toast(L('Gracias. Lo revisaremos lo antes posible.', 'Thanks. We’ll review it as soon as possible.'));
      onOpenChange(false); setReason(null); setDetails('');
    } catch (e) { toast(L('No se pudo enviar el reporte', 'Could not send the report'), { description: e?.message }); }
    setBusy(false);
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <Drawer.Title className="d-title">{L(`Reportar ${WHAT()[type]}`, `Report ${WHAT()[type]}`)}</Drawer.Title>
      <Drawer.Description className="d-desc">{L('Nadie más sabrá que lo has reportado.', 'Nobody else will know you reported it.')}</Drawer.Description>
      <div className="choices report-reasons" role="radiogroup" aria-label={L('Motivo', 'Reason')}>
        {REASONS().map(([k, label]) => (
          <button key={k} role="radio" aria-checked={reason === k} className={clsx('choice', reason === k && 'is-on')} onClick={() => setReason(k)}><span>{label}</span><span className="choice-dot" aria-hidden="true" /></button>
        ))}
      </div>
      <label className="field" style={{ marginTop: 14 }}>
        <span>{L('Detalles (opcional)', 'Details (optional)')}</span>
        <textarea className="input textarea full" rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={L('Lo que nos ayude a entenderlo', 'Anything that helps us understand')} />
      </label>
      <Button size="lg" className="full" style={{ marginTop: 14 }} disabled={!reason || busy} onClick={send}>{busy ? L('Enviando…', 'Sending…') : L('Enviar reporte', 'Send report')}</Button>
    </Sheet>
  );
}
