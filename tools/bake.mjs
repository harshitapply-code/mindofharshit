// Bakes two versions of the same land: a smooth folded brain, and the Himalayas with one valley for each village.
import fs from 'fs'; import zlib from 'zlib';
const N=1024, W=360, TOP=90, cell=W/N; let seed=11;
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
// six villages, each looking along d at its own great peak; the sun is behind the visitor's left shoulder
const sun=[-.66,.55,.5];{const l=Math.hypot(...sun);sun.forEach((v,i)=>sun[i]=v/l)}
const BASE=11, villages=[[-50,-60,-28],[48,-50,-62],[-60,2,-30],[60,4,-48],[-50,66,-34],[50,68,-42]].map(([x,z,deg])=>({x,z,dx:Math.cos(deg*Math.PI/180),dz:Math.sin(deg*Math.PI/180)}));
const links=[[0,1],[1,3],[3,5],[5,4],[4,2],[2,0],[2,3]];
const root={x:0,z:-22}, summits=[{...root,A:60,R:50},...villages.map((v,i)=>({x:v.x+v.dx*(i===1?52:58),z:v.z+v.dz*(i===1?52:58),A:[42,40,0,44,40,42][i],R:38})),{x:-88,z:-42,A:30,R:26},{x:-92,z:48,A:32,R:28},{x:6,z:88,A:34,R:28},{x:14,z:-62,A:30,R:24},{x:92,z:78,A:30,R:28},{x:-22,z:30,A:26,R:22}].filter(p=>p.A);
const seg=(x,z,ax,az,bx,bz)=>{const t=cl(((x-ax)*(bx-ax)+(z-az)*(bz-az))/((bx-ax)**2+(bz-az)**2));return Math.hypot(x-ax-(bx-ax)*t,z-az-(bz-az)*t)};
const H0=new Float32Array(N*N),H1=new Float32Array(N*N),fold=blur(u,M,4);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=(i/(N-1)-.5)*W,z=(j/(N-1)-.5)*W,k=j*N+i;
  const wid=88*(1+.13*z/115),r=Math.hypot(x/wid,z/115)+.018*noise(x*.07,z*.07);
  const fis=Math.abs(x+2.2*noise(3,z*.06)), cut=ss(.4,6.2,fis);
  const dome=Math.sqrt(Math.max(0,1-r*r)), inb=ss(1.0,.93,r);
  const qx=i+26*noise(x*.045+7,z*.045)+9*noise(x*.12,z*.12+4),qz=j+26*noise(x*.045+30,z*.045+8)+9*noise(x*.12+9,z*.12);const gy=Math.pow(ss(-.95,.5,up(u,qx,qz)),.8);
  H0[k]=r<1?dome*37*(.62+.38*cut)+ (gy-1)*5.8*Math.min(1,dome*2.2)*cut+1.5*inb-2:-3;
  // jagged ridges, then pyramid peaks, then valleys cut through both
  const ed=ss(1.05,.74,Math.hypot(x/146,z/163)+.05*noise(x*.03,z*.03)), wx=x+7*noise(x*.04,z*.04+9),wz=z+7*noise(x*.04+20,z*.04);
  let m=Math.pow(ridged(wx*.019+5,wz*.019,8),1.45)*58*(.5+.6*(noise(x*.02+40,z*.02)*.5+.5)),big=0;
  for(const p of summits){const px=wx-p.x,pz=wz-p.z,d=Math.hypot(px,pz);if(d>p.R*1.4)continue;const an=Math.atan2(pz,px),q=d*(1+.2*Math.cos(an*3+p.x)+.1*Math.cos(an*5+p.z)*ss(0,12,d));big=Math.max(big,p.A*Math.pow(Math.max(0,1-q/p.R),1.18))}
  m=Math.max(m*(1-.45*ss(4,30,big)),0)+big;
  let road=1e9;for(const [a,b] of links){const A=villages[a],B=villages[b],mid=a===2&&b===3?[2,17]:[(A.x+B.x)/2*1.08,(A.z+B.z)/2*1.08];road=Math.min(road,seg(wx,wz,A.x,A.z,...mid),seg(wx,wz,...mid,B.x,B.z))}
  m=Math.min(m,3+Math.max(0,road-1.5)*2.3+m*.2);
  for(const v of villages)m*=mix(.04,1,ss(7,23,seg(x+7*noise(x*.06,z*.06),z+7*noise(x*.06+5,z*.06),v.x-v.dx*22,v.z-v.dz*22,v.x+v.dx*17,v.z+v.dz*17)));
  H1[k]=-6+ed*(BASE+6+m);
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
for(let it=0;it<90;it++){const h=H1,T=1.75*cell;const f=it&1,g2=it&2;for(let J=1;J<N-1;J++)for(let I=1;I<N-1;I++){const j=f?N-1-J:J,i=g2?N-1-I:I,k=j*N+i;let m=k,lo=h[k];for(const q of[k-1,k+1,k-N,k+N])if(h[q]<lo){lo=h[q];m=q}const d=h[k]-lo-T*(1+.35*G[(k*7)%4096]);if(d>0){h[k]-=d*.4;h[m]+=d*.4}}}
const at=(f,x,z)=>{const i=cl(Math.round((x/W+.5)*(N-1)),0,N-1),j=cl(Math.round((z/W+.5)*(N-1)),0,N-1);return f[j*N+i]};
// a gentle hillside for every village: rows of homes climb away from the visitor
for(const v of villages){for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i/(N-1)-.5)*W,z=(j/(N-1)-.5)*W,X=x-v.x,Z=z-v.z,a=X*v.dx+Z*v.dz,s=-X*v.dz+Z*v.dx;
  const out=(Math.hypot((a-2)/21,s/14)-1)*14+4*noise(x*.13,z*.13)+1.5*noise(x*.35,z*.35);if(out<9){const t=a+8,y=BASE+.1*(t+Math.sqrt(t*t+30))+.16*noise(x*.35,z*.35)+.5*noise(x*.09,z*.09);H1[j*N+i]=mix(y,H1[j*N+i],ss(-2,9,out))}}
  v.y=at(H1,v.x,v.z)}
{let b=-1;for(let z=-45;z<0;z+=.5)for(let x=-22;x<22;x+=.5){const y=at(H1,x,z);if(y>b){b=y;Object.assign(root,{x,y,z})}}}
// the easiest walk between two villages, by Dijkstra on a one-unit grid
const walk=(A,B)=>{const g=W,id=(x,z)=>z*g+x,cost=new Float64Array(g*g).fill(1e18),from=new Int32Array(g*g).fill(-1),done=new Uint8Array(g*g),c=v=>[Math.round(v.x-v.dx*12+W/2),Math.round(v.z-v.dz*12+W/2)],a=c(A),b=c(B),q=[];
 const push=e=>{let i=q.push(e)-1;while(i){const p=i-1>>1;if(q[p][0]<=e[0])break;q[i]=q[p];i=p}q[i]=e},pop=()=>{const top=q[0],e=q.pop();if(q.length){let i=0;for(;;){let c=2*i+1;if(c>=q.length)break;if(c+1<q.length&&q[c+1][0]<q[c][0])c++;if(q[c][0]>=e[0])break;q[i]=q[c];i=c}q[i]=e}return top};
 cost[id(...a)]=0;push([0,id(...a)]);
 while(q.length){const [d,k]=pop();if(done[k])continue;done[k]=1;if(k===id(...b))break;const x=k%g,z=k/g|0;
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const X=x+i,Z=z+j;if((!i&&!j)||X<1||Z<1||X>=g-1||Z>=g-1)continue;const l=Math.hypot(i,j),h=at(H1,X-W/2,Z-W/2),s=Math.abs(h-at(H1,x-W/2,z-W/2))/l,n=d+l*(1+9*s*s+(h<6?6:0));if(n<cost[id(X,Z)]){cost[id(X,Z)]=n;from[id(X,Z)]=k;push([n,id(X,Z)])}}}
 let p=[];for(let k=id(...b);k>=0;k=from[k])p.push([k%g-W/2,(k/g|0)-W/2]);p.reverse();
 for(let n=0;n<6;n++)p=p.map((v,i)=>i&&i<p.length-1?[0,1].map(d=>(p[i-1][d]+v[d]*2+p[i+1][d])/4):v);return p.map(v=>v.map(n=>+n.toFixed(1)))};
