// Render profesional 3D (Mapbox satelital + relieve) cuadro por cuadro.
// Uso: MAPBOX_TOKEN=pk... node render-pro.mjs --fmt v|h --dur 60 [--fps 24] [--out salida] [--stills 1,5,20]
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > -1 ? process.argv[i + 1] : d; };
const fmt = arg('fmt', 'v');
const dur = Number(arg('dur', '60'));
const fps = Number(arg('fps', '24'));
const outDir = resolve(arg('out', 'salida'));
const stills = arg('stills', '');
const extra = arg('qs', '');
const tag = arg('tag', '');
const token = process.env.MAPBOX_TOKEN || '';
if (!token) { console.error('Falta el secreto MAPBOX_TOKEN en el repositorio (Settings → Secrets and variables → Actions).'); process.exit(1); }

const vp = fmt === 'h' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 };
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log('[page]', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(pathToFileURL(resolve('pro.html')).href + '?fmt=' + fmt + '&token=' + encodeURIComponent(token) + (extra ? '&' + extra : ''), { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => window.__init());
const total = await page.evaluate(([d, f]) => window.__setup(d, f), [dur, fps]);
console.log('Info:', JSON.stringify(await page.evaluate(() => window.__info())));

if (stills) {
  for (const s of stills.split(',').map(Number)) {
    const t = Math.min(total, s);
    await page.evaluate(v => window.__frame(v), t);
    await page.screenshot({ path: `${outDir}/still_${tag}${fmt}_${String(t).replace('.', '_')}.jpg`, type: 'jpeg', quality: 85 });
    console.log('still', t);
  }
  await browser.close();
  process.exit(0);
}

const frames = resolve('frames_pro_' + fmt);
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const N = Math.round(total * fps);
const t0 = Date.now();
for (let i = 0; i <= N; i++) {
  await page.evaluate(v => window.__frame(v), i / fps);
  await page.screenshot({ path: `${frames}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  if (i % 48 === 0) { const el = (Date.now() - t0) / 1000; console.log(`cuadro ${i}/${N} · ${el.toFixed(0)} s · ${(el / Math.max(1, i)).toFixed(2)} s/cuadro`); }
}
await browser.close();
const name = fmt === 'h' ? 'ruta-ledesma-3d-horizontal.mp4' : 'ruta-ledesma-3d-vertical.mp4';
const ff = spawnSync('ffmpeg', ['-y', '-framerate', String(fps), '-i', `${frames}/%05d.jpg`,
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${outDir}/${name}`], { stdio: 'inherit' });
if (ff.status !== 0) process.exit(ff.status || 1);
rmSync(frames, { recursive: true, force: true });
console.log('Listo:', `${outDir}/${name}`);
