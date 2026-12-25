// Orders: checked and priced here from the published content, never from what the browser says.
import { priceOrder, normalMobile, GOVERNORATES, MAX_LINES, MAX_QTY } from '../../shared/pricing.js';
import { searchParts } from '../../shared/orders.js';
import { json, readJson, plain, Refuse, sameOrigin, siteUrl } from './http.js';
import { take, visitor } from './limits.js';
import { publicContent } from './store.js';
import { announceOrder } from './announce.js';
import { customerOf } from './customers.js';

const HOUR = 3600;
const DAY = 86400;
export const STATUS = ['new', 'confirmed', 'out', 'delivered', 'cancelled'];
const findOrder = (env, token) => env.DB.prepare('SELECT no, total, delivery FROM orders WHERE token = ?').bind(token).first();

export async function placeOrder(request, env, ctx) {
  sameOrigin(request);
  const body = await readJson(request, 16384);
  const token = typeof body.token === 'string' && /^[a-f0-9]{32}$/.test(body.token) ? body.token : '';
  if (!token) throw new Refuse(400, 'token');
  // The same checkout sent again returns its first order, even if a price has changed since.
  const before = await findOrder(env, token);
  if (before) return json({ ok: true, repeat: true, ...before });
  if (body.website) throw new Refuse(400, 'bad');   // a field people never see: only robots fill it

  const { content } = await publicContent(env);
  if (!content.settings.ordersOn) throw new Refuse(403, 'orders-off');
  if (body.consent !== true) throw new Refuse(400, 'consent');
  const lang = body.lang === 'en' ? 'en' : 'ar';
  const name = plain(body.name, 80).replace(/\s+/g, ' ');
  if (name.length < 2) throw new Refuse(400, 'name');
  const mobile = normalMobile(body.mobile);
  if (!mobile) throw new Refuse(400, 'mobile');
  if (!['delivery', 'pickup'].includes(body.fulfil)) throw new Refuse(400, 'bad');
  const pickup = body.fulfil === 'pickup';
  const branch = pickup ? plain(body.branch, 64) : '';
  if (pickup && !content.settings.branches.some((b) => b.id === branch)) throw new Refuse(400, 'branch');
  const gov = pickup ? '' : plain(body.gov, 20);
  if (!pickup && !GOVERNORATES.some((g) => g[0] === gov)) throw new Refuse(400, 'gov');
  const address = pickup ? '' : plain(body.address, 300);
  if (!pickup && address.length < 4) throw new Refuse(400, 'address');
  const notes = plain(body.notes, 500);

  const bag = body.lines;
  if (!Array.isArray(bag) || !bag.length || bag.length > MAX_LINES) throw new Refuse(400, 'lines');
  if (bag.some((l) => !l || typeof l.id !== 'string' || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY)) throw new Refuse(400, 'lines');
  if (bag.some((l) => l.size !== undefined && (typeof l.size !== 'string' || l.size.length > 64))) throw new Refuse(400, 'lines');
  // One line for each product and size.
  if (new Set(bag.map((l) => `${l.id}|${l.size || ''}`)).size !== bag.length) throw new Refuse(400, 'lines');
  const order = priceOrder(content, bag, body.fulfil, gov);
  if (order.dropped.length) throw new Refuse(409, 'not-available');
  if (body.total !== order.total) throw new Refuse(409, 'price-changed');

  // Generous per address, because many phones share one mobile network address.
  const who = await visitor(request, env);
  await take(env, [[`order-h:${who}`, 12, HOUR], [`order-d:${who}`, 40, DAY]]);
  // The shop's own limit counts only tries that passed the visitor's, or one visitor could use it up for everyone.
  await take(env, [['order-h:all', 400, HOUR], ['order-d:all', 3000, DAY]]);

  const customer = await customerOf(request, env);   // from the session cookie only, never from the form
  const lines = JSON.stringify(order.lines.map(({ id, size, ar, en, qty, unit, total }) => ({ id, size, ar, en, qty, unit, total })));
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE counters SET value = value + 1 WHERE name = 'order'"),
      env.DB.prepare(`INSERT INTO orders (no, token, at, lang, name, mobile, fulfil, branch, gov, address, notes, subtotal, savings, delivery, total, customer_id)
        SELECT 'DH-' || value, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT id FROM customers WHERE id = ?) FROM counters WHERE name = 'order'`)
        .bind(token, new Date().toISOString(), lang, name, mobile, body.fulfil, branch, gov, address, notes, order.subtotal, order.savings, order.delivery, order.total, customer?.id ?? null),
      env.DB.prepare(`INSERT INTO order_lines (order_seq, n, product_id, size, ar, en, qty, unit, total)
        SELECT o.seq, j.key + 1, j.value ->> 'id', j.value ->> 'size', j.value ->> 'ar', j.value ->> 'en', j.value ->> 'qty', j.value ->> 'unit', j.value ->> 'total'
        FROM orders o, json_each(?) j WHERE o.token = ?`).bind(lines, token),
    ]);
  } catch (error) {
    const first = await findOrder(env, token);   // sent twice at the same moment
    if (first) return json({ ok: true, repeat: true, ...first });
    throw error;
  }
  const saved = await findOrder(env, token);
  const place = pickup ? content.settings.branches.find((b) => b.id === branch).ar : '';
  ctx.waitUntil(announceOrder(env, { no: saved.no, lines: order.lines, total: order.total, delivery: order.delivery, place, customer: { name, mobile, notes, where: pickup ? '' : `${GOVERNORATES.find((g) => g[0] === gov)[1]}، ${address}` }, link: `${siteUrl(request, env)}/admin/#orders` }));
  return json({ ok: true, ...saved }, 201);
}

