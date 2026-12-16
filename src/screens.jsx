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
import { signInWithPassword, signUp, resendConfirmation, sendPasswordReset, setNewPassword, usernameAvailable, isPro, startCheckout, openBillingPortal } from './lib/supabase.js';
import { searchCards } from './lib/tcgdex.js';
import { LangChips } from './binders.jsx';
import { Welcome } from './welcome.jsx';
import { InstallButton, useCanInstall, BUILD_ID } from './pwa.jsx';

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
          <InstallButton size="sm" className="footer-install">{L('Instalar la app', 'Install the app')}</InstallButton>
        </div>
        <nav className="footer-cols">
          <div><b>{T("Producto")}</b><button onClick={() => go('pro')}>{T("Pro")}</button><button onClick={() => go('explorar')}>{T("Explorar")}</button><button onClick={() => go('tiendas')}>{T("Para tiendas")}</button></div>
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
  ['¿Es gratis?', 'Sí. Tu carpeta, el escáner, los sobres, la comunidad, el foro y las guías son gratis y sin límite.'],
  ['¿Qué cartas reconoce?', 'Cartas de Pokémon en inglés, español y japonés. Las chinas están en camino.'],
  ['¿La nota es oficial?', 'No. Es una estimación a partir de tu foto, útil para decidir si merece la pena graduar en PSA.'],
  ['¿De dónde salen los precios?', 'De ventas reales en marketplaces públicos, pasadas a euros y actualizadas cada día.'],
];

