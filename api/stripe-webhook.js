// Stripe avisa aquí de pagos y cambios de suscripción; guardamos hasta cuándo es Pro cada usuario.
import { stripe, admin, send, readBody } from './_lib.js';

const ACTIVE = new Set(['active', 'trialing', 'past_due']);

async function saveSubscription(sub, userId) {
  const uid = userId || sub.metadata?.user_id;
  const until = ACTIVE.has(sub.status) ? new Date((sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end) * 1000).toISOString() : null;
  const patch = { stripe_customer: typeof sub.customer === 'string' ? sub.customer : sub.customer?.id, pro_until: until };
  const filter = uid ? `id=eq.${uid}` : `stripe_customer=eq.${patch.stripe_customer}`;
  await admin(`profiles?${filter}`, { method: 'PATCH', body: patch });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Método no permitido' });
  let event;
  try {
    const raw = await readBody(req);
    event = stripe().webhooks.constructEvent(raw, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    return send(res, 400, { error: `Firma no válida: ${e.message}` });
  }
  try {
    const s = stripe();
    const o = event.data.object;
    if (event.type === 'checkout.session.completed' && o.subscription) {
      const sub = await s.subscriptions.retrieve(o.subscription);
      await saveSubscription(sub, o.client_reference_id || o.metadata?.user_id);
    } else if (event.type.startsWith('customer.subscription.')) {
      await saveSubscription(o);
    }
    return send(res, 200, { received: true });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
}

// Stripe necesita el cuerpo tal cual llega para comprobar la firma
export const config = { api: { bodyParser: false } };
