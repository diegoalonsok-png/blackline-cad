/* Bounded polygonal CSG for closed solids. No network or proprietary kernel. */
(function(root){
'use strict';
const EPS=1e-7,MAX=120000;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Closed-mesh volume: shift to a nearby vertex before the tetrahedron sum.
// Compensated summation reduces cancellation on shells and complex solids.
function volume(t){if(!t.length)return 0;const o=t.slice(0,3);let v=0,c=0;for(let i=0;i<t.length;i+=9){const a=sub(t.slice(i,i+3),o),b=sub(t.slice(i+3,i+6),o),d=sub(t.slice(i+6,i+9),o),term=dot(a,cross(b,d))/6-c,next=v+term;c=(next-v)-term;v=next;}return v}

// Non-destructive mesh inspection in metres. Weld only for analysis, never
// modify the model. Edge incidence alone cannot certify self-intersection
// freedom or T-junctions, so "closed" is a necessary condition, not proof.
function audit(t,tolerance=EPS){
 if(!Array.isArray(t)||!t.length||t.length%9||t.length>MAX||!t.every(Number.isFinite))throw Error('Malla inválida o demasiado grande');
 if(!Number.isFinite(tolerance)||tolerance<1e-9||tolerance>1e-3)throw Error('Tolerancia inválida');
 const origin=t.slice(0,3),cells=new Map(),vertices=[],edges=new Map(),faces=new Set();
 let degenerate=0,duplicate=0,area=0;
 function weld(p){
  const q=p.map((x,i)=>x-origin[i]),c=q.map(x=>Math.floor(x/tolerance));
  if(!c.every(Number.isSafeInteger))throw Error('Extensión de malla fuera de tolerancia');
  let best=-1;
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
   const list=cells.get([c[0]+x,c[1]+y,c[2]+z].join(','));
   if(list)for(const id of list){const v=vertices[id];if(Math.hypot(q[0]-v[0],q[1]-v[1],q[2]-v[2])<=tolerance&&(best<0||id<best))best=id;}
  }
  if(best>=0)return best;
  const id=vertices.length,key=c.join(',');vertices.push(q);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(id);return id;
 }
 for(let i=0;i<t.length;i+=9){
  const p=[0,3,6].map(j=>t.slice(i+j,i+j+3)),ids=p.map(weld);
  const a=sub(p[1],p[0]),b=sub(p[2],p[0]),len=Math.hypot(...cross(a,b));
  if(new Set(ids).size<3||len<=tolerance*tolerance){degenerate++;continue;}
  area+=len/2;
  const key=ids.slice().sort((a,b)=>a-b).join(',');if(faces.has(key))duplicate++;faces.add(key);
  for(let j=0;j<3;j++){
   const a=ids[j],b=ids[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
   const edge=edges.get(key)||{count:0,balance:0};edge.count++;edge.balance+=a<b?1:-1;edges.set(key,edge);
  }
 }
 let boundaryEdges=0,nonManifoldEdges=0,orientationEdges=0;
 for(const e of edges.values()){if(e.count===1)boundaryEdges++;else if(e.count>2)nonManifoldEdges++;else if(e.balance!==0)orientationEdges++;}
 const signedVolume=volume(t);
 const hardDefect=!!(degenerate||duplicate||nonManifoldEdges||orientationEdges||!Number.isFinite(signedVolume)||!Number.isFinite(area));
 return {triangles:t.length/9,vertices:vertices.length,degenerate,duplicate,boundaryEdges,nonManifoldEdges,orientationEdges,signedVolume,area,tolerance,hardDefect,closed:!hardDefect&&!boundaryEdges&&Math.abs(signedVolume)>tolerance**3};
}

function poly(v){let n;for(let i=2;i<v.length;i++){const c=cross(sub(v[i-1],v[0]),sub(v[i],v[0])),l=Math.hypot(...c);if(l>EPS*EPS){n=c.map(x=>x/l);break}}return n?{v,n,w:dot(n,v[0])}:null}
function flip(p){return {v:p.v.slice().reverse(),n:p.n.map(x=>-x),w:-p.w}}
function boolean(a,b,op){
 let budget=500000;
 function split(p,q,cf,cb,f,b){
  if(--budget<0)throw Error('Corte demasiado complejo para el motor local');
  let type=0;const ts=q.v.map(v=>{const d=dot(p.n,v)-p.w,t=d>EPS?1:d< -EPS?2:0;type|=t;return t});
  if(type===0){(dot(p.n,q.n)>0?cf:cb).push(q);return}
  if(type===1){f.push(q);return}if(type===2){b.push(q);return}
  const fv=[],bv=[];for(let i=0;i<q.v.length;i++){const j=(i+1)%q.v.length,ti=ts[i],tj=ts[j],vi=q.v[i],vj=q.v[j];if(ti!==2)fv.push(vi);if(ti!==1)bv.push(vi);if((ti|tj)===3){const d=sub(vj,vi),t=(p.w-dot(p.n,vi))/dot(p.n,d),v=vi.map((x,k)=>x+t*d[k]);fv.push(v);bv.push(v)}}
  const x=poly(fv),y=poly(bv);if(x)f.push(x);if(y)b.push(y);
 }
 class Node{
  constructor(p=[],depth=0){this.p=[];this.pl=null;this.f=null;this.b=null;this.depth=depth;this.build(p)}
  build(p){if(!p.length)return;if(this.depth>220)throw Error('Complejidad geométrica excesiva');if(!this.pl)this.pl=p[0];const f=[],b=[];for(const q of p)split(this.pl,q,this.p,this.p,f,b);if(f.length){if(!this.f)this.f=new Node([],this.depth+1);this.f.build(f)}if(b.length){if(!this.b)this.b=new Node([],this.depth+1);this.b.build(b)}}
  invert(){this.p=this.p.map(flip);if(this.pl)this.pl=flip(this.pl);if(this.f)this.f.invert();if(this.b)this.b.invert();[this.f,this.b]=[this.b,this.f]}
  clip(p){if(!this.pl)return p.slice();let f=[],b=[];for(const q of p)split(this.pl,q,f,b,f,b);if(this.f)f=this.f.clip(f);if(this.b)b=this.b.clip(b);else b=[];return f.concat(b)}
  clipTo(n){this.p=n.clip(this.p);if(this.f)this.f.clipTo(n);if(this.b)this.b.clipTo(n)}
  all(){return this.p.concat(this.f?this.f.all():[],this.b?this.b.all():[])}
 }
 function input(t){if(!Array.isArray(t)||!t.length||t.length%9||t.length>MAX||!t.every(Number.isFinite))throw Error('Malla inválida o demasiado grande');const signedVolume=volume(t);if(!Number.isFinite(signedVolume)||Math.abs(signedVolume)<EPS*EPS)throw Error('El objeto no encierra volumen válido');const out=[],reverse=signedVolume<0;for(let i=0;i<t.length;i+=9){let p=poly([t.slice(i,i+3),t.slice(i+3,i+6),t.slice(i+6,i+9)]);if(p)out.push(reverse?flip(p):p)}return out}
 // Perform the BSP in local coordinates to keep plane offsets numerically stable.
 const valid=t=>Array.isArray(t)&&t.length>0&&t.length%9===0&&t.length<=MAX&&t.every(Number.isFinite);
 if(!valid(a)||!valid(b))throw Error('Malla inválida o demasiado grande');
 const anchor=a.slice(0,3),local=t=>t.map((x,i)=>x-anchor[i%3]);
 const A=new Node(input(local(a))),B=new Node(input(local(b)));
 if(op==='subtract'){A.invert();A.clipTo(B);B.clipTo(A);B.invert();B.clipTo(A);B.invert();A.build(B.all());A.invert()}
 else if(op==='intersect'){A.invert();B.clipTo(A);B.invert();A.clipTo(B);B.clipTo(A);A.build(B.all());A.invert()}
 else if(op==='union'){A.clipTo(B);B.clipTo(A);B.invert();B.clipTo(A);B.invert();A.build(B.all())}
 else throw Error('Operación desconocida');
 const out=[];for(const p of A.all())for(let i=2;i<p.v.length;i++){const q=poly([p.v[0],p.v[i-1],p.v[i]]);if(q){out.push(...q.v[0],...q.v[1],...q.v[2]);if(out.length>MAX)throw Error('Resultado supera el límite de malla guardable')}}
 const world=out.map((x,i)=>x+anchor[i%3]);
 if(!world.every(Number.isFinite))throw Error('Resultado inválido');
 return world;
}
function revolve(profile,angle,faces){
 if(profile.length<3||profile.length>128||!Number.isFinite(angle)||angle<=0||angle>360||profile.some(p=>p[0]<-EPS||!p.every(Number.isFinite)))throw Error('Perfil o ángulo inválido');
 const area=profile.reduce((v,p,i)=>{const q=profile[(i+1)%profile.length];return v+p[0]*q[1]-p[1]*q[0]},0);if(area<=EPS)throw Error('El perfil debe tener orientación antihoraria y área positiva');
 const full=Math.abs(angle-360)<EPS,n=Math.max(8,Math.ceil(angle/5)),a=angle*Math.PI/180,out=[];
 const pt=(p,j)=>[p[0]*Math.cos(a*j/n),p[0]*Math.sin(a*j/n),p[1]];
 function tri(a,b,c){if(poly([a,b,c]))out.push(...a,...b,...c)}
 for(let j=0;j<n;j++)for(let i=0;i<profile.length;i++){const p=profile[i],q=profile[(i+1)%profile.length],u=pt(p,j),v=pt(q,j),w=pt(q,j+1),x=pt(p,j+1);tri(u,w,v);tri(u,x,w)}
 if(!full){for(const f of faces){let [i,j,k]=f;const p=profile[i],q=profile[j],r=profile[k];if((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])<0)[j,k]=[k,j];tri(pt(profile[i],0),pt(profile[j],0),pt(profile[k],0));tri(pt(profile[k],n),pt(profile[j],n),pt(profile[i],n))}}
 const signedVolume=volume(out);
 if(out.length>MAX||!out.every(Number.isFinite)||!Number.isFinite(signedVolume)||Math.abs(signedVolume)<EPS*EPS)throw Error('Revolución sin volumen válido');
 if(signedVolume<0)for(let i=0;i<out.length;i+=9)for(let j=0;j<3;j++)[out[i+3+j],out[i+6+j]]=[out[i+6+j],out[i+3+j]];
 return out;
}
// Open-top rectangular shell with a solid bottom. Model units are metres.
function boxShell(w,d,h,t){
 if(![w,d,h,t].every(Number.isFinite)||Math.min(w,d,h,t)<=EPS||t>=Math.min(w/2,d/2,h))throw Error('Espesor incompatible con las dimensiones de la caja');
 const ring=(x,y,z)=>[[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
 const A=ring(w/2,d/2,0),B=ring(w/2,d/2,h),C=ring(w/2-t,d/2-t,h),D=ring(w/2-t,d/2-t,t),out=[];
 const tri=(a,b,c)=>out.push(...a,...b,...c);
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)};
 quad(A[3],A[2],A[1],A[0]);quad(D[0],D[1],D[2],D[3]);
 for(let i=0;i<4;i++){const j=(i+1)%4;quad(A[i],A[j],B[j],B[i]);quad(B[i],B[j],C[j],C[i]);quad(D[j],D[i],C[i],C[j]);}
 const expected=w*d*h-(w-2*t)*(d-2*t)*(h-t);
 if(Math.abs(volume(out)-expected)>Math.max(1e-9,expected*1e-8))throw Error('Validación de volumen de SHELL fallida');
 return out;
}
function advancedSolidOps(){
 const eps=1e-8, max=120000;
 const cross2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function convex(p){
  if(!Array.isArray(p)||p.length<3||p.length>128||p.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)))throw Error('Perfil inválido');
  const q=p.map(v=>v.slice()),area=q.reduce((s,v,i)=>s+v[0]*q[(i+1)%q.length][1]-v[1]*q[(i+1)%q.length][0],0);
  if(Math.abs(area)<eps)throw Error('Perfil sin área');if(area<0)q.reverse();
  for(let i=0;i<q.length;i++)for(let j=0;j<q.length;j++)if(j!==i&&j!==(i+1)%q.length&&cross2(q[i],q[(i+1)%q.length],q[j])<=eps)throw Error('Esta versión requiere perfiles estrictamente convexos');
  return q;
 }
 function mesh(rings){
  const n=rings[0].length,out=[];
  const tri=(a,b,c)=>{const u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<eps)throw Error('Cara degenerada');out.push(...a,...b,...c)};
  for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=rings[k][i],b=rings[k][j],c=rings[k+1][j],d=rings[k+1][i];tri(a,b,c);tri(a,c,d)}
  const first=rings[0],last=rings[rings.length-1];for(let i=1;i<n-1;i++){tri(first[0],first[i+1],first[i]);tri(last[0],last[i],last[i+1]);}
  if(out.length>max||!out.every(Number.isFinite))throw Error('Malla demasiado grande o inválida');
  let vol=0;const o=first[0];for(let i=0;i<out.length;i+=9){const [a,b,c]=[0,3,6].map(j=>out.slice(i+j,i+j+3).map((v,k)=>v-o[k]));vol+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;}
  if(!Number.isFinite(vol)||Math.abs(vol)<eps)throw Error('Sólido sin volumen válido');if(vol<0)for(let i=0;i<out.length;i+=9)for(let j=0;j<3;j++)[out[i+3+j],out[i+6+j]]=[out[i+6+j],out[i+3+j]];
  return out;
 }
 function loft(sections){
  if(!Array.isArray(sections)||sections.length<2||sections.length>32)throw Error('LOFT requiere entre 2 y 32 perfiles');
  const list=sections.map(s=>{if(!Number.isFinite(s.z))throw Error('Elevación inválida');return {z:s.z,p:convex(s.p)}}).sort((a,b)=>a.z-b.z);
  const n=list[0].p.length;
  for(let k=1;k<list.length;k++){
   const a=list[k-1],b=list[k];if(b.z-a.z<eps||b.p.length!==n)throw Error('Perfiles a distintas alturas y con igual cantidad de vértices');
   let best=Infinity,shift=0;for(let j=0;j<n;j++){let d=0;for(let i=0;i<n;i++)d+=(a.p[i][0]-b.p[(i+j)%n][0])**2+(a.p[i][1]-b.p[(i+j)%n][1])**2;if(d<best){best=d;shift=j}}
   b.p=b.p.slice(shift).concat(b.p.slice(0,shift));
   // Each orientation predicate is quadratic in the interpolation parameter.
   // Check the endpoints and its interior minimum, not just sampled sections.
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){if(j===i||j===(i+1)%n)continue;const c=t=>{const p=v=>a.p[v].map((x,h)=>x+(b.p[v][h]-x)*t);return cross2(p(i),p((i+1)%n),p(j))};const f0=c(0),f1=c(1),fm=c(.5),A=2*(f0+f1-2*fm),B=f1-f0-A;if(A>0){const t=-B/(2*A);if(t>0&&t<1&&c(t)<=eps)throw Error('Correspondencia de perfiles produce un cruce');}}
   // Restrict twisted side quads: triangulated faces otherwise change the intended loft.
   for(let i=0;i<n;i++){const j=(i+1)%n,u=a.p[j].map((v,h)=>v-a.p[i][h]),v=b.p[j].map((x,h)=>x-b.p[i][h]);if(Math.abs(u[0]*v[1]-u[1]*v[0])>1e-7*Math.hypot(...u)*Math.hypot(...v)||u[0]*v[0]+u[1]*v[1]<=0)throw Error('LOFT inicial requiere lados correspondientes paralelos');}
  }
  return mesh(list.map(s=>s.p.map(v=>[v[0],v[1],s.z])));
 }
 function sweep(profile,path){
  const p=convex(profile);
  if(!Array.isArray(path)||path.length!==2||path.some(v=>!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite)))throw Error('SWEEP inicial requiere una trayectoria recta de dos puntos');
  const a=path[0],b=path[1],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
  if(len<eps||Math.abs(dz)>eps)throw Error('Trayectoria horizontal no nula requerida');
  const nx=-dy/len,ny=dx/len;
  return mesh(path.map(o=>p.map(v=>[o[0]+nx*v[0],o[1]+ny*v[0],o[2]+v[1]])));
 }
 return {loft,sweep};
}

