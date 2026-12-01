// Render profesional 3D (satelital + relieve) cuadro por cuadro.
// Modos:
//   node render-pro.mjs --fmt v --dur 60 --chunk 0 --chunks 10 --frames dir  -> renderiza una parte de los cuadros
//   node render-pro.mjs --encode --fmt v --fps 24 --frames dir --out salida   -> arma el MP4 con todos los cuadros
//   node render-pro.mjs --fmt v --dur 60 --stills 4,20,44 --out salida       -> cuadros sueltos de prueba
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > -1 ? process.argv[i + 1] : d; };
const has = k => process.argv.includes('--' + k);
const fmt = arg('fmt', 'v');
const dur = Number(arg('dur', '60'));
const fps = Number(arg('fps', '24'));
const outDir = resolve(arg('out', 'salida'));
const framesDir = resolve(arg('frames', 'frames_' + fmt));
const stills = arg('stills', '');
const extra = arg('qs', '');
const tag = arg('tag', '');

if (has('encode')) {
  mkdirSync(outDir, { recursive: true });
  const name = fmt === 'h' ? 'ruta-ledesma-3d-horizontal.mp4' : 'ruta-ledesma-3d-vertical.mp4';
  const ff = spawnSync('ffmpeg', ['-y', '-framerate', String(fps), '-i', `${framesDir}/%05d.jpg`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${outDir}/${name}`], { stdio: 'inherit' });
  process.exit(ff.status || 0);
}

const token = process.env.MAPBOX_TOKEN || '';
if (!token) { console.error('Falta el secreto MAPBOX_TOKEN en el repositorio (Settings → Secrets and variables → Actions).'); process.exit(1); }
const vp = fmt === 'h' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 };
const gpu = has('gpu');
const gpuArgs = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-zero-copy', '--use-angle=d3d11', '--window-position=0,0', '--force-device-scale-factor=1'];
let browser;
if (gpu) {
  // En la PC se usa el Chrome (o Edge) ya instalado: no hace falta descargar Chromium.
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: false, args: gpuArgs }); console.log('Navegador:', channel); break; }
    catch (e) { console.log('No se pudo abrir ' + channel + ': ' + e.message.split('\n')[0]); }
  }
  if (!browser) { console.error('No encontré Chrome ni Edge instalados.'); process.exit(1); }
} else {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
}
const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
page.setDefaultTimeout(180000);
let errs = 0;
page.on('pageerror', e => console.log('[pageerror]', e.message));
page.on('console', m => { if (m.type() === 'error' && errs++ < 20) console.log('[page]', m.text().slice(0, 200)); });
await page.goto(pathToFileURL(resolve('pro.html')).href + '?fmt=' + fmt + '&token=' + encodeURIComponent(token) + (extra ? '&' + extra : ''), { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => window.__init());
if (gpu) console.log('GPU:', await page.evaluate(() => { const c=document.createElement('canvas').getContext('webgl'); const d=c&&c.getExtension('WEBGL_debug_renderer_info'); return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'desconocida'; }));
const total = await page.evaluate(([d, f]) => window.__setup(d, f), [dur, fps]);

if (stills) {
  mkdirSync(outDir, { recursive: true });
  for (const s of stills.split(',').map(Number)) {
    const t = Math.min(total, s);
    await page.evaluate(v => window.__frame(v), t);
    await page.screenshot({ path: `${outDir}/still_${tag}${fmt}_${String(t).replace('.', '_')}.jpg`, type: 'jpeg', quality: 85 });
    console.log('still', t);
  }
  await browser.close();
  process.exit(0);
}

const N = Math.round(total * fps) + 1;
const chunks = Number(arg('chunks', '1')), chunk = Number(arg('chunk', '0'));
const from = Math.floor(chunk * N / chunks), to = Math.floor((chunk + 1) * N / chunks);
mkdirSync(framesDir, { recursive: true });
if (from > 0) await page.evaluate(v => window.__frame(v), (from - 1) / fps); // precarga del tramo
const t0 = Date.now();
for (let i = from; i < to; i++) {
  await page.evaluate(v => window.__frame(v), i / fps);
  await page.screenshot({ path: `${framesDir}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  const n = i - from + 1;
  if (n % 24 === 0) { const el = (Date.now() - t0) / 1000; console.log(`cuadros ${from}-${to}: ${n}/${to - from} · ${(el / n).toFixed(2)} s/cuadro`); }
}
await browser.close();
console.log(`Listo parte ${chunk + 1}/${chunks}: cuadros ${from} a ${to - 1}`);
