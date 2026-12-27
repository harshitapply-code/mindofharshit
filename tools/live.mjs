// smoke test with motion on: scroll through, click every control, report errors
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const { END, lanterns } = await import('../site/notes.js');
const { chromium } = createRequire('/')('playwright'), T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const s = http.createServer((q, r) => { const f = path.join('site', q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || '' }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 700, height: 480 } }), bad = [];
p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && bad.push(m.text()));
await p.goto(`http://localhost:${s.address().port}/`); await p.waitForSelector('html.ready', { timeout: 15000 }).catch(() => { console.log('not ready', bad); process.exit(1); });
await p.click('#sound'); console.log('sound:', await p.textContent('#sound'));
const go = async q => { await p.evaluate(([q, END]) => { const j = document.querySelector('#journey'); scrollTo(0, q / END * (j.offsetHeight - innerHeight)); }, [q, END]); await p.waitForTimeout(300); };
for (let q = 0; q <= 1; q += .2) await go(q);
for (let i = 0; i < 4; i++) { await p.click('#weather'); console.log(await p.textContent('#line')); }
for (const q of [1.2, 1.4, 1.7]) await go(q);
const say = async id => { await p.click(id); await p.waitForTimeout(120); console.log(id, '->', await p.textContent('#state')); };
for (const id of ['#pillar-0', '#pillar-3', '#pillar-5', '#mend', '#firm', '#pillar-2']) await say(id);
await p.waitForTimeout(3500); await p.screenshot({ path: 'shots/live-fallen.png' });
await say('#mend'); await p.waitForTimeout(3500); await p.screenshot({ path: 'shots/live-rebuilt.png' });
let right = 0; for (const q of lanterns) { await go(q.at); const seen = await p.evaluate(() => [...document.querySelectorAll('.light')].filter(e => +e.style.opacity > .9).map(e => e.querySelector('blockquote').textContent).join(' + ')); if (seen === q.text) right++; else console.log('WRONG', q.text, '->', seen); }
console.log('lanterns showing their own quote:', right, 'of', lanterns.length);
await p.click('header a'); await p.waitForTimeout(400); const n = await p.$$('.leaves button'); console.log('quotes in map:', n.length);
await n[7].click(); await p.waitForTimeout(3500); console.log('jump shows:', await p.evaluate(() => [...document.querySelectorAll('.light')].filter(e => +e.style.opacity > .5).map(e => e.innerText).join()));
console.log('errors:', bad.length ? bad : 'none'); await b.close(); s.close();
