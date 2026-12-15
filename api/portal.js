// Abre el portal de Stripe para cambiar la tarjeta, ver facturas o cancelar.
import { stripe, currentUser, admin, send, SITE_URL } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Método no permitido' });
  try {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'Inicia sesión' });
    const [profile] = await admin(`profiles?id=eq.${user.id}&select=stripe_customer`);
    if (!profile?.stripe_customer) return send(res, 404, { error: 'No tienes ninguna suscripción' });
    const portal = await stripe().billingPortal.sessions.create({ customer: profile.stripe_customer, return_url: `${SITE_URL}/pro` });
    return send(res, 200, { url: portal.url });
  } catch (e) {
    return send(res, e.status || 500, { error: e.message || 'Error al abrir el portal' });
  }
}
