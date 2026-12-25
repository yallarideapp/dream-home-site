// Alerts & email: the panel as an installed app with order alerts, and email through Resend.
// The panel hands over its own helpers, so this file is the same in every shop.
//   say(kind, html) shows a message, draw() draws the page again, send(method, path, body) calls /api/admin.
import * as device from './device.js';

export function makeReach({ live, t, esc, icon, dateTime, lang, say, draw, send, ask, lost, failure, sample, visible, open }) {
  let push = null;    // the devices that receive alerts, and the site's public key
  let mail = null;    // the email settings, without the key
  let here = '';      // this device: off | on | blocked | home | unable
  let typed = {};     // what is typed in the email form outlives a redraw; the password never does
  let busy = false;
  const store = { push: { save: (d) => send('POST', '/push', d), remove: (id) => send('DELETE', '/push', { id }) } };
  const off = () => (busy ? ' disabled' : '');
  const chip = (on) => `<i class="chip${on ? ' st-delivered' : ''}">${t(on ? 'On' : 'Off')}</i>`;
  const step = (n, title, body) => `<div class="big-step"><b class="num">${n}</b><div><h3>${title}</h3>${body}</div></div>`;
  const box = (label, control, hint = '') => `<label class="f"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ''}</label>`;
  const WHAT = 'Each new order alerts the phones and computers listed here, also while the panel is closed. The alert shows the order number, the pieces and the total. The customer’s details stay in the panel.';
  const MAIL = 'Sends you an email for each new order with everything in it: what was ordered, the customer’s name, number, address and notes. It also sends customers the link for a forgotten password.';
  const PUSHED = { ok: 'Last alert accepted', down: 'The alert service did not answer', refused: 'The alert service refused the last alert' };
  const MAILED = { ok: 'The last email was accepted by Resend.', key: 'Resend refused the key.', domain: 'The sender is not verified at Resend yet. With onboarding@resend.dev, the orders’ email must be the one that opened the Resend account.', sender: 'Resend refused the sender’s address.', quota: 'The emails of this Resend plan are used up for now.', down: 'Resend did not answer in time.' };

  function installHelp() {
    if (device.installed()) return `<p class="good">${icon('check')}<span>${t('The panel is open as an app on this device.')}</span></p>`;
    if (device.canInstall()) return `<p class="muted">${t('It gets its own icon and opens without the browser’s bars.')}</p><button class="btn" type="button" data-act="install">${icon('download')}<span>${t('Install the app')}</span></button>`;
    if (device.apple) return `<ol class="how"><li>${t('Open this page in Safari and press the Share button.')}</li><li>${t('Choose "Add to Home Screen", then Add.')}</li><li>${t('Open the new icon, sign in there, come back to this section and turn the alerts on.')}</li></ol>`;
    return `<p class="muted">${t('In Chrome or Edge, open the browser’s menu and choose to install the app or add it to the Home screen. In Safari on a Mac: File, then Add to Dock.')}</p>`;
  }
  function thisDevice() {
    if (here === 'home') return `<p class="muted">${t('An iPhone or iPad allows alerts only from the app on its Home Screen. Do the first step, then turn them on from inside the app.')}</p>`;
    if (here === 'unable') return `<p class="muted">${t('This browser cannot receive alerts. Use an up-to-date Chrome, Edge, Firefox or Safari.')}</p>`;
    if (here === 'blocked') return `<p class="muted">${t('Alerts from this site are blocked on this device. Allow them in the browser’s or the phone’s settings, then open this page again.')}</p>`;
    if (here === 'on') return `<p class="good">${icon('check')}<span>${t('This device receives alerts for new orders.')}</span></p><div class="btn-row"><button class="btn" type="button" data-act="push-test"${off()}>${t('Send a test')}</button><button class="btn" type="button" data-act="push-off" data-id="${esc(device.mine())}"${off()}>${t('Turn off here')}</button></div>`;
    return `<button class="btn btn-main" type="button" data-act="push-on"${off()}>${icon('bell')}<span>${t('Turn on alerts on this device')}</span></button><p class="muted">${t('The device asks for permission. Choose Allow.')}</p>`;
  }
  const head = (title, on) => `<div class="card-head"><h2>${title}</h2>${on === undefined ? '' : chip(on)}</div>`;
  function appCard() {
    if (!live) return `<section class="card form">${head(t('The panel as an app, with order alerts'))}<p class="muted">${t(WHAT)}</p><div class="alert-sample" aria-label="${t('How an alert looks')}"><img src="../assets/brand/admin-192.png" width="40" height="40" alt=""><div>${sample()}</div></div><p class="muted">${t('This is a picture of an alert. The demo copy cannot send one: it needs the live site.')}</p></section>`;
    return `<section class="card form" id="app">${head(t('The panel as an app, with order alerts'), push ? push.devices.length > 0 : undefined)}<p class="muted">${t(WHAT)}</p>
      ${push === null ? `<p class="muted">${t('One moment…')}</p>` : `${step(1, t('Put the panel on this device'), installHelp())}${step(2, t('Turn on the alerts'), thisDevice())}
      ${push.devices.length ? `<h3>${t('Devices that receive alerts')}</h3><ul class="devices">${push.devices.map((d) => `<li><span><b dir="ltr">${esc(d.label || '—')}</b>${d.id === device.mine() ? ` <i class="chip">${t('This device')}</i>` : ''}<small>${d.lastResult ? `${t(PUSHED[d.lastResult] || PUSHED.refused)} · ${esc(dateTime(d.lastAt))}` : `${t('Added')} ${esc(dateTime(d.at))}`}</small></span><button class="btn btn-sm btn-danger" type="button" data-act="push-off" data-id="${esc(d.id)}"${off()}>${t('Remove')}</button></li>`).join('')}</ul>` : ''}
      <p class="muted">${t('Signing out on a device stops its alerts. If a phone is lost, remove it here and change the password.')}</p>`}</section>`;
  }
  function mailCard() {
    const m = mail;
    if (!live) return `<section class="card form">${head(t('Email through Resend'))}<p class="muted">${t(MAIL)}</p><p class="muted">${t('It is connected on the live site, from this same place.')}</p></section>`;
    const now = m && { sender: '', owner: '', orders: true, resets: false, ...m, ...typed };
    const trial = now && now.sender.trim().toLowerCase() === 'onboarding@resend.dev';
    return `<section class="card form" id="mail">${head(t('Email through Resend'), m ? !!m.source : undefined)}<p class="muted">${t(MAIL)}</p>
      ${m === null ? `<p class="muted">${t('One moment…')}</p>` : `${m.source === 'server' ? `<p class="notice"><span>${t('Email works now from the Cloudflare settings. Saving here takes its place.')}</span></p>` : ''}
      <ol class="how"><li>${t('Open a free account at resend.com with the store’s email.')}</li><li>${t('Under API Keys create a key with "Sending access", copy it, and paste it here.')}</li><li>${t('Without a domain, write onboarding@resend.dev as the sender: it reaches only the email that opened the Resend account.')}</li><li>${t('With a domain, add it under Domains in Resend. When it reads Verified, use an address on it as the sender.')}</li></ol>
      <form data-reach="mail" autocomplete="off"><div class="two">${box(t('Resend key'), '<input type="password" name="key" dir="ltr" autocomplete="off" maxlength="130" placeholder="re_…">', m.source === 'panel' ? t('Saved. Leave empty to keep it.') : '')}
        ${box(t('Sender'), `<input type="text" name="sender" dir="ltr" inputmode="email" autocomplete="off" autocapitalize="none" maxlength="254" value="${esc(now.sender)}">`, trial ? t('Trial sender: only the owner’s emails.') : '')}</div>
        <div class="two">${box(t('The owner’s email'), `<input type="text" name="owner" dir="ltr" inputmode="email" autocomplete="off" autocapitalize="none" maxlength="254" value="${esc(now.owner)}">`, t('New orders go to it.'))}
        ${box(t('Current password'), '<input type="password" name="password" dir="ltr" autocomplete="current-password" maxlength="200">', t('The panel’s password, to be sure it is you.'))}</div>
        <label class="tick"><input type="checkbox" name="orders"${now.orders ? ' checked' : ''}><span>${t('Email me each new order, with the customer’s details')}</span></label>
        <label class="tick"><input type="checkbox" name="resets"${now.resets && !trial ? ' checked' : ''}${trial ? ' disabled' : ''}><span>${t('Let customers reset a forgotten password by email')} <small>${t('Needs a sender on the store’s own domain.')}</small></span></label>
        <div class="btn-row"><button class="btn btn-main" type="submit"${off()}>${t('Save the email')}</button>${m.source ? `<button class="btn" type="button" data-act="mail-test"${off()}>${t('Send a test')}</button>` : ''}${m.source === 'panel' ? `<button class="btn btn-danger" type="button" data-act="mail-remove"${off()}>${t('Disconnect')}</button>` : ''}</div></form>
      ${m.lastResult ? `<p class="muted">${t(MAILED[m.lastResult] || MAILED.down)} ${esc(dateTime(m.lastAt))}</p>` : ''}`}</section>`;
  }

  // One action at a time; what is typed stays, and the answer is told at the top of the page.
  async function act(run, done) {
    if (busy) return null;
    busy = true; draw();
    let r; try { r = await run(); } catch { r = { ok: false, error: 'network' }; }
    busy = false;
    if (lost(r)) return null;
    if (r.push) push = r.push;
    if (r.mail) mail = r.mail;
    say(r.ok ? 'ok' : 'bad', r.ok ? t(done) : failure(r)); draw();
    return r.ok ? r : null;
  }
  const again = async () => { here = await device.state(push.devices); draw(); };
  const actions = {
    async install() { await device.install(); draw(); },
    // The permission question must come straight from the press, so nothing is awaited before it.
    async 'push-on'() { const asked = device.turnOn(store, push.key, lang()); if (await act(() => asked, 'Alerts are on. Send a test to be sure.')) await again(); },
    'push-test': () => act(() => send('POST', '/push/test', { id: device.mine() }), 'The test was sent. It should appear on this device in a moment.'),
    async 'push-off'(el) { const { id } = el.dataset; await act(() => device.turnOff(store, id), 'The device no longer receives alerts.'); await again(); },
    'mail-test': () => act(() => send('POST', '/mail/test', {}), 'The test was sent. Check that it arrived, and look in Spam too.'),
    'mail-remove'() { ask(t('Disconnect the email?'), t('The key is erased from the site. Orders keep arriving in the panel.'), t('Disconnect'), async () => { await act(() => send('DELETE', '/mail', { revision: mail.revision }), 'The email was disconnected.'); typed = {}; draw(); }); },
  };
  async function submit(form) {
    const f = form.elements;
    const body = { key: f.key.value.trim(), sender: f.sender.value.trim(), owner: f.owner.value.trim(), orders: f.orders.checked, resets: f.resets.checked && !f.resets.disabled, password: f.password.value, revision: mail.revision };
    typed = { sender: body.sender, owner: body.owner, orders: body.orders, resets: body.resets };
    const r = await act(() => send('POST', '/mail', body), 'The email was saved. Send a test to be sure.');
    if (r) { typed = {}; draw(); return; }
    const back = document.querySelector('[data-reach=mail] [name=key]'); if (back) back.value = body.key;
  }
  if (live) document.addEventListener('input', (event) => { const el = event.target; if (el.closest?.('[data-reach=mail]') && ['sender', 'owner'].includes(el.name)) { typed[el.name] = el.value; const box = el.name === 'sender' && el.form.elements.resets; if (box) { box.disabled = el.value.trim().toLowerCase() === 'onboarding@resend.dev'; if (box.disabled) box.checked = false; } } });
  if (live) document.addEventListener('change', (event) => { const el = event.target; if (el.closest?.('[data-reach=mail]') && ['orders', 'resets'].includes(el.name)) typed[el.name] = el.checked; });
  if (live) window.addEventListener('can-install', () => { if (visible()) draw(); });
  return {
    actions, submit, appCard, mailCard,
    ready: () => (push && mail ? push.devices.length > 0 || (!!mail.source && mail.orders) : null),
    count: (n) => { if (live) device.count(n); },
    // Once per opening: the helper starts listening, and a device whose address changed is saved again.
    async enter(fresh) {
      if (!live) return;
      device.begin((heard) => { if (heard.kind === 'fresh') fresh(); if (heard.kind === 'open') open(/^[A-Z]+-\d+$/.test(heard.no || '') ? heard.no : ''); });
      const [p, m] = await Promise.all([send('GET', '/push'), send('GET', '/mail')]);
      if ([p, m].some(lost)) return;
      if (m.ok) mail = m.mail;
      if (p.ok) { push = p.push; const kept = await device.keepUp(store, push, lang()); if (kept?.ok) push = kept.push; here = await device.state(push.devices); }
      if (visible()) draw();
    },
    async leave() { if (live && device.mine()) await device.turnOff(store, device.mine()).catch(() => {}); if (live) device.count(0); push = null; mail = null; here = ''; typed = {}; },
    installed: () => live && device.installed(),
  };
}
