// Bakes two versions of the same land: a smooth folded brain and an eroded mountain range.
import fs from 'fs'; import zlib from 'zlib';
const N=1024, W=240, cell=W/N; let seed=11;
const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)}, mix=(a,b,t)=>a+(b-a)*t;
const G=Array.from({length:4096},()=>rnd());
const g=(x,y)=>G[(((x*73856093)^(y*19349663))>>>0)%4096];
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return mix(mix(g(i,j),g(i+1,j),u),mix(g(i,j+1),g(i+1,j+1),u),v)*2-1};
const ridged=(x,y,o)=>{let a=.5,s=0,p=1;for(let i=0;i<o;i++){let n=1-Math.abs(noise(x,y));n*=n;s+=n*a*p;p=n;a*=.5;const t=x*1.62+y*1.18;y=y*1.62-x*1.18+7.3;x=t+3.1}return s};
function blur(src,n,s){const r=Math.max(1,Math.round(s*.7));let a=src;for(let k=0;k<6;k++)for(let d=0;d<2;d++){const b=new Float32Array(n*n);for(let j=0;j<n;j++){let sum=0;const at=i=>a[d?cl(i,0,n-1)*n+j:j*n+cl(i,0,n-1)];for(let i=-r;i<=r;i++)sum+=at(i);for(let i=0;i<n;i++){b[d?i*n+j:j*n+i]=sum/(2*r+1);sum+=at(i+r+1)-at(i-r)}}a=b}return a}
// labyrinth pattern, the same family of pattern as real cortical folds
const M=512;let u=new Float32Array(M*M).map(()=>rnd()-.5);
for(let y=0;y<M;y++)for(let x=0;x<M/2;x++)if(rnd()<.6)u[y*M+M-1-x]=u[y*M+x];
for(let k=0;k<45;k++){const a=blur(u,M,4.2),b=blur(u,M,7);for(let i=0;i<M*M;i++)u[i]=Math.tanh(7*(a[i]-b[i])+.1)}
u=blur(u,M,2);
const up=(f,x,y)=>{x=cl(x/2,0,M-1.01);y=cl(y/2,0,M-1.01);const i=x|0,j=y|0,a=x-i,b=y-j;return mix(mix(f[j*M+i],f[j*M+i+1],a),mix(f[j*M+M+i],f[j*M+M+i+1],a),b)};
const H0=new Float32Array(N*N),H1=new Float32Array(N*N),fold=blur(u,M,4);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=(i/(N-1)-.5)*W,z=(j/(N-1)-.5)*W,k=j*N+i;
  const wid=70*(1+.13*z/92),r=Math.hypot(x/wid,z/92)+.018*noise(x*.07,z*.07);
  const fis=Math.abs(x+2.2*noise(3,z*.06)), cut=ss(.3,5,fis);
  const dome=Math.sqrt(Math.max(0,1-r*r)), inb=ss(1.0,.93,r);
  const qx=i+26*noise(x*.045+7,z*.045)+9*noise(x*.12,z*.12+4),qz=j+26*noise(x*.045+30,z*.045+8)+9*noise(x*.12+9,z*.12);const gy=Math.pow(ss(-.95,.5,up(u,qx,qz)),.8);
  H0[k]=r<1?dome*30*(.62+.38*cut)+ (gy-1)*4.6*Math.min(1,dome*2.2)*cut+1.5*inb-2:-3;
  const ed=ss(1.08,.6,r), wx=x+5*noise(x*.05,z*.05+9),wz=z+5*noise(x*.05+20,z*.05);
  const crest=ss(-.6,.8,up(fold,qx,qz)), rg=ridged(wx*.0215+5,wz*.0215,8), pk=.55+.75*(noise(x*.03+40,z*.03)*.5+.5);
  H1[k]=-4+ed*(8+(.45+.55*cut)*(crest*5*pk+Math.pow(rg,1.35)*41*(.72+.28*crest)));
}
// droplet erosion carves the gullies
{const h=H1;for(let n=0;n<520000;n++){let x=rnd()*(N-3)+1,y=rnd()*(N-3)+1,dx=0,dy=0,sp=1,wa=1,sed=0;
 for(let l=0;l<46;l++){const i=x|0,j=y|0,a=x-i,b=y-j,k=j*N+i,h00=h[k],h10=h[k+1],h01=h[k+N],h11=h[k+N+1];
  const gx=mix(h10-h00,h11-h01,b),gy=mix(h01-h00,h11-h10,a),o=mix(mix(h00,h10,a),mix(h01,h11,a),b);
  dx=dx*.08-gx*.92;dy=dy*.08-gy*.92;const L=Math.hypot(dx,dy);if(L<1e-6)break;dx/=L;dy/=L;x+=dx;y+=dy;if(x<1||y<1||x>=N-2||y>=N-2)break;
  const i2=x|0,j2=y|0,k2=j2*N+i2,a2=x-i2,b2=y-j2,nh=mix(mix(h[k2],h[k2+1],a2),mix(h[k2+N],h[k2+N+1],a2),b2),d=nh-o;
  const cap=Math.max(-d,.004)*sp*wa*5;let q;
  if(sed>cap||d>0){q=d>0?Math.min(d,sed):(sed-cap)*.25;sed-=q}else{q=-Math.min((cap-sed)*.22,-d);sed-=q}
  h[k]+=q*(1-a)*(1-b);h[k+1]+=q*a*(1-b);h[k+N]+=q*(1-a)*b;h[k+N+1]+=q*a*b;
  sp=Math.sqrt(Math.max(.01,sp*sp-d*3));wa*=.985}}
 const s=blur(h,N,1);for(let i=0;i<N*N;i++)h[i]=mix(h[i],s[i],.45)}
