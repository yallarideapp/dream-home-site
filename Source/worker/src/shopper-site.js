// What the shopper accounts need from this shop: the cookie's name, the rules for emails and passwords, one form for
// mobile numbers, and how a shopper's own orders read.
import '../../shared/shopper-rules.js';
import { normalMobile } from '../../shared/pricing.js';
import { mine } from '../../shared/history.js';

export { normalMobile as mobileOf };
export const RULES = globalThis.ShopperRules;
export const COOKIE = 'dreamhome_customer';
const PAGE = 50;
// Orders and their lines are read together. Never the mobile number or the address: they are not needed to know an order again.
export async function history(env, id, before) {
  const pick = `SELECT seq FROM orders WHERE customer_id = ?1 AND seq < ?2 ORDER BY seq DESC LIMIT ${PAGE + 1}`;
  const [heads, lines] = await env.DB.batch([
    env.DB.prepare(`SELECT seq, no, at, status, total FROM orders WHERE seq IN (${pick}) ORDER BY seq DESC`).bind(id, before),
    env.DB.prepare(`SELECT l.order_seq, l.ar, l.en, l.qty, l.total FROM order_lines l JOIN (${pick}) p ON p.seq = l.order_seq ORDER BY l.order_seq, l.n`).bind(id, before),
  ]);
  const of = Map.groupBy(lines.results, (l) => l.order_seq);
  return { orders: heads.results.slice(0, PAGE).map(({ seq, total, ...o }) => ({ ...o, ...mine({ total, lines: of.get(seq) || [] }) })), next: heads.results.length > PAGE ? heads.results[PAGE - 1].seq : null };
}
