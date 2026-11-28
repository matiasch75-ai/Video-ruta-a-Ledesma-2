// Renderiza la animación de la ruta a MP4, cuadro por cuadro.
// Uso: node render.mjs --fmt v|h --dur 60 [--fps 30] [--out salida]
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > -1 ? process.argv[i + 1] : d; };
const fmt = arg('fmt', 'v');                 // v = vertical 1080x1920, h = horizontal 1920x1080
const dur = Number(arg('dur', '60'));        // segundos de viaje animado
const fps = Number(arg('fps', '30'));
const outDir = resolve(arg('out', 'salida'));
const INTRO = 2, OUTRO = 3;                  // segundos de placa inicial y final

const vp = fmt === 'h' ? { width: 960, height: 540 } : { width: 540, height: 960 };
const frames = resolve('frames_' + fmt);
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 2 });
const url = pathToFileURL(resolve('index.html')).href + '?render=1&fmt=' + fmt;
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const TRIP = await page.evaluate(() => window.__TRIP);

let n = 0;
const shot = async () => {
  await page.screenshot({ path: `${frames}/${String(n++).padStart(5, '0')}.png`, animations: 'disabled' });
};

// Placa inicial
await page.evaluate(() => { window.__renderAt(0); window.__overlay('Río Cuarto → Ledesma', ['25 de diciembre · 06:00', 'Matías y Evelin · 1.161 km']); });
for (let i = 0; i < INTRO * fps; i++) await shot();
await page.evaluate(() => window.__overlay(null));

// Viaje
const total = dur * fps;
for (let i = 0; i <= total; i++) {
  await page.evaluate(t => window.__renderAt(t), TRIP * i / total);
  await shot();
  if (i % 150 === 0) console.log(`cuadro ${i}/${total}`);
}

// Placa final
await page.evaluate(() => window.__overlay('¡Llegamos a Ledesma!', ['1.161 km · llegada estimada 23:34', 'Casamiento 26/12']));
for (let i = 0; i < OUTRO * fps; i++) await shot();
await browser.close();

const name = fmt === 'h' ? 'ruta-ledesma-horizontal.mp4' : 'ruta-ledesma-vertical.mp4';
const ff = spawnSync('ffmpeg', ['-y', '-framerate', String(fps), '-i', `${frames}/%05d.png`,
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  `${outDir}/${name}`], { stdio: 'inherit' });
if (ff.status !== 0) process.exit(ff.status || 1);
rmSync(frames, { recursive: true, force: true });
console.log('Listo:', `${outDir}/${name}`);
