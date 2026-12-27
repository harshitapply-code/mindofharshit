// smoke test with motion on: scroll through, click every control, report errors
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const { chromium } = createRequire('/')('playwright'), T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const s = http.createServer((q, r) => { const f = path.join('site', q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || '' }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 700, height: 480 } }), bad = [];
p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && bad.push(m.text()));
await p.goto(`http://localhost:${s.address().port}/`); await p.waitForSelector('html.ready');
await p.click('#sound'); console.log('sound:', await p.textContent('#sound'));
const go = async q => { await p.evaluate(q => { const j = document.querySelector('#journey'); scrollTo(0, q / 1.7 * (j.offsetHeight - innerHeight)); }, q); await p.waitForTimeout(300); };
for (let q = 0; q <= 1; q += .2) await go(q);
for (let i = 0; i < 4; i++) { await p.click('#weather'); console.log(await p.textContent('#line')); }
for (const q of [1.2, 1.4, 1.7]) await go(q);
const say = async id => { await p.click(id); await p.waitForTimeout(120); console.log(id, '->', await p.textContent('#state')); };
for (const id of ['#pillar-0', '#pillar-3', '#pillar-5', '#mend', '#firm', '#pillar-2']) await say(id);
await p.waitForTimeout(3500); await p.screenshot({ path: 'shots/live-fallen.png' });
await say('#mend'); await p.waitForTimeout(3500); await p.screenshot({ path: 'shots/live-rebuilt.png' });
const leaves = await p.$$('.leaves button'); let ok = 0;
for (const l of leaves) { await l.click(); if ((await l.textContent()) === await l.evaluate(b => b.closest('section').querySelector('.tell h3').textContent)) ok++; } console.log('leaves opening the right text:', ok, 'of', leaves.length);
await p.click('.tell a[href="#inner-weather"]'); await p.waitForTimeout(300); console.log('trail link lands at', await p.evaluate(() => Math.round(document.querySelector('#inner-weather').getBoundingClientRect().top)));
console.log('errors:', bad.length ? bad : 'none'); await b.close(); s.close();
