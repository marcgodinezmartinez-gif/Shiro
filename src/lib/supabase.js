import { createClient } from '@supabase/supabase-js';

// La clave publicable es pública por diseño: la protegen las políticas RLS de la base de datos.
// Nunca pongas aquí la service_role key.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://ommuqnczpgaaoxphrufu.supabase.co';
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_r0a_QoS6UHaqTpLRvkkoiA_mbBT8UrZ';

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});

const redirectTo = () => window.location.origin + window.location.pathname;

// ---------- Cuenta ----------

// Registro con usuario, correo y contraseña. Supabase envía un correo para confirmar la cuenta.
export const signUp = ({ email, password, username }) =>
  supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo(), data: { username } } });

export const signInWithPassword = ({ email, password }) => supabase.auth.signInWithPassword({ email, password });

export const resendConfirmation = (email) =>
  supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo() } });

export const sendPasswordReset = (email) => supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectTo() });

export const setNewPassword = (password) => supabase.auth.updateUser({ password });

export async function usernameAvailable(u) {
  const { data, error } = await supabase.rpc('username_available', { u });
  if (error) return true; // si falla la comprobación, que decida el servidor al registrar
  return !!data;
}

export const signOut = () => supabase.auth.signOut();

export async function getProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(userId, patch) {
  const { data, error } = await supabase.from('profiles').update(patch).eq('id', userId).select().single();
  if (error) throw error;
  return data;
}

// ---------- Colección ----------
export async function getCollection(userId) {
  const { data, error } = await supabase.from('collection_items').select('card_id, lang, set_id, variant, qty, grade, for_trade, added_at').eq('user_id', userId).order('added_at');
  if (error) throw error;
  return data;
}

export async function addCards(items) {
  // items: [{ card_id, lang?, set_id?, variant?, qty?, grade? }]
  const { error } = await supabase.from('collection_items').upsert(items, { onConflict: 'user_id,card_id,lang,variant', ignoreDuplicates: true });
  if (error) throw error;
}

export async function setCopies({ card_id, lang, variant, set_id, qty }) {
  if (qty <= 0) {
    const { error } = await supabase.from('collection_items').delete().eq('card_id', card_id).eq('lang', lang).eq('variant', variant);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('collection_items')
    .upsert({ card_id, lang, variant, set_id, qty }, { onConflict: 'user_id,card_id,lang,variant' });
  if (error) throw error;
}

export async function setGrade(card_id, lang, grade) {
  const { error } = await supabase.from('collection_items').update({ grade }).eq('card_id', card_id).eq('lang', lang);
  if (error) throw error;
}

export async function removeCard(cardId, lang) {
  const { error } = await supabase.from('collection_items').delete().eq('card_id', cardId).eq('lang', lang);
  if (error) throw error;
}

// ---------- Precios (los rellena la tarea diaria) ----------
export async function getLatestPrices(ids) {
  if (!ids.length) return [];
  const out = [];
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await supabase.from('card_prices_latest').select('card_id, day, cm_trend, cm_trend_holo, cm_avg30, tcp_market').in('card_id', ids.slice(i, i + 150));
    if (error) throw error;
    out.push(...data);
  }
  return out;
}

export async function getSetPrices(setId) {
  const { data, error } = await supabase.from('card_prices_latest').select('card_id, day, cm_trend, cm_trend_holo, cm_avg30, tcp_market').eq('set_id', setId);
  if (error) throw error;
  return data;
}

export async function getPriceHistory(cardId, days = 180) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const { data, error } = await supabase.from('card_prices').select('day, cm_trend, cm_trend_holo, tcp_market').eq('card_id', cardId).gte('day', since).order('day');
  if (error) throw error;
  return data;
}

export async function getHistoryFor(ids, days = 90) {
  if (!ids.length) return [];
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await supabase.from('card_prices').select('card_id, day, cm_trend, cm_trend_holo').in('card_id', ids.slice(i, i + 100)).gte('day', since).limit(20000);
    if (error) throw error;
    out.push(...data);
  }
  return out;
}

