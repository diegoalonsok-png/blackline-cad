/* Mallas, superficies y curvas 3D: geometría pura, sin interfaz ni red.
 * Las mallas son listas planas de triángulos [x,y,z,…] en metros. */
(function(root){
'use strict';
const MAX=360000,TOL=1e-6;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(a[0],a[1],a[2]);
const unit=a=>{const n=len(a);if(!(n>1e-12))throw Error('Dirección nula');return mul(a,1/n);},lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function check(t){if(!Array.isArray(t)||!t.length||t.length%9||!t.every(Number.isFinite))throw Error('Malla inválida');if(t.length>MAX)throw Error('Malla demasiado grande (máximo '+MAX/9+' triángulos)');return t;}
/* Vértices compartidos: base de bordes, componentes, subdivisión y desfase. */
function weld(t,tol=TOL){
 check(t);const map=new Map(),v=[],f=[];
 const id=p=>{const k=p.map(x=>Math.round(x/tol)).join(',');let i=map.get(k);if(i===undefined){i=v.length;map.set(k,i);v.push(p);}return i;};
 for(let i=0;i<t.length;i+=9){const q=[id(t.slice(i,i+3)),id(t.slice(i+3,i+6)),id(t.slice(i+6,i+9))];if(q[0]!==q[1]&&q[1]!==q[2]&&q[0]!==q[2])f.push(q);}
 return {v,f};
}
const flat=m=>{const out=[];for(const q of m.f)for(const i of q)out.push(...m.v[i]);return check(out);};
function edges(m){
 const e=new Map();m.f.forEach((q,n)=>{for(let j=0;j<3;j++){const a=q[j],b=q[(j+1)%3],k=a<b?a+'_'+b:b+'_'+a;if(!e.has(k))e.set(k,{a,b,faces:[],dirs:[]});const x=e.get(k);x.faces.push(n);x.dirs.push(a<b?1:-1);}});return e;
}
const normal=(m,q)=>{const n=cross(sub(m.v[q[1]],m.v[q[0]]),sub(m.v[q[2]],m.v[q[0]])),l=len(n);return l>1e-14?mul(n,1/l):[0,0,0];};
function closed(t){const e=edges(weld(t));for(const x of e.values())if(x.faces.length!==2||x.dirs[0]===x.dirs[1])return false;return e.size>0;}
function volume(t){const o=t.slice(0,3);let v=0;for(let i=0;i<t.length;i+=9)v+=dot(sub(t.slice(i,i+3),o),cross(sub(t.slice(i+3,i+6),o),sub(t.slice(i+6,i+9),o)))/6;return v;}
function area(t){let s=0;for(let i=0;i<t.length;i+=9)s+=len(cross(sub(t.slice(i+3,i+6),t.slice(i,i+3)),sub(t.slice(i+6,i+9),t.slice(i,i+3))))/2;return s;}
function flip(t){const o=t.slice();for(let i=0;i<o.length;i+=9)for(let k=0;k<3;k++)[o[i+3+k],o[i+6+k]]=[o[i+6+k],o[i+3+k]];return o;}
/* Orienta caras vecinas de modo coherente; si la malla cierra, normales hacia afuera. */
function orient(t){
 const m=weld(t),e=edges(m),near=m.f.map(()=>[]);for(const x of e.values())if(x.faces.length===2){near[x.faces[0]].push([x.faces[1],x.dirs[0]===x.dirs[1]]);near[x.faces[1]].push([x.faces[0],x.dirs[0]===x.dirs[1]]);}
 const s=new Int8Array(m.f.length);for(let i=0;i<s.length;i++){if(s[i])continue;s[i]=1;const q=[i];while(q.length){const a=q.pop();for(const [b,same] of near[a])if(!s[b]){s[b]=same?-s[a]:s[a];q.push(b);}}}
 m.f=m.f.map((q,i)=>s[i]<0?[q[0],q[2],q[1]]:q);const out=flat(m);return closed(out)&&volume(out)<0?flip(out):out;
}
function loops(t){
 const m=weld(t),next=new Map();for(const x of edges(m).values())if(x.faces.length===1){const a=x.dirs[0]>0?Math.min(x.a,x.b):Math.max(x.a,x.b),b=a===x.a?x.b:x.a;if(!next.has(a))next.set(a,[]);next.get(a).push(b);}
 const out=[];while(next.size){const start=next.keys().next().value,loop=[start];let at=start;for(let g=0;g<200000;g++){const l=next.get(at);if(!l)break;const b=l.pop();if(!l.length)next.delete(at);if(b===start)break;loop.push(b);at=b;}if(loop.length>2)out.push(loop.map(i=>m.v[i]));}
 return out;
}
function parts(t){
 const m=weld(t),p=m.v.map((_,i)=>i),find=i=>{while(p[i]!==i)i=p[i]=p[p[i]];return i;};for(const q of m.f){p[find(q[1])]=find(q[0]);p[find(q[2])]=find(q[0]);}
 const g=new Map();for(const q of m.f){const k=find(q[0]);if(!g.has(k))g.set(k,[]);g.get(k).push(q);}return [...g.values()].map(f=>flat({v:m.v,f}));
}
/* Caras planas: triángulos contiguos coplanares reunidos. */
function faces(t,deg=.5){
 const m=weld(t),n=m.f.map(q=>normal(m,q)),near=m.f.map(()=>[]);for(const x of edges(m).values())if(x.faces.length===2){near[x.faces[0]].push(x.faces[1]);near[x.faces[1]].push(x.faces[0]);}
 const seen=new Uint8Array(m.f.length),c=Math.cos(deg*Math.PI/180),out=[];
 for(let i=0;i<m.f.length;i++){if(seen[i])continue;seen[i]=1;const q=[i],g=[];while(q.length){const a=q.pop();g.push(m.f[a]);for(const b of near[a])if(!seen[b]&&dot(n[i],n[b])>=c){seen[b]=1;q.push(b);}}out.push(flat({v:m.v,f:g}));}return out;
}
/* Aristas vivas (quiebre mayor al ángulo) y bordes, encadenadas en polilíneas. */
function creases(t,deg=20){
 const m=weld(t),c=Math.cos(deg*Math.PI/180),near=new Map(),left=new Set();
 for(const [k,x] of edges(m)){if(x.faces.length===2&&dot(normal(m,m.f[x.faces[0]]),normal(m,m.f[x.faces[1]]))>c)continue;left.add(k);for(const [a,b] of [[x.a,x.b],[x.b,x.a]]){if(!near.has(a))near.set(a,[]);near.get(a).push([b,k]);}}
 const out=[];for(const k0 of [...left]){if(!left.has(k0))continue;left.delete(k0);const chain=k0.split('_').map(Number);
  for(const end of [1,0])for(;;){const at=end?chain[chain.length-1]:chain[0],l=near.get(at);if(l.length!==2)break;const nx=l.find(q=>left.has(q[1]));if(!nx)break;const pv=m.v[end?chain[chain.length-2]:chain[1]],d=dot(unit(sub(m.v[at],pv)),unit(sub(m.v[nx[0]],m.v[at])));if(d<.7)break;left.delete(nx[1]);end?chain.push(nx[0]):chain.unshift(nx[0]);}
  const shut=chain.length>3&&chain[0]===chain[chain.length-1];if(shut)chain.pop();const pts=chain.map(i=>m.v[i]),keep=pts.filter((p,i)=>!shut&&(i===0||i===pts.length-1)||len(cross(sub(p,pts[(i-1+pts.length)%pts.length]),sub(pts[(i+1)%pts.length],p)))>1e-9);
  out.push({points:keep.length>=2?keep:pts,closed:shut});}
 return out;
}
/* Triangulación por orejas de un contorno simple en el plano. */
function ears(p){
 const n=p.length;if(n<3)throw Error('Contorno con menos de tres vértices');
 const A=p.reduce((s,a,i)=>{const b=p[(i+1)%n];return s+a[0]*b[1]-a[1]*b[0];},0);if(Math.abs(A)<1e-14)throw Error('Contorno sin área');
 const idx=[...Array(n).keys()];if(A<0)idx.reverse();const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),out=[];let guard=n*n+10;
 while(idx.length>3&&guard-->0){let cut=false;for(let i=0;i<idx.length;i++){const a=idx[(i-1+idx.length)%idx.length],b=idx[i],c=idx[(i+1)%idx.length],k=cr(p[a],p[b],p[c]);
   if(Math.abs(k)<1e-14){idx.splice(i,1);cut=true;break;}if(k<0)continue;
   if(idx.some(j=>j!==a&&j!==b&&j!==c&&cr(p[a],p[b],p[j])>=0&&cr(p[b],p[c],p[j])>=0&&cr(p[c],p[a],p[j])>=0&&![a,b,c].some(q=>Math.hypot(p[q][0]-p[j][0],p[q][1]-p[j][1])<1e-12)))continue;
   out.push([a,b,c]);idx.splice(i,1);cut=true;break;}if(!cut)throw Error('El contorno se cruza a sí mismo');}
 if(idx.length===3&&Math.abs(cr(p[idx[0]],p[idx[1]],p[idx[2]]))>1e-14)out.push(idx);return A<0?out.map(q=>[q[0],q[2],q[1]]):out;
}
function plane(pts){// normal de Newell y ejes locales
 let n=[0,0,0];pts.forEach((a,i)=>{const b=pts[(i+1)%pts.length];n=add(n,[(a[1]-b[1])*(a[2]+b[2]),(a[2]-b[2])*(a[0]+b[0]),(a[0]-b[0])*(a[1]+b[1])]);});n=unit(n);
 const x=unit(cross(Math.abs(n[2])<.9?[0,0,1]:[0,1,0],n)),y=cross(n,x),o=mul(pts.reduce(add,[0,0,0]),1/pts.length);return {o,n,x,y,to:p=>[dot(sub(p,o),x),dot(sub(p,o),y)],off:p=>dot(sub(p,o),n)};
}
function patch(pts){const f=plane(pts),out=[];for(const q of ears(pts.map(f.to)))for(const i of q)out.push(...pts[i]);return check(out);}
function cap(t){const l=loops(t);if(!l.length)throw Error('La malla no tiene bordes abiertos');let out=t.slice();for(const p of l)out=out.concat(flip(patch(p)));return out;}
/* ----- curvas ----- */
const arcs=(p,shut)=>{const q=shut?p.concat([p[0]]):p,s=[0];for(let i=1;i<q.length;i++)s.push(s[i-1]+len(sub(q[i],q[i-1])));return {q,s,L:s[s.length-1]};};
function at(c,d){const {q,s,L}=c;d=Math.max(0,Math.min(L,d));let i=1;while(i<s.length-1&&s[i]<d)i++;const w=s[i]-s[i-1];return lerp(q[i-1],q[i],w>1e-12?(d-s[i-1])/w:0);}
function resample(p,n,shut){const c=arcs(p,shut);if(!(c.L>1e-9))throw Error('Curva sin longitud');return Array.from({length:n},(_,i)=>at(c,c.L*i/(shut?n:n-1)));}
function spline(p,shut,seg=12){
 if(p.length<3)return p.map(v=>v.slice());const n=p.length,g=i=>shut?p[(i+n)%n]:i<0?sub(mul(p[0],2),p[1]):i>=n?sub(mul(p[n-1],2),p[n-2]):p[i],out=[];
 for(let i=0;i<(shut?n:n-1);i++){const P=[g(i-1),g(i),g(i+1),g(i+2)],k=[0];for(let j=1;j<4;j++)k.push(k[j-1]+Math.max(1e-6,Math.sqrt(len(sub(P[j],P[j-1])))));// centrípeta: sin lazos
  for(let s=0;s<seg;s++){const t=k[1]+(k[2]-k[1])*s/seg,L=(a,b,x,y)=>add(mul(a,(y-t)/(y-x)),mul(b,(t-x)/(y-x))),a=L(P[0],P[1],k[0],k[1]),b=L(P[1],P[2],k[1],k[2]),c=L(P[2],P[3],k[2],k[3]);out.push(L(L(a,b,k[0],k[2]),L(b,c,k[1],k[3]),k[1],k[2]));}}
 if(!shut)out.push(p[n-1].slice());return out;
}
function helix(r0,r1,h,turns,ccw=true){
 if(![r0,r1,h,turns].every(Number.isFinite)||r0<0||r1<0||Math.max(r0,r1)<.001||turns<=0||turns>100||Math.abs(h)>1000)throw Error('HELIX: radios, altura o vueltas inválidos');
 const n=Math.min(511,Math.max(12,Math.ceil(turns*36)));return Array.from({length:n+1},(_,i)=>{const t=i/n,a=2*Math.PI*turns*t*(ccw?1:-1),r=r0+(r1-r0)*t;return [r*Math.cos(a),r*Math.sin(a),h*t];});
}
function join(list,tol=1e-3){
 const l=list.map(p=>p.map(v=>v.slice())),out=[l.shift()];while(l.length){const c=out[0],e=[c[0],c[c.length-1]];let hit=null;for(let i=0;i<l.length&&!hit;i++)for(const [ei,si] of [[1,0],[1,1],[0,1],[0,0]]){const s=si?l[i][l[i].length-1]:l[i][0];if(len(sub(e[ei],s))<=tol){hit=[i,ei,si];break;}}
  if(!hit)throw Error('JOIN: las curvas no se tocan en sus extremos');let q=l.splice(hit[0],1)[0];if(hit[1]===1){if(hit[2])q.reverse();out[0]=c.concat(q.slice(1));}else{if(!hit[2])q.reverse();out[0]=q.concat(c.slice(1));}}
 const c=out[0],shut=c.length>3&&len(sub(c[0],c[c.length-1]))<=tol;if(shut)c.pop();return {points:c,closed:shut};
}
function lengthen(p,d){const c=arcs(p,false),L=c.L+d;if(!(L>1e-4))throw Error('LENGTHEN: la curva quedaría sin longitud');if(d>=0){const u=unit(sub(p[p.length-1],p[p.length-2]));return p.slice(0,-1).concat([add(p[p.length-1],mul(u,d))]);}const out=[];for(let i=0;i<c.q.length&&c.s[i]<L-1e-9;i++)out.push(c.q[i]);out.push(at(c,L));return out;}
/* ----- superficies ----- */
function grid(rows){const out=[];const tri=(a,b,c)=>{if(len(cross(sub(b,a),sub(c,a)))>1e-12)out.push(...a,...b,...c);};for(let i=0;i<rows.length-1;i++)for(let j=0;j<rows[i].length-1;j++){const a=rows[i][j],b=rows[i][j+1],c=rows[i+1][j+1],d=rows[i+1][j];tri(a,b,c);tri(a,c,d);}return check(out);}
function ruled(A,B,shut){let b=resample(B,shut?49:48,false);let a=resample(A,shut?49:48,false);
 if(shut){a=resample(A,48,true);b=resample(B,48,true);const side=p=>plane(p).n;if(dot(side(a),side(b))<0)b.reverse();let best=Infinity,k=0;for(let s=0;s<48;s++){let d=0;for(let i=0;i<48;i++)d+=len(sub(a[i],b[(i+s)%48]))**2;if(d<best){best=d;k=s;}}b=b.map((_,i)=>b[(i+k)%48]);a.push(a[0]);b.push(b[0]);}
 else if(len(sub(a[0],b[0]))+len(sub(a[47],b[47]))>len(sub(a[0],b[47]))+len(sub(a[47],b[0])))b.reverse();
 return grid([a,b]);}
function tabulated(p,dir,shut){const q=shut?p.concat([p[0]]):p;if(!(len(dir)>1e-9))throw Error('TABSURF: dirección nula');return grid([q,q.map(v=>add(v,dir))]);}
function revolved(p,o,axis,deg,shut){
 const u=unit(axis),q=shut?p.concat([p[0]]):p,n=Math.max(4,Math.ceil(Math.abs(deg)/7.5));if(!Number.isFinite(deg)||!deg||Math.abs(deg)>360)throw Error('REVSURF: ángulo entre -360 y 360');
 const turn=(v,a)=>{const d=sub(v,o),c=Math.cos(a),s=Math.sin(a);return add(o,add(add(mul(d,c),mul(cross(u,d),s)),mul(u,dot(u,d)*(1-c))));};
 return grid(Array.from({length:n+1},(_,i)=>{const a=Math.abs(deg)===360&&i===n?0:deg*Math.PI/180*i/n;return q.map(v=>turn(v,a));}));
}
/* Superficie de Coons bilineal: cuatro curvas que se tocan en sus extremos. */
function coons(curves,n=20){
 if(curves.length!==4)throw Error('EDGESURF: cuatro curvas');const l=curves.map(p=>p.slice()),o=[l.shift()],tol=1e-2,end=p=>p[p.length-1];
 for(let k=0;k<3;k++){const e=end(o[k]),i=l.findIndex(p=>len(sub(p[0],e))<=tol||len(sub(end(p),e))<=tol);if(i<0){if(!k&&!o.rev){o.rev=1;o[0]=o[0].slice().reverse();k=-1;continue;}throw Error('EDGESURF: las curvas deben tocarse en sus extremos y formar un contorno cerrado');}let p=l.splice(i,1)[0];if(len(sub(p[0],e))>tol)p=p.slice().reverse();o.push(p);}
 if(len(sub(end(o[3]),o[0][0]))>tol)throw Error('EDGESURF: el contorno no cierra');
 const c0=resample(o[0],n+1),d1=resample(o[1],n+1),c1=resample(o[2].slice().reverse(),n+1),d0=resample(o[3].slice().reverse(),n+1),rows=[];
 for(let j=0;j<=n;j++){const v=j/n,r=[];for(let i=0;i<=n;i++){const u=i/n,a=lerp(c0[i],c1[i],v),b=lerp(d0[j],d1[j],u),q=lerp(lerp(c0[0],c0[n],u),lerp(c1[0],c1[n],u),v);r.push(sub(add(a,b),q));}rows.push(r);}
 return grid(rows);
}
function normals(m){const n=m.v.map(()=>[0,0,0]);for(const q of m.f){const u=normal(m,q);for(let j=0;j<3;j++){const a=m.v[q[j]],b=unit(sub(m.v[q[(j+1)%3]],a)),c=unit(sub(m.v[q[(j+2)%3]],a)),w=Math.acos(Math.max(-1,Math.min(1,dot(b,c))));n[q[j]]=add(n[q[j]],mul(u,w));}}return n;}
/* Desfase por vértice que mantiene la distancia a las caras vecinas (corrección por el ángulo más cerrado). */
function offset(t,d){
 if(!Number.isFinite(d)||Math.abs(d)<1e-4||Math.abs(d)>1000)throw Error('Distancia de desfase inválida');const m=weld(orient(t)),n=normals(m),min=m.v.map(()=>1);
 for(const q of m.f){const u=normal(m,q);for(const i of q)if(len(n[i])>1e-9)min[i]=Math.min(min[i],dot(unit(n[i]),u));}
 return flat({v:m.v.map((p,i)=>len(n[i])>1e-9?add(p,mul(unit(n[i]),d/Math.max(.25,min[i]))):p),f:m.f});
}
function thicken(t,d){
 const a=orient(t);if(closed(a))throw Error('THICKEN: la superficie ya es cerrada; usá SHELL');const b=offset(a,d),up=d>0?b:a,low=d>0?a:b,out=up.concat(flip(low)),A=loops(low),B=loops(up);if(A.length!==B.length)throw Error('THICKEN: borde inválido');
 A.forEach((p,k)=>{const q=B[k];if(p.length!==q.length)throw Error('THICKEN: borde inválido');p.forEach((v,i)=>{const j=(i+1)%p.length;out.push(...v,...p[j],...q[j],...v,...q[j],...q[i]);});});
 const s=orient(out);if(!closed(s))throw Error('THICKEN: el resultado no cierra');return s;
}
/* Subdivisión: midpoint conserva la forma; Loop la suaviza. Los bordes abiertos usan la regla de curva. */
function refine(t,smooth){
 if(t.length*4>MAX)throw Error('La malla ya tiene demasiado detalle para volver a subdividirla');const m=weld(t),e=edges(m),v=m.v.map(p=>p.slice()),mid=new Map(),ring=m.v.map(()=>new Set()),rim=m.v.map(()=>[]);
 for(const [k,x] of e){ring[x.a].add(x.b);ring[x.b].add(x.a);if(x.faces.length!==2){rim[x.a].push(x.b);rim[x.b].push(x.a);}let p=mul(add(m.v[x.a],m.v[x.b]),.5);
  if(smooth&&x.faces.length===2){const o=x.faces.map(f=>m.v[m.f[f].find(i=>i!==x.a&&i!==x.b)]);p=add(mul(add(m.v[x.a],m.v[x.b]),3/8),mul(add(o[0],o[1]),1/8));}mid.set(k,v.length);v.push(p);}
 if(smooth)m.v.forEach((p,i)=>{if(rim[i].length){if(rim[i].length===2)v[i]=add(mul(p,.75),mul(add(m.v[rim[i][0]],m.v[rim[i][1]]),1/8));return;}const r=[...ring[i]],n=r.length;if(!n)return;const b=n===3?3/16:3/(8*n);v[i]=add(mul(p,1-n*b),mul(r.map(j=>m.v[j]).reduce(add,[0,0,0]),b));});
 const f=[],E=(a,b)=>mid.get(a<b?a+'_'+b:b+'_'+a);for(const [a,b,c] of m.f){const x=E(a,b),y=E(b,c),z=E(c,a);f.push([a,x,z],[x,b,y],[z,y,c],[x,y,z]);}return flat({v,f});
}
/* ----- sólidos por contorno ----- */
function offset2(p,d){// d>0 hacia adentro
 const n=p.length,A=p.reduce((s,a,i)=>{const b=p[(i+1)%n];return s+a[0]*b[1]-a[1]*b[0];},0)/2,s=A>0?1:-1;
 const nrm=i=>{const a=p[i],b=p[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-9)throw Error('Contorno con vértices repetidos');return [-(b[1]-a[1])/l*s,(b[0]-a[0])/l*s];};
 const q=p.map((v,i)=>{const a=nrm((i-1+n)%n),b=nrm(i),k=1+a[0]*b[0]+a[1]*b[1];if(k<.05)throw Error('Contorno con un vértice demasiado agudo para desfasarlo');return [v[0]+(a[0]+b[0])/k*d,v[1]+(a[1]+b[1])/k*d];});
 for(let i=0;i<n;i++){const j=(i+1)%n;if((p[j][0]-p[i][0])*(q[j][0]-q[i][0])+(p[j][1]-p[i][1])*(q[j][1]-q[i][1])<=1e-12)throw Error('La distancia es mayor que la que admite el contorno');}
 const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(!i&&j===n-1)continue;const a=q[i],b=q[(i+1)%n],c=q[j],e=q[(j+1)%n];if(cr(a,b,c)*cr(a,b,e)<0&&cr(c,e,a)*cr(c,e,b)<0)throw Error('El desfase cruza el contorno');}
 return q;
}
const ccw=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0)>0?p:p.slice().reverse();
function shell(profile,h,t){// prisma recto vaciado, abierto arriba y con fondo
 const p=ccw(profile);if(![h,t].every(Number.isFinite)||t<.001||t>=h)throw Error('Espesor incompatible con la altura');const q=offset2(p,t),n=p.length,out=[],P=(a,z)=>[a[0],a[1],z],quad=(a,b,c,d)=>out.push(...a,...b,...c,...a,...c,...d);
 for(const [a,b,c] of ears(p))out.push(...P(p[a],0),...P(p[c],0),...P(p[b],0));for(const [a,b,c] of ears(q))out.push(...P(q[a],t),...P(q[b],t),...P(q[c],t));
 for(let i=0;i<n;i++){const j=(i+1)%n;quad(P(p[i],0),P(p[j],0),P(p[j],h),P(p[i],h));quad(P(p[i],h),P(p[j],h),P(q[j],h),P(q[i],h));quad(P(q[j],t),P(q[i],t),P(q[i],h),P(q[j],h));}
 return check(out);
}
/* Barrido por un recorrido quebrado o curvo, en el espacio, con ingletes en los vértices. */
function sweep(profile,path,shut){
 const p=ccw(profile),k=path.length;if(k<2)throw Error('SWEEP: recorrido con dos puntos o más');const dir=i=>unit(sub(path[(i+1)%k],path[i])),D=Array.from({length:shut?k:k-1},(_,i)=>dir(i));
 for(let i=1;i<D.length;i++)if(dot(D[i],D[i-1])<-.9)throw Error('SWEEP: el recorrido vuelve sobre sí mismo');
 let x=Math.abs(D[0][2])>.999?[1,0,0]:unit(cross([0,0,1],D[0])).map(v=>v),y=cross(D[0],x);x=mul(x,1);
 // El eje X del perfil queda a la izquierda del avance y el eje Y hacia arriba.
 const rings=[],ring=(o,d,X,Y,m)=>p.map(v=>{const q=add(mul(X,v[0]),mul(Y,v[1]));return add(o,m?sub(q,mul(d,dot(q,m)/dot(d,m))):q);});
 const n=shut?k+1:k,start=[x,y];let X=x,Y=y;
 for(let i=0;i<n;i++){const a=D[shut?(i-1+k)%k:Math.max(0,i-1)],b=D[shut?i%k:Math.min(D.length-1,i)],m=unit(add(a,b));
  if(i){rings.push(ring(path[i%k],a,X,Y,m));const c=cross(a,b),s=len(c),co=dot(a,b);if(s>1e-9){const u=mul(c,1/s),rot=v=>add(add(mul(v,co),mul(cross(u,v),s)),mul(u,dot(u,v)*(1-co)));X=rot(X);Y=rot(Y);}}
  else rings.push(ring(path[0],b,X,Y,shut?m:null));}
 if(shut){if(dot(X,start[0])<.9999)throw Error('SWEEP: un recorrido cerrado fuera de un plano gira el perfil; abrilo o usá uno plano');rings[rings.length-1]=rings[0];}
 const out=[],q=p.length;for(let i=0;i<rings.length-1;i++)for(let j=0;j<q;j++){const a=rings[i][j],b=rings[i][(j+1)%q],c=rings[i+1][(j+1)%q],d=rings[i+1][j];out.push(...a,...b,...c,...a,...c,...d);}
 if(!shut){const L=rings[rings.length-1];for(const [a,b,c] of ears(p)){out.push(...rings[0][a],...rings[0][c],...rings[0][b]);out.push(...L[a],...L[b],...L[c]);}}
 const s=orient(out);if(!closed(s)||!(volume(s)>1e-9))throw Error('SWEEP: el recorrido produce un sólido inválido');
 for(let i=0;i<D.length;i++){const a=rings[i],b=rings[i+1];if(a.some((v,j)=>dot(sub(b[j],v),D[i])<=1e-9))throw Error('SWEEP: el perfil es demasiado ancho para los quiebres del recorrido');}return s;
}
/* Curva apoyada sobre una superficie, proyectada en vertical. */
function drape(points,t,step){
 const c=arcs(points,false),n=Math.min(500,Math.max(points.length,Math.ceil(c.L/step)+1)),out=[];
 for(const p of resample(points,n)){let z=-Infinity;for(let i=0;i<t.length;i+=9){const ax=t[i],ay=t[i+1],bx=t[i+3],by=t[i+4],cx=t[i+6],cy=t[i+7],d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-14)continue;const u=((by-cy)*(p[0]-cx)+(cx-bx)*(p[1]-cy))/d,v=((cy-ay)*(p[0]-cx)+(ax-cx)*(p[1]-cy))/d;if(u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9)z=Math.max(z,u*t[i+2]+v*t[i+5]+(1-u-v)*t[i+8]);}if(z>-Infinity)out.push([p[0],p[1],z]);}
 return out;
}
/* Posición del Sol (aproximación de baja precisión del Astronomical Almanac, ±0,01° entre 1950 y 2050).
 * Acimut desde el norte en sentido horario; altura geométrica, sin refracción. */
