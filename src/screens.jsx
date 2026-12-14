import React, { useEffect, useState } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { Tabs } from '@base-ui/react/tabs';
import { Menu } from '@base-ui/react/menu';
import { Switch } from '@base-ui/react/switch';
import { Accordion } from '@base-ui/react/accordion';
import { Input } from '@base-ui/react/input';
import { motion, AnimatePresence } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { T, L, LOCALE, LANG } from './i18n.js';
import { Avatar, Button, EASE, HoloCard, Icon, Logo, Wordmark, Sheet, eur, img } from './ui.jsx';
import { GUIDES, LEGAL } from './content.js';
import { signInWithEmail, signInWithProvider } from './lib/supabase.js';
import { searchCards } from './lib/tcgdex.js';

/* ---------- Texto largo ---------- */
export function Article({ blocks }) {
  return (
    <div className="prose">
      {blocks.map(([t, v], i) => t === 'h' ? <h2 key={i}>{T(v)}</h2>
        : t === 'list' ? <ul key={i}>{v.map((x) => <li key={x}>{T(x)}</li>)}</ul>
        : t === 'tip' ? <aside key={i} className="tip"><b>{T("Consejo")}</b><p>{T(v)}</p></aside>
        : <p key={i}>{T(v)}</p>)}
    </div>
  );
}