// Closed box-edge treatment, with exact planar chamfers or a tessellated round.
// All twelve edges; local origin matches native BOX (center XY, base Z).
function boxEdges(w,d,h,r,mode){
 if(![w,d,h,r].every(Number.isFinite)||Math.min(w,d,h)<.01||r<.001||r>=Math.min(w,d,h)/2-1e-7||!['fillet','chamfer'].includes(mode))throw Error('Radio/distancia incompatible con BOX');
 const half=[w/2,d/2,h/2],inner=half.map(v=>v-r),out=[];
 function face(points,normal){
  for(let i=1;i<points.length-1;i++){
   let a=points[0],b=points[i],c=points[i+1];
   const n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-14)throw Error('Cara degenerada');
   if(dot(n,normal)<0)[b,c]=[c,b];
   for(const p of [a,b,c])out.push(p[0],p[1],p[2]+half[2]);
  }
 }
 const axes=[0,1,2],signs=[-1,1];
 function v(ijk){return ijk.map((x,i)=>x*inner[i]);}
 if(mode==='chamfer'){
  // 6 planar faces, 12 edge facets and 8 triangular corner facets.
  for(const a of axes)for(const sa of signs){
   const [b,c]=axes.filter(i=>i!==a),p=[];
   for(const [sb,sc] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const q=[0,0,0];q[a]=sa*half[a];q[b]=sb*inner[b];q[c]=sc*inner[c];p.push(q);}
   const n=[0,0,0];n[a]=sa;face(p,n);
  }
  for(const a of axes)for(const b of axes.filter(i=>i>a))for(const sa of signs)for(const sb of signs){
   const c=axes.find(i=>i!==a&&i!==b),p=[];
   for(const [end,outer] of [[-1,a],[1,a],[1,b],[-1,b]]){const q=[0,0,0];q[a]=sa*(outer===a?half[a]:inner[a]);q[b]=sb*(outer===b?half[b]:inner[b]);q[c]=end*inner[c];p.push(q);}
   const n=[0,0,0];n[a]=sa;n[b]=sb;face(p,n);
  }
  for(const sx of signs)for(const sy of signs)for(const sz of signs){const s=[sx,sy,sz];face(axes.map(a=>{const q=v(s);q[a]=s[a]*half[a];return q}),s);}
 }else{
  // Project shared cube-face grid onto the rounded Minkowski box.
  // Identical grid positions on adjacent faces produce watertight seams.
  const grid=half.map((a,k)=>{const b=inner[k],n=8,lo=Array.from({length:n+1},(_,i)=>-a+(a-b)*i/n);lo[n]=-b;return lo.concat([b],lo.slice(0,-1).reverse().map(x=>-x));});
  function rounded(p){const q=p.map((v,i)=>Math.max(-inner[i],Math.min(inner[i],v))),d=sub(p,q),l=Math.hypot(...d);return q.map((v,i)=>v+r*d[i]/l);}
  for(const a of axes)for(const sign of signs){
   const [b,c]=axes.filter(i=>i!==a),n=[0,0,0];n[a]=sign;
   function p(i,j){const q=[0,0,0];q[a]=sign*half[a];q[b]=grid[b][i];q[c]=grid[c][j];return rounded(q);}
   for(let i=0;i<grid[b].length-1;i++)for(let j=0;j<grid[c].length-1;j++)face([p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)],n);
  }
 }
 const vol=volume(out);
 if(out.length>MAX||!out.every(Number.isFinite)||!(vol>0&&vol<w*d*h))throw Error('Tratamiento de aristas: volumen inválido');
 return out;
}
root.CAD3DSolidOps={boolean,revolve,volume,audit,boxShell,boxEdges,...advancedSolidOps()};
})(globalThis);