function sun(lat,lon,utcMs){
 if(![lat,lon,utcMs].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Coordenadas o fecha inválidas');
 const r=Math.PI/180,n=utcMs/864e5+2440587.5-2451545,L=280.460+.9856474*n,g=(357.528+.9856003*n)*r,l=(L+1.915*Math.sin(g)+.02*Math.sin(2*g))*r,e=(23.439-4e-7*n)*r,ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l)),dec=Math.asin(Math.sin(e)*Math.sin(l)),H=((280.46061837+360.98564736629*n+lon)*r-ra),f=lat*r;
 const el=Math.asin(Math.sin(f)*Math.sin(dec)+Math.cos(f)*Math.cos(dec)*Math.cos(H)),az=Math.atan2(-Math.sin(H),Math.tan(dec)*Math.cos(f)-Math.sin(f)*Math.cos(H));return {azimuth:(az/r%360+360)%360,elevation:el/r};
}
/* ----- edición de curvas, caras y bordes ----- */
function split(p,d0,d1){const c=arcs(p,false),L=c.L;if(!(d0>=0&&d1<=L+1e-9&&d0<=d1))throw Error('BREAK: distancias fuera de la curva');const piece=(a,b)=>{if(b-a<1e-6)return null;const o=[at(c,a)];c.q.forEach((v,i)=>{if(c.s[i]>a+1e-9&&c.s[i]<b-1e-9)o.push(v);});o.push(at(c,b));return o;};return [piece(0,d0),piece(d1,L)].filter(Boolean);}
/* Cruces de dos recorridos vistos en planta: distancia sobre el primero. */
function crossings(a,b,shut){const A=arcs(a,false),q=shut?b.concat([b[0]]):b,out=[];for(let i=1;i<A.q.length;i++)for(let j=1;j<q.length;j++){const p=A.q[i-1],r=sub(A.q[i],p),o=q[j-1],t=sub(q[j],o),d=r[0]*t[1]-r[1]*t[0];if(Math.abs(d)<1e-12)continue;const w=sub(o,p),u=(w[0]*t[1]-w[1]*t[0])/d,v=(w[0]*r[1]-w[1]*r[0])/d;if(u>=-1e-9&&u<=1+1e-9&&v>=-1e-9&&v<=1+1e-9){const x=A.s[i-1]+u*(A.s[i]-A.s[i-1]);if(!out.some(y=>Math.abs(y-x)<1e-6))out.push(x);}}return out.sort((x,y)=>x-y);}
function reach(a,b,shut){// metros que faltan para que el extremo final de a toque b, en planta
 const e=a[a.length-1],u=sub(e,a[a.length-2]),n=Math.hypot(u[0],u[1]);if(n<1e-9)throw Error('EXTEND: el extremo es vertical');const q=shut?b.concat([b[0]]):b;let best=Infinity;for(let j=1;j<q.length;j++){const t=sub(q[j],q[j-1]),d=u[0]*t[1]-u[1]*t[0];if(Math.abs(d)<1e-12)continue;const w=sub(q[j-1],e),k=(w[0]*t[1]-w[1]*t[0])/d,v=(w[0]*u[1]-w[1]*u[0])/d;if(k>1e-9&&v>=-1e-9&&v<=1+1e-9)best=Math.min(best,k);}if(best===Infinity)throw Error('EXTEND: la prolongación no toca el límite');return best*len(u);}
