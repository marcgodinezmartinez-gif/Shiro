// Crea una sesión de pago de Stripe para Shiro Pro y devuelve la URL a la que ir.
import { stripe, currentUser, admin, send, readBody, SITE_URL } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Método no permitido' });
  try {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'Inicia sesión para hacerte Pro' });
    const { period } = JSON.parse((await readBody(req)).toString() || '{}');
    const price = period === 'mensual' ? process.env.STRIPE_PRICE_MONTHLY : process.env.STRIPE_PRICE_YEARLY;
    if (!price) return send(res, 503, { error: 'Faltan los precios de Stripe en Vercel' });

    const s = stripe();
    const [profile] = await admin(`profiles?id=eq.${user.id}&select=stripe_customer`);
    const session = await s.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price, quantity: 1 }],
      ...(profile?.stripe_customer ? { customer: profile.stripe_customer } : { customer_email: user.email }),
      client_reference_id: user.id,
      subscription_data: { trial_period_days: 7, metadata: { user_id: user.id } },
      metadata: { user_id: user.id },
      allow_promotion_codes: true,
      locale: 'auto',
      success_url: `${SITE_URL}/pro?pago=ok`,
      cancel_url: `${SITE_URL}/pro?pago=cancelado`,
    });
    return send(res, 200, { url: session.url });
  } catch (e) {
    return send(res, e.status || 500, { error: e.message || 'Error al crear el pago' });
  }
}
