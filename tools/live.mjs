// node tools/live.mjs homes | flight | phone     three independent checks; run them side by side
import { open } from './serve.mjs';
const { topics } = await import('../site/notes.js');
const what = process.argv[2], phone = what === 'phone', { p, bad, url, ready, close } = await open(phone ? 360 : what === 'homes' ? 900 : 560, phone ? 640 : what === 'homes' ? 560 : 340, what === 'homes');
const text = q => p.$eval(q, e => getComputedStyle(e.closest('.say') || e).visibility === 'visible' ? e.textContent : '(hidden)');
const ok = (name, v) => console.log(v ? 'ok  ' : 'FAIL', name);
const until = (q, ms = 40000) => p.waitForSelector(q, { timeout: ms }).then(() => true, () => false);
await p.goto(url); await ready();
if (what === 'homes') { // every home, reached the way a visitor would
  await p.click('#enter'); let right = 0, all = 0;
  for (const [v, t] of topics.entries()) { await p.click(`#places [data-v="${v}"]`); ok(`${t.name}: name and ${t.quotes.length} homes`, await text('#town h2') === t.name && (await p.$$('#homes button')).length === t.quotes.length);
    const off = await p.$$eval('#homes button', bs => bs.filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight; }).length); ok('  every lamp is on screen', !off);
    await p.click('#visit'); for (const q of t.quotes) { all++; if (await text('#quote blockquote') === q.text && await text('#quote p') === q.by) right++; else console.log('WRONG', q.text); await p.click('#next'); }
    ok('  last home leads back to the trails', await text('#town h2') === t.name); await p.click('#toMap'); }
  ok(`${right} of ${all} homes show their own quote`, right === all && all === 39);
  await p.click('#all'); ok('list holds every quote', (await p.$$('#topics button')).length === all); await p.click('#topics [data-v="4"][data-j="2"]'); ok('list opens a home', await text('#quote blockquote') === topics[4].quotes[2].text);
  await p.goBack(); ok('back returns to the map', await p.$eval('#places', e => e.classList.contains('on')));
  await p.goto(url + '#goals-3'); await p.reload(); await ready(); ok('a shared link opens its home', await text('#quote blockquote') === topics[5].quotes[2].text);
  await p.goto(url + '#living-fully-1'); await p.reload(); await ready(); for (const id of ['#pillar-0', '#pillar-3', '#pillar-5']) await p.click(id); ok('three broken pillars bring it down', /too many/.test(await p.textContent('#state'))); await p.screenshot({ path: 'shots/fallen.png' }); await p.click('#mend'); ok('it can be rebuilt', /All six/.test(await p.textContent('#state')));
  await p.goto(url + '#calm-1'); await p.reload(); await ready(); await p.click('#weather'); ok('the weather changes', /snowstorm/.test(await p.textContent('#state'))); await p.screenshot({ path: 'shots/storm.png' });
} else if (what === 'flight') {
  const film = async (name, n, gap) => { for (let i = 0; i < n; i++) { await p.screenshot({ path: `shots/f-${name}${i}.png` }); await p.waitForTimeout(gap); } };
  await p.click('#sound'); await p.waitForTimeout(300); ok('sound turns on', await p.textContent('#sound') === 'Turn sound off');
  await p.click('#enter'); await film('a', 4, 700); ok('brain becomes the map', await until('#places.on')); await p.click('#places [data-v="2"]'); await film('b', 4, 700); ok('map to village', await until('#town.on'));
  await p.click('#routes [data-v="3"]'); await film('c', 8, 900); ok('trail to the next village', await until('#town.on') && await p.textContent('#town h2') === 'Living fully');
} else { // touch: small screen, nothing off the edge
  ok('nothing wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('header').scrollWidth <= innerWidth));
  await p.tap('#enter'); ok('map', await until('#places.on')); const names = await p.$$eval('#places>*', es => es.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
  ok('map names on screen', names.every(r => r[0] >= 0 && r[2] <= 360 && r[1] > 0 && r[3] < 640)); ok('map names apart', names.every((a, i) => names.every((b, j) => i >= j || a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1])));
  await p.screenshot({ path: 'shots/p-map.png' }); await p.mouse.move(180, 560); await p.mouse.down(); await p.mouse.move(80, 560, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(1200); await p.screenshot({ path: 'shots/p-turned.png' });
  await p.tap('#places [data-v="3"]'); ok('village', await until('#town.on')); await p.tap('#visit'); ok('home', await until('#quote.on')); await p.screenshot({ path: 'shots/p-pillars.png' });
}
console.log(what, 'errors:', bad.length ? bad : 'none'); await close();