/* Parte de una malla del lado positivo del plano n·p>=k. */
function clip(t,n,k){const out=[];for(let i=0;i<t.length;i+=9){const v=[t.slice(i,i+3),t.slice(i+3,i+6),t.slice(i+6,i+9)],d=v.map(p=>{const x=dot(n,p)-k;return Math.abs(x)<1e-9?0:x;}),o=[];for(let a=0;a<3;a++){const b=(a+1)%3;if(d[a]>=0)o.push(v[a]);if(d[a]*d[b]<0)o.push(lerp(v[a],v[b],d[a]/(d[a]-d[b])));}for(let a=1;a<o.length-1;a++)if(len(cross(sub(o[a],o[0]),sub(o[a+1],o[0])))>1e-12)out.push(...o[0],...o[a],...o[a+1]);}return out;}
/* Curvas de nivel: intersección de la malla con el plano n·p=k. */
function contour(t,n,k){const seg=[],key=p=>p.map(v=>Math.round(v*1e6)).join(',');k+=1.7e-9;for(let i=0;i<t.length;i+=9){const v=[t.slice(i,i+3),t.slice(i+3,i+6),t.slice(i+6,i+9)],d=v.map(p=>dot(n,p)-k),o=[];for(let a=0;a<3;a++){const b=(a+1)%3;if(d[a]*d[b]<0)o.push(lerp(v[a],v[b],d[a]/(d[a]-d[b])));}if(o.length===2&&key(o[0])!==key(o[1]))seg.push(o);}
 const at2=new Map();seg.forEach((s,i)=>s.forEach(p=>{const q=key(p);if(!at2.has(q))at2.set(q,[]);at2.get(q).push(i);}));const used=new Uint8Array(seg.length),out=[];for(let i=0;i<seg.length;i++){if(used[i])continue;used[i]=1;const c=seg[i].slice();for(const end of [1,0])for(;;){const e=end?c[c.length-1]:c[0],nx=(at2.get(key(e))||[]).find(j=>!used[j]);if(nx===undefined)break;used[nx]=1;const s=seg[nx],p=key(s[0])===key(e)?s[1]:s[0];end?c.push(p):c.unshift(p);}
  const shut=c.length>3&&key(c[0])===key(c[c.length-1]);if(shut)c.pop();const keep=c.filter((p,j)=>!shut&&(j===0||j===c.length-1)||len(cross(sub(p,c[(j-1+c.length)%c.length]),sub(c[(j+1)%c.length],p)))>1e-10);out.push({points:keep.length>1?keep:c,closed:shut});}return out;}