export function Landing({ onSignup, onLogin, onTryScan, onOpenGuide }) {
  const fan = [['pika033', 'Pikachu'], ['zorua', 'Zorua de Hisui'], ['pikaex', 'Pikachu ex']];
  return (
    <div className="landing">
      <Welcome onSignup={onSignup} onLogin={onLogin} onTryScan={onTryScan} />

      <section className="l-how">
        <div className="l-how-item">
          <div className="l-how-art"><div className="mini-value" aria-hidden="true">
            <span className="mv-label">{L('Ejemplo: valor de una colección', 'Example: a collection’s value')}</span>
            <b>{L('712 €', '€712')}</b>
            <span className="mv-up">▲ {L('+38 € (+5,6 %) · 1 mes', '+€38 (+5.6%) · 1 month')}</span>
            <svg viewBox="0 0 200 44" preserveAspectRatio="none"><path d="M0 34 C20 32 30 36 50 30 S80 33 100 24 S140 22 160 14 S190 8 200 6" fill="none" stroke="#2FD27F" strokeWidth="2.2" /></svg>
          </div></div>
          <h3>{L('Sabes cuánto vale', 'Know what it’s worth')}</h3>
          <p>{L('Precio de Cardmarket cada día y cómo sube o baja tu colección.', 'Daily Cardmarket prices and how your collection moves.')}</p>
        </div>
        <div className="l-how-item">
          <div className="l-how-art scan-art"><img src={img('meowth')} alt="" /><i className="corner tl" /><i className="corner tr" /><i className="corner bl" /><i className="corner br" /></div>
          <h3>{T("Una foto basta")}</h3>
          <p>{T("Leemos el set y el número de la esquina. Sin teclear nada.")}</p>
        </div>
        <div className="l-how-item">
          <div className="l-how-art"><div className="mini-grades" aria-hidden="true">
            <span className="mg-card">{L('Zorua de Hisui AR', 'Hisuian Zorua AR')}</span>
            {[[T('Sin graduar'), 4.3, 9], [T('PSA 9'), 14, 30], [T('PSA 10'), 47, 100]].map(([k, v, w]) => (
              <div key={k} className="mg-row"><span>{k}</span><i style={{ width: `${w}%` }} /><b>{v.toLocaleString(LOCALE(), { style: 'currency', currency: 'EUR', minimumFractionDigits: v < 10 ? 2 : 0, maximumFractionDigits: v < 10 ? 2 : 0 })}</b></div>
            ))}
          </div></div>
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
const USER_RE = /^[a-z0-9_.]{3,24}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passProblem = (p) => (p.length < 8 ? L('Mínimo 8 caracteres.', 'At least 8 characters.')
  : !/[a-zA-Z]/.test(p) || !/\d/.test(p) ? L('Usa letras y al menos un número.', 'Use letters and at least one number.') : null);
const authError = (e) => {
  const m = e?.message || '';
  if (/invalid login credentials/i.test(m)) return L('Correo o contraseña incorrectos.', 'Wrong email or password.');
  if (/email not confirmed/i.test(m)) return L('Aún no has confirmado tu correo.', 'You haven’t confirmed your email yet.');
  if (/already registered|already exists/i.test(m)) return L('Ya hay una cuenta con ese correo. Entra o recupera tu contraseña.', 'There is already an account with that email. Log in or reset your password.');
  if (/rate limit|too many/i.test(m)) return L('Demasiados intentos. Espera un minuto.', 'Too many attempts. Wait a minute.');
  if (/password/i.test(m)) return L('La contraseña no es válida: usa al menos 8 caracteres con letras y números.', 'Invalid password: use at least 8 characters with letters and numbers.');
  return m || L('Algo ha fallado. Vuelve a intentarlo.', 'Something went wrong. Try again.');
};

function PassField({ label, value, onChange, autoComplete, invalid, hint, after }) {
  const [shown, setShown] = useState(false);
  return (
    <label className="field">
      <span>{label}</span>
      <span className="pass-wrap">
        <Input className={clsx('input input-lg', invalid && 'is-invalid')} type={shown ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} aria-invalid={invalid || undefined} />
        <button type="button" className="pass-toggle" onClick={() => setShown((v) => !v)} aria-pressed={shown} aria-label={shown ? L('Ocultar contraseña', 'Hide password') : L('Mostrar contraseña', 'Show password')}>
          {shown
            ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.7-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
            : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>}
        </button>
      </span>
      {hint && <small className={clsx('field-hint', invalid && 'is-error')}>{hint}</small>}
      {after}
    </label>
  );
}

function AuthForm({ mode, setMode }) {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [touched, setTouched] = useState(false);
  useEffect(() => { setErr(null); setUnconfirmed(false); setTouched(false); }, [mode]);

  const u = username.trim().toLowerCase();
  const mail = email.trim();
  const pProblem = passProblem(pass);
  const mismatch = pass2.length > 0 && pass !== pass2;

  const login = async (e) => {
    e.preventDefault(); setErr(null); setUnconfirmed(false); setTouched(true);
    if (!EMAIL_RE.test(mail) || !pass) return;
    setBusy(true);
    const { error } = await signInWithPassword({ email: mail, password: pass });
    setBusy(false);
    if (error) { setErr(authError(error)); setUnconfirmed(/email not confirmed/i.test(error.message)); }
  };
  const register = async (e) => {
    e.preventDefault(); setTouched(true); setErr(null);
    if (!USER_RE.test(u) || !EMAIL_RE.test(mail) || pProblem || pass !== pass2) return;
    setBusy(true);
    if (!(await usernameAvailable(u))) { setBusy(false); setErr(L(`El usuario «${u}» ya existe. Prueba con otro.`, `The username "${u}" is taken. Try another.`)); return; }
    const { data, error } = await signUp({ email: mail, password: pass, username: u });
    setBusy(false);
    if (error) { setErr(authError(error)); return; }
    // Supabase no avisa si el correo ya existía: en ese caso no devuelve identidades
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setErr(L('Ya hay una cuenta con ese correo. Entra o recupera tu contraseña.', 'There is already an account with that email. Log in or reset your password.'));
      return;
    }
    if (!data?.session) setMode('check');
  };
  const reset = async (e) => {
    e.preventDefault(); setErr(null); setTouched(true);
    if (!EMAIL_RE.test(mail)) return;
    setBusy(true);
    const { error } = await sendPasswordReset(mail);
    setBusy(false);
    if (error) setErr(authError(error)); else setMode('resetSent');
  };
  const resend = async () => {
    setBusy(true);
    const { error } = await resendConfirmation(mail);
    setBusy(false);
    if (error) setErr(authError(error)); else toast(L('Te hemos vuelto a enviar el correo', 'We sent the email again'));
  };

  if (mode === 'check' || mode === 'resetSent') {
    return (
      <>
        <Drawer.Title className="d-title">{L('Revisa tu correo', 'Check your email')}</Drawer.Title>
        <div className="sent">
          <p>{mode === 'check'
            ? L(`Te hemos enviado un enlace a ${mail} para confirmar tu cuenta. Ábrelo y entrarás directamente.`, `We sent a link to ${mail} to confirm your account. Open it and you'll be logged in.`)
            : L(`Si hay una cuenta con ${mail}, te llegará un enlace para elegir una contraseña nueva.`, `If there's an account for ${mail}, you'll get a link to choose a new password.`)}</p>
          <p className="muted">{L('Si no lo ves en unos minutos, mira en la carpeta de spam.', 'If you don’t see it in a few minutes, check your spam folder.')}</p>
          {mode === 'check' && <Button variant="secondary" size="md" disabled={busy} onClick={resend}>{L('Reenviar el correo', 'Resend the email')}</Button>}
          <button className="text-btn" onClick={() => setMode('login')}>{L('Volver a entrar', 'Back to log in')}</button>
        </div>
      </>
    );
  }

  if (mode === 'reset') {
    return (
      <form className="auth" onSubmit={reset} noValidate>
        <Drawer.Title className="d-title">{L('Recuperar contraseña', 'Reset your password')}</Drawer.Title>
        <Drawer.Description className="d-desc">{L('Te enviaremos un enlace para elegir una nueva.', 'We’ll email you a link to choose a new one.')}</Drawer.Description>
        <EmailField value={email} onChange={setEmail} invalid={touched && !EMAIL_RE.test(mail)} autoFocus />
        {err && <p className="form-error" role="alert">{err}</p>}
        <Button size="lg" type="submit" disabled={busy}>{busy ? L('Enviando…', 'Sending…') : L('Enviar enlace', 'Send link')}</Button>
        <button type="button" className="text-btn" onClick={() => setMode('login')}>{L('Volver a entrar', 'Back to log in')}</button>
      </form>
    );
  }

  const isLogin = mode === 'login';
  const userBad = touched && !USER_RE.test(u);
  return (
    <form className="auth" onSubmit={isLogin ? login : register} noValidate>
      <Drawer.Title className="d-title">{isLogin ? L('Hola de nuevo', 'Welcome back') : T("Crea tu cuenta")}</Drawer.Title>
      <Drawer.Description className="d-desc">{isLogin ? L('Entra con tu correo y tu contraseña.', 'Log in with your email and password.') : L('Gratis y sin tarjeta. Tardas un minuto.', 'Free, no card needed. Takes a minute.')}</Drawer.Description>
      {!isLogin && (
        <label className="field">
          <span>{L('Nombre de usuario', 'Username')}</span>
          <Input className={clsx('input input-lg', userBad && 'is-invalid')} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="marc_tcg" value={username} aria-invalid={userBad || undefined}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))} />
          <small className={clsx('field-hint', userBad && 'is-error')}>{L('Así te verán los demás: 3 a 24 letras, números, punto o guion bajo.', 'How others will see you: 3–24 letters, numbers, dot or underscore.')}</small>
        </label>
      )}
      <EmailField value={email} onChange={setEmail} invalid={touched && !EMAIL_RE.test(mail)} autoFocus={isLogin} />
      <PassField label={L('Contraseña', 'Password')} value={pass} onChange={setPass} autoComplete={isLogin ? 'current-password' : 'new-password'}
        invalid={touched && (isLogin ? !pass : !!pProblem)}
        hint={isLogin ? (touched && !pass ? L('Escribe tu contraseña.', 'Enter your password.') : null) : (pass ? pProblem || L('Contraseña válida.', 'Password looks good.') : L('Mínimo 8 caracteres, con letras y números.', 'At least 8 characters, with letters and numbers.'))}
        after={isLogin ? <button type="button" className="text-btn forgot" onClick={() => setMode('reset')}>{L('¿Has olvidado tu contraseña?', 'Forgot your password?')}</button> : null} />
      {!isLogin && (
        <PassField label={L('Repite la contraseña', 'Repeat the password')} value={pass2} onChange={setPass2} autoComplete="new-password"
          invalid={mismatch || (touched && pass !== pass2)} hint={mismatch || (touched && pass !== pass2) ? L('Las contraseñas no coinciden.', 'Passwords don’t match.') : null} />
      )}
      {err && <p className="form-error" role="alert">{err}</p>}
      {unconfirmed && <Button type="button" variant="secondary" size="md" disabled={busy} onClick={resend}>{L('Reenviar el correo de confirmación', 'Resend confirmation email')}</Button>}
      <Button size="lg" type="submit" disabled={busy}>{busy ? (isLogin ? L('Entrando…', 'Logging in…') : L('Creando la cuenta…', 'Creating account…')) : (isLogin ? L('Entrar', 'Log in') : L('Crear cuenta', 'Create account'))}</Button>
      <div className="auth-or" aria-hidden="true"><span>{isLogin ? L('¿Es tu primera vez?', 'New here?') : L('¿Ya tienes cuenta?', 'Have an account?')}</span></div>
      <Button size="lg" variant="secondary" onClick={() => setMode(isLogin ? 'signup' : 'login')}>{isLogin ? L('Crear una cuenta', 'Create an account') : L('Entrar', 'Log in')}</Button>
      {!isLogin && <p className="footnote center">{T("Al continuar aceptas el aviso legal y la política de privacidad.")}</p>}
    </form>
  );
}

