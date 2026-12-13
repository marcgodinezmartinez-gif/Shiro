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
export const signInWithProvider = (provider) =>
  supabase.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo() } });

export const signInWithEmail = (email) =>
  supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });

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
export async function getCollection() {
  const { data, error } = await supabase.from('collection_items').select('card_id, qty, grade, added_at').order('added_at');
  if (error) throw error;
  return data;
}

export async function addCards(items) {
  // items: [{ card_id, grade? }]
  const { error } = await supabase.from('collection_items').upsert(items, { onConflict: 'user_id,card_id', ignoreDuplicates: true });
  if (error) throw error;
}

export async function removeCard(cardId) {
  const { error } = await supabase.from('collection_items').delete().eq('card_id', cardId);
  if (error) throw error;
}

// ---------- Comunidad ----------
export async function getPosts() {
  const { data, error } = await supabase
    .from('posts')
    .select('id, body, card_ids, tag, created_at, user_id, author:profiles(username, display_name), post_likes(user_id)')
    .order('created_at', { ascending: false })
    .limit(50);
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
export async function getThreads() {
  const { data, error } = await supabase
    .from('threads')
    .select('id, category, title, body, solved, created_at, last_activity, user_id, author:profiles(username, display_name), replies(count), thread_votes(user_id)')
    .order('last_activity', { ascending: false })
    .limit(100);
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
    .select('id, body, created_at, author:profiles(username, display_name)')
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
