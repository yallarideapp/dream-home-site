// Runs the real Worker on this machine with a throwaway database and checks it the way a careful
// attacker and a busy evening would. Nothing here touches a Cloudflare account.
//   npm run test:server      (builds first; needs ports 8788 and 8799 free)
//   KEEP_STATE=1 leaves the temporary database behind, to look into it.
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { spawn, execFile, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, existsSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { defaultContent, cleanContent } from '../shared/content.js';
import { shopperTests } from './shoppers.mjs';
import { attackTests } from './attacks.mjs';
import { priceOrder, canBuy, sized, unitPrice } from '../shared/pricing.js';

const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const name of ['.dev.vars', '.env']) if (existsSync(path.join(source, name))) throw new Error(`Remove ${name} first: these checks must never meet real keys.`);
const BASE = 'http://localhost:8788';
const CODE = 'test-setup-code-0001';
const BOT = '123456789:TESTtokenTESTtokenTESTtokenTESTtoken';
const state = mkdtempSync(path.join(tmpdir(), 'dream-home-'));
// A still copy of the built site: a folder that syncs or rebuilds would restart the server midway.
cpSync(path.join(source, 'dist'), path.join(state, 'dist'), { recursive: true });
const wrangler = path.join(source, 'node_modules/.bin/wrangler');
const quiet = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' };

// ---- a stand-in for Telegram ----
const telegram = { mode: 'ok', sent: [], calls: [] };
const reach = { push: [], mail: [], says: 201, hung: 0 }; // what the alert service and Resend received
const fake = createServer((req, res) => {
  if (/^\/(push|emails|domains)/.test(req.url)) {
    const parts = []; req.on('data', (d) => parts.push(d)); req.on('end', () => {
      const raw = Buffer.concat(parts); const say = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
      if (reach.says === 'hang') { reach.hung += 1; return; }
      if (req.url.startsWith('/push')) { if (reach.says === 201) reach.push.push({ headers: req.headers, raw }); res.writeHead(reach.says); res.end(); return; }
      if (req.url === '/domains') { if (String(req.headers.authorization).startsWith('Bearer re_full')) say(200, { data: [{ name: 'shop.example', status: 'verified' }] }); else say(400, { name: 'validation_error', message: 'provider words' }); return; }
      reach.mail.push(JSON.parse(raw)); say(200, { id: 'x' });
    });
    return;
  }
  let body = '';
  req.on('data', (d) => { body += d; });
  req.on('end', () => {
    const [, token, method] = req.url.match(/^\/bot([^/]+)\/(\w+)$/) || [];
    telegram.calls.push(method);
    const reply = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
    if (telegram.mode === 'hang') return;
    if (telegram.mode === 'down') { reply(500, { ok: false, description: `secret ${token}` }); return; }
    if (telegram.mode === 'redirect') { res.writeHead(302, { Location: 'https://example.com/' }); res.end(); return; }
    if (token !== BOT) { reply(401, { ok: false }); return; }
    if (method === 'getMe') reply(200, { ok: true, result: { is_bot: true, username: 'dream_test_bot' } });
    else if (method === 'getChat') { if (JSON.parse(body).chat_id === '55501') reply(200, { ok: true, result: { id: 55501 } }); else reply(400, { ok: false }); } else if (method === 'getUpdates') reply(200, { ok: true, result: [{ message: { chat: { id: 55501, type: 'private', first_name: '<b>Owner</b>' } } }] });
    else { telegram.sent.push(JSON.parse(body)); reply(200, { ok: true, result: {} }); }
  });
});

let passed = 0;
const failures = [];
async function test(name, run) { try { await run(); passed += 1; console.log(`  ok  ${name}`); } catch (error) { failures.push(name); console.log(`FAIL  ${name}\n      ${String(error.message).split('\n').slice(0, 3).join('\n      ')}`); } }
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

let cookie = '';
async function call(method, url, { body, type = 'application/json', origin = BASE, jar = cookie, headers = {}, raw = false } = {}) {
  const h = { ...headers };
  if (origin) h.Origin = origin;
  if (jar) h.Cookie = jar;
  if (body !== undefined && type) h['Content-Type'] = type;
  const answer = await fetch(BASE + url, { method, headers: h, body: body === undefined ? undefined : raw ? body : JSON.stringify(body), redirect: 'manual' });
  const text = await answer.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* a page */ }
  return { status: answer.status, headers: answer.headers, text, data, set: answer.headers.get('set-cookie') || '' };
}
// Reads the database beside the running server. Not the "Sync" kind: while that one holds this process,
// the server closes its idle connections after 5 seconds and the next request dies as "fetch failed".
const sql = async (command) => JSON.parse((await promisify(execFile)(wrangler, ['d1', 'execute', 'DB', '--local', '--persist-to', state, '--json', '--command', command], { cwd: source, env: quiet, encoding: 'utf8' })).stdout)[0].results;

const shipped = cleanContent(defaultContent());
const single = (p) => canBuy(p) && !sized(p);
const sale = shipped.products.filter(single);
let live = shipped;
const token = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
function checkout(lines, change = {}) {
  const body = { token: token(), lang: 'ar', name: 'زبون تجربة', mobile: '0790000000', fulfil: 'delivery', branch: '', gov: 'zarqa', address: 'شارع 36، بناية 4', notes: '', consent: true, website: '', lines, ...change };
  if (body.total === undefined) body.total = priceOrder(live, lines, body.fulfil, body.gov).total;
  return body;
}
const order = (body, options) => call('POST', '/api/order', { body, jar: '', ...options });
const refused = (r, status, error) => { assert.equal(r.status, status, r.text.slice(0, 200)); assert.equal(r.data?.error, error); };

