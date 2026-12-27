import * as THREE from './vendor/three.module.min.js';
import { root, sun, trails, villages } from './place.js';

const W = 360, N = 1024;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rgb = h => new THREE.Vector3((h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);

// The light and weather over each place.
export const skies = {
  day: { top: 0x5a8fce, low: 0xffe9d8, sun: 0xffd9a6, shade: 0x7b95cc, fog: .0042, snow: .08, wind: .35 },
  dawn: { top: 0x86a4cf, low: 0xffd8b8, sun: 0xffca94, shade: 0x8a83b4, fog: .0055, snow: .12, wind: .3 },
  storm: { top: 0xa3a9bd, low: 0xdcdbe2, sun: 0xcfcbd2, shade: 0x8b90aa, fog: .02, snow: 1, wind: 1.7 },
  flurry: { top: 0x8fa3c4, low: 0xeedfdc, sun: 0xf3d3b8, shade: 0x8792b8, fog: .009, snow: .6, wind: .7 },
  dusk: { top: 0x574a8c, low: 0xff9f7a, sun: 0xff9a66, shade: 0x65569a, fog: .006, snow: .1, wind: .5 },
  night: { top: 0x101a3a, low: 0x3c4a78, sun: 0x7f8fc0, shade: 0x2b3563, fog: .006, snow: .15, wind: .25 },
};

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s/.94;}
`;
const AIR = `
uniform vec3 uTop,uLow,uSun,uShade,uSunDir;uniform float uFog,uTime,uMorph,uWind,uHigh;
vec3 sky(vec3 d){float h=clamp(d.y*1.7+.1,0.,1.);vec3 c=mix(uLow,uTop,pow(h,.7));float s=max(dot(d,uSunDir),0.);return c+uSun*(pow(s,6.)*.16+pow(s,90.)*.35);}
vec3 air(vec3 col,vec3 wp){vec3 v=wp-cameraPosition;float d=length(v);float f=1.-exp(-d*uFog*mix(1.,.07,uHigh));
 float low=smoothstep(9.,3.,wp.y)*uMorph*(1.-exp(-d*.03));vec3 fc=mix(uLow,sky(normalize(vec3(v.x,abs(v.y)*.4,v.z))),.45);return mix(col,fc,clamp(f+low*.8,0.,1.));}
