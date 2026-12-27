// node tools/shot.mjs <w> <h> <name> <p,p,...|full> [weather]
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const { END, lanterns } = await import('../site/notes.js');
const { chromium } = createRequire('/')('playwright');
const [w, h, name, ps, wt] = process.argv.slice(2), types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css' };
const s = http.createServer((q, r) => { const f = path.join('site', q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || '' }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: +w, height: +h }, reducedMotion: 'reduce' });
p.on('console', m => m.type() !== 'log' && console.log(m.type(), m.text().slice(0, 900))); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto(`http://localhost:${s.address().port}/`); await p.waitForSelector('html.ready', { timeout: 15000 }).catch(() => { console.log('page never became ready'); process.exit(1); });
fs.mkdirSync('shots', { recursive: true });
if (ps === 'full') { await p.evaluate(() => document.querySelector('#notes').scrollIntoView()); await p.waitForTimeout(900); console.log('overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await p.locator('#after').screenshot({ path: `shots/${name}-after.png` }); }
else for (const k of ps.split(',')) { await p.evaluate(([k, END]) => { const j = document.querySelector('#journey'); scrollTo(0, k / END * (j.offsetHeight - innerHeight)); }, [+k, END]); await p.waitForTimeout(700); if (wt?.startsWith('c')) { for (const c of wt.slice(1)) await p.click(c === 'f' ? '#firm' : '#pillar-' + c); await p.waitForTimeout(400); } else if (wt) { for (let i = 0; i < +wt; i++) await p.click('#weather'); await p.waitForTimeout(700); } await p.screenshot({ path: `shots/${name}-${k}.png`, timeout: 15000 }); }
await b.close(); s.close();