function EmailField({ value, onChange, invalid, autoFocus }) {
  return (
    <label className="field">
      <span>{T("Correo")}</span>
      <Input className={clsx('input input-lg', invalid && 'is-invalid')} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus={autoFocus}
        placeholder={T("tu@correo.com")} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid || undefined} />
      {invalid && <small className="field-hint is-error">{L('Revisa el correo: falta algo (ej. nombre@gmail.com).', 'Check the email: something is missing (e.g. name@gmail.com).')}</small>}
    </label>
  );
}

// Tras abrir el enlace de recuperación: elegir contraseña nueva
function NewPassword({ onDone }) {
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const problem = passProblem(pass);
  const save = async (e) => {
    e.preventDefault();
    if (problem || pass !== pass2) return;
    setBusy(true);
    const { error } = await setNewPassword(pass);
    setBusy(false);
    if (error) setErr(authError(error)); else { toast(L('Contraseña cambiada', 'Password changed')); onDone(); }
  };
  return (
    <form className="auth" onSubmit={save} noValidate>
      <Drawer.Title className="d-title">{L('Elige una contraseña nueva', 'Choose a new password')}</Drawer.Title>
      <PassField label={L('Contraseña nueva', 'New password')} value={pass} onChange={setPass} autoComplete="new-password" invalid={!!pass && !!problem} hint={pass ? problem || L('Contraseña válida.', 'Password looks good.') : L('Mínimo 8 caracteres, con letras y números.', 'At least 8 characters, with letters and numbers.')} />
      <PassField label={L('Repite la contraseña', 'Repeat the password')} value={pass2} onChange={setPass2} autoComplete="new-password" invalid={!!pass2 && pass !== pass2} hint={pass2 && pass !== pass2 ? L('Las contraseñas no coinciden.', 'Passwords don’t match.') : null} />
      {err && <p className="form-error" role="alert">{err}</p>}
      <Button size="lg" type="submit" disabled={busy || !!problem || pass !== pass2}>{L('Guardar contraseña', 'Save password')}</Button>
    </form>
  );
}