/* Prolonga los bordes abiertos de una superficie siguiendo su propia pendiente. */
function extend(t,d){if(!(d>0&&d<=1000))throw Error('SURFEXTEND: distancia positiva');const m=weld(orient(t)),mv=new Map(),rim=[];for(const x of edges(m).values())if(x.faces.length===1){const f=m.f[x.faces[0]],a=x.dirs[0]>0?Math.min(x.a,x.b):Math.max(x.a,x.b),b=a===x.a?x.b:x.a,o=unit(cross(unit(sub(m.v[b],m.v[a])),normal(m,f)));rim.push([a,b]);for(const i of [a,b]){if(!mv.has(i))mv.set(i,[]);mv.get(i).push(o);}}if(!rim.length)throw Error('SURFEXTEND: la superficie no tiene bordes abiertos');const to=new Map();for(const [i,l] of mv){const s=l.reduce(add,[0,0,0]),n=len(s);if(n<1e-6)throw Error('SURFEXTEND: borde demasiado agudo');const u=mul(s,1/n);to.set(i,add(m.v[i],mul(u,d/Math.max(.25,dot(u,l[0])))));}const out=flat(m);for(const [a,b] of rim)out.push(...m.v[b],...m.v[a],...to.get(a),...m.v[b],...to.get(a),...to.get(b));return check(out);}
/* Cara plana elegida por orientación o número; devuelve sus triángulos y el resto. */
function pick(t,which){const list=faces(t),n=list.map(f=>{let s=[0,0,0];for(let i=0;i<f.length;i+=9)s=add(s,cross(sub(f.slice(i+3,i+6),f.slice(i,i+3)),sub(f.slice(i+6,i+9),f.slice(i,i+3))));return {f,a:len(s)/2,n:unit(s)};}),dir={TOP:[0,0,1],BOTTOM:[0,0,-1],FRONT:[0,-1,0],BACK:[0,1,0],LEFT:[-1,0,0],RIGHT:[1,0,0]}[which];let i;
 if(dir){let best=-Infinity;n.forEach((q,j)=>{const c=dot(q.n,dir),h=dot(dir,q.f.slice(0,3)),v=c>.5?c*1e6+h*1e3+q.a:-Infinity;if(v>best){best=v;i=j;}});}else i=Number(which)-1;if(!n[i])throw Error('Cara inexistente: usá TOP, BOTTOM, FRONT, BACK, LEFT, RIGHT o un número del 1 al '+n.length);return {face:n[i].f,normal:n[i].n,area:n[i].a,rest:n.filter((_,j)=>j!==i).flatMap(q=>q.f),index:i+1,count:n.length};}