async function publish(change, version) {
  const now = await call('GET', '/api/admin/content');
  const content = now.data.content; change(content);
  const r = await call('POST', '/api/admin/content', { body: { version: version ?? now.data.version, content } });
  if (r.status === 200) live = r.data.content;
  return r;
}

execFileSync(wrangler, ['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', state], { cwd: source, env: quiet, stdio: 'ignore' });
await new Promise((r) => { fake.listen(8799, '127.0.0.1', r); });
const server = spawn(wrangler, ['dev', '--port', '8788', '--persist-to', state, '--assets', path.join(state, 'dist'), '--var', `SETUP_CODE:${CODE}`, '--var', 'TELEGRAM_API:http://127.0.0.1:8799', '--var', 'PUSH_URL:http://127.0.0.1:8799', '--var', 'RESEND_URL:http://127.0.0.1:8799', '--var', 'SITE_URL:http://127.0.0.1:8788'], { cwd: source, env: quiet, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
server.stdout.on('data', (d) => { log += d; }); server.stderr.on('data', (d) => { log += d; });

try {
  for (let i = 0; ; i += 1) { try { if ((await fetch(`${BASE}/robots.txt`)).ok) break; } catch { /* starting */ } if (i > 60) throw new Error(`The local server did not start:\n${log.slice(-1500)}`); await wait(500); }

  console.log('\nBefore the first publish');
  await test('shoppers get the content the site was built with', async () => {
    const r = await call('GET', '/api/content', { jar: '' });
    assert.equal(r.status, 200); assert.equal(r.data.version, 0); assert.equal(r.data.content.products.length, shipped.products.length);
    assert.equal((await call('GET', '/api/content', { headers: { 'If-None-Match': r.headers.get('etag') } })).status, 304);
  });

  console.log('\nThe admin sign-in');
  await test('without a session every admin call is refused', async () => {
    for (const [m, u] of [['GET', '/content'], ['POST', '/content'], ['POST', '/photo'], ['GET', '/orders'], ['PATCH', '/orders/DH-1001'], ['DELETE', '/orders/DH-1001'], ['POST', '/password'], ['GET', '/telegram'], ['POST', '/telegram'], ['DELETE', '/telegram'], ['POST', '/telegram/test'], ['POST', '/telegram/chats']]) refused(await call(m, `/api/admin${u}`, { body: m === 'GET' ? undefined : {} }), 401, 'signed-out');
    refused(await call('GET', '/api/admin/content', { jar: `dreamhome_admin=${'a'.repeat(64)}` }), 401, 'signed-out');
  });
  await test('setup needs the code, a long password and this site', async () => {
    assert.deepEqual([(await call('GET', '/api/admin/status')).data.setup, (await call('GET', '/api/admin/status')).data.configured], [true, true]);
    refused(await call('POST', '/api/admin/setup', { body: { code: CODE, password: 'long enough password' }, origin: 'https://evil.example' }), 403, 'origin');
    refused(await call('POST', '/api/admin/setup', { body: { code: 'wrong', password: 'long enough password' } }), 403, 'bad-code');
    refused(await call('POST', '/api/admin/setup', { body: { code: CODE, password: 'short9999' } }), 400, 'password-short');
    refused(await call('POST', '/api/admin/setup', { body: 'x=1', raw: true, type: 'text/plain' }), 415, 'type');
  });
  await test('two setups at once make one admin', async () => {
    const both = await Promise.all([1, 2].map((n) => call('POST', '/api/admin/setup', { body: { code: CODE, password: `first password ${n}` } })));
    assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
    const won = both.findIndex((r) => r.status === 201);
    const set = both[won].set;
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/admin', 'Max-Age=43200']) assert.ok(set.includes(part), part);
    cookie = set.split(';')[0];
    refused(await call('POST', '/api/admin/password', { body: { current: 'not it at all', next: 'dream zaytoon 41' } }), 403, 'bad-password');
    const old = cookie;
    const changed = await call('POST', '/api/admin/password', { body: { current: `first password ${won + 1}`, next: 'dream zaytoon 41' } });
    assert.equal(changed.status, 200); cookie = changed.set.split(';')[0];
    refused(await call('GET', '/api/admin/content', { jar: old }), 401, 'signed-out');
    assert.equal((await call('GET', '/api/admin/content')).status, 200);
    refused(await call('POST', '/api/admin/setup', { body: { code: CODE, password: 'another password' } }), 409, 'already-setup');
  });
  await test('the database holds no password, session token or address in the clear', async () => {
    const all = JSON.stringify([await sql('SELECT * FROM admin'), await sql('SELECT * FROM sessions'), await sql('SELECT * FROM attempts')]);
    for (const word of ['dream zaytoon 41', cookie.split('=')[1], '127.0.0.1', '::1']) assert.ok(!all.includes(word), word);
  });

  console.log('\nPublishing');
  await test('two publishes at once: one wins, the other is told', async () => {
    const now = (await call('GET', '/api/admin/content')).data;
    const both = await Promise.all([1, 2].map(() => call('POST', '/api/admin/content', { body: { version: now.version, content: now.content } })));
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
    const again = (await call('GET', '/api/admin/content')).data;
    const next = await Promise.all([1, 2, 3].map(() => call('POST', '/api/admin/content', { body: { version: again.version, content: again.content } })));
    assert.deepEqual(next.map((r) => r.status).sort(), [200, 409, 409]);
    refused(await call('POST', '/api/admin/content', { body: { version: 0, content: now.content } }), 409, 'conflict');
  });
  await test('a new price reaches shoppers, a hidden product does not', async () => {
    const r = await publish((c) => { c.products.find((p) => p.id === sale[1].id).price += 1000; c.products.find((p) => p.id === sale[2].id).hidden = true; });
    assert.equal(r.status, 200);
    const seen = await call('GET', '/api/content', { jar: '' });
    assert.equal(seen.data.content.products.find((p) => p.id === sale[1].id).price, sale[1].price + 1000);
    assert.ok(!seen.text.includes(`"${sale[2].id}"`));
  });
  await test('junk, photos inside the content and a foreign page are refused', async () => {
    const { data } = await call('GET', '/api/admin/content');
    refused(await call('POST', '/api/admin/content', { body: { version: data.version, content: { v: 1 } } }), 400, 'not-a-site-file');
    refused(await call('POST', '/api/admin/content', { body: { version: 'x', content: data.content } }), 400, 'version');
    const inline = structuredClone(data.content); inline.products[0].img = 'data:image/webp;base64,AAAA';
    refused(await call('POST', '/api/admin/content', { body: { version: data.version, content: inline } }), 400, 'photo-inline');
    refused(await call('POST', '/api/admin/content', { body: { version: data.version, content: data.content }, origin: 'https://evil.example' }), 403, 'origin');
    refused(await call('POST', '/api/admin/content', { body: { version: data.version, content: data.content }, origin: '' }), 403, 'origin');
  });
  await test('a new product gets its address once, and keeps it after a rename', async () => {
    const add = await publish((c) => { c.products.unshift({ id: 'item-94', cat: c.categories[0].id, ar: 'إبريق', en: 'Glass Jug & Lid 1.5L', price: 5000, offer: null, img: '', post: '', date: '' }); });
    assert.ok(add.data.content.products.some((p) => p.id === 'glass-jug-lid-1-5l'));
    const renamed = await publish((c) => { c.products.find((p) => p.id === 'glass-jug-lid-1-5l').en = 'Another name'; });
    assert.ok(renamed.data.content.products.some((p) => p.id === 'glass-jug-lid-1-5l' && p.en === 'Another name'));
  });

  console.log('\nPhotos');
  const webp = new Uint8Array(400); webp.set([0x52, 0x49, 0x46, 0x46, 0x88, 1, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  await test('a photo is checked, kept, served and survives a publish', async () => {
    const up = await call('POST', '/api/admin/photo', { body: webp, raw: true, type: 'image/webp' });
    assert.equal(up.status, 201); assert.match(up.data.img, /^api\/photo\/[a-f0-9]{32}$/);
    const seen = await fetch(`${BASE}/${up.data.img}`);
    assert.equal(seen.headers.get('content-type'), 'image/webp'); assert.equal(seen.headers.get('x-content-type-options'), 'nosniff'); assert.equal((await seen.arrayBuffer()).byteLength, 400);
    const r = await publish((c) => { c.products[0].img = up.data.img; });
    assert.equal(r.data.content.products[0].img, up.data.img);
  });
  await test('a script named as a photo, a wrong type and a huge file are refused', async () => {
    refused(await call('POST', '/api/admin/photo', { body: '<script>alert(1)</script>'.padEnd(64), raw: true, type: 'image/webp' }), 415, 'type');
    refused(await call('POST', '/api/admin/photo', { body: webp, raw: true, type: 'image/png' }), 415, 'type');
    refused(await call('POST', '/api/admin/photo', { body: webp, raw: true, type: 'image/svg+xml' }), 415, 'type');
    refused(await call('POST', '/api/admin/photo', { body: new Uint8Array(1100000), raw: true, type: 'image/webp' }), 413, 'too-big');
    assert.equal((await call('GET', `/api/photo/${'0'.repeat(32)}`)).status, 404);
  });

  console.log('\nTelegram (a stand-in on this machine)');
  await test('the token never comes back, wrong ones are refused, and the owner picks the chat', async () => {
    refused(await call('POST', '/api/admin/telegram', { body: { revision: '', token: 'nonsense', chat: '55501', enabled: true } }), 400, 'bad-token');
    refused(await call('POST', '/api/admin/telegram', { body: { revision: '', token: BOT.replace('TEST', 'NOPE'), chat: '55501', enabled: true } }), 502, 'bad-token');
    refused(await call('POST', '/api/admin/telegram', { body: { revision: '', token: BOT, chat: '99999', enabled: true } }), 502, 'bad-chat');
    assert.deepEqual((await call('POST', '/api/admin/telegram/chats', { body: { token: BOT } })).data.chats, [{ id: '55501', type: 'private', name: '<b>Owner</b>' }]);
    const saved = await call('POST', '/api/admin/telegram', { body: { revision: '', token: BOT, chat: '55501', enabled: true } });
    assert.equal(saved.status, 200); assert.equal(saved.data.telegram.bot, 'dream_test_bot');
    refused(await call('POST', '/api/admin/telegram', { body: { revision: '', chat: '55501', enabled: true } }), 409, 'conflict');
    assert.equal((await call('POST', '/api/admin/telegram/test', { body: {} })).status, 200);
    for (const text of [saved.text, (await call('GET', '/api/admin/telegram')).text, (await call('GET', '/api/content')).text, (await call('GET', '/api/admin/content')).text]) assert.ok(!text.includes(BOT) && !text.includes('TESTtoken'));
  });

  console.log('\nOrders');
  await test('an order is saved, priced here, and tells the owner without naming the customer', async () => {
    telegram.sent.length = 0;
    const lines = [{ id: sale[0].id, qty: 2 }, { id: sale[1].id, qty: 1 }];
    const r = await order(checkout(lines));
    assert.equal(r.status, 201, r.text); assert.equal(r.data.no, 'DH-1001'); assert.equal(r.data.delivery, null);
    assert.equal(r.data.total, unitPrice(live.products.find((p) => p.id === sale[0].id)) * 2 + unitPrice(live.products.find((p) => p.id === sale[1].id)));
    await wait(600);
    assert.equal(telegram.sent.length, 1); assert.ok(telegram.sent[0].text.includes('DH-1001'));
    for (const word of ['زبون', '0790000000', 'شارع 36']) assert.ok(!telegram.sent[0].text.includes(word), word);
  });
  await test('one checkout sent six times at once is one order and one alert', async () => {
    telegram.sent.length = 0;
    const body = checkout([{ id: sale[0].id, qty: 1 }]);
    const all = await Promise.all(Array.from({ length: 6 }, () => order(body)));
    assert.equal(new Set(all.map((r) => r.data.no)).size, 1, all.map((r) => r.text).join());
    assert.equal((await sql(`SELECT count(*) AS n FROM orders WHERE token = '${body.token}'`))[0].n, 1);
    await wait(600); assert.equal(telegram.sent.length, 1);
    await publish((c) => { c.products.find((p) => p.id === sale[0].id).price += 500; });
    const later = await order(body);
    assert.equal(later.status, 200); assert.equal(later.data.no, all[0].data.no);
  });
  const clear = () => sql('DELETE FROM attempts');
  await test('twelve customers at once get twelve numbers', async () => {
    await clear();
    const all = await Promise.all(Array.from({ length: 12 }, () => order(checkout([{ id: sale[0].id, qty: 1 }]))));
    assert.deepEqual(all.map((r) => r.status), Array(12).fill(201)); assert.equal(new Set(all.map((r) => r.data.no)).size, 12);
  });
  await test('the thirteenth order in an hour from one address waits', async () => { refused(await order(checkout([{ id: sale[0].id, qty: 1 }])), 429, 'locked'); await clear(); });
  await test('thirty products fit in one order', async () => {
    const lines = live.products.filter(single).slice(0, 30).map((p) => ({ id: p.id, qty: 1 }));
    const r = await order(checkout(lines)); assert.equal(r.status, 201, r.text);
    const saved = (await call('GET', '/api/admin/orders')).data.orders[0];
    assert.equal(saved.lines.length, 30); assert.deepEqual(saved.lines.map((l) => l.id), lines.map((l) => l.id)); assert.equal(saved.lines.reduce((n, l) => n + l.total, 0), saved.total);
  });
  await test('changed prices, tricks with quantities and products that cannot be bought are refused', async () => {
    const one = [{ id: sale[0].id, qty: 1 }];
    refused(await order(checkout(one, { total: 1 })), 409, 'price-changed');
    refused(await order(checkout([{ id: sale[2].id, qty: 1 }], { total: 0 })), 409, 'not-available');
    refused(await order(checkout([...one, { id: shipped.products.find((p) => p.price === null).id, qty: 1 }])), 409, 'not-available');
    refused(await order(checkout([{ id: 'no-such-thing', qty: 1 }], { total: 0 })), 409, 'not-available');
    for (const qty of [0, -1, 1.5, 21, '2', null]) refused(await order(checkout([{ id: sale[0].id, qty }], { total: 1 })), 400, 'lines');
    refused(await order(checkout([...one, ...one])), 400, 'lines');
    refused(await order(checkout(Array.from({ length: 31 }, (_, i) => ({ id: `x-${i}`, qty: 1 })), { total: 0 })), 400, 'lines');
    refused(await order(checkout([], { total: 0 })), 400, 'lines');
    await publish((c) => { c.products.find((p) => p.id === sale[3].id).soldOut = true; });
    refused(await order(checkout([{ id: sale[3].id, qty: 1 }], { total: unitPrice(sale[3]) })), 409, 'not-available');
  });
  await test('each size has its own price, line and quantity, and a size that is gone is refused', async () => {
    const pot = live.products.find((p) => sized(p) && p.sizes.length > 2 && canBuy(p));
    const [a, b, c] = pot.sizes;
    await clear(); await publish((x) => { const p = x.products.find((y) => y.id === pot.id); p.sizes[1].stock = 2; p.sizes[2].stock = 0; });
    const r = await order(checkout([{ id: pot.id, size: a.id, qty: 1 }, { id: pot.id, size: b.id, qty: 2 }]));
    assert.equal(r.status, 201, r.text); assert.equal(r.data.total, unitPrice(a) + unitPrice(b) * 2);
    const saved = (await call('GET', '/api/admin/orders')).data.orders[0];
    assert.deepEqual(saved.lines.map((l) => [l.size, l.ar, l.unit]), [[a.id, `${pot.ar} (${a.ar})`, unitPrice(a)], [b.id, `${pot.ar} (${b.ar})`, unitPrice(b)]]);
    refused(await order(checkout([{ id: pot.id, size: b.id, qty: 3 }], { total: unitPrice(b) * 3 })), 409, 'price-changed');
    refused(await order(checkout([{ id: pot.id, size: c.id, qty: 1 }], { total: unitPrice(c) })), 409, 'not-available');
    refused(await order(checkout([{ id: pot.id, qty: 1 }], { total: unitPrice(a) })), 409, 'not-available');
    refused(await order(checkout([{ id: pot.id, size: a.id, qty: 1 }, { id: pot.id, size: a.id, qty: 1 }])), 400, 'lines');
    refused(await order(checkout([{ id: pot.id, size: 7, qty: 1 }], { total: 0 })), 400, 'lines');
    const seen = JSON.parse((await call('GET', `/p/${pot.id}`)).text.match(/ld\+json">(.*?)<\/script>/)[1]).offers;
    assert.equal(seen['@type'], 'AggregateOffer'); assert.equal(seen.offerCount, pot.sizes.length); assert.equal(Number(seen.lowPrice) * 1000, Math.min(...pot.sizes.map(unitPrice)));
    assert.equal(seen.offers[2].availability, 'https://schema.org/OutOfStock');
    await clear();
  });
  await test('details are checked: consent, name, mobile, place, robots', async () => {
    const one = [{ id: sale[0].id, qty: 1 }];
    for (const [change, error] of [[{ consent: false }, 'consent'], [{ name: 'x' }, 'name'], [{ mobile: '064000000' }, 'mobile'], [{ gov: 'paris' }, 'gov'], [{ address: '' }, 'address'], [{ fulfil: 'pickup', branch: 'nowhere' }, 'branch'], [{ fulfil: 'drone' }, 'bad'], [{ website: 'http://spam' }, 'bad'], [{ token: 'x' }, 'token']]) refused(await order(checkout(one, change)), 400, error);
    refused(await order(checkout(one), { origin: 'https://evil.example' }), 403, 'origin');
    refused(await order(checkout(one), { type: 'text/plain' }), 415, 'type');
    refused(await order(checkout(one, { notes: 'x'.repeat(20000) })), 413, 'too-big');
    refused(await call('POST', '/api/order', { body: '[1]', raw: true }), 400, 'json');
  });
  await test('pickup is free of delivery, and a set fee is added', async () => {
    const one = [{ id: sale[0].id, qty: 1 }];
    const pick = await order(checkout(one, { fulfil: 'pickup', branch: 'zarqa', gov: '', address: '' }));
    assert.equal(pick.status, 201, pick.text); assert.equal(pick.data.delivery, 0);
    await publish((c) => { c.settings.delivery = { amman: 2000, other: 3000 }; });
    const far = await order(checkout(one)); assert.equal(far.data.delivery, 3000);
    refused(await order(checkout(one, { total: far.data.total - 3000 })), 409, 'price-changed');
    await publish((c) => { c.settings.delivery = { amman: null, other: null }; c.settings.ordersOn = false; });
    refused(await order(checkout(one)), 403, 'orders-off');
    await publish((c) => { c.settings.ordersOn = true; }); await clear();
  });
  await test('an order stands while Telegram is down, slow or sends us elsewhere', async () => {
    for (const mode of ['down', 'redirect', 'hang']) {
      telegram.mode = mode;
      const began = Date.now();
      const r = await order(checkout([{ id: sale[0].id, qty: 1 }]));
      assert.equal(r.status, 201); assert.ok(Date.now() - began < 3000, `${mode}: the shopper waited`);
      if (mode !== 'hang') { await wait(500); assert.equal((await call('GET', '/api/admin/telegram')).data.telegram.failure, 'unreachable'); }
    }
    const off = (await call('GET', '/api/admin/telegram')).data.telegram;
    const stopped = await call('POST', '/api/admin/telegram', { body: { revision: off.revision, chat: off.chat, enabled: false } });
    assert.equal(stopped.status, 200, 'turning alerts off works while the service is down'); telegram.mode = 'ok';
    const count = telegram.sent.length; await order(checkout([{ id: sale[0].id, qty: 1 }])); await wait(400); assert.equal(telegram.sent.length, count);
    assert.equal((await call('DELETE', '/api/admin/telegram', { body: { revision: stopped.data.telegram.revision } })).data.telegram.configured, false);
  });
  await test('the owner sees, moves, notes and deletes orders', async () => {
    const list = (await call('GET', '/api/admin/orders')).data;
    const no = list.orders[0].no; const n = list.orders[0].lines.length;
    assert.ok(n > 0);
    assert.equal((await call('PATCH', `/api/admin/orders/${no}`, { body: { status: 'confirmed' } })).data.status, 'confirmed');
    assert.equal((await call('PATCH', `/api/admin/orders/${no}`, { body: { note: 'اتصل بعد العصر' } })).data.status, 'confirmed');
    refused(await call('PATCH', `/api/admin/orders/${no}`, { body: { status: 'paid' } }), 400, 'status');
    assert.deepEqual((await call('GET', '/api/admin/orders?status=confirmed')).data.orders.map((o) => o.no), [no]);
    const find = async (q, more = '') => (await call('GET', `/api/admin/orders?q=${encodeURIComponent(q)}${more}`)).data.orders.map((o) => o.no);
    assert.deepEqual(await find(no), [no]); assert.deepEqual(await find(no.slice(3)), [no]); assert.ok((await find('+962 79 000')).length > 5); assert.ok((await find('زبون')).length > 5);
    assert.deepEqual(await find('زبون', '&status=confirmed'), [no]);
    for (const nobody of ['0799999999', "' OR 1=1 --", '%', '_', 'x'.repeat(5000)]) assert.deepEqual(await find(nobody), [], nobody.slice(0, 20));
    assert.equal((await call('DELETE', `/api/admin/orders/${no}`)).status, 200);
    refused(await call('DELETE', `/api/admin/orders/${no}`), 404, 'not-found');
    assert.equal((await sql('SELECT count(*) AS n FROM order_lines WHERE order_seq NOT IN (SELECT seq FROM orders)'))[0].n, 0);
    refused(await call('GET', '/api/admin/orders?before=-4'), 400, 'cursor');
  });

  console.log('\nPages');
  await test('a product page carries its words, price and address', async () => {
    const p = live.products.find((x) => x.offer && single(x));
    const r = await call('GET', `/p/${p.id}`);
    assert.equal(r.status, 200); assert.ok(r.text.includes(`<title>${p.ar} | دريم هوم</title>`)); assert.ok(r.text.includes(`rel="canonical" href="${BASE}/p/${p.id}"`));
    const product = JSON.parse(r.text.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
    assert.equal(product['@type'], 'Product'); assert.equal(Number(product.offers.price) * 1000, p.offer);
    assert.match(r.headers.get('content-security-policy'), /script-src 'self'/); assert.ok(!/(src|href)="(assets|app|styles|boot)/.test(r.text));
    const en = await call('GET', `/en/p/${p.id}`); assert.ok(en.text.includes('<html lang="en" dir="ltr"') && en.text.includes(`${p.en.replace(/&/g, '&amp;')} | Dream Home`));
  });
  await test('no price means no offer, sold out says so, hidden and unknown are not found', async () => {
    const data = async (id) => JSON.parse((await call('GET', `/p/${id}`)).text.match(/ld\+json">(.*?)<\/script>/)[1]);
    assert.equal((await data(live.products.find((p) => p.price === null && !sized(p)).id)).offers, undefined);
    assert.equal((await data(sale[3].id)).offers.availability, 'https://schema.org/OutOfStock');
    for (const id of [sale[2].id, 'never-was', '%E0%A4%A']) { const r = await call('GET', `/p/${id}`); assert.equal(r.status, 404, id); assert.ok(r.text.includes('noindex')); }
  });
  await test('every page answers in both languages, and one address each', async () => {
    for (const u of ['/', '/shop', `/shop/${live.categories[0].id}`, '/offers', '/branches', '/privacy', '/terms']) for (const pre of ['', '/en']) { const r = await call('GET', pre + (u === '/' && pre ? '' : u)); assert.equal(r.status, 200, pre + u); assert.match(r.text, /<h1>/); }
    const slash = await call('GET', '/shop/'); assert.equal(slash.status, 301); assert.equal(slash.headers.get('location'), '/shop');
    const trick = await call('GET', '//evil.example/'); assert.ok(!/^\/\//.test(trick.headers.get('location') || ''), trick.headers.get('location'));
    assert.equal((await call('GET', '/shop/nothing')).status, 404); assert.equal((await call('GET', '/bag')).status, 200); assert.equal((await call('GET', '/en/bag')).status, 200);
  });
  await test('a hostile product name stays text', async () => {
    const bad = `</title><script>alert(1)</script>"'$&$1`;
    await publish((c) => { const p = c.products.find((x) => x.id === sale[4].id); p.ar = bad; p.en = bad; p.noteAr = bad; });
    const r = await call('GET', `/p/${sale[4].id}`);
    assert.ok(!r.text.includes('<script>alert')); assert.ok(r.text.includes('&lt;/title&gt;&lt;script&gt;') && r.text.includes('$&amp;$1'));
    assert.equal(JSON.parse(r.text.match(/ld\+json">(.*?)<\/script>/)[1]).name, bad);
  });
  await test('Google hosts are allowed only after the owner types an ID, never in the admin, and a wrong ID is refused', async () => {
    const policy = async (u) => (await call('GET', u)).headers.get('content-security-policy');
    assert.ok(!(await policy('/')).includes('google'));
    refused(await publish((c) => { c.settings.tracking = { gaId: 'UA-123-1' }; }), 400, 'tracking');
    assert.equal((await publish((c) => { c.settings.tracking = { gaId: 'G-TEST12345', adsId: '', adsOrderLabel: '', adsContactLabel: '' }; })).status, 200);
    assert.ok((await policy('/')).includes("script-src 'self' https://www.googletagmanager.com")); assert.ok((await policy('/en/shop')).includes('google-analytics'));
    assert.ok(!((await policy('/admin/')) || '').includes('google')); assert.ok(!(await call('GET', '/')).text.includes('googletagmanager'), 'the page itself names no Google file');
    await publish((c) => { c.settings.tracking = {}; }); assert.ok(!(await policy('/')).includes('google'));
  });
  await test('search engines stay out until the owner lets them in', async () => {
    assert.match((await call('GET', '/')).text, /content="noindex, nofollow"/); assert.ok(!(await call('GET', '/sitemap.xml')).text.includes('<loc>'));
    await publish((c) => { c.settings.search = true; }); assert.match((await call('GET', '/')).text, /noindex/);
    await publish((c) => { c.settings.concept = false; });
    const r = await call('GET', '/'); assert.match(r.text, /content="index, follow/); assert.equal(r.headers.get('x-robots-tag'), null);
    const map = (await call('GET', '/sitemap.xml')).text; assert.ok(map.includes(`${BASE}/p/${sale[0].id}`) && !map.includes(`/p/${sale[2].id}<`));
    assert.match((await call('GET', '/robots.txt')).text, /Sitemap:/); assert.match((await call('GET', '/p/never-was')).text, /noindex/);
  });

  await clear();
  console.log('\nThe app’s alerts and the email (stand-ins on this machine)');
  // A phone of our own: it opens each sealed alert with its own key and checks who signed it.
  const phone = (name) => { const e = createECDH('prime256v1'); e.generateKeys(); const auth = randomBytes(16); return { endpoint: `http://127.0.0.1:8799/push/${name}`, p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url'), label: `Phone ${name}`, lang: 'ar', e, secret: auth }; };
  const kdf = (secret, salt, info, n) => Buffer.from(hkdfSync('sha256', secret, salt, info, n));
  const unseal = (p, raw) => { const salt = raw.subarray(0, 16), theirs = raw.subarray(21, 86), body = raw.subarray(86); const ikm = kdf(p.e.computeSecret(theirs), p.secret, Buffer.concat([Buffer.from('WebPush: info\0'), p.e.getPublicKey(), theirs]), 32); const d = createDecipheriv('aes-128-gcm', kdf(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), kdf(ikm, salt, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(body.subarray(-16)); const t = Buffer.concat([d.update(body.subarray(0, -16)), d.final()]); return JSON.parse(t.subarray(0, t.lastIndexOf(2)).toString()); };
  const until = async (ready) => { for (let i = 0; i < 40; i += 1) { if (ready()) return true; await wait(100); } return false; };
  const send = ({ endpoint, p256dh, auth, label, lang }, more = {}) => call('POST', '/api/admin/push', { body: { endpoint, p256dh, auth, label, lang, ...more } });
  const PASS = 'dream zaytoon 41';
  await test('alerts and email answer the signed-in admin only', async () => {
    for (const [m, url] of [['GET', 'push'], ['POST', 'push'], ['DELETE', 'push'], ['POST', 'push/test'], ['GET', 'mail'], ['POST', 'mail'], ['DELETE', 'mail'], ['POST', 'mail/test'], ['GET', 'customers'], ['DELETE', 'customer']]) refused(await call(m, `/api/admin/${url}`, { jar: '', ...(m === 'GET' ? {} : { body: {} }) }), 401, 'signed-out');
    refused(await call('POST', '/api/admin/push', { body: {}, origin: 'https://evil.example' }), 403, 'origin');
  });
  const one = phone('one');
  await test('a phone is added once, made-up addresses are refused, and no address or key comes back', async () => {
    for (const endpoint of ['https://evil.example/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x', 'https://user@fcm.googleapis.com/x', 'x']) refused(await send({ ...one, endpoint }), 400, 'push-service');
    refused(await send({ ...one, p256dh: 'short' }), 400, 'push-service');
    await send(one); const r = await send(one); assert.equal(r.status, 200, r.text); assert.equal(r.data.push.devices.length, 1); one.id = r.data.id;
    assert.ok(!r.text.includes(one.p256dh) && !r.text.includes(one.auth) && !r.text.includes('8799') && !/private/i.test(r.text));
  });
  await test('an order alerts the phone without the customer and emails the owner the whole order, once', async () => {
    const mail = await call('POST', '/api/admin/mail', { body: { key: `re_full_${'k'.repeat(24)}`, sender: 'orders@shop.example', owner: 'owner@shop.example', orders: true, password: PASS, revision: '' } });
    assert.equal(mail.status, 200, mail.text); assert.equal(mail.data.mail.source, 'panel'); assert.ok(!mail.text.includes('re_full'));
    reach.push.length = 0; reach.mail.length = 0; const body = checkout([{ id: sale[0].id, qty: 2 }], { name: 'اسم سري', notes: 'ملاحظة سرية' }); const r = await order(body); assert.equal(r.status, 201, r.text);
    assert.ok(await until(() => reach.push.length && reach.mail.length)); const got = unseal(one, reach.push[0].raw);
    assert.equal(got.no, r.data.no); assert.ok(got.body.includes('عدد القطع: 2')); assert.ok(got.fresh >= 1);
    assert.ok(!/اسم سري|ملاحظة سرية|0790000000|شارع 36/.test(JSON.stringify(got))); for (const word of ['اسم سري', 'ملاحظة سرية', '0790000000', 'الزرقاء، شارع 36، بناية 4']) assert.ok(reach.mail[0].html.includes(word) && reach.mail[0].text.includes(word), word); assert.ok(!/undefined|NaN|\[object/.test(reach.mail[0].text), reach.mail[0].text);
    assert.equal(reach.push[0].headers['content-encoding'], 'aes128gcm'); const [, jwt, open] = reach.push[0].headers.authorization.match(/^vapid t=([\w.-]+), k=([\w-]+)$/); const [h, p, s] = jwt.split('.'); const point = Buffer.from(open, 'base64url');
    assert.ok(verify('sha256', Buffer.from(`${h}.${p}`), { key: createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') } }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
    assert.deepEqual(reach.mail[0].to, ['owner@shop.example']); await order(body); await wait(700); assert.equal(reach.push.length, 1); assert.equal(reach.mail.length, 1);
  });
  await test('a silent alert or email service never delays an order, and a phone that left is forgotten', async () => {
    reach.says = 'hang'; reach.hung = 0; const began = Date.now(); assert.equal((await order(checkout([{ id: sale[0].id, qty: 1 }]))).status, 201); assert.ok(Date.now() - began < 3000);
    assert.ok(await until(() => reach.hung >= 1)); reach.says = 410; const t = await call('POST', '/api/admin/push/test', { body: { id: one.id } }); refused(t, 400, 'push-gone'); assert.equal((await call('GET', '/api/admin/push')).data.push.devices.length, 0); reach.says = 201;
  });
  await shopperTests({ test, assert, call, refused, clear: () => sql('DELETE FROM attempts'), sql, wait, got: reach, order, good: (change = {}) => checkout([{ id: sale[0].id, qty: 1 }], change), prefix: 'DH', shop: ['Dream Home', 'دريم هوم'], reset: '/en/account#reset/', HIDE: ['زبون تجربة', '0790000000', 'شارع 36'], password: PASS });
  await test('email: a wrong password, key, sender or an unverified domain changes nothing', async () => {
    const { revision } = (await call('GET', '/api/admin/mail')).data.mail; const good = { key: `re_full_${'k'.repeat(24)}`, sender: 'orders@shop.example', owner: 'owner@shop.example', orders: true, password: PASS, revision };
    for (const [over, status, error] of [[{ password: 'not-the-owner-1' }, 403, 'bad-password'], [{ key: 'nope' }, 400, 'mail-key'], [{ key: `re_unknown_${'k'.repeat(20)}` }, 400, 'mail-key'], [{ sender: 'a@b.com\r\nBcc: x@y.com' }, 400, 'mail-sender'], [{ owner: 'x' }, 400, 'mail-owner'], [{ sender: 'a@other.example' }, 400, 'mail-domain'], [{ revision: 'stale' }, 409, 'changed-elsewhere']]) { const r = await call('POST', '/api/admin/mail', { body: { ...good, ...over } }); refused(r, status, error); assert.ok(!r.text.includes('provider words')); }
    reach.mail.length = 0; const t = await call('POST', '/api/admin/mail/test', { body: {} }); assert.equal(t.status, 200, t.text); assert.equal(reach.mail.length, 1); assert.ok(!t.text.includes('re_full'));
    const gone = await call('DELETE', '/api/admin/mail', { body: { revision } }); assert.equal(gone.status, 200, gone.text); assert.equal(gone.data.mail.source, '');
  });
  await test('"keep me signed in" lasts 30 days, and only when it is ticked', async () => {
    for (const [keep, age] of [[true, 2592000], [undefined, 43200]]) { const r = await call('POST', '/api/admin/login', { jar: '', body: { password: PASS, keep } }); assert.equal(r.status, 200, r.text); assert.match(r.set, new RegExp(`Max-Age=${age}\\b`)); }
  });
  await test('the app’s files are served, and its helper keeps nothing private', async () => {
    const card = (await call('GET', '/admin/app.webmanifest', { jar: '' })).data; assert.equal(card.scope, '/admin/'); assert.equal(card.display, 'standalone');
    for (const i of card.icons) assert.equal((await call('GET', i.src, { jar: '' })).status, 200, i.src);
    const helper = await call('GET', '/admin/sw.js', { jar: '' }); assert.equal(helper.status, 200); assert.ok(!/cache\.put|\.put\(/.test(helper.text)); assert.equal((await call('GET', '/admin/offline', { jar: '' })).status, 200);
  });

  await clear();
  console.log('\nLocks and leaving');
  await test('five wrong passwords lock the door, even all at once', async () => {
    await clear();
    const all = await Promise.all(Array.from({ length: 12 }, () => call('POST', '/api/admin/login', { jar: '', body: { password: 'wrong password' } })));
    assert.equal(all.filter((r) => r.status === 403).length, 5); assert.equal(all.filter((r) => r.status === 429).length, 7);
    refused(await call('POST', '/api/admin/login', { jar: '', body: { password: 'dream zaytoon 41' } }), 429, 'locked');
    await clear();
    const back = await call('POST', '/api/admin/login', { jar: '', body: { password: 'dream zaytoon 41' } }); assert.equal(back.status, 200);
  });
  await test('refused admin sign-ins reach the log, without the password that was tried', async () => {
    refused(await call('POST', '/api/admin/login', { jar: '', body: { password: 'zz-not-the-password-zz' } }), 403, 'bad-password'); await clear(); await wait(400);
    assert.match(log, /admin sign-in refused: wrong password/); assert.match(log, /limit reached login/);
    for (const word of ['zz-not-the-password-zz', 'dream zaytoon 41', CODE]) assert.ok(!log.includes(word), word);
  });
  await test('every page tells the browser to stay on https', async () => {
    for (const address of ['/', '/shop', '/admin/']) assert.equal((await fetch(BASE + address)).headers.get('strict-transport-security'), 'max-age=31536000', address);
  });
  await test('the value that hides visitor addresses is random, never a fixed word', async () => {
    // A database where that value is missing, as after a restore that skipped it.
    const kept = new Map(); let made = 0;
    const DB = { prepare: (text) => ({ bind(...values) { this.values = values; return this; }, async first() { return kept.get('ip-salt') ?? null; }, async run() { if (/INSERT INTO meta/.test(text) && !kept.has('ip-salt')) { kept.set('ip-salt', this.values[0]); made += 1; } return {}; } }) };
    const request = new Request('https://shop.example/', { headers: { 'CF-Connecting-IP': '203.0.113.9' } });
    const first = await import('../worker/src/limits.js?proof=1'); const again = await import('../worker/src/limits.js?proof=2');
    const a = await first.visitor(request, { DB }); const b = await again.visitor(request, { DB });
    assert.match(kept.get('ip-salt') || '', /^[a-f0-9]{32}$/); assert.equal(made, 1); assert.equal(a, b);
    const fixed = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dream-home|203.0.113.9')))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
    assert.notEqual(a, fixed);
  });
  await attackTests({ test, assert, call, refused, clear, sql, order, good: () => checkout([{ id: sale[0].id, qty: 1 }]), password: PASS, shopName: 'Dream Home' });
  await test('signing out ends the session, and the hourly clean-up empties old rows', async () => {
    const old = cookie; assert.match((await call('POST', '/api/admin/logout', { body: {} })).set, /Max-Age=0/);
    refused(await call('GET', '/api/admin/content', { jar: old }), 401, 'signed-out');
    await sql("UPDATE sessions SET expires = 1; UPDATE attempts SET resets = 1");
    await fetch(`${BASE}/cdn-cgi/handler/scheduled`); await wait(400);
    assert.deepEqual([(await sql('SELECT count(*) AS n FROM sessions'))[0].n, (await sql('SELECT count(*) AS n FROM attempts'))[0].n], [0, 0]);
  });
  await test('unknown addresses and methods are refused quietly', async () => {
    refused(await call('GET', '/api/nothing'), 404, 'not-found'); refused(await call('GET', '/api/order'), 404, 'not-found'); assert.equal((await call('POST', '/shop', { body: {} })).status, 405);
  });
} finally {
  try { process.kill(-server.pid, 'SIGTERM'); } catch { /* already gone */ }
  fake.closeAllConnections?.(); fake.close();
  await wait(500);
  if (process.env.KEEP_STATE) console.log(`\nKept: ${state}`); else rmSync(state, { recursive: true, force: true });
}
console.log(`\n${passed} checks passed${failures.length ? `, ${failures.length} FAILED:\n  ${failures.join('\n  ')}` : ''}`);
if (failures.length) { if (process.env.SHOW_LOG) console.log(log.slice(-4000)); process.exit(1); }