export function Onboarding({ open, onOpenChange, onFinish, startStep = 0, mode = 'signup' }) {
  const [step, setStep] = useState(startStep);
  const [view, setView] = useState(mode);
  React.useEffect(() => { if (open) { setStep(startStep); setView(mode); } }, [open, startStep, mode]);
  const [langs, setLangs] = useState(['Japonés']);
  const toggle = (l) => setLangs((ls) => ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]);
  const close = (o) => { onOpenChange(o); if (!o) setTimeout(() => { setStep(startStep); setView(mode); }, 400); };
  return (
    <Sheet open={open} onOpenChange={close}>
      {(view === 'signup' || step > 0) && <div className="steps" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className={clsx(i <= step && 'on')} />)}</div>}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step + view} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.22, ease: EASE }}>
          {step === 0 && (view === 'newpass' ? <NewPassword onDone={() => close(false)} /> : <AuthForm mode={view} setMode={setView} />)}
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
            <div className="ob-done">
              <span className="app-icon big" aria-hidden="true"><Logo size={88} /></span>
              <Drawer.Title className="d-title center">{T("Todo listo")}</Drawer.Title>
              <Drawer.Description className="d-desc center">{L('Crea una carpeta para cada set que coleccionas y ve llenándola. Escanea tus cartas sin límite.', 'Create a binder for each set you collect and start filling it. Scan your cards without limits.')}</Drawer.Description>
              <Button size="lg" className="full" onClick={() => { close(false); onFinish(langs); }}>{T("Ir a mi carpeta")}</Button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </Sheet>
  );
}