// ---------- Carpetas (una por set e idioma) ----------
export async function getBinders(userId) {
  const { data, error } = await supabase.from('binders').select('set_id, lang, created_at').eq('user_id', userId).order('created_at');
  if (error) throw error;
  return data;
}

export async function addBinder(set_id, lang) {
  // insert simple: si ya existía (clave duplicada) cuenta como hecho
  const { error } = await supabase.from('binders').insert({ set_id, lang });
  if (error && error.code !== '23505') { console.error('addBinder', error); throw error; }
}

export async function removeBinder(set_id, lang) {
  const { error } = await supabase.from('binders').delete().eq('set_id', set_id).eq('lang', lang);
  if (error) throw error;
}

// ---------- Comunidad ----------
export async function getPosts({ userId, userIds } = {}) {
  let q = supabase
    .from('posts')
    .select('id, body, card_ids, tag, created_at, user_id, author:profiles(username, display_name), post_likes(user_id), post_comments(count)')
    .order('created_at', { ascending: false })
    .limit(50);
  if (userId) q = q.eq('user_id', userId);
  if (userIds) q = q.in('user_id', userIds.length ? userIds : ['00000000-0000-0000-0000-000000000000']);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export async function createPost({ body, card_ids, tag }) {
  const { data, error } = await supabase.from('posts').insert({ body, card_ids, tag }).select('id, created_at').single();
  if (error) throw error;
  return data;
}

export async function setLike(postId, liked) {
  const q = liked
    ? supabase.from('post_likes').insert({ post_id: postId })
    : supabase.from('post_likes').delete().eq('post_id', postId);
  const { error } = await q;
  if (error && error.code !== '23505') throw error;
}

// ---------- Foro ----------
export async function getThreads({ userId } = {}) {
  let q = supabase
    .from('threads')
    .select('id, category, title, body, solved, created_at, last_activity, user_id, author:profiles(username, display_name), replies(count), thread_votes(user_id)')
    .order('last_activity', { ascending: false })
    .limit(100);
  if (userId) q = q.eq('user_id', userId);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export async function createThread({ category, title, body }) {
  const { data, error } = await supabase.from('threads').insert({ category, title, body }).select('id').single();
  if (error) throw error;
  return data;
}

export async function getReplies(threadId) {
  const { data, error } = await supabase
    .from('replies')
    .select('id, body, created_at, user_id, author:profiles(username, display_name)')
    .eq('thread_id', threadId)
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function createReply(threadId, body) {
  const { error } = await supabase.from('replies').insert({ thread_id: threadId, body });
  if (error) throw error;
}

export async function setVote(threadId, voted) {
  const q = voted
    ? supabase.from('thread_votes').insert({ thread_id: threadId })
    : supabase.from('thread_votes').delete().eq('thread_id', threadId);
  const { error } = await q;
  if (error && error.code !== '23505') throw error;
}

// Fecha relativa corta: "hace 5 min", "ayer"…
export function ago(iso, lang = 'es') {
  const s = Math.max(1, (Date.now() - new Date(iso).getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto', style: 'short' });
  if (s < 60) return rtf.format(-Math.round(s), 'second');
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
}

// ---------- Perfiles públicos y seguir ----------
export async function getProfileByUsername(username) {
  const { data, error } = await supabase.from('profiles')
    .select('id, username, display_name, bio, created_at, public_profile, show_collection, show_value')
    .eq('username', username.toLowerCase()).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getUserCollection(userId) {
  const { data, error } = await supabase.from('collection_items').select('card_id, lang, set_id, variant, qty, grade, for_trade, added_at').eq('user_id', userId).order('added_at');
  if (error) throw error;
  return data;
}

export const getUserBinders = (userId) => getBinders(userId);

export async function getFollowCounts(userId) {
  const [a, b] = await Promise.all([
    supabase.from('follows').select('follower', { count: 'exact', head: true }).eq('followee', userId),
    supabase.from('follows').select('followee', { count: 'exact', head: true }).eq('follower', userId),
  ]);
  return { followers: a.count ?? 0, following: b.count ?? 0 };
}

export async function getFollowingIds(userId) {
  const { data, error } = await supabase.from('follows').select('followee').eq('follower', userId);
  if (error) throw error;
  return data.map((r) => r.followee);
}

export async function setFollow(followee, on) {
  const q = on
    ? supabase.from('follows').insert({ followee })
    : supabase.from('follows').delete().eq('followee', followee);
  const { error } = await q;
  if (error && error.code !== '23505') throw error;
}

export async function getFollowList(userId, kind) {
  // kind: 'followers' (quién le sigue) o 'following' (a quién sigue)
  const col = kind === 'followers' ? 'follower' : 'followee';
  const key = kind === 'followers' ? 'followee' : 'follower';
  const { data, error } = await supabase.from('follows')
    .select(`${col}, who:profiles!follows_${col}_fkey(username, display_name)`)
    .eq(key, userId).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return data.map((r) => r.who).filter(Boolean);
}

// ---------- Comentarios ----------
export async function getComments(postId) {
  const { data, error } = await supabase.from('post_comments')
    .select('id, body, created_at, user_id, author:profiles(username, display_name)')
    .eq('post_id', postId).order('created_at').limit(200);
  if (error) throw error;
  return data;
}

export async function addComment(postId, body) {
  const { data, error } = await supabase.from('post_comments').insert({ post_id: postId, body })
    .select('id, body, created_at, user_id, author:profiles(username, display_name)').single();
  if (error) throw error;
  return data;
}

export async function deleteComment(id) {
  const { error } = await supabase.from('post_comments').delete().eq('id', id);
  if (error) throw error;
}

export async function deletePost(id) {
  const { error } = await supabase.from('posts').delete().eq('id', id);
  if (error) throw error;
}

// ---------- Tus datos ----------
export async function exportMyData(userId) {
  const q = (t, cols = '*', col = 'user_id') => supabase.from(t).select(cols).eq(col, userId).then(({ data }) => data ?? []);
  const [profile, collection, binders, posts, comments, likes, threads, replies, votes, following, followers] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle().then(({ data }) => data),
    q('collection_items'), q('binders'), q('posts'), q('post_comments'), q('post_likes'),
    q('threads'), q('replies'), q('thread_votes'),
    q('follows', 'followee, created_at', 'follower'), q('follows', 'follower, created_at', 'followee'),
  ]);
  const { data: auth } = await supabase.auth.getUser();
  return {
    exported_at: new Date().toISOString(),
    account: { id: userId, email: auth?.user?.email, created_at: auth?.user?.created_at },
    profile, collection, binders, posts, comments, likes, forum: { threads, replies, votes }, follows: { following, followers },
  };
}

export async function deleteMyAccount(userId) {
  // Primero las fotos (el almacenamiento no se borra en cascada)
  const { data: files } = await supabase.storage.from('card-photos').list(userId, { limit: 1000 });
  if (files?.length) await supabase.storage.from('card-photos').remove(files.map((f) => `${userId}/${f.name}`));
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await supabase.auth.signOut();
}

// ---------- Lista de deseos e intercambios ----------
export async function getWishlist(userId) {
  const { data, error } = await supabase.from('wishlist').select('card_id, lang, set_id, max_price, created_at').eq('user_id', userId).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function setWish({ card_id, lang, set_id, max_price }, on) {
  if (!on) {
    const { error } = await supabase.from('wishlist').delete().eq('card_id', card_id).eq('lang', lang);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('wishlist').upsert({ card_id, lang, set_id, max_price: max_price ?? null }, { onConflict: 'user_id,card_id,lang' });
  if (error) throw error;
}

export async function setForTrade({ card_id, lang, variant }, on) {
  const { error } = await supabase.from('collection_items').update({ for_trade: on }).eq('card_id', card_id).eq('lang', lang).eq('variant', variant);
  if (error) throw error;
}

export async function getTradeMatches() {
  const { data, error } = await supabase.rpc('trade_matches');
  if (error) throw error;
  return data;
}

// ---------- Mensajes privados ----------
export async function getConversations(myId) {
  const { data, error } = await supabase.from('messages')
    .select('id, sender, recipient, body, created_at, read_at, s:profiles!messages_sender_fkey(username, display_name), r:profiles!messages_recipient_fkey(username, display_name)')
    .order('created_at', { ascending: false }).limit(500);
  if (error) throw error;
  const map = new Map();
  data.forEach((m) => {
    const otherId = m.sender === myId ? m.recipient : m.sender;
    const other = m.sender === myId ? m.r : m.s;
    if (!map.has(otherId)) map.set(otherId, { id: otherId, ...other, last: m, unread: 0 });
    if (m.recipient === myId && !m.read_at) map.get(otherId).unread++;
  });
  return [...map.values()];
}

export async function getMessagesWith(otherId) {
  const { data, error } = await supabase.from('messages')
    .select('id, sender, recipient, body, card_ids, created_at, read_at')
    .or(`sender.eq.${otherId},recipient.eq.${otherId}`)
    .order('created_at').limit(500);
  if (error) throw error;
  return data;
}

export async function sendMessage(recipient, body, card_ids = []) {
  const { data, error } = await supabase.from('messages').insert({ recipient, body, card_ids }).select('id, sender, recipient, body, card_ids, created_at, read_at').single();
  if (error) throw error;
  return data;
}

export async function markRead(otherId, myId) {
  await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('sender', otherId).eq('recipient', myId).is('read_at', null);
}

export async function unreadMessages(myId) {
  const { count } = await supabase.from('messages').select('id', { count: 'exact', head: true }).eq('recipient', myId).is('read_at', null);
  return count ?? 0;
}

// ---------- Avisos ----------
export async function getNotifications() {
  const { data, error } = await supabase.from('notifications')
    .select('id, kind, card_id, lang, ref_id, data, created_at, read_at, actor:profiles!notifications_actor_fkey(username, display_name)')
    .order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data;
}

export async function markNotificationsRead() {
  await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
}

export async function getProfileById(id) {
  const { data, error } = await supabase.from('profiles').select('id, username, display_name').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

// ---------- Moderación ----------
export async function reportContent({ type, id, userId, reason, details }) {
  const { error } = await supabase.from('reports').insert({ target_type: type, target_id: String(id), target_user: userId ?? null, reason, details: details || null });
  if (error && error.code !== '23505') throw error; // ya lo habías reportado: cuenta como hecho
}
export async function getBlocks() {
  const { data, error } = await supabase.from('blocks').select('blocked');
  if (error) throw error;
  return data.map((r) => r.blocked);
}
export async function setBlock(userId, on) {
  const { error } = on
    ? await supabase.from('blocks').insert({ blocked: userId })
    : await supabase.from('blocks').delete().eq('blocked', userId);
  if (error && error.code !== '23505') throw error;
}

// ---------- Pro (Stripe, a través de las funciones /api) ----------
export const isPro = (profile) => !!profile?.pro_until && new Date(profile.pro_until) > new Date();
async function callApi(path, body) {
  const { data: { session } } = await supabase.auth.getSession();
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) }, body: JSON.stringify(body ?? {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.url) throw new Error(j.error || `Error ${r.status}`);
  return j.url;
}
export const startCheckout = (period) => callApi('/api/checkout', { period });
export const openBillingPortal = () => callApi('/api/portal');

// ---------- Colección digital (sobres virtuales) ----------
export async function getDigital() {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await supabase.from('digital_cards').select('card_id, lang, set_id, qty, tier').range(off, off + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
export async function addDigital(items) {
  const { error } = await supabase.rpc('add_digital', { items });
  if (error) throw error;
}
