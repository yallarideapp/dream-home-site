// Order alerts for the demo copy, which has no server: this browser itself writes to the owner's
// Telegram bot, or to WhatsApp through CallMeBot. The token or key stays in this browser: it is not
// in the site's content, its backups or its files. The live site never uses this (see worker/src/telegram.js).
import { orderText } from '../../shared/orders.js';

export const tokenOk = (v) => /^\d{6,14}:[A-Za-z0-9_-]{30,64}$/.test(v);
export const chatOk = (v) => /^-?\d{4,20}$/.test(v);
export const keyOk = (v) => /^[A-Za-z0-9_-]{3,64}$/.test(v);

// Sent as a plain form, which the bot service answers to any page. Every outcome is one fixed code.
export async function bot(token, method, data = {}) {
  try {
    const answer = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', body: new URLSearchParams(data), cache: 'no-store', referrerPolicy: 'no-referrer' });
    const body = await answer.json();
    if (body?.ok) return { result: body.result };
    return { error: { 400: 'bad-chat', 401: 'bad-token', 403: 'bad-chat', 404: 'bad-token', 409: 'other-reader', 429: 'busy' }[body?.error_code] || 'unreachable' };
  } catch { return { error: 'unreachable' }; }
}
export async function send(saved, text) {
  if (saved.channel !== 'whatsapp') return (await bot(saved.token, 'sendMessage', { chat_id: saved.chat, text })).error || '';
  // A page cannot read this service's answer, so a refusal there does not show here.
  try { await fetch(`https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(`+${saved.phone}`)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(saved.key)}`, { mode: 'no-cors', cache: 'no-store', referrerPolicy: 'no-referrer' }); return ''; } catch { return 'unreachable'; }
}
export function alertOrder(saved, o) {
  if (__MODE__ !== 'demo' || !saved || saved.enabled !== true) return;
  send(saved, orderText({ no: o.no, lines: o.lines, total: o.total, delivery: o.delivery, place: o.place, link: '(طلب تجريبي من نسخة العرض)' })).catch(() => {});
}