export function GuidesList({ onOpen }) {
  return (
    <section className="page">
      <h1>{T("Guías")}</h1>
      <p className="lead">{T("Lo que conviene saber antes de gastar.")}</p>
      <div className="guides">
        {GUIDES.map((g) => (
          <button className="guide" key={g.id} onClick={() => onOpen(g.id)}>
            <span className="guide-art"><img src={img(g.img)} alt="" /></span>
            <span className="chip">{T(g.cat)}</span>
            <b>{T(g.title)}</b><span>{g.mins} {L('min de lectura', 'min read')}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function GuidePage({ id, go, onOpenGuide }) {
  const g = GUIDES.find((x) => x.id === id) ?? GUIDES[0];
  const more = GUIDES.filter((x) => x.id !== g.id).slice(0, 2);
  return (
    <article className="page reading">
      <button className="link back" onClick={() => go('guias')}>{T("← Guías")}</button>
      <span className="chip">{T(g.cat)}, {g.mins} {L('min de lectura', 'min read')}</span>
      <h1 className="reading-title">{T(g.title)}</h1>
      <p className="reading-intro">{T(g.intro)}</p>
      <div className="reading-art"><img src={img(g.img)} alt="" /></div>
      <Article blocks={g.blocks} />
      <div className="reading-more">
        <b>{T("Sigue leyendo")}</b>
        {more.map((m) => (
          <button key={m.id} className="trend" onClick={() => onOpenGuide(m.id)}>
            <img src={img(m.img)} alt="" />
            <span><b>{T(m.title)}</b><span>{m.mins} min</span></span>
          </button>
        ))}
      </div>
    </article>
  );
}

export function LegalPage({ doc }) {
  const d = LEGAL[doc];
  return (
    <article className="page reading">
      <h1 className="reading-title">{T(d.title)}</h1>
      <p className="draft">{T("Borrador. Rellena los datos entre corchetes y revísalo con un abogado antes de publicar.")}</p>
      <Article blocks={d.blocks} />
    </article>
  );
}

/* ---------- Idioma ---------- */
export function LangSwitch({ lang, setLang }) {
  return (
    <Tabs.Root value={lang} onValueChange={setLang}>
      <Tabs.List className="seg seg-sm" aria-label="Idioma / Language">
        <Tabs.Tab value="es" className="seg-tab">Español</Tabs.Tab>
        <Tabs.Tab value="en" className="seg-tab">English</Tabs.Tab>
        <Tabs.Indicator className="seg-indicator" />
      </Tabs.List>
    </Tabs.Root>
  );
}

/* ---------- Pie de página y cookies ---------- */
export function Footer({ go, onCookies, lang, setLang }) {
  return (
    <footer className="footer">
      <div className="footer-in">
        <div className="footer-brand">
          <span className="logo-static"><Logo size={30} /><Wordmark height={19} /></span>
          <p>{T("Escanea, guarda y entiende tus cartas.")}</p>
          <div style={{ marginTop: 16 }}><LangSwitch lang={lang} setLang={setLang} /></div>
        </div>
        <nav className="footer-cols">
          <div><b>{T("Producto")}</b><button onClick={() => go('pro')}>{T("Pro")}</button><button onClick={() => go('cartas')}>{T("Buscador de cartas")}</button><button onClick={() => go('tiendas')}>{T("Para tiendas")}</button></div>
          <div><b>{T("Aprender")}</b><button onClick={() => go('guias')}>{T("Guías")}</button><button onClick={() => go('noticias')}>{T("Noticias")}</button><button onClick={() => go('foro')}>{T("Foro")}</button></div>
          <div><b>{T("Legal")}</b><button onClick={() => go('legal:aviso')}>{T("Aviso legal")}</button><button onClick={() => go('legal:privacidad')}>{T("Privacidad")}</button><button onClick={onCookies}>{T("Cookies")}</button></div>
        </nav>
      </div>
      <p className="fan-note">{T("Shiro es una web de fans. No está afiliada ni respaldada por Nintendo, The Pokémon Company, Creatures ni GAME FREAK. Pokémon y sus nombres son marcas de sus propietarios.")}</p>
    </footer>
  );
}

export function CookieBar({ open, onDone, go }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="cookies" role="dialog" aria-label={T("Cookies")} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
          <p>{T("Usamos cookies necesarias para que funcione la web. Si aceptas, también de analítica y anuncios.")} <button className="link inline" onClick={() => go('legal:cookies')}>{T("Más información")}</button></p>
          <div className="cookies-actions">
            <Button variant="secondary" size="sm" onClick={() => onDone('necesarias')}>{T("Solo necesarias")}</Button>
            <Button size="sm" onClick={() => onDone('todas')}>{T("Aceptar todas")}</Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Portada para visitantes ---------- */
const FAQ = [
  ['¿Es gratis?', 'Sí. Tu carpeta, la comunidad, el foro y las guías son gratis. Tienes 10 escaneos al mes, y con Pro son ilimitados.'],
  ['¿Qué cartas reconoce?', 'Cartas de Pokémon en inglés, español y japonés. Las chinas están en camino.'],
  ['¿La nota es oficial?', 'No. Es una estimación a partir de tu foto, útil para decidir si merece la pena graduar en PSA.'],
  ['¿De dónde salen los precios?', 'De ventas reales en marketplaces públicos, pasadas a euros y actualizadas cada día.'],
];

export function Landing({ onSignup, onLogin, onTryScan, onOpenGuide }) {
  const fan = [['pika033', 'Pikachu'], ['zorua', 'Zorua de Hisui'], ['pikaex', 'Pikachu ex']];
  return (
    <div className="landing">
      <section className="l-hero">
        <div className="l-copy">
          <h1 className="l-title">{T("Escanea tus cartas. Descubre cuánto valen.")}</h1>
          <p className="l-sub">{T("Haz una foto y te decimos qué carta es, su precio y su nota estimada. Guarda tu colección y pregunta a otros coleccionistas antes de comprar.")}</p>
          <div className="hero-actions">
            <Button size="lg" onClick={onSignup}>{T("Crear cuenta gratis")}</Button>
            <Button size="lg" variant="secondary" onClick={onTryScan}>{T("Probar el escáner")}</Button>
          </div>
          <p className="l-small">{T("¿Ya tienes cuenta?")} <button className="link inline" onClick={onLogin}>{T("Entrar")}</button></p>
        </div>
        <div className="l-fan">
          {fan.map(([id, name], i) => (
            <motion.div key={id} className="l-fan-slot" style={{ zIndex: i === 1 ? 2 : 1 }} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08, duration: 0.6, ease: EASE }}>
              <div className="l-fan-card" style={{ '--i': i - 1 }}><HoloCard c={{ id, name, src: img(id) }} tilt={18} intro={i === 1} /></div>
            </motion.div>
          ))}
          <motion.div className="l-price" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6, duration: 0.4, ease: EASE }}>
            <span>{T("Zorua de Hisui AR")}</span><b>{T("47 € en PSA 10")}</b>
          </motion.div>
        </div>
      </section>

      <section className="l-how">
        <div className="l-how-item">
          <div className="l-how-art scan-art"><img src={img('meowth')} alt="" /><i className="corner tl" /><i className="corner tr" /><i className="corner bl" /><i className="corner br" /></div>
          <h3>{T("Una foto basta")}</h3>
          <p>{T("Leemos el set y el número de la esquina. Sin teclear nada.")}</p>
        </div>
        <div className="l-how-item">
          <div className="l-how-art"><div className="mini-ladder"><span style={{ width: '10%' }} /><span style={{ width: '30%' }} /><span style={{ width: '100%' }} /></div><div className="mini-ladder-labels"><span>{T("Sin graduar")}</span><span>{T("PSA 9")}</span><span>{T("PSA 10")}</span></div></div>
          <h3>{T("Sabes si compensa graduar")}</h3>
          <p>{T("Te enseñamos el precio con cada nota y lo que costaría graduarla.")}</p>
        </div>
        <div className="l-how-item">
          <div className="l-how-art"><div className="mini-slots">{Array.from({ length: 30 }, (_, i) => <span key={i} className={clsx((i === 16 || i === 20) && 'on')} />)}</div></div>
          <h3>{T("Completa tus colecciones")}</h3>
          <p>{T("Ves lo que te falta de cada set y lo que vale lo que ya tienes.")}</p>
        </div>
      </section>

      <section className="l-band">
        <div>
          <h2>{T("Una comunidad que te avisa antes de pagar")}</h2>
          <p>{T("Pregunta si una caja de Wallapop es de fiar, enseña tus aperturas o busca con quién cambiar repetidas.")}</p>
        </div>
        <div className="l-quotes">
          <div className="l-quote"><Avatar name="Marta" size={30} /><p>{T("¿Es buena una ETB de Wallapop a 90 €?")}</p><span className="chip chip-ok">{T("Resuelto")}</span></div>
          <div className="l-quote"><Avatar name="Laura" size={30} /><p>{T("Por fin el Pikachu de OOYAMA. Directo a la funda.")}</p><span className="chip">{T("128 me gusta")}</span></div>
        </div>
      </section>

      <section className="l-guides">
        <div className="section-head"><h2>{T("Empieza por aquí")}</h2></div>
        <div className="guides">
          {GUIDES.slice(0, 3).map((g) => (
            <button className="guide" key={g.id} onClick={() => onOpenGuide(g.id)}>
              <span className="guide-art"><img src={img(g.img)} alt="" /></span>
              <b>{T(g.title)}</b><span>{g.mins} {L('min de lectura', 'min read')}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="l-faq">
        <h2>{T("Preguntas frecuentes")}</h2>
        <Faq items={FAQ} />
      </section>

      <section className="l-cta">
        <span className="app-icon" aria-hidden="true"><Logo size={64} /></span>
        <h2>{T("Tu carpeta te espera")}</h2>
        <p>{T("Gratis, y en un minuto tienes tu primera carta guardada.")}</p>
        <Button size="lg" onClick={onSignup}>{T("Crear cuenta gratis")}</Button>
      </section>
    </div>
  );
}

export function Faq({ items }) {
  return (
    <Accordion.Root className="faq">
      {items.map(([q, a]) => (
        <Accordion.Item key={q} className="faq-item">
          <Accordion.Header className="faq-h">
            <Accordion.Trigger className="faq-trigger">{T(q)}<span className="faq-plus" aria-hidden="true" /></Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel className="faq-panel"><p>{T(a)}</p></Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}

/* ---------- Registro y bienvenida ---------- */
export function Onboarding({ open, onOpenChange, onFinish, startStep = 0, mode = 'signup' }) {
  const [step, setStep] = useState(startStep);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  React.useEffect(() => { if (open) setStep(startStep); }, [open, startStep]);
  const oauth = async (provider) => {
    setBusy(true);
    const { error } = await signInWithProvider(provider);
    if (error) { setBusy(false); toast(L('No se pudo iniciar sesión', 'Could not sign in'), { description: error.message }); }
  };
  const magic = async () => {
    setBusy(true);
    const { error } = await signInWithEmail(email.trim());
    setBusy(false);
    if (error) toast(L('No se pudo enviar el enlace', 'Could not send the link'), { description: error.message });
    else setSent(true);
  };
  const [email, setEmail] = useState('');
  const [langs, setLangs] = useState(['Japonés']);
  const toggle = (l) => setLangs((ls) => ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]);
  const close = (o) => { onOpenChange(o); if (!o) setTimeout(() => { setStep(startStep); setSent(false); }, 400); };
  return (
    <Sheet open={open} onOpenChange={close}>
      <div className="steps" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className={clsx(i <= step && 'on')} />)}</div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.22, ease: EASE }}>
          {step === 0 && (
            <>
              <Drawer.Title className="d-title">{mode === 'login' ? L('Entra en Shiro', 'Log in to Shiro') : T("Crea tu cuenta")}</Drawer.Title>
              <Drawer.Description className="d-desc">{mode === 'login' ? L('Con la misma cuenta que usaste al registrarte.', 'With the same account you signed up with.') : T("Gratis. Sin tarjeta.")}</Drawer.Description>
              {sent ? (
                <div className="sent">
                  <b>{L('Revisa tu correo', 'Check your email')}</b>
                  <p>{L(`Te hemos enviado un enlace a ${email}. Ábrelo en este dispositivo para entrar.`, `We sent a link to ${email}. Open it on this device to log in.`)}</p>
                  <Button variant="secondary" size="md" onClick={() => setSent(false)}>{L('Usar otro correo', 'Use another email')}</Button>
                </div>
              ) : (
              <div className="auth">
                <Button variant="secondary" size="lg" disabled={busy} onClick={() => oauth('google')}><GoogleMark />{T("Continuar con Google")}</Button>
                <Button variant="secondary" size="lg" disabled={busy} onClick={() => oauth('apple')}><AppleMark />{T("Continuar con Apple")}</Button>
                <div className="or">{T("o con tu correo")}</div>
                <label className="field"><span>{T("Correo")}</span><Input className="input input-lg" type="email" placeholder={T("tu@correo.com")} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
                <Button size="lg" disabled={busy || !/.+@.+\..+/.test(email)} onClick={magic}>{L('Enviarme un enlace', 'Email me a link')}</Button>
                <p className="footnote center">{T("Al continuar aceptas el aviso legal y la política de privacidad.")}</p>
              </div>
              )}
            </>
          )}
          {step === 1 && (
            <>
              <Drawer.Title className="d-title">{T("¿En qué idiomas coleccionas?")}</Drawer.Title>
              <Drawer.Description className="d-desc">{T("Lo usamos para enseñarte precios y noticias que te sirvan. Puedes cambiarlo luego.")}</Drawer.Description>
              <div className="choices">
                {['Japonés', 'Inglés', 'Español', 'Chino'].map((l) => (
                  <button key={l} className={clsx('choice', langs.includes(l) && 'is-on')} onClick={() => toggle(l)} aria-pressed={langs.includes(l)}>
                    <span>{T(l)}</span><span className="choice-check"><Icon.check /></span>
                  </button>
                ))}
              </div>
              <Button size="lg" className="full" disabled={!langs.length} onClick={() => setStep(2)}>{T("Continuar")}</Button>
            </>
          )}
          {step === 2 && (
            <div className="welcome">
              <span className="app-icon big" aria-hidden="true"><Logo size={88} /></span>
              <Drawer.Title className="d-title center">{T("Todo listo")}</Drawer.Title>
              <Drawer.Description className="d-desc center">{T("Escanea tu primera carta y empieza tu carpeta. Tienes 10 escaneos gratis cada mes.")}</Drawer.Description>
              <Button size="lg" className="full" onClick={() => { close(false); onFinish(langs); }}>{T("Ir a mi carpeta")}</Button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </Sheet>
  );
}
const GoogleMark = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.8-5.4 3.8-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.7 2.3 2.4 6.6 2.4 12s4.3 9.7 9.6 9.7c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6z" /></svg>;
const AppleMark = () => <svg width="16" height="18" viewBox="0 0 17 20" fill="currentColor" aria-hidden="true"><path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.6 4.8 2 5.8 1.1 7.3c-1.9 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.9 3.4-.9s2 .9 3.4.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3 0 0-2.8-1.1-2.9-4.2zM11.5 3c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z" /></svg>;

/* ---------- Pro ---------- */
const PRO_FAQ = [
  ['¿Puedo cancelar cuando quiera?', 'Sí, desde Ajustes. Sigues teniendo Pro hasta que acabe el periodo que pagaste.'],
  ['¿Qué pasa con mi colección si dejo Pro?', 'Nada. Tu carpeta, tus fotos y tus notas se quedan. Solo vuelves a 10 escaneos al mes.'],
  ['¿Cómo se paga?', 'Con tarjeta, Apple Pay o Google Pay, a través de Stripe.'],
];
export function ProPage() {
  const [period, setPeriod] = useState('anual');
  const price = period === 'anual' ? 2.92 : 3.99;
  return (
    <section className="page pro">
      <div className="pro-head">
        <h1>{T("Shiro Pro")}</h1>
        <p className="lead">{T("Para quien abre sobres cada semana y quiere saber cuándo vender.")}</p>
        <Tabs.Root value={period} onValueChange={setPeriod}>
          <Tabs.List className="seg" aria-label={T("Periodo de pago")}>
            <Tabs.Tab value="mensual" className="seg-tab">{T("Mensual")}</Tabs.Tab>
            <Tabs.Tab value="anual" className="seg-tab">{T("Anual, 2 meses gratis")}</Tabs.Tab>
            <Tabs.Indicator className="seg-indicator" />
          </Tabs.List>
        </Tabs.Root>
      </div>
      <div className="plans">
        <div className="plan">
          <b className="plan-name">{T("Gratis")}</b>
          <div className="plan-price"><span>0 €</span></div>
          <p className="plan-sub">{T("Para empezar tu colección.")}</p>
          <ul className="plan-list">
            {['10 escaneos al mes', 'Carpeta sin límite de cartas', 'Precio actual de cada carta', 'Comunidad, foro y guías'].map((x) => <li key={x}><Icon.check />{T(x)}</li>)}
          </ul>
          <Button variant="secondary" size="lg" disabled>{T("Tu plan actual")}</Button>
        </div>
        <div className="plan plan-pro">
          <div className="plan-glow" aria-hidden="true"><img src={img('zorua')} alt="" /></div>
          <b className="plan-name with-logo"><Logo size={22} />{T("Pro")}</b>
          <div className="plan-price"><NumberFlow value={price} locales={LOCALE()} format={{ style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }} /><small>{T("al mes")}</small></div>
          <p className="plan-sub">{T(period === 'anual' ? '34,99 € al año.' : 'Cancela cuando quieras.')}</p>
          <ul className="plan-list">
            {['Escaneos ilimitados', 'Histórico de precios de cada carta', 'Avisos cuando una carta sube o baja', 'Nota estimada con detalle de centrado y esquinas', 'Sin anuncios'].map((x) => <li key={x}><Icon.check />{T(x)}</li>)}
          </ul>
          <Button size="lg" onClick={() => toast(T("El pago llegará con la versión real"), { description: T("Se hará con Stripe.") })}>{T("Probar 7 días gratis")}</Button>
        </div>
      </div>
      <h2 style={{ margin: '56px 0 16px' }}>{T("Preguntas sobre Pro")}</h2>
      <Faq items={PRO_FAQ} />
    </section>
  );
}

/* ---------- Ajustes ---------- */
function Toggle({ label, desc, defaultChecked }) {
  return (
    <label className="setting">
      <span><b>{T(label)}</b><span>{T(desc)}</span></span>
      <Switch.Root defaultChecked={defaultChecked} className="switch"><Switch.Thumb className="switch-thumb" /></Switch.Root>
    </label>
  );
}
export function Settings({ me, go, onLogout, lang, setLang, onSaveProfile }) {
  const [name, setName] = useState(me.name);
  const [handle, setHandle] = useState(me.handle);
  const valid = /^[a-z0-9_.]{3,24}$/.test(handle);
  return (
    <section className="page settings">
      <h1>{T("Ajustes")}</h1>
      <div className="settings-group">
        <h2>{T("Cuenta")}</h2>
        <label className="field"><span>{T("Nombre")}</span><Input className="input input-lg" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span>{T("Usuario")}</span><Input className="input input-lg" value={handle} maxLength={24} onChange={(e) => setHandle(e.target.value.toLowerCase().replace('@', ''))} /></label>
        <label className="field"><span>{T("Correo")}</span><Input className="input input-lg" value={me.email ?? ''} type="email" disabled /></label>
        {!valid && <p className="footnote">{L('El usuario lleva de 3 a 24 letras, números, puntos o guiones bajos.', 'Usernames are 3 to 24 letters, numbers, dots or underscores.')}</p>}
        <Button size="md" disabled={!valid} onClick={() => onSaveProfile({ display_name: name.trim(), username: handle })}>{T("Guardar cambios")}</Button>
      </div>
      <div className="settings-group">
        <h2>{L('Idioma', 'Language')}</h2>
        <div className="setting"><span><b>{L('Idioma de la web', 'Site language')}</b><span>{L('Textos, guías y noticias.', 'Text, guides and news.')}</span></span><LangSwitch lang={lang} setLang={setLang} /></div>
      </div>
      <div className="settings-group">
        <h2>{T("Privacidad")}</h2>
        <Toggle label="Perfil público" desc="Otros pueden ver tu vitrina y tus publicaciones." defaultChecked />
        <Toggle label="Mostrar el valor de mi carpeta" desc="Si lo apagas, solo lo ves tú." />
      </div>
      <div className="settings-group">
        <h2>{T("Avisos")}</h2>
        <Toggle label="Cambios de precio" desc="Cuando una carta tuya sube o baja más de un 10 %." defaultChecked />
        <Toggle label="Respuestas en el foro" desc="Cuando alguien responde a tus temas." defaultChecked />
        <Toggle label="Eventos en tiendas cerca" desc="Torneos y prereleases en tu zona." />
      </div>
      <div className="settings-group">
        <h2>{T("Suscripción")}</h2>
        <div className="setting"><span><b>{T("Plan gratis")}</b><span>{T("10 escaneos al mes.")}</span></span><Button variant="secondary" size="sm" onClick={() => go('pro')}>{T("Ver Pro")}</Button></div>
      </div>
      <div className="settings-group">
        <h2>{T("Tus datos")}</h2>
        <div className="setting"><span><b>{T("Descargar mis datos")}</b><span>{T("Tu colección, fotos y publicaciones en un archivo.")}</span></span><Button variant="secondary" size="sm" onClick={() => toast(T("Te lo enviaremos por correo"))}>{T("Descargar")}</Button></div>
        <div className="setting"><span><b>{T("Cerrar sesión")}</b><span>{T("En este dispositivo.")}</span></span><Button variant="secondary" size="sm" onClick={onLogout}>{T("Cerrar sesión")}</Button></div>
        <div className="setting danger"><span><b>{T("Borrar cuenta")}</b><span>{T("Se borra todo en un máximo de 30 días. No se puede deshacer.")}</span></span><Button variant="secondary" size="sm">{T("Borrar cuenta")}</Button></div>
      </div>
    </section>
  );
}

/* ---------- Buscador de cartas del set ---------- */
const SET = [
  ['002', 'Exeggutor de Alola', 'exeggutor'], ['006', 'Moltres'], ['012', 'Articuno', 'articuno'], ['033', 'Pikachu de Teeziro', 'pika033'],
  ['037', 'Pikachu de OOYAMA', 'pika037'], ['048', 'Pikachu ex', 'pikaex'], ['049', 'Zapdos'], ['055', 'Mewtwo ex', 'mewtwo'],
  ['062', 'Chandelure', 'chandelure'], ['092', 'Meowth', 'meowth'], ['101', 'Ultra Ball', 'ultraball'], ['122', 'Zorua de Hisui', 'zorua'],
];
export function CardSearch({ owned, query, setQuery, onOpenCard, lang }) {
  const [show, setShow] = useState('todas');
  const [res, setRes] = useState({ q: '', list: [], state: 'idle' });
  const has = new Set(owned.map((c) => c.id));
  const q = query.trim();
  const remote = q.length >= 2 && !/^\d+(\/\d+)?$/.test(q);
  useEffect(() => {
    if (!remote) { setRes({ q: '', list: [], state: 'idle' }); return; }
    const ctl = new AbortController();
    setRes((r) => ({ ...r, state: 'loading' }));
    const t = setTimeout(() => {
      searchCards(q, lang, ctl.signal)
        .then((list) => setRes({ q, list, state: 'done' }))
        .catch((e) => { if (e.name !== 'AbortError') setRes({ q, list: [], state: 'error' }); });
    }, 300);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q, lang, remote]);

  const ql = q.toLowerCase();
  const local = SET.filter(([n, name, id]) => (!ql || name.toLowerCase().includes(ql) || n.includes(ql))
    && (show === 'todas' || (show === 'tengo' ? has.has(id) : !has.has(id))));
  const found = res.list.filter((c) => show === 'todas' || (show === 'tengo' ? has.has(c.id) : !has.has(c.id)));

  return (
    <section className="page">
      <h1>{T("Cartas")}</h1>
      <p className="lead">{remote
        ? L('Todas las cartas publicadas en inglés y español. Toca una para ver su precio y añadirla a tu carpeta.', 'Every card released in English and Spanish. Tap one to see its price and add it to your binder.')
        : L('Busca cualquier carta por su nombre. Debajo tienes el set 30th Celebration japonés.', 'Search any card by name. Below is the Japanese 30th Celebration set.')}</p>
      <div className="search-row">
        <label className="search search-big">
          <Icon.search />
          <span className="sr">{T("Buscar carta")}</span>
          <Input className="input input-lg" placeholder={L('Nombre de la carta, por ejemplo Charizard', 'Card name, for example Charizard')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <Tabs.Root value={show} onValueChange={setShow}>
          <Tabs.List className="seg" aria-label={T("Mostrar")}>
            <Tabs.Tab value="todas" className="seg-tab">{T("Todas")}</Tabs.Tab>
            <Tabs.Tab value="tengo" className="seg-tab">{T("Las tengo")}</Tabs.Tab>
            <Tabs.Tab value="faltan" className="seg-tab">{T("Me faltan")}</Tabs.Tab>
            <Tabs.Indicator className="seg-indicator" />
          </Tabs.List>
        </Tabs.Root>
      </div>
      {remote ? (
        res.state === 'error'
          ? <div className="empty"><b>{L('No se pudo buscar', 'Search failed')}</b><p>{L('Revisa tu conexión y vuelve a intentarlo.', 'Check your connection and try again.')}</p></div>
          : res.state === 'loading' && !res.list.length
            ? <div className="grid" aria-busy="true">{Array.from({ length: 12 }, (_, i) => <div key={i} className="tile"><div className="ghost-card is-loading" /></div>)}</div>
            : found.length === 0 && res.state === 'done'
              ? <div className="empty"><b>{L(`No hay cartas con «${res.q}»`, `No cards match "${res.q}"`)}</b><p>{L('Prueba con el nombre del Pokémon sin «ex» ni «V», por ejemplo Pikachu.', 'Try the Pokémon name without "ex" or "V", for example Pikachu.')}</p></div>
              : (
                <>
                  <p className="result-count" aria-live="polite">{L(`${found.length} cartas`, `${found.length} cards`)}{res.list.length === 60 ? L(' (las 60 primeras: afina la búsqueda)', ' (first 60: narrow your search)') : ''}</p>
                  <div className={clsx('grid', res.state === 'loading' && 'is-stale')}>
                    {found.map((c) => (
                      <button key={c.id} className="tile" onClick={() => onOpenCard(c.id)}>
                        <HoloCard c={c} tilt={12} />
                        {has.has(c.id) && <span className="tile-new">{T("La tienes")}</span>}
                        <span className="tile-meta"><span>{c.name}</span><b>{c.localId}</b></span>
                      </button>
                    ))}
                  </div>
                  <p className="footnote">{L('Datos e imágenes de TCGdex.', 'Data and images from TCGdex.')}</p>
                </>
              )
      ) : local.length === 0
        ? <div className="empty"><b>{T("No hay cartas con ese nombre")}</b><p>{T("Prueba con el número de la esquina, por ejemplo 048.")}</p></div>
        : (
          <div className="grid">
            {local.map(([n, name, id]) => (
              <button key={n} className={clsx('tile', !has.has(id) && 'is-missing')} onClick={() => id && onOpenCard(id)} disabled={!id}>
                {id ? <HoloCard c={{ id, name, src: img(id) }} tilt={12} /> : <div className="ghost-card"><span>{n}/103</span></div>}
                {has.has(id) && <span className="tile-new">{T("La tienes")}</span>}
                <span className="tile-meta"><span>{T(name)}</span><b>{n}</b></span>
              </button>
            ))}
          </div>
        )}
    </section>
  );
}

/* ---------- Tiendas ---------- */
const SHOPS = [
  { id: 's1', name: 'La Guarida del Dado', city: 'Mataró', tags: ['Torneos', 'Japonés'], events: [['Sáb 19 dic', '17:00', 'Liga Pokémon', '5 €'], ['Dom 27 dic', '11:00', 'Quedada de intercambio', 'Gratis']] },
  { id: 's2', name: 'Carta Alta', city: 'Badalona', tags: ['Cartas sueltas', 'Graduación'], events: [['Vie 18 dic', '18:30', 'Prerelease de enero', '30 €']] },
  { id: 's3', name: 'Sobre y Funda', city: 'Barcelona', tags: ['Japonés', 'Chino'], events: [['Sáb 2 ene', '10:00', 'Torneo de Reyes', '8 €']] },
];
export function Shops() {
  const [open, setOpen] = useState(null);
  const [mine, setMine] = useState(false);
  const last = React.useRef(SHOPS[0]);
  if (open) last.current = open;
  const s = last.current;
  const key = (d) => { const [, n, m] = d.split(' '); return (m === 'ene' ? 13 : 12) * 100 + Number(n); };
  const events = SHOPS.flatMap((x) => x.events.map((e) => [x, ...e])).sort((a, b) => key(a[1]) - key(b[1]));
  return (
    <section className="page">
      <div className="section-head"><div><h1>{T("Tiendas")}</h1><p className="lead" style={{ marginBottom: 0 }}>{T("Torneos, prereleases y quedadas cerca de ti.")}</p></div><Button variant="secondary" onClick={() => setMine(true)}>{T("Tengo una tienda")}</Button></div>
      <h2 className="sub-h">{T("Próximos eventos")}</h2>
      <div className="events">
        {events.map(([shop, day, hour, title, price]) => (
          <button key={title} className="event" onClick={() => setOpen(shop)}>
            <span className="event-day"><b>{T(day).split(' ')[1]}</b><span>{T(day).split(' ')[2]}</span></span>
            <span className="event-body"><b>{T(title)}</b><span>{shop.name}, {shop.city}. {T(day).split(' ')[0]} {L('a las', 'at')} {hour}.</span></span>
            <span className="chip">{T(price)}</span>
          </button>
        ))}
      </div>
      <h2 className="sub-h">{T("Tiendas cerca")}</h2>
      <div className="shops">
        {SHOPS.map((x) => (
          <button key={x.id} className="shop" onClick={() => setOpen(x)}>
            <span className="shop-logo">{x.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
            <span className="shop-body"><b>{x.name}</b><span>{x.city}</span></span>
            <span className="shop-tags">{x.tags.map((t) => <span key={t} className="chip">{T(t)}</span>)}</span>
          </button>
        ))}
      </div>
      <p className="footnote">{T("Tiendas y eventos de ejemplo.")}</p>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <div className="shop-hero"><span className="shop-logo big">{s.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
          <div><Drawer.Title className="d-title">{T(s.name)}</Drawer.Title><Drawer.Description className="d-desc">{s.city}. {s.tags.map(T).join(L(' y ', ' and '))}.</Drawer.Description></div>
        </div>
        <h3 className="sub-h">{T("Eventos")}</h3>
        <div className="events">
          {s.events.map(([day, hour, title, price]) => (
            <div key={title} className="event static">
              <span className="event-day"><b>{T(day).split(' ')[1]}</b><span>{T(day).split(' ')[2]}</span></span>
              <span className="event-body"><b>{T(title)}</b><span>{T(day).split(' ')[0]} {L('a las', 'at')} {hour}. {T(price)}.</span></span>
              <Button size="sm" onClick={() => toast(T("Apuntado"), { description: `${T(title)}, ${T(day)}.` })}>{T("Apuntarme")}</Button>
            </div>
          ))}
        </div>
      </Sheet>

      <Sheet open={mine} onOpenChange={setMine}>
        <Drawer.Title className="d-title">{T("Anuncia tu tienda")}</Drawer.Title>
        <Drawer.Description className="d-desc">{T("Sale en el mapa de tu zona y puedes publicar tus eventos. Gratis el primer mes.")}</Drawer.Description>
        <div className="auth" style={{ marginTop: 20 }}>
          <label className="field"><span>{T("Nombre de la tienda")}</span><Input className="input input-lg" placeholder={T("Tu tienda")} /></label>
          <label className="field"><span>{T("Ciudad")}</span><Input className="input input-lg" placeholder={T("Ciudad")} /></label>
          <label className="field"><span>{T("Correo de contacto")}</span><Input className="input input-lg" type="email" placeholder={T("tienda@correo.com")} /></label>
          <Button size="lg" onClick={() => { setMine(false); toast(T("Solicitud enviada"), { description: T("Te escribimos en 48 horas.") }); }}>{T("Enviar solicitud")}</Button>
        </div>
      </Sheet>
    </section>
  );
}

/* ---------- Menú del avatar y barra inferior ---------- */
export function AccountMenu({ me, go, onLogout, active }) {
  return (
    <Menu.Root>
      <Menu.Trigger className={clsx('me', active && 'is-on')} aria-label={T("Tu cuenta")}><Avatar name={me.name} size={34} /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={10} align="end" className="menu-pos">
          <Menu.Popup className="menu">
            <div className="menu-head"><Avatar name={me.name} size={36} /><span><b>{me.name}</b><span>@{me.handle}</span></span></div>
            <Menu.Item className="menu-item" onClick={() => go('perfil')}>{T("Mi perfil")}</Menu.Item>
            <Menu.Item className="menu-item" onClick={() => go('ajustes')}>{T("Ajustes")}</Menu.Item>
            <Menu.Item className="menu-item" onClick={() => go('pro')}>{T("Pasar a Pro")}</Menu.Item>
            <Menu.Separator className="menu-sep" />
            <Menu.Item className="menu-item" onClick={onLogout}>{T("Cerrar sesión")}</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

const BAR = [['carpeta', 'Carpeta', 'card'], ['comunidad', 'Comunidad', 'chat'], ['scan', 'Escanear', 'scan'], ['foro', 'Foro', 'forum'], ['mas', 'Más', 'more']];
const BarIcon = ({ k }) => (k === 'card' ? <Logo size={24} small /> : {
  card: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="6" y="3" width="12" height="18" rx="2" /></svg>,
  chat: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l.9-4.4A8 8 0 1 1 20 12Z" /></svg>,
  forum: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 5h11v8H8l-4 3zM15 9h5v9l-3-2h-6v-3" /></svg>,
  more: <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>,
  scan: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /></svg>,
}[k]);

export function BottomBar({ tab, go, onScan }) {
  const [more, setMore] = useState(false);
  const inMore = ['noticias', 'guias', 'tiendas', 'cartas', 'pro', 'ajustes', 'perfil'].includes(tab) || tab.startsWith('guia:');
  return (
    <>
      <nav className="bottombar" aria-label={T("Navegación")}>
        {BAR.map(([k, l, ic]) => k === 'scan'
          ? <button key={k} className="bb-scan" onClick={onScan} aria-label={T("Escanear")}><BarIcon k={ic} /></button>
          : <button key={k} className={clsx('bb', (tab === k || (k === 'mas' && inMore)) && 'is-on')} onClick={() => k === 'mas' ? setMore(true) : go(k)}><BarIcon k={ic} /><span>{T(l)}</span></button>)}
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <Drawer.Title className="d-title">{T("Más")}</Drawer.Title>
        <div className="more-grid">
          {[['perfil', 'Mi perfil'], ['noticias', 'Noticias'], ['guias', 'Guías'], ['cartas', 'Buscador de cartas'], ['tiendas', 'Tiendas'], ['pro', 'Pro'], ['ajustes', 'Ajustes']].map(([k, l]) => (
            <button key={k} className="more-item" onClick={() => { setMore(false); go(k); }}>{T(l)}<span aria-hidden="true">›</span></button>
          ))}
        </div>
      </Sheet>
    </>
  );
}
