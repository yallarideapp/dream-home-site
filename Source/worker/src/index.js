// Dream Home: one Worker answers /api/*, writes the pages search engines read, and leaves every
// other file to the free static hosting.
import { Refuse, json, sameOrigin } from './http.js';
import { sweep } from './limits.js';
import { adminContent, getContent, publish } from './store.js';
import { changeOrder, listOrders, placeOrder } from './orders.js';
import { getPhoto, savePhoto } from './photos.js';
import { changePassword, login, logout, needAdmin, prove, setup, status } from './auth.js';
import { alertStatus, findChats, removeAlerts, saveAlerts, testAlert } from './telegram.js';
import { mailRoutes } from './mail.js';
import { customerRoutes, listCustomers, removeCustomer } from './customers.js';
import { page, robots, sitemap } from './pages.js';
import { pushRoutes } from './push.js';

async function admin(request, env, path) {
  const { method } = request;
  if (method !== 'GET') sameOrigin(request);
  const route = `${method} ${path}`;
  if (route === 'GET /status') return status(request, env);
  if (route === 'POST /setup') return setup(request, env);
  if (route === 'POST /login') return login(request, env);
  if (route === 'POST /logout') return logout(request, env);
  await needAdmin(request, env);
  if (route === 'POST /password') return changePassword(request, env);
  if (route === 'GET /content') return adminContent(env);
  if (route === 'POST /content') return publish(request, env);
  if (route === 'POST /photo') return savePhoto(request, env);
  if (route === 'GET /orders') return listOrders(request, env);
  if (route === 'GET /customers') return listCustomers(request, env);
  if (route === 'DELETE /customer') return removeCustomer(request, env);
  if (route === 'GET /telegram') return alertStatus(env);
  if (route === 'POST /telegram') return saveAlerts(request, env);
  if (route === 'DELETE /telegram') return removeAlerts(request, env);
  if (route === 'POST /telegram/chats') return findChats(request, env);
  if (route === 'POST /telegram/test') return testAlert(request, env);
  const [, area, call] = path.match(/^\/(push|mail)(?:\/(test))?$/) || [];
  if (area === 'push') return pushRoutes(call || '', request, env);
  if (area === 'mail') return mailRoutes(call || '', request, env, prove);
  const order = path.match(/^\/orders\/([A-Z0-9-]{4,20})$/);
  if (order && (method === 'PATCH' || method === 'DELETE')) return changeOrder(request, env, order[1]);
  throw new Refuse(404, 'not-found');
}

async function api(request, env, ctx, path) {
  if (path.startsWith('/admin/')) return admin(request, env, path.slice(6));
  if (path === '/content' && request.method === 'GET') return getContent(request, env);
  if (path.startsWith('/customer/')) { if (request.method !== 'GET') sameOrigin(request); return customerRoutes(path.slice(10), request, env, ctx); }
  if (path === '/order' && request.method === 'POST') return placeOrder(request, env, ctx);
  const photo = path.match(/^\/photo\/([a-f0-9]{32})$/);
  if (photo && request.method === 'GET') return getPhoto(request, env, ctx, photo[1]);
  throw new Refuse(404, 'not-found');
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) return await api(request, env, ctx, url.pathname.slice(4));
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      if (url.pathname === '/robots.txt') return await robots(request, env);
      if (url.pathname === '/sitemap.xml') return await sitemap(request, env);
      return await page(request, env);
    } catch (error) {
      if (error instanceof Refuse) return json({ ok: false, error: error.code }, error.status);
      console.error('request failed', url.pathname, error?.message);
      if (url.pathname.startsWith('/api/')) return json({ ok: false, error: 'server' }, 500);
      // A page still opens when the database does not answer: the script then offers a retry.
      return env.ASSETS.fetch(new Request(new URL('/', url)));
    }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(sweep(env)); },
};
