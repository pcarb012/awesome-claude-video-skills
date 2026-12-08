// Render rent-check v17 frame by frame with Playwright, pipe PNGs into ffmpeg (H.264 CRF 16).
// Usage: node render.js [outFile] [onlyTimes,comma,separated -> writes PNG stills instead]
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const {spawn} = require('child_process');
const {chromium} = require('playwright');

const ROOT = __dirname;
const FPS = 30, FRAMES = 423;
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg'};

function serve() {
  const srv = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'content-type': TYPES[path.extname(p)] || 'application/octet-stream'});
    fs.createReadStream(p).pipe(res);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

(async () => {
  const outFile = process.argv[2] || path.join(ROOT, 'out', 'silent.mp4');
  const stills = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
  const srv = await serve();
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport: {width: 1080, height: 1920}, deviceScaleFactor: 1});
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('requestfailed', (r) => errors.push('request failed: ' + r.url()));
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
  const fontsLoaded = await page.evaluate(() => window.ready);
  console.log('fonts loaded:', fontsLoaded);
  const stage = await page.$('#stage');

  if (stills) {
    fs.mkdirSync(outFile, {recursive: true});
    for (const t of stills) {
      const f = Math.round(t * FPS);
      await page.evaluate((tt) => window.renderAt(tt), f / FPS);
      await stage.screenshot({path: path.join(outFile, `f-${t.toFixed(2)}.png`)});
    }
  } else {
    fs.mkdirSync(path.dirname(outFile), {recursive: true});
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', outFile],
      {stdio: ['pipe', 'inherit', 'inherit']});
    const done = new Promise((r, j) => ff.on('close', (c) => (c === 0 ? r() : j(new Error('ffmpeg exit ' + c)))));
    for (let f = 0; f < FRAMES; f++) {
      await page.evaluate((tt) => window.renderAt(tt), f / FPS);
      const buf = await stage.screenshot({type: 'png'});
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (f % 60 === 0) console.log('frame', f);
    }
    ff.stdin.end();
    await done;
    console.log('wrote', outFile, FRAMES, 'frames');
  }
  if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
  await browser.close();
  srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
