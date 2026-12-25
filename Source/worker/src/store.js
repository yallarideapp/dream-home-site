// The published content: products, prices, texts and settings, as one versioned row.
import { cleanContent, defaultContent, isSiteFile, nameIds } from '../../shared/content.js';
import { trackingOk } from '../../shared/tracking.js';
import { json, readJson, Refuse } from './http.js';

const MAX = 1500000;
// What shoppers receive: hidden products never leave the server.
const forShoppers = (content) => ({ ...content, products: content.products.filter((p) => !p.hidden) });

// Before the first publish the site shows the content it was built with, as version 0.
let shipped = null;
function firstContent() {
  if (!shipped) { const content = cleanContent(defaultContent()); shipped = { version: 0, saved_at: '', json: JSON.stringify(content), public_json: JSON.stringify(forShoppers(content)) }; }
  return shipped;
}
const row = async (env, columns) => (await env.DB.prepare(`SELECT ${columns} FROM content WHERE id = 1`).first()) || firstContent();

export async function publicContent(env) { const r = await row(env, 'version, public_json'); return { version: r.version, content: JSON.parse(r.public_json) }; }

export async function getContent(request, env) {
  const r = await row(env, 'version, public_json');
  const tag = `"c${r.version}"`;
  const headers = { ETag: tag, 'Cache-Control': 'no-cache' };
  if ((request.headers.get('If-None-Match') || '').split(',').some((x) => x.trim().replace(/^W\//, '') === tag)) return new Response(null, { status: 304, headers });
  return json(`{"version":${r.version},"content":${r.public_json}}`, 200, headers);
}

export async function adminContent(env) {
  const r = await row(env, 'version, json, saved_at');
  return json(`{"ok":true,"version":${r.version},"savedAt":${JSON.stringify(r.saved_at)},"content":${r.json}}`);
}

export async function publish(request, env) {
  const body = await readJson(request, MAX);
  if (!Number.isInteger(body.version) || body.version < 0) throw new Refuse(400, 'version');
  if (!isSiteFile(body.content)) throw new Refuse(400, 'not-a-site-file');
  // A mistyped Google ID is refused, not dropped: the owner would believe that measuring is on.
  if (!trackingOk(body.content.settings.tracking)) throw new Refuse(400, 'tracking');
  const content = nameIds(cleanContent(body.content));
  const all = JSON.stringify(content);
  if (all.includes('data:image/')) throw new Refuse(400, 'photo-inline');
  const open = JSON.stringify(forShoppers(content));
  const now = new Date().toISOString();
  // The version the admin loaded must still be the live one, or someone else has published since.
  const saved = body.version === 0
    ? await env.DB.prepare('INSERT INTO content (id, version, json, public_json, saved_at) VALUES (1, 1, ?, ?, ?) ON CONFLICT (id) DO NOTHING RETURNING version').bind(all, open, now).first()
    : await env.DB.prepare('UPDATE content SET version = version + 1, json = ?, public_json = ?, saved_at = ? WHERE id = 1 AND version = ? RETURNING version').bind(all, open, now, body.version).first();
  if (!saved) throw new Refuse(409, 'conflict');
  return json(`{"ok":true,"version":${saved.version},"savedAt":${JSON.stringify(now)},"content":${all}}`);
}
