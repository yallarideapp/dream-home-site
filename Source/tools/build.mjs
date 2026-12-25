// Builds the site from Source/.
//   node tools/build.mjs live   -> Source/dist/  (served by the Worker in worker/)
//   node tools/build.mjs demo   -> ../Demo/      (portable copy that opens from a folder)
import { build } from 'esbuild';
import { cp, lstat, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { splashHTML } from '../site/src/splash.js';
import { PAGE_HEADERS } from '../shared/headers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = path.resolve(here, '..');
const project = path.resolve(source, '..');
const mode = process.argv[2] || 'live';
if (!['live', 'demo'].includes(mode)) throw new Error(`Unknown build mode: ${mode}`);
const live = mode === 'live';
const out = live ? path.join(source, 'dist') : path.join(project, 'Demo');

// Never follow a redirected output folder when clearing the previous build.
try { if ((await lstat(out)).isSymbolicLink()) throw new Error(`Refusing symlinked build output: ${out}`); } catch (error) { if (error.code !== 'ENOENT') throw error; }
await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, 'admin'), { recursive: true });

const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const common = { bundle: true, format: 'iife', target: ['es2020', 'safari14'], minify: true, legalComments: 'none', charset: 'utf8', define: { __MODE__: JSON.stringify(mode) }, logLevel: 'warning' };
await build({ ...common, entryPoints: [path.join(source, 'site/src/app.js')], outfile: path.join(out, 'app.js') });
await build({ ...common, entryPoints: [path.join(source, 'site/admin/src/admin.js')], outfile: path.join(out, 'admin/admin.js') });

const root = live ? '/' : '';
const fonts = ['kufam-arabic-wght-normal', 'ibm-plex-sans-arabic-arabic-400-normal'];
const preload = live ? fonts.map((f) => `<link rel="preload" href="/assets/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('\n') : '';
for (const [from, to] of [['site/index.html', 'index.html'], ['site/admin/index.html', 'admin/index.html']]) {
  const html = (await readFile(path.join(source, from), 'utf8')).replaceAll('__BUILD__', stamp).replaceAll('__ROOT__', root).replace('<!-- __APP__ -->\n', live ? '<link rel="manifest" href="app.webmanifest">\n<link rel="apple-touch-icon" href="../assets/brand/admin-180.png">\n<meta name="apple-mobile-web-app-title" content="إدارة دريم">\n' : '').replace('__DEMO__', live ? '' : ' data-demo').replace('<!-- __PRELOAD__ -->', () => preload).replace('<!-- __SPLASH__ -->', () => splashHTML());
  await writeFile(path.join(out, to), html);
}
// A page opened straight from a folder (file://) may be refused its font files, so the demo
// carries the fonts inside the stylesheets.
async function css(from, to) {
  let text = await readFile(path.join(source, from), 'utf8');
  if (!live) {
    for (const ref of new Set([...text.matchAll(/url\('([^')]+\.woff2)'\)/g)].map((m) => m[1]))) {
      const data = await readFile(path.resolve(path.dirname(path.join(source, from)), ref));
      text = text.replaceAll(`url('${ref}')`, `url('data:font/woff2;base64,${data.toString('base64')}')`);
    }
  }
  await writeFile(path.join(out, to), text);
}
await css('site/styles.css', 'styles.css');
await css('site/admin/admin.css', 'admin/admin.css');
await cp(path.join(source, 'site/assets'), path.join(out, 'assets'), { recursive: true });
await cp(path.join(source, 'site/boot.js'), path.join(out, 'boot.js'));

if (live) {
  // The admin as an installed app: its card, its helper for alerts, and the page shown offline.
  for (const file of ['app.webmanifest', 'offline.html']) await cp(path.join(source, 'site/admin', file), path.join(out, 'admin', file));
  await writeFile(path.join(out, 'admin/sw.js'), (await readFile(path.join(source, 'site/admin/sw.js'), 'utf8')).replaceAll('__BUILD__', stamp));
  // Safe headers for the files that are served without the Worker.
  const lines = Object.entries(PAGE_HEADERS).map(([k, v]) => `  ${k}: ${v}`);
  await writeFile(path.join(out, '_headers'), ['/*', ...lines, '/assets/*', '  Cache-Control: public, max-age=2592000', '/admin/*', '  X-Robots-Tag: noindex, nofollow', '  Cache-Control: no-store', ''].join('\n'));
} else {
  await rm(path.join(out, 'assets/fonts'), { recursive: true, force: true });
  await writeFile(path.join(out, 'Open-demo.html'), '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>Dream Home demo</title><meta http-equiv="refresh" content="0; url=index.html#/"><p><a href="index.html#/">افتح نسخة العرض / Open the demo</a></p></html>\n');
  await writeFile(path.join(out, 'START-DEMO.command'), '#!/bin/sh\n# macOS: double-click to open the demo in the default browser.\ncd "$(dirname "$0")" || exit 1\nopen "Open-demo.html"\n', { mode: 0o755 });
  await writeFile(path.join(out, 'START-DEMO.cmd'), '@echo off\r\nstart "" "%~dp0Open-demo.html"\r\n');
  await cp(path.join(source, 'tools/demo-README-AR.md'), path.join(out, 'README-AR.md'));
}

async function count(dir) { let n = 0; let bytes = 0; for (const e of await readdir(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) { const c = await count(p); n += c.n; bytes += c.bytes; } else { n += 1; bytes += (await stat(p)).size; } } return { n, bytes }; }
const total = await count(out);
console.log(JSON.stringify({ mode, out: path.relative(project, out), files: total.n, bytes: total.bytes, app: (await stat(path.join(out, 'app.js'))).size, admin: (await stat(path.join(out, 'admin/admin.js'))).size }));