// loose rock slides until slopes are believable
for(let it=0;it<90;it++){const h=H1,T=1.28*cell;for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const k=j*N+i;let m=k,lo=h[k];for(const q of[k-1,k+1,k-N,k+N])if(h[q]<lo){lo=h[q];m=q}const d=h[k]-lo-T*(1+.35*G[(k*7)%4096]);if(d>0){h[k]-=d*.4;h[m]+=d*.4}}}
const at=(f,x,z)=>{const i=cl(Math.round((x/W+.5)*(N-1)),0,N-1),j=cl(Math.round((z/W+.5)*(N-1)),0,N-1);return f[j*N+i]};
// find a home: a gentle slope looking across a valley at a tall sunlit peak
const sun=[-.72,.36,.6],sl=Math.hypot(...sun).valueOf();sun.forEach((v,i)=>sun[i]=v/sl);
const findHome=(others,tries)=>{let best={s:-1e9};
for(let n=0;n<tries;n++){const x=(rnd()-.5)*100,z=(rnd()-.5)*140,y=at(H1,x,z);if(y<8||y>17)continue;
 if(others.length&&!others.every(o=>{const d=Math.hypot(o.x-x,o.z-z);return d>24&&d<52}))continue;
 const sl=Math.hypot(at(H1,x+2,z)-at(H1,x-2,z),at(H1,x,z+2)-at(H1,x,z-2))/4;if(sl>.75)continue;
 for(let t=0;t<16;t++){const an=t/16*6.283,dx=Math.cos(an),dz=Math.sin(an);const lit=-(dx*sun[0]+dz*sun[2]);if(lit<.15)continue;
  let top=0,near=0;for(let d=4;d<64;d+=2)for(const o of[-.22,0,.22]){const e=(at(H1,x+(dx-dz*o)*d,z+(dz+dx*o)*d)-y-1)/d;if(d<16)near=Math.max(near,e);else top=Math.max(top,e)}
  let back=-1;for(let d=8;d<40;d+=3)back=Math.max(back,(at(H1,x-dx*d,z-dz*d)-y-2)/d-.22);let cam=0;for(let d=2;d<16;d+=2)cam=Math.max(cam,at(H1,x-dx*d,z-dz*d)-y-.5-d*.1);
  const s=Math.min(top,.62)*5-Math.max(0,near-.12)*7-cam*3-Math.max(0,back)*3-sl*.8+lit*.4;if(s>best.s)best={s,x,y,z,dx,dz,top,near,cam,sl}}}
return best};
const level=(best,r)=>{for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i/(N-1)-.5)*W,z=(j/(N-1)-.5)*W,d=Math.hypot(x-best.x,z-best.z);if(d<8)H1[j*N+i]=mix(best.y+.12*noise(x,z),H1[j*N+i],ss(r,8,d))}};
const homes=[findHome([],30000)];level(homes[0],1.8);
homes.push(findHome([homes[0]],60000));level(homes[1],2.8);console.log(homes);
// the easiest walk between them, by Dijkstra on a one-unit grid
const trail=(()=>{const g=W,id=(x,z)=>z*g+x,cost=new Float64Array(g*g).fill(1e18),from=new Int32Array(g*g).fill(-1),done=new Uint8Array(g*g),c=h=>[Math.round(h.x+W/2),Math.round(h.z+W/2)],a=c(homes[0]),b=c(homes[1]),q=[[0,id(...a)]];cost[q[0][1]]=0;
 while(q.length){let m=0;for(let i=1;i<q.length;i++)if(q[i][0]<q[m][0])m=i;const [d,k]=q[m];q[m]=q[q.length-1];q.pop();if(done[k])continue;done[k]=1;if(k===id(...b))break;const x=k%g,z=k/g|0;
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const X=x+i,Z=z+j;if((!i&&!j)||X<1||Z<1||X>=g-1||Z>=g-1)continue;const l=Math.hypot(i,j),s=Math.abs(at(H1,X-W/2,Z-W/2)-at(H1,x-W/2,z-W/2))/l,n=d+l*(1+14*s*s);if(n<cost[id(X,Z)]){cost[id(X,Z)]=n;from[id(X,Z)]=k;q.push([n,id(X,Z)])}}}
 let p=[];for(let k=id(...b);k>=0;k=from[k])p.push([k%g-W/2,(k/g|0)-W/2]);p.reverse();
 for(let n=0;n<3;n++)p=p.map((v,i)=>i&&i<p.length-1?[0,1].map(d=>(p[i-1][d]+v[d]*2+p[i+1][d])/4):v);return p.map(v=>v.map(n=>+n.toFixed(2)))})();
