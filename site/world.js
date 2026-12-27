import * as THREE from './vendor/three.module.min.js';
import { END, LANTERNS, STEP, lanterns } from './notes.js';
import { homes, sun, trail } from './place.js';
const place = homes[0], place2 = homes[1];

const W = 240, N = 1024;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rgb = h => new THREE.Vector3((h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);

// Outer weather. The lamp in the house is not in this list on purpose: it never changes.
export const weathers = [
  { name: 'Clear dawn', top: 0x8fa9c9, low: 0xffd9b8, sun: 0xffd3a0, shade: 0x7d6a92, fog: .0062, snow: .12, wind: .35, line: 'Clear dawn outside. The lamp is lit.' },
  { name: 'Snowstorm', top: 0xa9a3b4, low: 0xd9cdd3, sun: 0xd8c8cb, shade: 0x857c98, fog: .026, snow: 1, wind: 1.7, line: 'A snowstorm outside. The lamp has not moved.' },
  { name: 'Burning dusk', top: 0x6b4a78, low: 0xff9a78, sun: 0xff9668, shade: 0x5d3f6b, fog: .009, snow: .1, wind: .6, line: 'A burning dusk outside. The lamp is just as warm.' },
  { name: 'Deep night', top: 0x1c1830, low: 0x4b3c61, sun: 0x7f7fb0, shade: 0x2c2545, fog: .010, snow: .2, wind: .25, line: 'Deep night outside. The same lamp, the same light.' },
];

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s/.94;}
`;
const AIR = `
uniform vec3 uTop,uLow,uSun,uShade,uSunDir;uniform float uFog,uTime,uMorph,uWind;
vec3 sky(vec3 d){float h=clamp(d.y*1.7+.12,0.,1.);vec3 c=mix(uLow,uTop,pow(h,.7));float s=max(dot(d,uSunDir),0.);return c+uSun*(pow(s,6.)*.16+pow(s,90.)*.35);}
vec3 air(vec3 col,vec3 wp){vec3 v=wp-cameraPosition;float d=length(v);float f=1.-exp(-d*uFog*mix(.12,1.,uMorph));
 float low=smoothstep(11.,3.,wp.y)*uMorph*(1.-exp(-d*.035));vec3 fc=mix(uLow,sky(normalize(vec3(v.x,abs(v.y)*.4,v.z))),.45);return mix(col,fc,clamp(f+low*.75,0.,1.));}
