// Utilidades de servidor (funciones de Vercel). Las claves secretas solo existen aquí,
// como variables de entorno de Vercel; nunca llegan al navegador.
import Stripe from 'stripe';

export const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ommuqnczpgaaoxphrufu.supabase.co';
const PUBLISHABLE = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_r0a_QoS6UHaqTpLRvkkoiA_mbBT8UrZ';
export const SITE_URL = (process.env.SITE_URL || 'https://shiro-two.vercel.app').replace(/\/$/, '');

export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw Object.assign(new Error('Falta STRIPE_SECRET_KEY en Vercel'), { status: 503 });
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

// Quién llama: valida el token de sesión de Supabase que manda la web
export async function currentUser(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: PUBLISHABLE, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  return r.json();
}

// Acceso de administrador a la base de datos (solo en el servidor)
export async function admin(path, { method = 'GET', body } = {}) {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw Object.assign(new Error('Falta SUPABASE_SECRET_KEY en Vercel'), { status: 503 });
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

export function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

export async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  return Buffer.concat(chunks);
}