/* ---------- Pro ---------- */
const PRO_FAQ = [
  ['¿Puedo cancelar cuando quiera?', 'Sí, desde Ajustes. Sigues teniendo Pro hasta que acabe el periodo que pagaste.'],
  ['¿Qué pasa con mi colección si dejo Pro?', 'Nada. Tu carpeta, tus fotos y tus notas se quedan. Solo dejas de ver el histórico de precios y los avisos.'],
  ['¿Cómo se paga?', 'Con tarjeta, Apple Pay o Google Pay, a través de Stripe.'],
];
export function ProPage({ session, profile, onAuth }) {
  const [period, setPeriod] = useState('anual');
  const [busy, setBusy] = useState(false);
  const price = period === 'anual' ? 2.92 : 3.99;
  const pro = isPro(profile);
  const go = async (fn) => {
    if (!session) { onAuth(); return; }
    setBusy(true);
    try { window.location.href = await fn(); }
    catch (e) { toast(L('No se pudo abrir el pago', 'Could not open checkout'), { description: e.message }); setBusy(false); }
  };
  return (
    <section className="page pro">
      <div className="pro-head">
        <h1>{T("Shiro Pro")}</h1>
        <p className="lead">{T("Para quien abre sobres cada semana y quiere saber cuándo vender.")}</p>
        {pro && <p className="pro-active">{L(`Eres Pro hasta el ${new Date(profile.pro_until).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'long', year: 'numeric' })}. Se renueva solo.`, `You're Pro until ${new Date(profile.pro_until).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'long', year: 'numeric' })}. It renews automatically.`)}</p>}
        {!pro && (
        <Tabs.Root value={period} onValueChange={setPeriod}>
          <Tabs.List className="seg" aria-label={T("Periodo de pago")}>
            <Tabs.Tab value="mensual" className="seg-tab">{T("Mensual")}</Tabs.Tab>
            <Tabs.Tab value="anual" className="seg-tab">{T("Anual, 2 meses gratis")}</Tabs.Tab>
            <Tabs.Indicator className="seg-indicator" />
          </Tabs.List>
        </Tabs.Root>
        )}
      </div>
      <div className="plans">
        <div className="plan">
          <b className="plan-name">{T("Gratis")}</b>
          <div className="plan-price"><span>0 €</span></div>
          <p className="plan-sub">{T("Para empezar tu colección.")}</p>
          <ul className="plan-list">
            {[L('Escaneos ilimitados', 'Unlimited scans'), 'Carpeta sin límite de cartas', 'Precio actual de cada carta', 'Comunidad, foro y guías'].map((x) => <li key={x}><Icon.check />{T(x)}</li>)}
          </ul>
          <Button variant="secondary" size="lg" disabled>{pro ? L('Plan gratis', 'Free plan') : T("Tu plan actual")}</Button>
        </div>
        <div className="plan plan-pro">
          <div className="plan-glow" aria-hidden="true"><img src={img('zorua')} alt="" /></div>
          <b className="plan-name with-logo"><Logo size={22} />{T("Pro")}</b>
          <div className="plan-price"><NumberFlow value={price} locales={LOCALE()} format={{ style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }} /><small>{T("al mes")}</small></div>
          <p className="plan-sub">{T(period === 'anual' ? '34,99 € al año.' : 'Cancela cuando quieras.')}</p>
          <ul className="plan-list">
            {['Histórico de precios de cada carta', 'Avisos cuando una carta sube o baja', 'Nota estimada con detalle de centrado y esquinas', 'Sin anuncios'].map((x) => <li key={x}><Icon.check />{T(x)}</li>)}
          </ul>
          {pro
            ? <Button size="lg" disabled={busy} onClick={() => go(openBillingPortal)}>{busy ? L('Abriendo…', 'Opening…') : L('Gestionar suscripción', 'Manage subscription')}</Button>
            : <Button size="lg" disabled={busy} onClick={() => go(() => startCheckout(period))}>{busy ? L('Abriendo el pago…', 'Opening checkout…') : T("Probar 7 días gratis")}</Button>}
          {!pro && <p className="footnote center">{L('No se cobra nada hasta que acaben los 7 días. Cancela cuando quieras.', 'Nothing is charged until the 7 days end. Cancel anytime.')}</p>}
        </div>
      </div>
      <h2 style={{ margin: '56px 0 16px' }}>{T("Preguntas sobre Pro")}</h2>
      <Faq items={PRO_FAQ} />
    </section>
  );
}

