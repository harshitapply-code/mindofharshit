// smoke test with motion on: scroll through, click every control, report errors
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const { chromium } = createRequire('/')('playwright'), T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const s = http.createServer((q, r) => { const f = path.join('site', q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || '' }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 700, height: 480 } }), bad = [];
p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && bad.push(m.text()));
await p.goto(`http://localhost:${s.address().port}/`); await p.waitForSelector('html.ready');
await p.click('#sound'); console.log('sound:', await p.textContent('#sound'));
for (let i = 0; i <= 10; i++) { await p.evaluate(i => { const j = document.querySelector('#journey'); scrollTo(0, i / 10 * (j.offsetHeight - innerHeight)); }, i); await p.waitForTimeout(350); }
for (let i = 0; i < 4; i++) { await p.click('#weather'); console.log(await p.textContent('#line')); }
for (const l of await p.$$('.leaves button')) { await l.click(); await p.waitForTimeout(60); console.log('leaf:', await p.textContent('#tell h3')); }
console.log('errors:', bad.length ? bad : 'none'); await b.close(); s.close();