// baked sunlight and hollows
const sh=new Float32Array(N*N),ao=new Float32Array(N*N),b1=blur(H1,N,7),b2=blur(H1,N,22);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i;let m=1;const hx=sun[0]/cell,hz=sun[2]/cell;for(let t=.5;t<60;t+=.35+t*.03){const a=Math.round(i+hx*t),b=Math.round(j+hz*t);if(a<0||b<0||a>=N||b>=N)break;m=Math.min(m,.5+(H1[k]+sun[1]*t-H1[b*N+a])*3/(1+t*.25));if(m<=0)break}
 sh[k]=cl(m);ao[k]=cl(.62+(H1[k]-b1[k])*.13+(H1[k]-b2[k])*.045)}
const shb=blur(sh,N,1);
function png(file,n,px){const raw=Buffer.alloc(n*(n*3+1));for(let y=0;y<n;y++){raw[y*(n*3+1)]=2;for(let x=0;x<n*3;x++)raw[y*(n*3+1)+1+x]=px[y*n*3+x]-(y?px[(y-1)*n*3+x]:0)&255}
 const ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),o=Buffer.alloc(8);o.writeUInt32BE(d.length);o.writeUInt32BE(zlib.crc32(b),4);return Buffer.concat([o.subarray(0,4),b,o.subarray(4)])};
 const h=Buffer.alloc(13);h.writeUInt32BE(n);h.writeUInt32BE(n,4);h[8]=8;h[9]=2;fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',h),ch('IDAT',zlib.deflateSync(raw,{level:9})),ch('IEND',Buffer.alloc(0))]))}
const enc=(H,B)=>{const p=new Uint8Array(N*N*3);for(let k=0;k<N*N;k++){const v=Math.round(cl((H[k]+10)/70)*16383)<<2;p[k*3]=v>>8;p[k*3+1]=v&255;p[k*3+2]=B[k]*255}return p};
png('site/brain.png',N,enc(H0,ao));png('site/peaks.png',N,enc(H1,shb));
fs.writeFileSync('site/place.js','// written by tools/bake.mjs\nexport const sun='+JSON.stringify(sun)+';\nexport const homes='+JSON.stringify(homes.map(({x,y,z,dx,dz})=>({x,y,z,dx,dz})))+';\nexport const trail='+JSON.stringify(trail)+';\n');
console.log('max',H0.reduce((a,b)=>Math.max(a,b)),H1.reduce((a,b)=>Math.max(a,b)));
