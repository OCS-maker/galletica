// Usage (from tools/): node render/run.cjs <outDir> [scale] [jobFilter]
//   e.g. node render/run.cjs ../assets/img/3d 1 "^p-roles$"
// Serves the tools folder, renders each job headless, trims + exports WebP.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');
const outDir = path.resolve(process.argv[2] || 'out');
const scale = parseFloat(process.argv[3] || '1');
const filter = process.argv[4] ? new RegExp(process.argv[4]) : null;
fs.mkdirSync(outDir, { recursive: true });

const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${port}/render/index.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  const names = (await page.evaluate(() => window.jobNames)).filter((n) => !filter || filter.test(n));
  const meta = {};
  for (const name of names) {
    const t0 = Date.now();
    const url = await page.evaluate(([n, s]) => window.renderJob(n, s), [name, scale]);
    const buf = Buffer.from(url.split(',')[1], 'base64');
    const isProduct = name.startsWith('p-');
    const target = Math.round((isProduct ? 1100 : 360) * Math.min(1, scale * 1.6));
    const trimmed = await sharp(buf).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 2 }).toBuffer({ resolveWithObject: true });
    const pad = Math.round(Math.max(trimmed.info.width, trimmed.info.height) * 0.02);
    const padded = await sharp(trimmed.data).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer({ resolveWithObject: true });
    const w = padded.info.width, h = padded.info.height, k = target / Math.max(w, h);
    const outW = Math.round(w * Math.min(1, k)), outH = Math.round(h * Math.min(1, k));
    await sharp(padded.data).resize(outW, outH, { kernel: 'lanczos3' }).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(path.join(outDir, name + '.webp'));
    meta[name] = { w: outW, h: outH };
    console.log(name, `${outW}x${outH}`, `${Date.now() - t0}ms`);
  }
  fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 1));
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
