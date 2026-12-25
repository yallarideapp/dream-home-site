// Tells the owner about a new order: alerts on the devices that turned them on, the shop's Telegram
// bot, and email. Each runs after the order is saved and none waits for another. A slow or failed
// alert never touches the order: the admin panel is the full list.
import { money } from '../../shared/pricing.js';
import { mailOf, sendOrderNotice } from './mail.js';
import { limit } from './kit.js';
import { pushAll } from './push.js';
import { alertOrder } from './telegram.js';

// The email holds the whole order, with the customer's details: it goes to the owner's own inbox. The phone alert and
// Telegram never do.
const emailFacts = ({ customer, place, lines, delivery, total }, open) => [
  ['الاسم', customer.name], ['الموبايل', customer.mobile], place ? ['الاستلام', place] : ['التوصيل', customer.where], ['ملاحظات', customer.notes],
  ['المنتجات', `\n${lines.map((l) => `${l.qty} × ${l.ar} — ${money(l.total, 'ar')}`).join('\n')}`],
  ['رسوم التوصيل', place ? '' : open ? 'لم تُحدَّد بعد' : money(delivery, 'ar')], ['المجموع', `${money(total, 'ar')}${open ? ' (بدون رسوم التوصيل)' : ''}`],
];
export async function announceOrder(env, order) {
  const pieces = order.lines.reduce((n, l) => n + l.qty, 0);
  const site = new URL(order.link).origin;
  const open = !order.place && order.delivery === null; // the fee is not in the total yet
  await Promise.allSettled([
    (async () => {
      const fresh = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'new'").first('n');
      // Nothing here names the customer: an alert can light up a locked screen on a counter.
      await pushAll(env, (lang) => {
        const how = lang === 'en' ? (order.place ? 'Pickup' : `Delivery${open ? ' (fee not set yet)' : ''}`) : order.place ? 'استلام من المتجر' : `توصيل${open ? ' (رسومه لم تُحدَّد بعد)' : ''}`;
        return { title: lang === 'en' ? `New order ${order.no}` : `طلب جديد ${order.no}`, body: `${lang === 'en' ? `${pieces} ${pieces === 1 ? 'piece' : 'pieces'}` : `عدد القطع: ${pieces}`} · ${money(order.total, lang)} · ${how}`, tag: order.no, no: order.no, fresh };
      }, site);
    })(),
    alertOrder(env, order),
    (async () => { const mail = await mailOf(env); if (!mail.ready || !mail.orders || !mail.owner) return; await limit(env, 'mail:orders', 50, 86400); await sendOrderNotice(env, mail, { no: order.no, link: order.link, facts: emailFacts(order, open) }); })(),
  ]);
}
