// node tools/shot.mjs <w> <h> <name> <place,place,...>   places are addresses: brain, map, calm, calm-2, list
import { open } from './serve.mjs';
const [w, h, name, places] = process.argv.slice(2), { p, bad, url, ready, close } = await open(+w, +h, true);
await p.goto(url); await ready();
for (const at of places.split(',')) { if (at === 'list') await p.click('#all'); else await p.evaluate(a => { history.pushState(null, '', a === 'brain' ? '/' : '#' + a); dispatchEvent(new PopStateEvent('popstate')); }, at); await p.waitForTimeout(250); await p.screenshot({ path: `shots/${name}-${at}.png`, timeout: 20000 }); }
console.log(name, 'errors:', bad.length ? bad : 'none'); await close();
