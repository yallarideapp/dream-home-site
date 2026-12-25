// What the storefront keeps in the browser, and where its content and orders go.
// The live site talks to its server (/api/…). The demo copy keeps everything in this browser.
import { defaultContent, cleanContent, isSiteFile } from '../../shared/content.js';
import { alertOrder } from './demo-alerts.js';

const NS = 'dreamhome:';
export const db = {
  get(key, fallback) { try { const v = localStorage.getItem(NS + key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(NS + key, JSON.stringify(value)); return true; } catch { return false; } },
  del(key) { try { localStorage.removeItem(NS + key); } catch { /* nothing to remove */ } },
};
export const ownKey = (key) => (key && key.startsWith(NS) ? key.slice(NS.length) : '');

async function ask(url, options = {}, wait = 9000) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), wait);
  try {
    const answer = await fetch(url, { ...options, signal: stop.signal });
    let data = null;
    try { data = await answer.json(); } catch { /* not JSON: handled by the caller */ }
    return { status: answer.status, ok: answer.ok, data };
  } catch { return { status: 0, ok: false, data: null }; } finally { clearTimeout(timer); }
}

// Resolves to the content, or to null when the live shop could not be reached. The live site never
// falls back to the catalogue it was built with: those prices may be old.
export async function loadContent() {
  if (__MODE__ === 'demo') {
    const local = db.get('content', null);
    return local ? cleanContent(local) : defaultContent();
  }
  for (const wait of [6000, 9000]) {
    const answer = await ask('/api/content', { cache: 'no-cache' }, wait);
    if (answer.ok && isSiteFile(answer.data?.content)) return cleanContent(answer.data.content);
  }
  return null;
}

const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
export const newToken = () => [...randomBytes(16)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Sends the order. Resolves to { ok, no } or { ok: false, error }.
// place: the branch's Arabic name when the order is picked up, for the demo's alert.
export async function sendOrder(order, token, place = '') {
  if (__MODE__ === 'demo') {
    const no = `DEMO-${[...randomBytes(5)].map((b) => CODE[b % CODE.length]).join('')}`;
    alertOrder(db.get('alerts', null), { ...order, no, place });
    return { ok: true, no };
  }
  const body = { token, lang: order.lang, name: order.name, mobile: order.mobile, fulfil: order.fulfil, branch: order.branch, gov: order.gov, address: order.address, notes: order.notes, consent: true, website: order.website || '', lines: order.lines.map(({ id, size, qty }) => ({ id, size, qty })), total: order.total };
  const answer = await ask('/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 15000);
  if (answer.ok && answer.data?.ok) return { ok: true, no: answer.data.no, total: answer.data.total, delivery: answer.data.delivery };
  return { ok: false, error: answer.data?.error || 'network' };
}
