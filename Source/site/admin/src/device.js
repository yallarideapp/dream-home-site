// This phone or computer as a place for order alerts: installing the panel as an app, asking for
// permission, and the device's own address at its browser's push service. Live site only.
import { db } from '../../src/store.js';

const ua = navigator.userAgent;
export const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bytes = (s) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const hex = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

// One name the owner recognises in the list: "iPhone · Safari".
function label() {
  const on = /iPhone/.test(ua) ? 'iPhone' : apple ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : 'Linux';
  const by = /Edg/.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : 'Safari';
  return `${on} · ${by}`;
}
let worker = null;
export function begin(heard) {
  if (!('serviceWorker' in navigator)) return;
  worker ||= navigator.serviceWorker.register('sw.js', { scope: './' }).then(() => navigator.serviceWorker.ready).catch(() => null);
  navigator.serviceWorker.onmessage = (event) => heard(event.data || {});
}
const current = async () => { const w = able() && await worker; return w ? w.pushManager.getSubscription() : null; };
const save = async (store, sub, lang) => {
  const { endpoint, keys } = sub.toJSON();
  const answer = await store.push.save({ endpoint, p256dh: keys.p256dh, auth: keys.auth, label: label(), lang, id: db.get('adminDevice', '') || undefined });
  if (answer.ok) db.set('adminDevice', answer.id);
  return answer;
};
// off | on | blocked | home (an iPhone needs the app on its Home Screen first) | unable
export async function state(devices) {
  if (apple && !installed()) return 'home';
  if (!able() || !(await worker)) return 'unable';
  if (Notification.permission === 'denied') return 'blocked';
  const sub = await current().catch(() => null);
  return sub && devices.some((d) => d.id === db.get('adminDevice', '')) ? 'on' : 'off';
}
// Asked for only from the owner's own press: phones refuse the question otherwise.
export async function turnOn(store, key, lang) {
  if ((await Notification.requestPermission()) !== 'granted') return { ok: false, error: Notification.permission === 'denied' ? 'push-blocked' : 'push-asked' };
  try {
    const w = await worker;
    let sub = await w.pushManager.getSubscription();
    const have = sub?.options?.applicationServerKey;
    if (sub && have && String(new Uint8Array(have)) !== String(bytes(key))) { await sub.unsubscribe(); sub = null; }
    sub ||= await w.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    return await save(store, sub, lang);
  } catch { return { ok: false, error: 'push-service' }; }
}
export async function turnOff(store, id) {
  const mine = db.get('adminDevice', '');
  if (id === mine) { const sub = await current().catch(() => null); await sub?.unsubscribe().catch(() => {}); db.del('adminDevice'); }
  return store.push.remove(id);
}
export const mine = () => db.get('adminDevice', '');
// Each opening of the panel: a device whose address changed is saved again, so its alerts go on.
export async function keepUp(store, push, lang) {
  if (!mine() || !able() || Notification.permission !== 'granted') return null;
  try {
    let sub = await current();
    if (!sub) sub = await (await worker).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(push.key) });
    const id = (await hex(sub.endpoint)).slice(0, 32);
    if (id === mine() && push.devices.some((d) => d.id === id)) return null;
    // Removed from the list on another device: that was the owner's choice, so it stays off here.
    if (id === mine()) { await sub.unsubscribe().catch(() => {}); db.del('adminDevice'); return null; }
    return await save(store, sub, lang);
  } catch { return null; }
}
// The number on the app's icon: orders nobody has opened yet.
export const count = (n) => { try { (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {}); } catch { /* not on this device */ } };

let offer = null;
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); offer = event; window.dispatchEvent(new Event('can-install')); });
export const canInstall = () => !!offer;
export async function install() { const o = offer; offer = null; await o?.prompt(); return (await o?.userChoice)?.outcome === 'accepted'; }
