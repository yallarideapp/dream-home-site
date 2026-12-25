// Rules about saved orders that the server and the demo copy share: searching, and the alert text.
import { jd, latinDigits } from './pricing.js';

// What the owner typed in the search box: an order number, a name, or a mobile in any form.
export function searchParts(value) {
  const text = latinDigits(value).replace(/\s+/g, ' ').trim().slice(0, 60);
  let mobile = /^[\d\s+().-]+$/.test(text) ? text.replace(/\D/g, '') : '';
  if (/^(00)?962\d/.test(mobile)) mobile = `0${mobile.replace(/^(00)?962/, '')}`;
  return { no: text.toUpperCase(), name: text.toLowerCase(), mobile };
}
export function orderFound(o, value) {
  const { no, name, mobile } = searchParts(value);
  return !no || String(o.no).includes(no) || String(o.name).toLowerCase().includes(name) || (mobile !== '' && String(o.mobile).includes(mobile));
}

// The message says what was ordered, not who ordered it: names, numbers and addresses stay in the admin.
export function orderText({ no, lines, total, delivery, place, link }) {
  const top = `طلب جديد ${no}\n`;
  const end = `\nالمجموع: ${jd(total)} د.أ${delivery === null ? ' (المنتجات فقط، رسوم التوصيل يؤكدها المتجر)' : ''}\n${place ? `استلام من: ${place}` : 'توصيل'}\n${link}`;
  let room = 3800 - top.length - end.length;
  const rows = [];
  for (const [i, l] of lines.entries()) {
    // A long name is cut before its size, which the shop needs to pack the order.
    const size = l.sizeAr ? ` (${l.sizeAr})` : '';
    const title = l.ar.slice(0, l.ar.length - size.length);
    const line = `${l.qty} × ${title.length > 90 ? `${title.slice(0, 89)}…` : title}${size}\n`;
    if (line.length > room - 30) { rows.push(`و${lines.length - i} منتجات أخرى\n`); break; }
    rows.push(line); room -= line.length;
  }
  return top + rows.join('') + end;
}
