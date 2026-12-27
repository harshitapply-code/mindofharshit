// a small static server and a browser for the other tools
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const { chromium } = createRequire('/')('playwright'), types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
export async function open(w, h, still) {
  const s = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join('site', u === '/' ? 'index.html' : u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || '' }); r.end(fs.readFileSync(f)); }).listen(0);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: still ? 'reduce' : 'no-preference', hasTouch: w < 500 }), bad = [];
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && bad.push(m.text().slice(0, 1500)));
  fs.mkdirSync('shots', { recursive: true });
  const url = `http://localhost:${s.address().port}/`;
  return { p, bad, url, ready: () => p.waitForSelector('html.ready', { timeout: 25000 }).catch(() => { console.log('never ready', bad); process.exit(1); }), close: async () => { await b.close(); s.close(); } };
}