`;

async function readLand(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, N, N).data, h = new Float32Array(N * N), b = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { h[i] = ((d[i * 4] << 8 | d[i * 4 + 1]) >> 2) / 16383 * 70 - 10; b[i] = d[i * 4 + 2]; }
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
    out[k * 4] = (x * m * .5 + .5) * 255; out[k * 4 + 1] = (z * m * .5 + .5) * 255; out[k * 4 + 2] = extra[k]; out[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(out, N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export async function createWorld(canvas, { still = false } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // shaders below already work in display colours
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75); renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .1, 1400);
  const [brain, peaks] = await Promise.all([readLand('./brain.png'), readLand('./peaks.png')]);

  const S = new THREE.Vector3(...sun), w0 = weathers[0];
  const U = { uTop: { value: rgb(w0.top) }, uLow: { value: rgb(w0.low) }, uSun: { value: rgb(w0.sun) }, uShade: { value: rgb(w0.shade) }, uSunDir: { value: S },
    uFog: { value: w0.fog }, uTime: { value: 0 }, uMorph: { value: 0 }, uWind: { value: w0.wind }, uSnow: { value: w0.snow }, uVeil: { value: 0 }, uPx: { value: 1 }, uAspect: { value: 1 } };
  const H = new THREE.Vector3(place.x, place.y, place.z), D = new THREE.Vector3(place.dx, 0, place.dz), R = new THREE.Vector3(-place.dz, 0, place.dx);
  const H2 = new THREE.Vector3(place2.x, place2.y, place2.z), D2 = new THREE.Vector3(place2.dx, 0, place2.dz), R2 = new THREE.Vector3(-place2.dz, 0, place2.dx);
  const mat = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...o.uniforms }, vertexShader, fragmentShader: 'precision highp float;' + fragmentShader, ...o, ...(o.uniforms ? { uniforms: { ...U, ...o.uniforms } } : {}) });

  // ---- the land: one mesh, two shapes
  { const n = small ? 360 : 620, pos = new Float32Array(n * n * 3), h1 = new Float32Array(n * n), idx = new Uint32Array((n - 1) * (n - 1) * 6);
    // rows bunch up near the house so the foreground is fine-grained
    const warp = (t, c) => { const s = t * 2 - 1, a = .62; return s < 0 ? lerp(c, -W / 2, lerp(-s, s * s, a)) : lerp(c, W / 2, lerp(s, s * s, a)); };
    let q = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = warp(i / (n - 1), H.x), z = warp(j / (n - 1), H.z);
      pos[k * 3] = x; pos[k * 3 + 1] = sample(brain.h, x, z); pos[k * 3 + 2] = z; h1[k] = sample(peaks.h, x, z);
      if (i < n - 1 && j < n - 1) { idx.set([k, k + n, k + 1, k + 1, k + n, k + n + 1], q); q += 6; } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('h1', new THREE.BufferAttribute(h1, 1)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = mat(`attribute float h1;uniform float uMorph;varying vec3 wp;varying float hb;void main(){vec3 p=position;hb=p.y;p.y=mix(p.y,h1,uMorph);wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      NOISE + AIR + `uniform sampler2D tA,tB;uniform vec3 uHome,uHome2;varying vec3 wp;varying float hb;
      void main(){vec2 uv=wp.xz/${W}.+.5;vec4 a=texture2D(tA,uv),b=texture2D(tB,uv);vec2 na=a.xy*2.-1.,nb=b.xy*2.-1.;
       float g=fbm(wp.xz*2.3),g2=vn(wp.xz*9.);
       // brain: soft, lit from within the folds
       vec3 n0=normalize(vec3(na.x,sqrt(max(.02,1.-dot(na,na))),na.y));float l0=dot(n0,uSunDir)*.5+.5;float steep=1.-n0.y;
       float groove=smoothstep(.12,.62,steep);
       vec3 c0=mix(vec3(.62,.38,.47),vec3(1.,.87,.79),smoothstep(.28,.95,l0));
       float pulse=pow(.5+.5*sin(uTime*.9-length(wp.xz)*.11+vn(wp.xz*.07)*9.),6.);
       c0=mix(c0,vec3(.72,.33,.36),groove*.5);c0+=vec3(1.,.56,.22)*groove*(.12+.75*pulse);
       // mountains: snow, warm rock, forest
       vec3 n1=normalize(vec3(nb.x,sqrt(max(.02,1.-dot(nb,nb))),nb.y));
       n1=normalize(n1+vec3(vn(wp.xz*3.1)-.5,0.,vn(wp.zx*3.3+5.)-.5)*.35);
       float ao=clamp(a.z,0.,1.),lit=max(dot(n1,uSunDir),0.)*b.z;
       float snowy=smoothstep(.50,.68,n1.y+(g-.5)*.2+(wp.y-15.)*.022)*smoothstep(10.,15.,wp.y+(g-.5)*6.);
       vec3 rock=mix(vec3(.33,.29,.36),vec3(.56,.48,.50),g)*(.82+.3*vn(vec2(wp.y*3.,g*5.)));
       vec3 low=mix(vec3(.35,.36,.27),vec3(.60,.53,.36),g*.7+g2*.3);
       vec3 alb=mix(mix(low,rock,smoothstep(.86,.70,n1.y+(g-.5)*.1)),vec3(1.,.97,.96),snowy);
       vec3 c1=alb*(uShade*(.62+.72*ao)+uSun*lit*1.02);
       float hd=min(length(wp.xz-uHome.xz),length(wp.xz-uHome2.xz));c1+=alb*vec3(1.,.5,.16)*.6*exp(-hd*hd*.13);c1=mix(c1,1.-exp(-c1*1.25)*.62,smoothstep(.55,1.15,c1));
       vec3 c=mix(c0,c1,smoothstep(.25,.75,uMorph));
       float mist=fbm(wp.xz*.045+vec2(uTime*.012,0.));
       c=mix(c,mix(uLow,vec3(1.),.32),(1.-uMorph)*smoothstep(9.,-1.,hb+(mist-.5)*13.));
       gl_FragColor=vec4(air(c,wp),1.);}`,
      { uniforms: { tA: { value: normals(brain.h, brain.b) }, tB: { value: normals(peaks.h, peaks.b) }, uHome: { value: H }, uHome2: { value: H2 } } });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; scene.add(mesh); }

  // ---- sky and the sea of cloud
  { const s = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), mat(`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      NOISE + AIR + `varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=sky(n);float k=fbm(n.xz/(abs(n.y)+.18)*1.3+uTime*.004);c=mix(c,mix(uLow,uSun,.5),smoothstep(.52,.85,k)*smoothstep(.0,.25,n.y)*.5);
      vec2 sp=n.xz/(n.y+.4)*120.,sc=floor(sp);float sh=hash(sc);float st=step(.988,sh)*smoothstep(.2+.16*fract(sh*913.),.04,length(fract(sp)-.5));c+=st*smoothstep(.45,.15,uTop.r)*smoothstep(.1,.5,n.y);gl_FragColor=vec4(c,1.);}`, { side: THREE.BackSide, depthWrite: false }));
    s.renderOrder = -2; s.frustumCulled = false; scene.add(s);
    const g = new THREE.PlaneGeometry(1900, 1900); g.rotateX(-Math.PI / 2);
    const c = new THREE.Mesh(g, mat(`varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      NOISE + AIR + `varying vec3 wp;void main(){vec2 p=wp.xz*.021+vec2(uTime*.006,0.);float w=fbm(p*.6);float a=fbm(p+w*1.6),b=fbm(p+w*1.6-uSunDir.xz*.22);float l=clamp((a-b)*2.6+.5,0.,1.);
      vec3 c=mix(mix(uLow,uShade,.3),mix(uLow,vec3(1.),.5),l*.75+a*.25);float d=length(wp-cameraPosition);gl_FragColor=vec4(mix(c,uLow,smoothstep(250.,900.,d)),1.);}`));
    c.position.y = 0; scene.add(c); }

  // ---- the house, trees: one tiny flat shader
  const solid = mat(`attribute vec3 tint;attribute float glow;varying vec3 wp,c,n;varying float e;void main(){vec4 p=vec4(position,1.);vec3 k=normal;c=tint;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;k=mat3(instanceMatrix)*k;c*=.75+.5*fract(instanceMatrix[3].x*7.3);
    #endif
    p=modelMatrix*p;n=normalize(mat3(modelMatrix)*k);wp=p.xyz;e=glow;gl_Position=projectionMatrix*viewMatrix*p;}`,
    AIR + `uniform vec3 uHome,uHome2;varying vec3 wp,c,n;varying float e;void main(){vec3 k=normalize(n);vec3 col=c*(uShade*(.75+.35*k.y)+uSun*max(dot(k,uSunDir),0.)*1.05);
    float hd=min(length(wp-uHome),length(wp-uHome2));col+=c*vec3(1.,.5,.16)*exp(-hd*hd*.12)*.35;gl_FragColor=vec4(mix(air(col,wp),mix(vec3(1.,.66,.24),vec3(1.,.9,.62),.5+.5*sin(wp.y*9.)),e),1.);}`, { uniforms: { uHome: { value: H }, uHome2: { value: H2 } }, side: THREE.DoubleSide });
  const paint = (g, hex, glow = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = rgb(hex), t = new Float32Array(n * 3), e = new Float32Array(n).fill(glow); for (let i = 0; i < n; i++) t.set([c.x, c.y, c.z], i * 3); g.setAttribute('tint', new THREE.BufferAttribute(t, 3)); g.setAttribute('glow', new THREE.BufferAttribute(e, 1)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g; };
  const join = gs => { const o = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['tint', 3], ['glow', 1]]) { const a = new Float32Array(gs.reduce((n, g) => n + g.attributes[k].array.length, 0)); let q = 0; for (const g of gs) { a.set(g.attributes[k].array, q); q += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, s)); } return o; };
  const box = (w, h, d, x, y, z, c, e) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, e);
  const house = new THREE.Group();
  { const p = [];
    p.push(box(2.3, .22, 1.7, 0, .0, 0, 0x8b7a76), box(1.9, .72, 1.25, 0, .46, 0, 0xb9a49a));                    // plinth, stone floor
    for (let i = 0; i < 15; i++) p.push(box(.17 + (i * 37 % 10) / 60, .09, .03, -.86 + (i * 53 % 100) / 58, .2 + (i % 5) * .13, .63, i % 2 ? 0xa08b83 : 0xcfbcb0)); // stones
    p.push(box(2.08, .06, 1.62, 0, .85, .05, 0x6b4436), box(1.9, .6, 1.25, 0, 1.16, 0, 0xf0ddc8));                // balcony floor, upper floor
    for (let i = 0; i < 9; i++) p.push(box(.035, .24, .035, -1 + i * .25, .99, .83, 0x7d4a37));                    // railing
    p.push(box(2.06, .04, .05, 0, 1.12, .83, 0x7d4a37));
    for (const x of [-.62, 0, .62]) p.push(box(.36, .38, .04, x, 1.18, .63, 0x74402f), box(.27, .29, .03, x, 1.18, .655, 0xffffff, 1), box(.025, .29, .03, x, 1.18, .67, 0x74402f)); // lit windows
    p.push(box(.38, .55, .04, -.1, .4, .635, 0x5e3427), box(.28, .47, .03, -.1, .39, .66, 0xffffff, 1));
    p.push(box(.28, .26, .04, .6, .5, .635, 0x74402f), box(.2, .18, .03, .6, .5, .66, 0xffffff, 1), box(.04, .3, .3, .955, 1.18, 0, 0xffffff, 1), box(.04, .3, .3, -.955, 1.18, 0, 0xffffff, 1));
    const tri = new THREE.Shape([new THREE.Vector2(-.8, 0), new THREE.Vector2(.8, 0), new THREE.Vector2(0, .62)]);
    p.push(paint(new THREE.ExtrudeGeometry(tri, { depth: 1.86, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-.93, 1.46, 0), 0xe3cdb8));
    for (const s of [1, -1]) { p.push(paint(new THREE.BoxGeometry(2.4, .07, 1.16).rotateX(s * .66).translate(0, 1.79, s * .43), 0x6d5a6b)); p.push(paint(new THREE.BoxGeometry(2.36, .06, 1.02).rotateX(s * .66).translate(0, 1.85, s * .4), 0xf6eef0)); }
    p.push(box(.22, .6, .22, .6, 2.15, -.1, 0xa08b83));
    for (let i = 0; i < 16; i++) { const a = i / 16 * 4.4 + 1.95, r = 2.35; p.push(paint(new THREE.DodecahedronGeometry(.17 + (i * 7 % 5) * .02).scale(1.3, .8, 1).translate(Math.cos(a) * r, .05, Math.sin(a) * r), 0x9a8780)); } // garden wall
    const m = new THREE.Mesh(join(p), solid); house.add(m); house.position.copy(H); house.position.y += .1; house.rotation.y = Math.atan2(-D.x, -D.z) + .5; house.scale.setScalar(.82); scene.add(house); }
  // ---- the second house: a room held up by six pillars on one foundation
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
    group.position.copy(H2); group.position.y += .08; group.rotation.y = Math.atan2(-D2.x, -D2.z) + .3; group.scale.setScalar(.8); scene.add(group);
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
  { const t = join([[.62, 1.1, .75, 0x4f5a45], [.48, .95, 1.3, 0x5b674d], [.32, .8, 1.8, 0x6a7657]].map(([r, h, y, c]) => paint(new THREE.ConeGeometry(r, h, 7).translate(0, y, 0), c)).concat(paint(new THREE.CylinderGeometry(.07, .1, .5, 5).translate(0, .2, 0), 0x5e4038)));
    const max = small ? 1300 : 3000, m = new THREE.InstancedMesh(t, solid, max), o = new THREE.Object3D(); let k = 0, seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40000 && k < max; i++) { const two = i % 5 > 2, h = two ? H2 : H, d = 3.1 + r() ** 1.7 * 55, a = r() * 6.283, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d, y = sample(peaks.h, x, z);
      if ([[H, D, R], [H2, D2, R2]].some(([h, D, R]) => { const rel = (x - h.x) * D.x + (z - h.z) * D.z, side = Math.abs((x - h.x) * R.x + (z - h.z) * R.z); return Math.hypot(x - h.x, z - h.z) < 3.1 || (rel < 1 && rel > -16 && side < 3.4 - rel * .25); })) continue;
      const sl = Math.hypot(sample(peaks.h, x + .6, z) - sample(peaks.h, x - .6, z), sample(peaks.h, x, z + .6) - sample(peaks.h, x, z - .6)) / 1.2;
      if (y < 5 || y > 14.5 || sl > 1.1 || Math.sin(x * .55) + Math.cos(z * .6) + r() < .35) continue;
      o.position.set(x, y - .1, z); o.scale.setScalar(.42 + r() * .5); o.rotation.y = r() * 6; o.updateMatrix(); m.setMatrixAt(k++, o.matrix); }
    m.count = k; m.frustumCulled = false; m.name = 'near'; scene.add(m); }

  // ---- sky lanterns, one for each quote from the book
  const lamps = lanterns.map((_, i) => { const m = new THREE.Mesh(join([paint(new THREE.CylinderGeometry(.42, .3, .78, 10, 1, true), 0xffb25e, .82), paint(new THREE.SphereGeometry(.42, 10, 4, 0, 6.2832, 0, 1.5708).scale(1, .42, 1).translate(0, .39, 0), 0xffc274, .7), paint(new THREE.CylinderGeometry(.31, .31, .05, 10, 1, true).translate(0, -.4, 0), 0x7d4a37)]), solid); m.frustumCulled = false; m.visible = false; m.rotation.y = i; scene.add(m); return m; });
  const F = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
  function float(p, tall) { camera.matrixWorld.extractBasis(X, Y, F); const time = U.uTime.value;
    lamps.forEach((m, i) => { const t = (p - LANTERNS - i * STEP) / STEP; m.visible = t > -1.6 && p > LANTERNS - .2; if (!m.visible) return;
      // wait below, rise into view, then drift off to join the others
      const past = clamp(t - .35, 0, 9), away = 1 - Math.exp(-past * .7), d = 5.4 + past * 1.9, spread = [.36, -.08, .22, .44, .04, .3, -.04, .4, .14][i % 9], lift = [.7, 1, .35, .9, .6, 1.1, .3, .5, .85][i % 9];
      const x = away * d * lerp(spread, spread * .9 - .14, tall), y = (t < -.35 ? (t + .35) * 3.4 : 0) + away * d * lift * lerp(.3, .13, tall);
      m.position.copy(camera.position).addScaledVector(F, -d).addScaledVector(X, x + Math.sin(time * .4 + i * 2) * .07).addScaledVector(Y, y - .1 + Math.sin(time * .6 + i) * .06); m.rotation.y = i + time * .08; m.rotation.z = Math.sin(time * .5 + i) * .05; }); }

  // ---- lights, trails, smoke, snow: soft points
  const points = (pos, a, vs, fs, blending = THREE.AdditiveBlending) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 1));
    const m = new THREE.Points(g, mat('attribute float a;varying float v;uniform float uTime,uMorph,uPx,uWind,uSnow;' + vs, AIR + 'varying float v;uniform float uSnow;' + fs, { transparent: true, depthWrite: false, blending })); m.frustumCulled = false; scene.add(m); return m; };
  const LAMP = [`void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=a;gl_PointSize=min(uPx*a/-p.z,uPx*.5);gl_Position=projectionMatrix*p;}`,
    `void main(){float r=length(gl_PointCoord-.5)*2.;float g=pow(max(1.-r,0.),2.6);gl_FragColor=vec4(vec3(1.,.62,.24)*g*(.8+.06*sin(uTime*2.+v*40.))*smoothstep(.55,.95,uMorph),1.);}`];
  { const pos = [], a = []; house.updateMatrixWorld(true);
    for (const [x, y, z, s] of [[-.62, 1.18, .8, 1], [0, 1.18, .8, 1], [.62, 1.18, .8, 1], [-.1, .4, .85, 1.3], [0, .9, 1, 3.4]]) { const v = new THREE.Vector3(x, y, z).applyMatrix4(house.matrixWorld); pos.push(v.x, v.y, v.z); a.push(s); }
    // the trail between two notes that belong together
    for (let i = 2; i < trail.length - 3; i++) { const [x, z] = trail[i]; pos.push(x, sample(peaks.h, x, z) + .16, z); a.push(.46); }
    points(pos, a, ...LAMP);
    // these belong to the upper room, so they fall and rise with it
    lamps.forEach(m => m.add(points([0, -.1, .1], [3.6], ...LAMP)));
    pillars.top.add(points([-1, .5, .85, -.35, .5, .85, .35, .5, .85, 1, .5, .85, 0, .1, 1], [1, 1, 1, 1, 3], ...LAMP)); }
  { const pos = [], a = [], c = new THREE.Vector3(.6, 2.5, -.1).applyMatrix4(house.matrixWorld); for (let i = 0; i < 26; i++) { pos.push(c.x, c.y, c.z); a.push(i / 26); }
    points(pos, a, `void main(){float t=fract(a+uTime*.045);vec3 q=position+vec3(t*t*1.8*uWind+sin(t*7.+uTime*.3)*.14*t,t*2.7,sin(t*5.+a*9.)*.16*t);vec4 p=viewMatrix*vec4(q,1.);v=t;gl_PointSize=min(uPx*(.2+t*1.1)/-p.z,uPx*.3);gl_Position=projectionMatrix*p;}`,
      `void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(uLow,vec3(1.),.35),smoothstep(1.,0.,r)*.2*smoothstep(0.,.12,v)*(1.-v)*smoothstep(.7,1.,uMorph));}`, THREE.NormalBlending); }
  { const pos = [], a = [], n = small ? 1600 : 4200; for (let i = 0; i < n; i++) { pos.push(Math.random() * 24, Math.random() * 14, Math.random() * 24); a.push(Math.random()); }
    points(pos, a, `void main(){vec3 q=position;q.y-=uTime*(.35+a*.5)*(.6+uSnow);q.x+=uTime*uWind*(1.+a);q.z+=sin(uTime*.5+a*20.)*.5;vec3 b=vec3(24.,14.,24.);q=mod(q-cameraPosition,b)-b*.5+cameraPosition;vec4 p=viewMatrix*vec4(q,1.);v=step(a,uSnow);gl_PointSize=min(uPx*(.03+.035*a)*(1.+uSnow*.7)/-p.z,uPx*.016);gl_Position=projectionMatrix*p;}`,
      `void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.97,.95,smoothstep(1.,.2,r)*.8*v*smoothstep(.7,1.,uMorph));}`, THREE.NormalBlending); }

  // ---- the cloud you fall through
  { const v = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(`varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
      NOISE + AIR + `uniform float uVeil,uAspect;varying vec2 u;void main(){vec2 p=vec2(u.x*uAspect,u.y);float r=length(p);vec2 q=p/(.35+uMorph*1.6)*(1.1)+vec2(0.,uMorph*2.);float n=fbm(q*1.6+uTime*.02),m=fbm(q*3.1-n);
      float a=clamp(uVeil*2.3-(1.-(n*.6+m*.4))*1.25*(1.4-uVeil*.7),0.,1.);gl_FragColor=vec4(mix(mix(uLow,uShade,.25),mix(uLow,vec3(1.),.6),smoothstep(.25,.75,n*.5+m*.5)),a);}`, { transparent: true, depthTest: false, depthWrite: false }));
    v.frustumCulled = false; v.renderOrder = 10; scene.add(v); }

  // ---- camera journey: 0 is the brain, 1 the first house, 1.6 the second
  const near = (H, D, R) => (f, r, y) => { const x = H.x + D.x * f + R.x * r, z = H.z + D.z * f + R.z * r; return new THREE.Vector3(x, Math.max(H.y + y, sample(peaks.h, x, z) + .9), z); };
  const at = near(H, D, R), at2 = near(H2, D2, R2);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const keys = [ // progress, position, target
    [0, V(0, 330, 128), V(0, 8, 0)], [.2, V(-6, 250, 120), V(-2, 8, 6)], [.4, V(H.x - 14, 78, H.z + 26), V(H.x, 8, H.z - 8)],
    [.55, at(-38, 12, 23), at(0, 0, 4)], [.72, at(-21, 6, 8.5), at(8, 0, 4.5)], [.87, at(-9.5, 2.2, 2.7), at(4, 0, 2.6)], [1, at(-7.4, .6, 1.5), at(4, .2, 2.3)], [1.08, at(-7.5, .75, 1.55), at(4, .25, 2.3)],
    [1.24, at(-13, 3, 12), H.clone().lerp(H2, .55).setY(H.y + 1)], [1.4, at2(-19, 5, 7.5), at2(3, 0, 1.8)], [1.6, at2(-8.6, .4, 1.7), at2(4, .2, 2)], [1.72, at2(-8.4, .4, 1.6), at2(4, .2, 2)],
    [LANTERNS - .06, at2(-15, 13, 5), at2(8, 11, 3)], [END, at2(-19, 17, 1), at2(8, 15.5, 3)]];
  const curve = i => new THREE.CatmullRomCurve3(keys.map(k => k[i]), false, 'centripetal'), cp = curve(1), ct = curve(2), P = new THREE.Vector3(), T = new THREE.Vector3();
  let goal = 0, cur = 0, wi = 0, mx = 0, my = 0, sx = 0, sy = 0, vw = 0, vh = 0;
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (w === vw && h === vh) return; vw = w; vh = h; renderer.setSize(w, h, false); camera.aspect = w / h; U.uAspect.value = w / h; }
  function pose(p) {
    let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const t = clamp((p - keys[i][0]) / (keys[i + 1][0] - keys[i][0])), u = (i + t) / (keys.length - 1);
    cp.getPoint(u, P); ct.getPoint(u, T);
    const tall = clamp((1.25 - camera.aspect) / .8), far = 1 - smooth(.2, .45, p);
    P.sub(T).multiplyScalar(1 + tall * (far * .75 + (1 - far) * .22)).add(T);
    if (p > .45) P.y = Math.max(P.y, sample(peaks.h, P.x, P.z) + .8);
    const time = U.uTime.value; P.x += (sx * 14 + Math.sin(time * .16) * 5) * far; P.addScaledVector(R, sx * .5 * (1 - far)); P.y += -sy * .25 * (1 - far);
    camera.position.copy(P); camera.lookAt(T); camera.fov = 38 + (1 - far) * (8 + tall * 8);
    // leave room for words: picture sits right on wide screens, low on tall ones
    const wide = 1 - tall; camera.setViewOffset(vw, vh, -vw * .17 * wide * lerp(1, .8, 1 - far), -vh * .09 * tall * lerp(1, .9, 1 - far), vw, vh); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); float(p, tall);
    U.uMorph.value = smooth(.32, .46, p); U.uVeil.value = smooth(.2, .37, p) * (1 - smooth(.41, .57, p));
    scene.getObjectByName('near').visible = house.visible = pillars.group.visible = U.uMorph.value > .9; U.uPx.value = vh * dpr / (2 * Math.tan(camera.fov * Math.PI / 360));
  }
  function blendWeather(k) { const w = weathers[cur > LANTERNS - .16 ? 2 : wi]; // lanterns fly at dusk
     for (const [u, c] of [['uTop', w.top], ['uLow', w.low], ['uSun', w.sun], ['uShade', w.shade]]) U[u].value.lerp(rgb(c), k); for (const [u, c] of [['uFog', w.fog], ['uSnow', w.snow], ['uWind', w.wind]]) U[u].value = lerp(U[u].value, c, k); }
  let last = 0, slow = 0, count = 0, raf = 0, on = true;
  function draw(dt) { resize(); U.uTime.value += still ? 0 : dt; const k = still ? 1 : 1 - Math.exp(-dt * 4.2); cur += (goal - cur) * k; sx += (mx - sx) * k * .5; sy += (my - sy) * k * .5; blendWeather(still ? 1 : 1 - Math.exp(-dt * 1.3)); pillars.step(dt); pose(cur); renderer.render(scene, camera); }
  function loop(t) { raf = on ? requestAnimationFrame(loop) : 0; const dt = Math.min(.05, (t - last) / 1000 || .016); 
    // drop resolution on devices that cannot keep up
    if (last && t - last < 500) { slow += t - last; if (++count === 50) { if (slow / 50 > 24 && dpr > .8) { dpr = Math.max(.75, dpr * .8); renderer.setPixelRatio(dpr); vw = 0; } slow = count = 0; } } last = t; draw(dt); }
  if (!still) { raf = requestAnimationFrame(loop); addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } }, { passive: true }); }
  else { draw(0); addEventListener('resize', () => draw(0)); }
  return {
    go(p) { goal = clamp(p, 0, END); if (still) draw(0); }, jump(p) { goal = cur = clamp(p, 0, END); U.uTime.value += 1; for (let i = 0; i < 2; i++) draw(.016); },
    weather(i) { wi = i; if (still) draw(0); },
    // break or mend pillars; says how the house is doing
    house(broken, firm) { Object.assign(pillars.st, { broken, firm }); if (still) draw(0); return pillars.down(); },
    run(v) { if (still || v === on) return; on = v; if (on && !raf) { last = 0; raf = requestAnimationFrame(loop); } },
  };
}