function extrudeFace(t,which,d){if(!Number.isFinite(d)||Math.abs(d)<1e-4)throw Error('Distancia inválida');const p=pick(t,which),mv=mul(p.normal,d),up=p.face.map((v,i)=>v+mv[i%3]),out=p.rest.concat(up);for(const l of loops(p.face))l.forEach((a,i)=>{const b=l[(i+1)%l.length],A=add(a,mv),B=add(b,mv);out.push(...a,...b,...B,...a,...B,...A);});return check(out);}
function collapse(t,which){const p=pick(t,which),l=loops(p.face);if(l.length!==1)throw Error('La cara tiene huecos');const c=mul(l[0].reduce(add,[0,0,0]),1/l[0].length),out=p.rest.slice();l[0].forEach((a,i)=>out.push(...a,...l[0][(i+1)%l[0].length],...c));return check(out);}
/* Curvatura de Gauss por déficit angular, en vértices interiores. */
function curvature(t){const m=weld(t),sum=m.v.map(()=>2*Math.PI),ar=m.v.map(()=>0),rim=new Set();for(const x of edges(m).values())if(x.faces.length!==2){rim.add(x.a);rim.add(x.b);}for(const q of m.f){const a=len(cross(sub(m.v[q[1]],m.v[q[0]]),sub(m.v[q[2]],m.v[q[0]])))/2;for(let j=0;j<3;j++){const o=m.v[q[j]];sum[q[j]]-=Math.acos(Math.max(-1,Math.min(1,dot(unit(sub(m.v[q[(j+1)%3]],o)),unit(sub(m.v[q[(j+2)%3]],o))))));ar[q[j]]+=a/3;}}const k=m.v.map((_,i)=>i).filter(i=>!rim.has(i)).map(i=>sum[i]/ar[i]);if(!k.length)throw Error('ANALYSISCURVATURE: la malla no tiene vértices interiores');return {min:Math.min(...k),max:Math.max(...k),mean:k.reduce((a,b)=>a+b,0)/k.length,total:m.v.reduce((s,_,i)=>rim.has(i)?s:s+sum[i],0)};}
root.CAD3DMeshTools={split,crossings,reach,clip,contour,extend,pick,extrudeFace,collapse,curvature,weld,closed,volume,area,flip,orient,loops,parts,faces,creases,ears,plane,patch,cap,resample,spline,helix,join,lengthen,grid,ruled,tabulated,revolved,coons,offset,thicken,refine,offset2,shell,sweep,drape,sun,length:(p,s)=>arcs(p,s).L};
})(globalThis);
