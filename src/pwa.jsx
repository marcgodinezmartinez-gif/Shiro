// Versión instalable: registro del service worker, aviso de versión nueva y botón «Instalar Shiro».
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { toast } from 'sonner';
import { Button, Logo, Sheet } from './ui.jsx';
import { L } from './i18n.js';

export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const ua = navigator.userAgent;
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isIOSSafari = isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA\//.test(ua);

// El aviso de instalación de Chrome/Android llega una vez; lo guardamos para usarlo cuando el usuario pulse
let deferred = null;
const subs = new Set();
const emit = () => subs.forEach((f) => f());
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; emit(); toast(L('Shiro ya está en tu pantalla de inicio', 'Shiro is now on your home screen')); });
}
const useDeferred = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => deferred);

// ¿Se puede ofrecer instalar? Android/Chrome con aviso disponible, o iPhone en Safari
export function useCanInstall() {
  const d = useDeferred();
  return !isStandalone() && (!!d || isIOSSafari);
}

export function registerSW() {
  if (!('serviceWorker' in navigator) || location.hostname === 'localhost') return;
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register(`/sw.js?v=${__BUILD__}`);
      const offer = (w) => toast(L('Hay una versión nueva de Shiro', 'A new version of Shiro is available'), {
        duration: Infinity,
        action: { label: L('Actualizar', 'Update'), onClick: () => w.postMessage('skipWaiting') },
      });
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
      });
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    } catch {}
  });
}

// Botón que instala (Android) o abre las instrucciones (iPhone)
export function InstallButton({ children, className, variant = 'secondary', size = 'md', onDone }) {
  const can = useCanInstall();
  const [ios, setIos] = useState(false);
  if (!can) return null;
  const click = async () => {
    if (deferred) {
      deferred.prompt();
      const { outcome } = await deferred.userChoice.catch(() => ({}));
      deferred = null; emit();
      if (outcome === 'accepted') onDone?.();
    } else setIos(true);
  };
  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={click}>{children ?? L('Instalar Shiro', 'Install Shiro')}</Button>
      <IOSSheet open={ios} onOpenChange={setIos} />
    </>
  );
}

const ShareIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>;
const PlusIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></svg>;

function IOSSheet({ open, onOpenChange }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <Drawer.Title className="d-title">{L('Añade Shiro a tu pantalla de inicio', 'Add Shiro to your home screen')}</Drawer.Title>
      <Drawer.Description className="d-desc">{L('Se abre a pantalla completa, como una app, y carga más rápido.', 'It opens full screen, like an app, and loads faster.')}</Drawer.Description>
      <ol className="ios-steps">
        <li><span className="ios-ico"><ShareIcon /></span><span>{L('Pulsa Compartir, abajo en Safari.', 'Tap Share at the bottom of Safari.')}</span></li>
        <li><span className="ios-ico"><PlusIcon /></span><span>{L('Elige «Añadir a pantalla de inicio». Si no lo ves, desliza la lista hacia arriba.', 'Choose “Add to Home Screen”. If you don’t see it, scroll the list up.')}</span></li>
        <li><span className="ios-ico"><Logo size={20} /></span><span>{L('Pulsa «Añadir». Shiro aparecerá junto a tus apps.', 'Tap “Add”. Shiro will appear next to your apps.')}</span></li>
      </ol>
      <Button size="lg" className="full" onClick={() => onOpenChange(false)}>{L('Entendido', 'Got it')}</Button>
    </Sheet>
  );
}

// Aviso discreto en la carpeta, a partir de la segunda visita; se puede cerrar para siempre
export function InstallBanner() {
  const can = useCanInstall();
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem('shiro:install') === 'no') return;
      const n = Number(localStorage.getItem('shiro:visits') || 0) + 1;
      localStorage.setItem('shiro:visits', String(n));
      setShow(n >= 2);
    } catch {}
  }, []);
  if (!can || !show) return null;
  const close = () => { setShow(false); try { localStorage.setItem('shiro:install', 'no'); } catch {} };
  return (
    <aside className="install-banner" aria-label={L('Instalar Shiro', 'Install Shiro')}>
      <span className="ib-icon" aria-hidden="true"><Logo size={26} /></span>
      <span className="ib-text"><b>{L('Ten Shiro a mano', 'Keep Shiro handy')}</b><span>{L('Instálala en tu móvil: pantalla completa y escáner más rápido.', 'Install it on your phone: full screen and a faster scanner.')}</span></span>
      <InstallButton size="sm" variant="primary" onDone={close}>{L('Instalar', 'Install')}</InstallButton>
      <button className="ib-close" onClick={close} aria-label={L('No, gracias', 'No thanks')}>×</button>
    </aside>
  );
}

export const BUILD_ID = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev';