`;

async function readLand(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, N, N).data, h = new Float32Array(N * N), b = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { h[i] = ((d[i * 4] << 8 | d[i * 4 + 1]) >> 2) / 16383 * 90 - 10; b[i] = d[i * 4 + 2]; }
  return { h, b };
}
function sample(h, x, z) {
  const u = clamp((x / W + .5) * (N - 1), 0, N - 1.01), v = clamp((z / W + .5) * (N - 1), 0, N - 1.01);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
  return lerp(lerp(h[k], h[k + 1], a), lerp(h[k + N], h[k + N + 1], a), b);
}
function normals(h, extra) {
  const out = new Uint8Array(N * N * 4), c = W / (N - 1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, l = i ? k - 1 : k, r = i < N - 1 ? k + 1 : k, u = j ? k - N : k, d = j < N - 1 ? k + N : k;
    let x = (h[l] - h[r]) / (2 * c), z = (h[u] - h[d]) / (2 * c); const m = 1 / Math.hypot(x, 1, z);
    out[k * 4] = (x * m * .5 + .5) * 255; out[k * 4 + 1] = (z * m * .5 + .5) * 255; out[k * 4 + 2] = extra[k]; out[k * 4 + 3] = extra.glow ? extra.glow[k] : 255;
  }
  const t = new THREE.DataTexture(out, N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}


// Where each home stands in its village: rows that climb the hill, two at the front, then three, four, five.
const ROWS = [2, 3, 4, 5, 4];
function plots(count) {
  const out = []; let left = count, row = 0;
  while (left > 0) { const n = Math.min(left, ROWS[Math.min(row, 4)]); for (let i = 0; i < n; i++) { const k = out.length + 1; out.push({ a: -2 + row * 6 + Math.sin(k * 2.4) * .7, s: (i - (n - 1) / 2) * (row ? 5 : 7) + Math.sin(k * 5.1) * .5, turn: Math.sin(k * 3.7) * .22 }); } left -= n; row++; }
  return out;
}

// `counts` is the number of homes in each village; `special` says which one stands on six pillars.
export async function createWorld(canvas, { still = false, counts, special, onframe = () => {} }) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // shaders below already work in display colours
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.75 : 1.75); renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .1, 1600);
  const [brain, peaks] = await Promise.all([readLand('./brain.png'), readLand('./peaks.png')]);
  const ground = (x, z) => sample(peaks.h, x, z);

  const S = new THREE.Vector3(...sun), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const U = { uTop: { value: rgb(0x8fa9c9) }, uLow: { value: rgb(0xffd9b8) }, uSun: { value: rgb(0xffd3a0) }, uShade: { value: rgb(0x7d6a92) }, uSunDir: { value: S }, uHigh: { value: 1 },
    uFog: { value: .004 }, uTime: { value: 0 }, uMorph: { value: 0 }, uWind: { value: .3 }, uSnow: { value: .1 }, uVeil: { value: 0 }, uPx: { value: 1 }, uDpr: { value: dpr }, uAspect: { value: 1 } };
  const mat = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: 'precision highp float;' + fragmentShader, ...o, uniforms: { ...U, ...o.uniforms } });

  // ---- the plan of every village
  const towns = villages.map((v, i) => {
    const at = (a, s, up = 0) => { const x = v.x + v.dx * a - v.dz * s, z = v.z + v.dz * a + v.dx * s; return V3(x, ground(x, z) + up, z); };
    const homes = plots(counts[i]).map(p => ({ ...p, pos: at(p.a, p.s) }));
    return { ...v, at, homes, centre: at(-12, 0), face: Math.atan2(-v.dx, -v.dz) };
  });
  // lamplight on the snow in front of each home
  const shadow = brain.b.glow = new Uint8Array(N * N).fill(255), cell = W / (N - 1);
  const shadowAt = (x, z, r, len, dark) => { const n = Math.ceil((r + len) / cell) + 1, ci = Math.round(x / cell + (N - 1) / 2), cj = Math.round(z / cell + (N - 1) / 2), l = Math.hypot(sun[0], sun[2]), dx = -sun[0] / l, dz = -sun[2] / l;
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = i * cell, Z = j * cell, t = clamp(X * dx + Z * dz, 0, len), d = Math.hypot(X - dx * t, Z - dz * t), k = (cj + j) * N + ci + i, v = 255 * (1 - dark * smooth(r, r * .55, d) * (1 - .35 * t / (len + .01))); if (v < shadow[k]) shadow[k] = v; } };
  for (const t of towns) for (const h of t.homes) shadowAt(h.pos.x, h.pos.z, 1.75, 2.2, .85);
  { const g = peaks.b.glow = new Uint8Array(N * N), c = cell;
    for (const t of towns) for (const h of t.homes) { const p = t.at(h.a - 1.2, h.s), ci = Math.round(p.x / c + (N - 1) / 2), cj = Math.round(p.z / c + (N - 1) / 2);
      for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const k = (cj + j) * N + ci + i; g[k] = Math.max(g[k], 255 * Math.exp(-(i * i + j * j) * c * c * .42)); } } }

  // ---- sky and the sea of cloud
  { const s = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), mat(`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      NOISE + AIR + `varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=sky(n);float k=fbm(n.xz/(abs(n.y)+.18)*1.3+uTime*.004);c=mix(c,mix(uLow,uSun,.5),smoothstep(.55,.9,k)*smoothstep(.0,.25,n.y)*.45);
      vec2 sp=n.xz/(n.y+.4)*120.,sc=floor(sp);float sh=hash(sc);float st=step(.985,sh)*smoothstep(.22+.16*fract(sh*913.),.04,length(fract(sp)-.5));c+=st*smoothstep(.4,.1,uTop.r)*smoothstep(.05,.4,n.y);gl_FragColor=vec4(c,1.);}`, { side: THREE.BackSide, depthWrite: false }));
    s.renderOrder = -2; s.frustumCulled = false; scene.add(s);
    const g = new THREE.PlaneGeometry(2400, 2400); g.rotateX(-Math.PI / 2);
    const c = new THREE.Mesh(g, mat(`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      NOISE + AIR + `varying vec3 wp;void main(){vec2 p=wp.xz*.017+vec2(uTime*.006,0.);float w=fbm(p*.6);float a=fbm(p+w*1.6),b=fbm(p+w*1.6-uSunDir.xz*.22);float l=clamp((a-b)*2.6+.5,0.,1.);
      vec3 c=mix(mix(uLow,uShade,.3),mix(uLow,vec3(1.)*max(uLow.r,.5),.5),l*.75+a*.25);float d=length(wp-cameraPosition);gl_FragColor=vec4(mix(c,uLow,smoothstep(350.,1100.,d)),1.);}`));
    c.name = 'sea'; scene.add(c); }

  // ---- everything built by hand: one tiny flat shader
  const solid = mat(`attribute vec3 tint;attribute float glow;varying vec3 wp,c,n;varying float e;void main(){vec4 p=vec4(position,1.);vec3 k=normal;c=tint;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;k=mat3(instanceMatrix)*k;c*=.86+.2*fract(instanceMatrix[3].x*7.3);
    #endif
    p=modelMatrix*p;n=normalize(mat3(modelMatrix)*k);wp=p.xyz;e=glow;gl_Position=projectionMatrix*viewMatrix*p;}`,
    AIR + `varying vec3 wp,c,n;varying float e;void main(){vec3 k=normalize(n);vec3 col=c*(uShade*(.78+.35*k.y)+uSun*max(dot(k,uSunDir),0.)*1.02);
    gl_FragColor=vec4(mix(air(col,wp),mix(vec3(1.,.64,.22),vec3(1.,.88,.58),.5+.5*sin(wp.y*9.)),e),1.);}`, { side: THREE.DoubleSide });
  const paint = (g, hex, glow = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = rgb(hex), t = new Float32Array(n * 3), e = new Float32Array(n).fill(glow); for (let i = 0; i < n; i++) t.set([c.x, c.y, c.z], i * 3); g.setAttribute('tint', new THREE.BufferAttribute(t, 3)); g.setAttribute('glow', new THREE.BufferAttribute(e, 1)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g; };
  const join = gs => { const o = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['tint', 3], ['glow', 1]]) { const a = new Float32Array(gs.reduce((n, g) => n + g.attributes[k].array.length, 0)); let q = 0; for (const g of gs) { a.set(g.attributes[k].array, q); q += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, s)); } return o; };
  const box = (w, h, d, x, y, z, c, e) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, e);

  const SNOW = 0xf4f6ff, far = []; // `far` things are hidden while the land is still a brain
  const put = m => { m.frustumCulled = false; far.push(m); scene.add(m); return m; };
  // two kinds of mountain house: a pitched roof, and a flat roof with a parapet
  const house = ([wall, trim], flat) => { const p = [], w = 1.9;
    p.push(box(2.3, .5, 1.75, 0, -.12, 0, 0x7f7683), box(w, .74, 1.25, 0, .46, 0, 0xb3a29d));
    for (let i = 0; i < 15; i++) p.push(box(.17 + (i * 37 % 10) / 60, .09, .03, -.86 + (i * 53 % 100) / 58, .2 + (i % 5) * .13, .63, i % 2 ? 0x988880 : 0xcbbcb4));
    p.push(box(2.08, .06, 1.62, 0, .85, .05, 0x5d3c30), box(w, .62, 1.25, 0, 1.17, 0, wall));
    for (let i = 0; i < 9; i++) p.push(box(.035, .24, .035, -1 + i * .25, .99, .83, trim));
    p.push(box(2.06, .04, .05, 0, 1.12, .83, trim), box(2.06, .03, .1, 0, 1.15, .83, SNOW));
    for (const x of [-.62, 0, .62]) p.push(box(.38, .4, .04, x, 1.18, .63, trim), box(.27, .29, .03, x, 1.18, .655, 0xffffff, 1), box(.025, .29, .03, x, 1.18, .67, trim), box(.46, .05, .12, x, 1.41, .67, trim));
    p.push(box(.4, .57, .04, -.1, .4, .635, trim), box(.28, .47, .03, -.1, .39, .66, 0xffffff, 1), box(.28, .26, .04, .6, .5, .635, trim), box(.2, .18, .03, .6, .5, .66, 0xffffff, 1), box(.04, .3, .3, .955, 1.18, 0, 0xffffff, 1), box(.04, .3, .3, -.955, 1.18, 0, 0xffffff, 1));
    if (flat) { p.push(box(2.1, .1, 1.45, 0, 1.52, 0, 0x5d3c30), box(2.06, .14, 1.41, 0, 1.63, 0, trim), box(2.02, .12, 1.38, 0, 1.74, 0, SNOW), box(.85, .5, .7, -.45, 1.98, -.2, wall), box(.98, .09, .84, -.45, 2.26, -.2, trim), box(.96, .1, .82, -.45, 2.34, -.2, SNOW), box(.24, .24, .03, -.45, 2, .165, 0xffffff, 1)); }
    else { const tri = new THREE.Shape([new THREE.Vector2(-.8, 0), new THREE.Vector2(.8, 0), new THREE.Vector2(0, .62)]);
      p.push(paint(new THREE.ExtrudeGeometry(tri, { depth: 1.86, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-.93, 1.46, 0), wall));
      for (const s of [1, -1]) p.push(paint(new THREE.BoxGeometry(2.4, .07, 1.16).rotateX(s * .66).translate(0, 1.79, s * .43), trim), paint(new THREE.BoxGeometry(2.42, .15, 1.1).rotateX(s * .66).translate(0, 1.89, s * .41), SNOW)); }
    p.push(box(.22, .6, .22, .6, 2.15, -.1, 0x988880), box(.26, .08, .26, .6, 2.48, -.1, SNOW));
    for (let i = 0; i < 14; i++) { const a = i / 14 * 4.2 + 2.05, r = 2.15; p.push(paint(new THREE.DodecahedronGeometry(.17 + (i * 7 % 5) * .02).scale(1.3, .8, 1).translate(Math.cos(a) * r, .02, Math.sin(a) * r), i % 3 ? 0x8f8790 : SNOW)); }
    return join(p); };
  const SCALE = .86, looks = [[0xf3e6d8, 0x8a3b2c], [0xf6ead9, 0x2f6b74], [0xefdcc3, 0xb06a2c], [0xf2e8e2, 0x44508a]], o = new THREE.Object3D();
  const stand = (t, h) => { o.position.copy(h.pos); o.position.y += .12; o.rotation.set(0, t.face + h.turn, 0); o.scale.setScalar(SCALE); o.updateMatrix(); return o.matrix; };
  { const kinds = looks.flatMap(l => [house(l, false), house(l, true)]), lots = kinds.map(() => []);
    towns.forEach((t, i) => t.homes.forEach((h, j) => { h.m = stand(t, h).clone(); if (special[0] === i && special[1] === j) return; lots[((i * 3 + j) % 4) * 2 + ((j * 5 + i) % 3 === 0 ? 1 : 0)].push(h.m); }));
    kinds.forEach((g, k) => { if (!lots[k].length) return; const m = new THREE.InstancedMesh(g, solid, lots[k].length); lots[k].forEach((x, i) => m.setMatrixAt(i, x)); put(m); }); }
  // ---- one home is a room held up by six pillars on one foundation
  const pillars = (() => {
    const group = new THREE.Group(), part = gs => new THREE.Mesh(join(gs), solid), X = i => (i - 2.5) * .5, TALL = 1.15, BASE = .34;
    const strong = [], weak = [], room = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) strong.push(box(.4, .19, 1.9, -1.64 + i * .4 + (r ? .05 : 0), .02 + r * .2, 0, (i + r) % 3 ? 0xb39d95 : 0x94817c));
    strong.push(box(3.5, .06, 1.95, 0, .31, 0, 0xcdbab0));
    for (let i = 0; i < 6; i++) { const g = new THREE.BoxGeometry(.4, .1, 1.3 - (i % 3) * .2); g.rotateZ((i % 2 ? 1 : -1) * .09); g.rotateY((i * 37 % 10 - 5) * .03); weak.push(paint(g.translate(X(i), .27, 0), i % 2 ? 0x8a7772 : 0x74635f)); }
    room.push(box(3.3, .12, 1.7, 0, 0, 0, 0x6b4436), box(2.9, .8, 1.3, 0, .46, 0, 0xf0ddc8));
    for (let i = 0; i < 13; i++) room.push(box(.035, .24, .035, -1.56 + i * .26, .17, .81, 0x7d4a37)); room.push(box(3.2, .04, .05, 0, .3, .81, 0x7d4a37));
    for (const x of [-1, -.35, .35, 1]) room.push(box(.4, .46, .04, x, .5, .655, 0x74402f), box(.3, .36, .03, x, .5, .68, 0xffffff, 1), box(.025, .36, .03, x, .5, .695, 0x74402f), box(.3, .025, .03, x, .52, .695, 0x74402f));
    room.push(box(.04, .34, .34, 1.455, .5, 0, 0xffffff, 1), box(.04, .34, .34, -1.455, .5, 0, 0xffffff, 1));
    const tri = new THREE.Shape([new THREE.Vector2(-.8, 0), new THREE.Vector2(.8, 0), new THREE.Vector2(0, .62)]);
    room.push(paint(new THREE.ExtrudeGeometry(tri, { depth: 2.86, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-1.43, .86, 0), 0xe3cdb8));
    for (const s of [1, -1]) room.push(paint(new THREE.BoxGeometry(3.5, .07, 1.2).rotateX(s * .66).translate(0, 1.18, s * .45), 0x6d5a6b), paint(new THREE.BoxGeometry(3.46, .06, 1.06).rotateX(s * .66).translate(0, 1.24, s * .42), 0xf6eef0));
    const top = part(room), sm = part(strong), wm = part(weak); group.add(top, sm, wm);
    // each pillar is a front and a back post, split in two so that it can break
    const posts = Array.from({ length: 6 }, (_, i) => { const g = new THREE.Group(), h = TALL / 2, mk = up => part([.62, -.62].flatMap(z => [paint(new THREE.CylinderGeometry(.085, .095, h, 9).translate(0, h / 2, z), 0xb5674a), box(.26, .07, .26, 0, up ? h - .03 : .03, z, 0xe0b48c)])); const lo = mk(0), hi = mk(1); hi.position.y = h; g.add(lo, hi); g.position.set(X(i), BASE, 0); group.add(g); return { g, lo, hi, k: 0 }; });
    const st = { broken: Array(6).fill(false), firm: true, fall: 0, firmness: 1, tilt: 0, sag: 0 };
    scene.add(group);
    return { group, top, st, down: () => st.broken.filter(Boolean).length > (st.firm ? 2 : 0),
      step(dt) { const down = this.down(), e = (v, to, r) => still ? to : v + (to - v) * (1 - Math.exp(-dt * r));
        // falling speeds up, rebuilding is gentle
        st.fall = still ? +down : down ? Math.min(1, st.fall + dt * (.35 + st.fall * 3.4)) : e(st.fall, 0, 2.6); st.firmness = e(st.firmness, +st.firm, 4);
        const n = st.broken.filter(Boolean).length, lean = st.broken.reduce((s, b, i) => s + (b ? X(i) : 0), 0);
        st.tilt = e(st.tilt, down ? (lean > 0 ? -.13 : .13) : -lean * .028, down ? 5 : 3); st.sag = e(st.sag, down ? 0 : n * .02, 4);
        const f = st.fall, base = BASE - (1 - st.firmness) * .06;
        top.position.y = lerp(base + TALL + .05 - st.sag, .56, f); top.position.z = f * .16; top.rotation.z = st.tilt; top.rotation.x = f * .07;
        sm.scale.setScalar(Math.max(.001, st.firmness)); wm.scale.setScalar(Math.max(.001, 1 - st.firmness)); sm.visible = st.firmness > .02; wm.visible = st.firmness < .98;
        posts.forEach((p, i) => { p.k = e(p.k, +st.broken[i], 6); const s = i % 2 ? 1 : -1, k = p.k * (1 - f); p.g.position.y = base; p.g.scale.y = 1 - f * .1;
          p.lo.rotation.z = s * (k * .2 + f * 1.15); p.hi.rotation.z = -s * (k * .36 + f * 1.4); p.hi.position.set(-s * k * .11 + s * f * .3, lerp(TALL / 2, .04, f) - k * .03, f * (i % 3) * .3); }); } };
  })();

  { const t = towns[special[0]]; pillars.group.applyMatrix4(stand(t, t.homes[special[1]])); far.push(pillars.group); }

  // ---- a white stupa at the heart of each village, with prayer flags
  { const g = join([box(1.9, .35, 1.9, 0, .1, 0, 0xe9e6ea), box(1.5, .3, 1.5, 0, .42, 0, 0xf4f1f0), box(1.15, .25, 1.15, 0, .7, 0, 0xf4f1f0), paint(new THREE.SphereGeometry(.55, 14, 8).translate(0, 1.15, 0), 0xfaf7f4), box(.36, .3, .36, 0, 1.75, 0, 0xd99a3a), paint(new THREE.ConeGeometry(.17, .85, 8).translate(0, 2.3, 0), 0xe0a63f), paint(new THREE.SphereGeometry(.08, 8, 6).translate(0, 2.76, 0), 0xffc95c)]);
    const m = new THREE.InstancedMesh(g, solid, towns.length), poles = [], pos = [], col = [], fl = [], hues = [0x2f6fc4, 0xf7f4ee, 0xd2392f, 0x2e9a5b, 0xf2b632].map(rgb);
    towns.forEach((t, i) => { o.position.copy(t.centre); o.rotation.set(0, t.face, 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      const top = t.centre.clone().add(V3(0, 2.7, 0));
      for (const [a, s] of [[-15.5, -8], [-15.5, 8], [-7, -9.5], [-7, 9.5]]) { const p = t.at(a, s); poles.push(p); const e = p.clone().add(V3(0, 2.7, 0)), n = 22;
        for (let k = 1; k < n; k++) { const at = u => top.clone().lerp(e, u).add(V3(0, -Math.sin(u * Math.PI) * .75, 0)), A = at(k / n), B = at((k + .8) / n), c = hues[k % 5], q = [[A, 0], [B, 0], [B, 1], [A, 0], [B, 1], [A, 1]];
          for (const [v, d] of q) { pos.push(v.x, v.y - d * .3, v.z); col.push(c.x, c.y, c.z); fl.push(d * (1 + k * .37)); } } } });
    put(m); const pg = join([paint(new THREE.CylinderGeometry(.035, .05, 3, 6).translate(0, 1.3, 0), 0x6b4a3c)]), pm = new THREE.InstancedMesh(pg, solid, poles.length); poles.forEach((p, i) => pm.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z))); put(pm);
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setAttribute('tint', new THREE.Float32BufferAttribute(col, 3)); f.setAttribute('flap', new THREE.Float32BufferAttribute(fl, 1));
    put(new THREE.Mesh(f, mat(`attribute vec3 tint;attribute float flap;uniform float uTime,uWind;varying vec3 wp,c;void main(){vec3 p=position;float k=step(.001,flap);p.x+=k*sin(uTime*(2.+uWind*3.)+flap*9.+p.z)*.12*(.5+uWind);p.z+=k*cos(uTime*(2.3+uWind*3.)+flap*7.)*.1;c=tint;wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      AIR + `varying vec3 wp,c;void main(){gl_FragColor=vec4(air(c*(uShade*.75+uSun*.55),wp),1.);}`, { side: THREE.DoubleSide }))); }

  // ---- snow-laden trees around the villages and beside the trails
  { const cones = [[.62, 1.1, .75, 0x3f5650], [.48, .95, 1.3, 0x48625a], [.32, .8, 1.8, 0x547066]];
    const t = join(cones.flatMap(([r, h, y, c]) => [paint(new THREE.ConeGeometry(r, h, 7).translate(0, y, 0), c), paint(new THREE.ConeGeometry(r * .74, h * .74, 7).translate(.02, y + h * .17, 0), SNOW)]).concat(paint(new THREE.CylinderGeometry(.07, .1, .6, 5).translate(0, .15, 0), 0x5e4038)));
    const max = small ? 1300 : 3200, m = new THREE.InstancedMesh(t, solid, max), paths = trails.flatMap(t => t.path); let k = 0, seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 60000 && k < max; i++) { let x, z; if (i % 5 < 3) { const v = towns[i % 6], d = 10 + r() ** 1.4 * 34, a = r() * 6.283; x = v.x + Math.cos(a) * d; z = v.z + Math.sin(a) * d; } else { const p = paths[r() * paths.length | 0]; x = p[0] + (r() - .5) * 26; z = p[1] + (r() - .5) * 26; }
      const y = ground(x, z); if (y < 8 || y > 23) continue;
      if (towns.some(v => { const X = x - v.x, Z = z - v.z, a = X * v.dx + Z * v.dz, s = Math.abs(-X * v.dz + Z * v.dx); return a > -28 && a < 21 && s < 11.5 + Math.max(0, a) * .1; })) continue;
      if (paths.some(p => Math.abs(p[0] - x) < 1.3 && Math.abs(p[1] - z) < 1.3)) continue;
      const sl = Math.hypot(ground(x + .7, z) - ground(x - .7, z), ground(x, z + .7) - ground(x, z - .7)) / 1.4;
      if (sl > .95 || Math.sin(x * .3) + Math.cos(z * .33) + r() * 1.4 < .5) continue;
      const big = .5 + r() * .65; shadowAt(x, z, .8 * big, 1.6 * big, .7); o.position.set(x, y - .1, z); o.scale.setScalar(big); o.rotation.set(0, r() * 6, 0); o.updateMatrix(); m.setMatrixAt(k++, o.matrix); }
    m.count = k; put(m); }

  // ---- the land: one mesh, two shapes
  { const n = small ? 420 : 720, pos = new Float32Array(n * n * 3), h1 = new Float32Array(n * n), idx = new Uint32Array((n - 1) * (n - 1) * 6); let q = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = (i / (n - 1) - .5) * W, z = (j / (n - 1) - .5) * W;
      pos[k * 3] = x; pos[k * 3 + 1] = sample(brain.h, x, z); pos[k * 3 + 2] = z; h1[k] = ground(x, z);
      if (i < n - 1 && j < n - 1) { idx.set([k, k + n, k + 1, k + 1, k + n, k + n + 1], q); q += 6; } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('h1', new THREE.BufferAttribute(h1, 1)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = mat(`attribute float h1;uniform float uMorph;varying vec3 wp;varying float hb;void main(){vec3 p=position;hb=p.y;p.y=mix(p.y,h1,uMorph);wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      NOISE + AIR + `uniform sampler2D tA,tB;varying vec3 wp;varying float hb;
      void main(){vec2 uv=wp.xz/${W}.+.5;vec4 a=texture2D(tA,uv),b=texture2D(tB,uv);vec2 na=a.xy*2.-1.,nb=b.xy*2.-1.;
       // brain: soft, lit from within the folds
       vec3 n0=normalize(vec3(na.x,sqrt(max(.02,1.-dot(na,na))),na.y));float l0=dot(n0,uSunDir)*.5+.5;float steep=1.-n0.y;
       float groove=smoothstep(.12,.62,steep);
       vec3 c0=mix(vec3(.62,.38,.47),vec3(1.,.87,.79),smoothstep(.28,.95,l0));
       float pulse=pow(.5+.5*sin(uTime*.9-length(wp.xz)*.09+vn(wp.xz*.06)*9.),6.);
       c0=mix(c0,vec3(.72,.33,.36),groove*.5);c0+=vec3(1.,.56,.22)*groove*(.12+.75*pulse);
       // the Himalayas: deep snow on everything that can hold it, dark rock where it cannot
       float dist=length(wp-cameraPosition),fine=smoothstep(110.,20.,dist);
       float g=fbm(wp.xz*.55+wp.y*.35),g2=fbm(wp.xz*1.9+vec2(wp.y,-wp.y)*1.7);
       vec3 n1=normalize(vec3(nb.x,sqrt(max(.02,1.-dot(nb,nb))),nb.y));float slope=n1.y;
       n1=normalize(n1+vec3(vn(wp.xz*1.3+wp.y)-.5,0.,vn(wp.zx*1.4+wp.y)-.5)*(.16+.24*smoothstep(.85,.6,slope)));
       // wind-carved drifts on the flatter snow
       float dr=fbm(wp.xz*vec2(.55,.3)),dx=fbm((wp.xz+vec2(.5,0.))*vec2(.55,.3))-dr,dz=fbm((wp.xz+vec2(0.,.5))*vec2(.55,.3))-dr;n1=normalize(n1-vec3(dx,0.,dz)*2.1*smoothstep(150.,25.,dist)*smoothstep(.7,.9,slope));
       float lit=max(dot(n1,uSunDir),0.)*b.z*a.w;
       float ledge=fbm(vec2(wp.y*.9+g*3.,(wp.x-wp.z)*.35+g*2.));
       float snow=smoothstep(.46,.56,slope+(g-.5)*.34+(g2-.5)*.26+(ledge-.5)*.3);
       vec3 rock=mix(vec3(.27,.26,.33),vec3(.50,.44,.45),g2)*(.75+.4*ledge);
       vec3 white=vec3(.98,.985,1.)*(.95+.05*mix(1.,g2,fine));
       float ao=.72+.28*smoothstep(-.1,.7,slope);
       vec3 c1=mix(rock,white,snow)*(uShade*(.60+.36*n1.y)*ao*(.8+.2*a.w)+uSun*lit*.80);
       c1+=uSun*snow*lit*step(.985,hash(floor(wp.xz*22.)))*fine*.35;
       c1+=mix(rock,white,snow)*vec3(1.,.52,.18)*b.w*.62;
       c1=mix(c1,1.-exp(-c1*2.)*.55,smoothstep(.7,1.25,c1));
       vec3 c=mix(c0,c1,smoothstep(.2,.8,uMorph));
       float mist=fbm(wp.xz*.036+vec2(uTime*.012,0.));
       c=mix(c,mix(uLow,vec3(1.),.32),(1.-uMorph)*smoothstep(9.,-1.,hb+(mist-.5)*13.));
       gl_FragColor=vec4(air(c,wp),1.);}`,
      { uniforms: { tA: { value: normals(brain.h, brain.b) }, tB: { value: normals(peaks.h, peaks.b) } } });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; scene.add(mesh); }

  // ---- lights, trails, smoke, snow: soft points
  const points = (pos, a, vs, fs, blending = THREE.NormalBlending, extra = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 1));
    const m = new THREE.Points(g, mat('attribute float a;varying float v;uniform float uTime,uMorph,uPx,uWind,uSnow,uDpr,uHigh;' + vs, NOISE + AIR + 'varying float v;uniform float uSnow;' + fs, { transparent: true, depthWrite: false, blending, ...extra })); m.frustumCulled = false; return m; };
  const LAMP = [`void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=a;gl_PointSize=min(uPx*a/-p.z,uPx*.5);gl_Position=projectionMatrix*p;}`,
    `void main(){float r=length(gl_PointCoord-.5)*2.;float g=pow(max(1.-r,0.),2.6);gl_FragColor=vec4(vec3(1.,.62,.24)*g*(.72+.06*sin(uTime*2.+v*40.))*(1.-uHigh),1.);}`, THREE.AdditiveBlending];
  { const pos = [], a = [], smoke = [], sa = [];
    towns.forEach((t, i) => t.homes.forEach((h, j) => { if (special[0] === i && special[1] === j) return;
      for (const [x, y, z, s] of [[-.62, 1.18, .8, 1], [0, 1.18, .8, 1], [.62, 1.18, .8, 1], [-.1, .4, .85, 1.3], [0, .9, 1, 3.2]]) { const v = V3(x, y, z).applyMatrix4(h.m); pos.push(v.x, v.y, v.z); a.push(s); }
      const c = V3(.6, 2.5, -.1).applyMatrix4(h.m); for (let k = 0; k < 11; k++) { smoke.push(c.x, c.y, c.z); sa.push((k + (j * .37 % 1)) / 11); } }));
    put(points(pos, a, ...LAMP));
    pillars.top.add(points([-1, .5, .85, -.35, .5, .85, .35, .5, .85, 1, .5, .85, 0, .1, 1], [1, 1, 1, 1, 3], ...LAMP));
    put(points(smoke, sa, `void main(){float t=fract(a+uTime*.045);vec3 q=position+vec3(t*t*1.8*uWind+sin(t*7.+uTime*.3+position.x)*.14*t,t*2.7,sin(t*5.+a*9.)*.16*t);vec4 p=viewMatrix*vec4(q,1.);v=t;gl_PointSize=min(uPx*(.2+t*1.1)/-p.z,uPx*.3);gl_Position=projectionMatrix*p;}`,
      `void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(uLow,vec3(1.),.3)*.96,smoothstep(1.,0.,r)*.26*smoothstep(0.,.12,v)*(1.-v)*(1.-uHigh));}`)); }

  // ---- the mind map itself: threads from the summit to every village, and paths from its heart to every home
  const DOT = (min, alpha) => [`void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=a;gl_PointSize=max(uPx*.15/-p.z,uDpr*${min.toFixed(1)});gl_Position=projectionMatrix*p;gl_Position.z-=.0006*gl_Position.w;}`,
    `void main(){float r=length(gl_PointCoord-.5)*2.;float on=${alpha};float run=pow(.5+.5*sin(uTime*1.6-v*18.),10.);gl_FragColor=vec4(mix(vec3(.90,.33,.10),vec3(1.,.80,.36),run),smoothstep(1.,.55,r)*on*smoothstep(.75,1.,uMorph));}`];
  { const top = V3(root.x, root.y + 1.5, root.z), arcs = [], aa = [], ways = [], wa = [], trod = [], ta = [];
    for (const t of towns) { const e = t.centre.clone().add(V3(0, 3, 0)), n = 260; for (let i = 0; i <= n; i++) { const u = i / n, p = top.clone().lerp(e, u); p.y += Math.sin(u * Math.PI) * 13; p.y = Math.max(p.y, ground(p.x, p.z) + 1.5); arcs.push(p.x, p.y, p.z); aa.push(u); }
      for (const h of t.homes) { const d = t.at(h.a - 1.5, h.s), L = d.distanceTo(t.centre), n = Math.ceil(L / .55), bend = V3(-(d.z - t.centre.z), 0, d.x - t.centre.x).multiplyScalar(.12 * Math.sign(h.s || 1)); for (let i = 2; i <= n; i++) { const u = i / n, x = lerp(t.centre.x, d.x, u) + bend.x * Math.sin(u * 3.14), z = lerp(t.centre.z, d.z, u) + bend.z * Math.sin(u * 3.14); ways.push(x, ground(x, z) + .1, z); wa.push(u); } } }
    for (const t of trails) t.path.forEach(([x, z], i) => { if (i % 2 === 0 && i > 2 && i < t.path.length - 3) { trod.push(x, ground(x, z) + .14, z); ta.push(i / t.path.length); } });
    put(points(arcs, aa, ...DOT(3.2, 'uHigh'))); put(points(ways, wa, ...DOT(1.3, '.95'))); put(points(trod, ta, ...DOT(1.8, '.8'))); }

  // ---- cloud drifting between the peaks, and snow blowing off the summits
  { const list = []; let seed = 9; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    while (list.length < (small ? 16 : 34)) { const x = (r() - .5) * 250, z = (r() - .5) * 290; if (towns.some(t => Math.hypot(t.x - x, t.z - z) < 30)) continue; list.push([x, Math.max(16, ground(x, z) * .55 + 9) + r() * 8, z, 13 + r() * 15, r(), 1]); }
    list.push([root.x + 5, root.y - 1, root.z - 2, 9, .3, 2]); for (const t of towns) { let b = null; for (let a = 40; a < 74; a += 1) for (let s = -9; s < 10; s += 1.5) { const p = t.at(a, s); if (!b || p.y > b.y) b = p; } t.peak = b; list.push([b.x + 3.5, b.y - .6, b.z - 1, 6, r(), 2]); }
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(l => l.slice(0, 4))), 4)); g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(l => l.slice(4))), 2)); g.instanceCount = list.length;
    const m = new THREE.Mesh(g, mat(`attribute vec4 at;attribute vec2 kind;uniform float uTime;varying vec2 u,k;varying vec3 wp;void main(){vec3 c=at.xyz;c.x+=kind.y<1.5?sin(uTime*.03+kind.x*40.)*9.:0.;vec4 p=viewMatrix*vec4(c,1.);p.xy+=position.xy*at.w;u=position.xy*vec2(1.,2.);k=vec2(kind.x,kind.y);wp=c;gl_Position=projectionMatrix*p;}`,
      NOISE + AIR + `varying vec2 u,k;varying vec3 wp;void main(){float r=length(u);if(r>1.)discard;float n=fbm(u*vec2(1.7,1.1)+k.x*50.+vec2(-uTime*(k.y>1.5?.35:.02),0.));float a=smoothstep(1.,.15,r)*smoothstep(.28,.78,n);
      a*=smoothstep(7.,30.,length(wp-cameraPosition))*(k.y>1.5?.55:.62)*smoothstep(.8,1.,uMorph);vec3 c=mix(mix(uLow,uShade,.22),mix(uLow,uSun,.35)+.08,smoothstep(-.6,.7,u.y+n*.5));gl_FragColor=vec4(min(air(c,wp),1.),a);}`, { transparent: true, depthWrite: false }));
    m.renderOrder = 3; put(m); }
  { const pos = [], a = [], n = small ? 1500 : 4000; for (let i = 0; i < n; i++) { pos.push(Math.random() * 24, Math.random() * 14, Math.random() * 24); a.push(Math.random()); }
    const m = put(points(pos, a, `void main(){vec3 q=position;q.y-=uTime*(.35+a*.5)*(.6+uSnow);q.x+=uTime*uWind*(1.+a);q.z+=sin(uTime*.5+a*20.)*.5;vec3 b=vec3(24.,14.,24.);q=mod(q-cameraPosition,b)-b*.5+cameraPosition;vec4 p=viewMatrix*vec4(q,1.);v=step(a,uSnow);gl_PointSize=min(uPx*(.03+.035*a)*(1.+uSnow*.7)/-p.z,uPx*.016);gl_Position=projectionMatrix*p;}`,
      `void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.99,.98,smoothstep(1.,.2,r)*.85*v*(1.-uHigh));}`)); m.renderOrder = 4; }

  // ---- the cloud the brain dissolves into
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(`varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    NOISE + AIR + `uniform float uVeil,uAspect;varying vec2 u;void main(){vec2 p=vec2(u.x*uAspect,u.y);vec2 q=p/(.45+uMorph*1.2)+vec2(0.,uMorph*1.4);float n=fbm(q*1.6+uTime*.02),m=fbm(q*3.1-n);
    float a=clamp(uVeil*2.1-(1.-(n*.6+m*.4))*1.25*(1.4-uVeil*.7),0.,1.);gl_FragColor=vec4(mix(mix(uLow,uShade,.2),mix(uLow,vec3(1.),.6),smoothstep(.25,.75,n*.5+m*.5)),a);}`, { transparent: true, depthTest: false, depthWrite: false }));
  veil.frustumCulled = false; veil.renderOrder = 10; scene.add(veil);

  // ---- the camera. A place is { kind: 'brain' | 'map' | 'village' | 'home', v, j }
  let vw = 0, vh = 0, here = { kind: 'brain' }, trip = null, ax = 0, ay = 0, gx = 0, gy = 0, zoom = 1, gz = 1, morph = 0, sky = skies.day, wet = null;
  const Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), UP = V3(0, 1, 0), tall = () => clamp((1.25 - camera.aspect) / .75);
  const look = (p, t) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, t, UP));
  const lift = (p, h) => { p.y = Math.max(p.y, ground(p.x, p.z) + h); return p; };
  function pose(w) { const k = tall();
    if (w.kind === 'brain' || w.kind === 'map') { const brainy = w.kind === 'brain', fov = lerp(36, 44, k), f = Math.tan(fov * Math.PI / 360), D = Math.max(brainy ? 170 / f : 130 / f, (brainy ? 112 : 94) / (f * camera.aspect)) * (brainy ? 1 : zoom), e = brainy ? 1.2 : clamp(lerp(.82, 1.06, k) + ay * .5, .45, 1.35), y = brainy ? Math.sin(U.uTime.value * .1) * .04 : ax * 1.6;
      const T = V3(brainy ? 0 : 2, brainy ? 8 : 12, brainy ? 0 : lerp(4, 0, k)); return { pos: V3(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)).multiplyScalar(D).add(T), at: T, fov, off: brainy ? [-.17 * (1 - k), -.09 * k] : [0, lerp(-.01, -.015, k)] }; }
    const t = towns[w.v];
    if (w.kind === 'village') return { pos: lift(t.at(lerp(-28, -33, k), lerp(-3, 0, k), 0).setY(t.y + 8), 2.4), at: t.at(8, 0, 0).setY(t.y + lerp(5, 6, k)), fov: lerp(46, 58, k), off: [-.12 * (1 - k), -.02 * k] };
    const h = t.homes[w.j], big = special[0] === w.v && special[1] === w.j ? 1.28 : 1, d = lerp(5.6, 6.6, k) * big, side = h.s >= 0 ? -1.5 : 1.5;
    return { pos: lift(t.at(h.a - d, h.s + side).setY(h.pos.y + 1.5 * big), .9), at: h.pos.clone().add(V3(0, 1.35 * big, 0)), fov: lerp(46, 54, k), off: [-.18 * (1 - k), -.13 * k] }; }
  const eased = u => Math.min(1, u * u * u * (u * (u * 6 - 15) + 10)); // rounding can pass 1, and the curve has nothing there
  function curveTo(from, to, w) { const was = here, a = from.pos, b = to.pos, pts = [a.clone()];
    if (w.kind === 'village' && (was.kind === 'village' || was.kind === 'home') && was.v !== w.v) { const t = trails.find(t => t.a === was.v && t.b === w.v || t.b === was.v && t.a === w.v);
      if (t) { let p = t.a === was.v ? t.path : [...t.path].reverse(); p = p.slice(7, -9); const n = Math.max(3, Math.round(p.length / 9)); // follow the trail between the mountains, a few metres up
          const hs = Array.from({ length: n + 1 }, (_, i) => { const [x, z] = p[Math.round(i / n * (p.length - 1))]; let y = 0; for (let s = -5; s <= 5; s += 2.5) for (let q = -5; q <= 5; q += 2.5) y = Math.max(y, ground(x + s, z + q) - Math.hypot(s, q) * .5); return V3(x, y + 4.2, z); });
          hs.forEach((v, i) => { if (i && i < n) v.y = Math.max(v.y, (hs[i - 1].y + hs[i + 1].y) / 2); }); pts.push(...hs); pts.push(b.clone()); return { curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), scenic: true }; } }
    if (w.kind === 'village' && was.kind === 'map') { const t = towns[w.v]; pts.push(lift(t.at(-78, -14).setY(58), 8), lift(t.at(-44, -6).setY(24), 6)); }
    else if (w.kind === 'map') pts.push(a.clone().lerp(b, .12).setY(a.y + 34));
    else { const m = a.clone().lerp(b, .5); m.y = Math.max(m.y, ground(m.x, m.z) + 1.6) + a.distanceTo(b) * .1; pts.push(m); }
    pts.push(b.clone()); return { curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal') }; }
  let cur = null; const now = () => ({ pos: cur.pos.clone(), q: cur.q.clone(), fov: cur.fov, off: [...cur.off] });
  function travel(w, jump) { if (cur === null || jump || still) { here = w; trip = null; ax = ay = gx = gy = 0; zoom = gz = 1; morph = w.kind === 'brain' ? 0 : 1; cur = null; return; }
    const from = now(); zoom = gz = 1; ax = ay = gx = gy = 0; const to = pose(w), c = curveTo(from, to, w), L = c.curve.getLength();
    const intro = here.kind === 'brain' || w.kind === 'brain'; trip = { ...c, from, w, t: 0, rate: 1, m0: morph, dur: intro ? 5.2 : c.scenic ? clamp(L / 13, 7, 12) : w.kind === 'map' ? 3.6 : here.kind === 'map' ? 5 : clamp(1.3 + L / 14, 1.7, 4) }; here = w; }
  function step(dt) { const k = 1 - Math.exp(-dt * 6); ax += (gx - ax) * k; ay += (gy - ay) * k; zoom += (gz - zoom) * k;
    const e = pose(here), q = look(e.pos, e.at), time = U.uTime.value;
    if (!trip) cur = { pos: e.pos, q, fov: e.fov, off: e.off };
    else { trip.t = Math.min(1, trip.t + dt * trip.rate / trip.dur); const u = trip.scenic ? lerp(trip.t, eased(trip.t), .8) : eased(trip.t), p = trip.curve.getPointAt(u);
      const morphing = trip.m0 < 1 || here.kind === 'brain'; if (morphing) morph = lerp(trip.m0, here.kind === 'brain' ? 0 : 1, smooth(.18, .72, trip.t)); else lift(p, 1.3);
      let r; if (trip.scenic) { const a = trip.curve.getPointAt(Math.min(1, u + .075)), b = trip.curve.getPointAt(Math.min(1, u + .15)); a.lerp(b, .5); if (a.distanceTo(p) < 1) a.copy(e.at); const along = look(p, a.setY(lerp(a.y, p.y, .35) + .6)); r = trip.from.q.clone().slerp(along, smooth(0, .2, u)).slerp(q, smooth(.72, 1, u)); }
      else r = trip.from.q.clone().slerp(q, smooth(.05, .92, u));
      const m = smooth(0, 1, u); cur = { pos: p, q: r, fov: lerp(trip.from.fov, e.fov, m) + (trip.scenic ? Math.sin(u * Math.PI) * 9 : 0), off: [0, 1].map(i => lerp(trip.from.off[i], e.off[i], m) * (trip.scenic ? 1 - Math.sin(u * Math.PI) * .9 : 1)) };
      if (trip.t >= 1) trip = null; }
    camera.position.copy(cur.pos); camera.quaternion.copy(cur.q);
    if (here.kind === 'village' || here.kind === 'home') { camera.quaternion.premultiply(Q.setFromAxisAngle(UP, -ax * .9)); camera.quaternion.multiply(Q.setFromAxisAngle(V3(1, 0, 0), ay * .4)); if (!still && !trip) camera.position.y += Math.sin(time * .5) * .05; }
    camera.fov = cur.fov; camera.setViewOffset(vw, vh, cur.off[0] * vw, cur.off[1] * vh, vw, vh); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    U.uMorph.value = morph; U.uVeil.value = morph > 0 && morph < 1 ? Math.sin(morph * Math.PI) * .72 : 0; veil.visible = U.uVeil.value > .01; U.uHigh.value = smooth(45, 130, cur.pos.y);
    scene.getObjectByName('sea').position.y = lerp(0, 4.5, morph); for (const f of far) f.visible = morph > .9; U.uPx.value = vh * dpr / (2 * Math.tan(camera.fov * Math.PI / 360)); }
  function weather(k) { const w = wet || sky; for (const [u, c] of [['uTop', w.top], ['uLow', w.low], ['uSun', w.sun], ['uShade', w.shade]]) U[u].value.lerp(rgb(c), k); for (const [u, c] of [['uFog', w.fog], ['uSnow', w.snow], ['uWind', w.wind]]) U[u].value = lerp(U[u].value, c, k); }
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (w === vw && h === vh) return; vw = w; vh = h; renderer.setSize(w, h, false); camera.aspect = w / h; U.uAspect.value = w / h; U.uDpr.value = dpr; }
  const spot = V3(0, 0, 0), project = p => { spot.copy(p).project(camera); return { x: (spot.x + 1) / 2 * vw, y: (1 - spot.y) / 2 * vh, ok: spot.z < 1 }; };
  const marks = { root: V3(root.x, root.y + 3, root.z), villages: towns.map(t => t.centre.clone().add(V3(0, 5, 0))), homes: towns.map(t => t.homes.map(h => h.pos.clone().add(V3(0, 3, 0)))) };
  function draw(dt) { resize(); U.uTime.value += still ? 0 : dt; weather(still || !cur ? 1 : 1 - Math.exp(-dt * 1.1)); pillars.step(dt); step(dt); renderer.render(scene, camera); onframe({ here, moving: !!trip, progress: trip ? trip.t : 1, project, marks }); }
  let last = 0, slow = 0, count = 0;
  function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || .016);
    // drop resolution on devices that cannot keep up
    if (last && t - last < 500) { slow += t - last; if (++count === 50) { if (slow / 50 > 24 && dpr > .8) { dpr = Math.max(.75, dpr * .8); renderer.setPixelRatio(dpr); vw = 0; } slow = count = 0; } } last = t; draw(dt); }
  const again = () => { if (still) draw(0); };
  return {
    begin() { draw(0); if (still) addEventListener('resize', again); else requestAnimationFrame(loop); },
    go(w, { sky: s, jump = false } = {}) { sky = skies[s] || sky; wet = null; travel(w, jump); if (jump) weather(1); again(); },
    hurry() { if (trip) trip.rate = 3.5; },
    turn(dx, dy) { if (trip) return; const free = here.kind === 'map'; gx = free ? gx - dx * 1.6 : clamp(gx - dx, -.7, .7); gy = clamp(gy + dy, -.8, .6); again(); if (still) { ax = gx; ay = gy; draw(0); } },
    zoom(f) { gz = clamp(gz * f, .5, 1.12); if (still) { zoom = gz; draw(0); } },
    weather(name) { wet = skies[name]; again(); },
    pillars(broken, firm) { Object.assign(pillars.st, { broken, firm }); again(); return pillars.down(); },
    neighbours: v => trails.filter(t => t.a === v || t.b === v).map(t => t.a === v ? t.b : t.a),
  };
}