const PAGE = 50;
export async function listOrders(request, env) {
  const url = new URL(request.url);
  const status = STATUS.includes(url.searchParams.get('status')) ? url.searchParams.get('status') : '';
  const cursor = Number(url.searchParams.get('before')) || 0;
  if (!Number.isSafeInteger(cursor) || cursor < 0) throw new Refuse(400, 'cursor');
  const find = searchParts(plain(url.searchParams.get('q') || '', 60));
  const pick = `SELECT seq FROM orders WHERE (?1 = '' OR status = ?1) AND (?2 = 0 OR seq < ?2)
    AND (?3 = '' OR instr(no, ?3) > 0 OR instr(lower(name), ?4) > 0 OR (?5 <> '' AND instr(mobile, ?5) > 0)) ORDER BY seq DESC LIMIT ${PAGE + 1}`;
  const asked = [status, cursor, find.no, find.name, find.mobile];
  // Orders, their lines and the counts are read together, so a new order cannot fall between them.
  const [orders, lines, counts] = await env.DB.batch([
    env.DB.prepare(`SELECT seq, no, at, status, lang, name, mobile, fulfil, branch, gov, address, notes, subtotal, savings, delivery, total, admin_note AS note FROM orders WHERE seq IN (${pick}) ORDER BY seq DESC`).bind(...asked),
    env.DB.prepare(`SELECT l.order_seq, l.product_id AS id, l.size, l.ar, l.en, l.qty, l.unit, l.total FROM order_lines l JOIN (${pick}) p ON p.seq = l.order_seq ORDER BY l.order_seq, l.n`).bind(...asked),
    env.DB.prepare('SELECT status, count(*) AS n FROM orders GROUP BY status'),
  ]);
  const byOrder = new Map();
  for (const { order_seq: seq, ...line } of lines.results) { if (!byOrder.has(seq)) byOrder.set(seq, []); byOrder.get(seq).push(line); }
  const list = orders.results.slice(0, PAGE).map((o) => ({ ...o, lines: byOrder.get(o.seq) || [] }));
  return json({ ok: true, orders: list, more: orders.results.length > PAGE, counts: Object.fromEntries(counts.results.map((c) => [c.status, c.n])) });
}

export async function changeOrder(request, env, no) {
  if (!/^DH-\d{4,12}$/.test(no)) throw new Refuse(404, 'not-found');
  if (request.method === 'DELETE') {
    const [, gone] = await env.DB.batch([
      env.DB.prepare('DELETE FROM order_lines WHERE order_seq = (SELECT seq FROM orders WHERE no = ?)').bind(no),
      env.DB.prepare('DELETE FROM orders WHERE no = ? RETURNING no').bind(no),
    ]);
    if (!gone.results.length) throw new Refuse(404, 'not-found');
    return json({ ok: true });
  }
  const body = await readJson(request, 4096);
  const status = body.status === undefined ? null : body.status;
  if (status !== null && !STATUS.includes(status)) throw new Refuse(400, 'status');
  const note = body.note === undefined ? null : plain(body.note, 300);
  if (status === null && note === null) throw new Refuse(400, 'nothing');
  const done = await env.DB.prepare('UPDATE orders SET status = coalesce(?, status), admin_note = coalesce(?, admin_note) WHERE no = ? RETURNING status, admin_note AS note').bind(status, note, no).first();
  if (!done) throw new Refuse(404, 'not-found');
  return json({ ok: true, ...done });
}
