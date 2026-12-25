// Where the admin's data lives. The live site talks to its server; the demo copy keeps everything
// in this browser. Both offer the same calls, so the panel itself does not know the difference.
import { cleanContent, defaultContent, nameIds } from '../../../shared/content.js';
import { orderFound } from '../../../shared/orders.js';
import { whatsappDigits } from '../../../shared/pricing.js';
import { db } from '../../src/store.js';
import { bot, chatOk, keyOk, send, tokenOk } from '../../src/demo-alerts.js';

export const LIVE = __MODE__ === 'live';

async function call(method, path, body, type = 'application/json') {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 25000);
  try {
    const answer = await fetch(`/api/admin${path}`, { method, credentials: 'same-origin', cache: 'no-store', signal: stop.signal, ...(body === undefined ? {} : { headers: { 'Content-Type': type }, body: type === 'application/json' ? JSON.stringify(body) : body }) });
    const data = await answer.json().catch(() => null);
    return data && typeof data === 'object' ? { ...data, ok: answer.ok && data.ok === true, status: answer.status } : { ok: false, status: answer.status, error: 'server' };
  } catch { return { ok: false, status: 0, error: 'network' }; } finally { clearTimeout(timer); }
}

const server = {
  status: () => call('GET', '/status'),
  setup: (code, password) => call('POST', '/setup', { code, password }),
  login: (password, keep) => call('POST', '/login', { password, keep }),
  send: (method, path, body) => call(method, path, body),
  logout: () => call('POST', '/logout', {}),
  password: (current, next) => call('POST', '/password', { current, next }),
  load: () => call('GET', '/content'),
  publish: (content, version) => call('POST', '/content', { version, content }),
  orders: (status, before, q) => call('GET', `/orders?status=${encodeURIComponent(status)}&before=${before || 0}&q=${encodeURIComponent(q || '')}`),
  changeOrder: (no, change) => call('PATCH', `/orders/${no}`, change),
  deleteOrder: (no) => call('DELETE', `/orders/${no}`),
  photo: async (blob) => { const r = await call('POST', '/photo', blob, blob.type); return r.ok ? r.img : Promise.reject(new Error(r.error)); },
  telegram: () => call('GET', '/telegram'),
  saveTelegram: (data) => call('POST', '/telegram', data),
  removeTelegram: (revision) => call('DELETE', '/telegram', { revision }),
  findChats: (token) => call('POST', '/telegram/chats', { token }),
  testTelegram: () => call('POST', '/telegram/test', {}),
};

const kept = () => { const o = db.get('orders', []); return Array.isArray(o) ? o.filter((x) => x && x.no) : []; };
// The demo's alerts: kept under their own name in this browser, apart from the content and its copies.
const alerts = () => { const a = db.get('alerts', null); return a && typeof a === 'object' ? a : null; };
const alertFacts = () => { const a = alerts(); return { configured: !!a, channel: a?.channel || '', bot: a?.bot || '', chat: a?.chat || '', phone: a?.phone || '', enabled: a?.enabled === true, revision: '', okAt: '', failedAt: '', failure: '' }; };
const no = (error) => ({ ok: false, status: 400, error });
const browser = {
  send: async () => ({ ok: false, status: 404, error: 'server' }),
  telegram: async () => ({ ok: true, telegram: alertFacts() }),
  async saveTelegram({ channel, token, chat, phone, key, enabled }) {
    const now = alerts();
    let next;
    if (channel === 'whatsapp') {
      next = { channel, phone: whatsappDigits(phone), key: key || (now?.channel === channel ? now.key : ''), enabled };
      if (!/^\d{11,15}$/.test(next.phone)) return no('bad-phone');
      if (!keyOk(next.key)) return no('bad-key');
    } else {
      next = { channel: 'telegram', token: token || now?.token || '', chat, enabled };
      if (!tokenOk(next.token)) return no('bad-token');
      if (!chatOk(chat)) return no('bad-chat');
      const me = await bot(next.token, 'getMe');
      if (me.error) return no(me.error);
      const target = await bot(next.token, 'getChat', { chat_id: chat });
      if (target.error) return no(target.error);
      next.bot = String(me.result?.username || '').slice(0, 64);
    }
    return db.set('alerts', next) ? { ok: true, telegram: alertFacts() } : no('full');
  },
  removeTelegram: async () => { db.del('alerts'); return { ok: true, telegram: alertFacts() }; },
  async findChats(typed) {
    const token = typed || alerts()?.token || '';
    if (!tokenOk(token)) return no('bad-token');
    const updates = await bot(token, 'getUpdates', { limit: '100', timeout: '0' });
    if (updates.error) return no(updates.error);
    const found = new Map();
    for (const u of Array.isArray(updates.result) ? updates.result : []) {
      const chat = (u?.message || u?.edited_message || u?.channel_post || u?.my_chat_member)?.chat;
      if (chat && chatOk(String(chat.id))) found.set(String(chat.id), { id: String(chat.id), name: String(chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(' ') || chat.username || '').slice(0, 80) });
    }
    return { ok: true, chats: [...found.values()].slice(-10).reverse() };
  },
  async testTelegram() { const a = alerts(); const error = a ? await send(a, 'رسالة تجربة من نسخة عرض دريم هوم. التنبيهات واصلة.') : 'bad-token'; return error ? no(error) : { ok: true }; },
  status: async () => ({ ok: true, setup: false, signedIn: true }),
  load: async () => { const local = db.get('content', null); return { ok: true, version: local ? 1 : 0, content: local ? cleanContent(local) : defaultContent() }; },
  publish: async (content) => { const clean = nameIds(cleanContent(content)); return db.set('content', clean) ? { ok: true, version: 1, content: clean } : { ok: false, error: 'full' }; },
  orders: async (status, before, q) => {
    const all = kept().map((o) => ({ ...o, status: o.status || 'new', note: o.note || '' }));
    const counts = {};
    all.forEach((o) => { counts[o.status] = (counts[o.status] || 0) + 1; });
    return { ok: true, orders: all.filter((o) => (!status || o.status === status) && orderFound(o, q)), counts, more: false };
  },
  changeOrder: async (no, change) => { const all = kept(); const o = all.find((x) => x.no === no); if (o) Object.assign(o, change); return { ok: !!o && db.set('orders', all) }; },
  deleteOrder: async (no) => ({ ok: db.set('orders', kept().filter((o) => o.no !== no)) }),
  photo: (blob) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob); }),
};
export const backend = __MODE__ === 'live' ? server : browser;