const trails=links.map(([a,b])=>({a,b,path:walk(villages[a],villages[b])}));
// baked sunlight and hollows
const sh=new Float32Array(N*N),ao=new Float32Array(N*N),b1=blur(H1,N,7),b2=blur(H1,N,22);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i;let m=1;const hx=sun[0]/cell,hz=sun[2]/cell;for(let t=.5;t<95;t+=.35+t*.03){const a=Math.round(i+hx*t),b=Math.round(j+hz*t);if(a<0||b<0||a>=N||b>=N)break;m=Math.min(m,.5+(H1[k]+sun[1]*t-H1[b*N+a])*3/(1+t*.25));if(m<=0)break}
 sh[k]=cl(m);ao[k]=cl(.62+(H1[k]-b1[k])*.13+(H1[k]-b2[k])*.045)}
const shb=blur(sh,N,1);
function png(file,n,px){const raw=Buffer.alloc(n*(n*3+1));for(let y=0;y<n;y++){raw[y*(n*3+1)]=2;for(let x=0;x<n*3;x++)raw[y*(n*3+1)+1+x]=px[y*n*3+x]-(y?px[(y-1)*n*3+x]:0)&255}
 const ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),o=Buffer.alloc(8);o.writeUInt32BE(d.length);o.writeUInt32BE(zlib.crc32(b),4);return Buffer.concat([o.subarray(0,4),b,o.subarray(4)])};
 const h=Buffer.alloc(13);h.writeUInt32BE(n);h.writeUInt32BE(n,4);h[8]=8;h[9]=2;fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',h),ch('IDAT',zlib.deflateSync(raw,{level:9})),ch('IEND',Buffer.alloc(0))]))}
const enc=(H,B)=>{const p=new Uint8Array(N*N*3);for(let k=0;k<N*N;k++){const v=Math.round(cl((H[k]+10)/TOP)*16383)<<2;p[k*3]=v>>8;p[k*3+1]=v&255;p[k*3+2]=B[k]*255}return p};
png('site/brain.png',N,enc(H0,ao));png('site/peaks.png',N,enc(H1,shb));
const tidy=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,+v.toFixed(4)]));
fs.writeFileSync('site/place.js','// written by tools/bake.mjs\nexport const sun='+JSON.stringify(sun)+';\nexport const root='+JSON.stringify(tidy(root))+';\nexport const villages='+JSON.stringify(villages.map(tidy))+';\nexport const trails='+JSON.stringify(trails)+';\n');
console.log(root,villages.map(v=>v.y.toFixed(1)),trails.map(t=>[t.a,t.b,t.path.length,Math.max(...t.path.map(p=>at(H1,...p))).toFixed(1)].join(' ')));
console.log('max',H0.reduce((a,b)=>Math.max(a,b)),H1.reduce((a,b)=>Math.max(a,b)));