/* ---------- Ajustes ---------- */
function Toggle({ label, desc, defaultChecked, checked, onChange, disabled }) {
  return (
    <label className="setting">
      <span><b>{T(label)}</b><span>{T(desc)}</span></span>
      <Switch.Root {...(onChange ? { checked, onCheckedChange: onChange } : { defaultChecked })} disabled={disabled} className="switch"><Switch.Thumb className="switch-thumb" /></Switch.Root>
    </label>
  );
}
export function Settings({ me, profile, go, onLogout, lang, setLang, onSaveProfile, onDownload, onDeleteAccount }) {
  const [delOpen, setDelOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const word = L('BORRAR', 'DELETE');
  const [name, setName] = useState(me.name);
  const [handle, setHandle] = useState(me.handle);
  const [bio, setBio] = useState(profile?.bio ?? '');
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
        <label className="field"><span>{L('Sobre ti', 'About you')}</span><textarea className="input textarea full" rows={3} maxLength={200} value={bio} onChange={(e) => setBio(e.target.value)} placeholder={L('Qué coleccionas, qué buscas, desde dónde…', 'What you collect, what you’re after, where you’re from…')} /><small className="field-hint">{bio.length}/200</small></label>
        <div className="row-gap">
          <Button size="md" disabled={!valid} onClick={() => onSaveProfile({ display_name: name.trim(), username: handle, bio: bio.trim() })}>{T("Guardar cambios")}</Button>
          {me.handle && <Button size="md" variant="ghost" onClick={() => go(`u:${me.handle}`)}>{L('Ver mi perfil público', 'View my public profile')}</Button>}
        </div>
      </div>
      <div className="settings-group">
        <h2>{L('Idioma', 'Language')}</h2>
        <div className="setting"><span><b>{L('Idioma de la web', 'Site language')}</b><span>{L('Textos, guías y noticias.', 'Text, guides and news.')}</span></span><LangSwitch lang={lang} setLang={setLang} /></div>
        <InstallSetting />
        <UpdateSetting />
      </div>
      <div className="settings-group">
        <h2>{T("Privacidad")}</h2>
        <Toggle label="Perfil público" desc="Otros pueden ver tu perfil, tus publicaciones y seguirte." checked={profile?.public_profile ?? true} onChange={(v) => onSaveProfile({ public_profile: v })} disabled={!profile} />
        <Toggle label={L('Enseñar mi colección', 'Show my collection')} desc={L('Tus carpetas y tu vitrina se ven en tu perfil.', 'Your binders and showcase appear on your profile.')} checked={profile?.show_collection ?? true} onChange={(v) => onSaveProfile({ show_collection: v })} disabled={!profile || !profile.public_profile} />
        <Toggle label="Mostrar el valor de mi carpeta" desc="Si lo apagas, solo lo ves tú." checked={profile?.show_value ?? true} onChange={(v) => onSaveProfile({ show_value: v })} disabled={!profile || !profile.public_profile} />
      </div>
      <div className="settings-group">
        <h2>{T("Avisos")}</h2>
        <Toggle label={L('Bajadas de precio', 'Price drops')} desc={L('Cuando una carta de tu lista de deseos baja del precio que pusiste.', 'When a card on your wishlist drops below the price you set.')} checked={profile?.notify_price ?? true} onChange={(v) => onSaveProfile({ notify_price: v })} disabled={!profile} />
        <Toggle label={L('Comentarios, respuestas y seguidores', 'Comments, replies and followers')} desc={L('Cuando alguien comenta tus publicaciones, responde a tus temas o te sigue.', 'When someone comments on your posts, replies to your topics or follows you.')} checked={profile?.notify_social ?? true} onChange={(v) => onSaveProfile({ notify_social: v })} disabled={!profile} />
      </div>
      <div className="settings-group">
        <h2>{T("Suscripción")}</h2>
        <div className="setting"><span><b>{T("Plan gratis")}</b><span>{L('Escaneos ilimitados.', 'Unlimited scans.')}</span></span><Button variant="secondary" size="sm" onClick={() => go('pro')}>{T("Ver Pro")}</Button></div>
      </div>
      <div className="settings-group">
        <h2>{T("Tus datos")}</h2>
        <div className="setting"><span><b>{T("Descargar mis datos")}</b><span>{L('Tu perfil, colección, carpetas, publicaciones, comentarios y foro en un archivo JSON.', 'Your profile, collection, binders, posts, comments and forum activity in a JSON file.')}</span></span><Button variant="secondary" size="sm" onClick={onDownload}>{T("Descargar")}</Button></div>
        <div className="setting"><span><b>{T("Cerrar sesión")}</b><span>{T("En este dispositivo.")}</span></span><Button variant="secondary" size="sm" onClick={onLogout}>{T("Cerrar sesión")}</Button></div>
        <div className="setting danger"><span><b>{T("Borrar cuenta")}</b><span>{L('Se borra al momento tu cuenta y todo lo que has subido. No se puede deshacer.', 'Your account and everything you uploaded is deleted right away. This can’t be undone.')}</span></span><Button variant="secondary" size="sm" onClick={() => { setConfirm(''); setDelOpen(true); }}>{T("Borrar cuenta")}</Button></div>
      </div>
      <Sheet open={delOpen} onOpenChange={setDelOpen}>
        <form className="auth" onSubmit={async (e) => {
          e.preventDefault();
          if (confirm.trim().toUpperCase() !== word) return;
          setDeleting(true);
          const ok = await onDeleteAccount();
          setDeleting(false);
          if (ok) setDelOpen(false);
        }}>
          <Drawer.Title className="d-title">{L('Borrar tu cuenta', 'Delete your account')}</Drawer.Title>
          <Drawer.Description className="d-desc">{L('Se borrarán tu perfil, tu colección, tus carpetas, tus publicaciones, comentarios y temas del foro, y a quién sigues. No hay forma de recuperarlo.', 'Your profile, collection, binders, posts, comments, forum topics and follows will be deleted. There is no way to recover them.')}</Drawer.Description>
          <Button type="button" variant="secondary" onClick={onDownload}>{L('Descargar mis datos antes', 'Download my data first')}</Button>
          <label className="field"><span>{L(`Escribe ${word} para confirmar`, `Type ${word} to confirm`)}</span><Input className="input input-lg" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" /></label>
          <Button type="submit" size="lg" className="btn-danger" disabled={confirm.trim().toUpperCase() !== word || deleting}>{deleting ? L('Borrando…', 'Deleting…') : L('Borrar mi cuenta para siempre', 'Delete my account forever')}</Button>
        </form>
      </Sheet>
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
  const [cl, setCl] = useState(lang === 'en' ? 'en' : 'es');
  const has = new Set(owned.map((c) => c.id));
  const hasL = new Set(owned.map((c) => `${c.id}|${c.lang}`));
  const q = query.trim();
  const remote = q.length >= 2 && !/^\d+(\/\d+)?$/.test(q);
  useEffect(() => {
    if (!remote) { setRes({ q: '', list: [], state: 'idle' }); return; }
    const ctl = new AbortController();
    setRes((r) => ({ ...r, state: 'loading' }));
    const t = setTimeout(() => {
      searchCards(q, cl, ctl.signal)
        .then((list) => setRes({ q, list, state: 'done' }))
        .catch((e) => { if (e.name !== 'AbortError') setRes({ q, list: [], state: 'error' }); });
    }, 300);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q, cl, remote]);

  const ql = q.toLowerCase();
  const local = SET.filter(([n, name, id]) => (!ql || name.toLowerCase().includes(ql) || n.includes(ql))
    && (show === 'todas' || (show === 'tengo' ? has.has(id) : !has.has(id))));
  const own = (c) => hasL.has(`${c.id}|${cl}`);
  const found = res.list.filter((c) => show === 'todas' || (show === 'tengo' ? own(c) : !own(c)));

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
      {remote && <LangChips value={cl} onChange={setCl} label={L('Idioma de las cartas', 'Card language')} />}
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
                      <button key={c.id} className="tile" onClick={() => onOpenCard(c.id, cl)}>
                        <HoloCard c={c} tilt={12} />
                        {own(c) && <span className="tile-new">{T("La tienes")}</span>}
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
              <button key={n} className={clsx('tile', !has.has(id) && 'is-missing')} onClick={() => id && onOpenCard(id, 'ja')} disabled={!id}>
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
            <Menu.Item className="menu-item" onClick={() => go('mensajes')}>{L('Mensajes', 'Messages')}</Menu.Item>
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
  const inMore = ['sobres', 'noticias', 'guias', 'tiendas', 'cartas', 'explorar', 'intercambios', 'mensajes', 'pro', 'ajustes', 'perfil'].includes(tab) || tab.startsWith('guia:') || tab.startsWith('mensajes') || tab.startsWith('u:');
  return (
    <>
      <nav className="bottombar" aria-label={T("Navegación")}>
        {BAR.map(([k, l, ic]) => k === 'scan'
          ? <button key={k} className="bb-scan" onClick={onScan} aria-label={T("Escanear")}><BarIcon k={ic} /></button>
          : (() => {
            const on = tab === k || (k === 'mas' && inMore);
            return (
              <button key={k} className={clsx('bb', on && 'is-on')} aria-current={on ? 'page' : undefined} onClick={() => k === 'mas' ? setMore(true) : go(k)}>
                {on && <motion.span layoutId="bb-pill" className="bb-pill" transition={{ type: 'spring', stiffness: 520, damping: 40 }} aria-hidden="true" />}
                <motion.span className="bb-ico" animate={on ? { scale: [1, 1.14, 1] } : { scale: 1 }} transition={{ duration: 0.28 }}><BarIcon k={ic} /></motion.span>
                <span>{T(l)}</span>
              </button>
            );
          })())}
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <Drawer.Title className="d-title">{T("Más")}</Drawer.Title>
        <div className="more-grid">
          {[['perfil', 'Mi perfil'], ['sobres', L('Sobres', 'Packs')], ['intercambios', L('Intercambios', 'Trades')], ['mensajes', L('Mensajes', 'Messages')], ['noticias', 'Noticias'], ['guias', 'Guías'], ['explorar', 'Explorar'], ['tiendas', 'Tiendas'], ['pro', 'Pro'], ['ajustes', 'Ajustes']].map(([k, l]) => (
            <button key={k} className="more-item" onClick={() => { setMore(false); go(k); }}>{T(l)}<span aria-hidden="true">›</span></button>
          ))}
        </div>
        <InstallButton size="lg" className="full more-install">{L('Instalar Shiro en el móvil', 'Install Shiro on your phone')}</InstallButton>
      </Sheet>
    </>
  );
}

function InstallSetting() {
  const can = useCanInstall();
  if (!can) return null;
  return <div className="setting"><span><b>{L('App en el móvil', 'App on your phone')}</b><span>{L('Instala Shiro en tu pantalla de inicio.', 'Install Shiro on your home screen.')}</span></span><InstallButton size="sm" /></div>;
}

function UpdateSetting() {
  const [state, setState] = useState('idle');
  const check = async () => {
    setState('checking');
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (!reg) { location.reload(); return; }
      await reg.update();
      const w = reg.installing || reg.waiting;
      if (w) { setState('found'); const go = () => w.postMessage('skipWaiting'); if (w.state === 'installed') go(); else w.addEventListener('statechange', () => w.state === 'installed' && go()); }
      else setState('latest');
    } catch { setState('latest'); }
  };
  return (
    <div className="setting">
      <span><b>{L('Versión', 'Version')} {BUILD_ID}</b><span>{state === 'latest' ? L('Tienes la última versión.', 'You have the latest version.') : state === 'found' ? L('Actualizando…', 'Updating…') : L('Comprueba si hay una versión nueva.', 'Check for a new version.')}</span></span>
      <Button size="sm" variant="secondary" disabled={state === 'checking' || state === 'found'} onClick={check}>{state === 'checking' ? L('Buscando…', 'Checking…') : L('Buscar actualizaciones', 'Check for updates')}</Button>
    </div>
  );
}
