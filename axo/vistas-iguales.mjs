/* Axo · fachadas repetidas. Compara lo que se ve de cada lado: muros exteriores, vanos y volúmenes que sobresalen.
 * Sólo se dan por iguales las que coinciden pieza por pieza, derechas o espejadas. */
const R=v=>Math.round(v*20)/20;
const spanOf=(p,i)=>{const a=((p.rot||0)+(p.along==='y'?90:0))*Math.PI/180,w=(p.len??p.w??2*(p.r||0))/2,d=(p.th??p.d??2*(p.r||0))/2,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),h=i?w*s+d*c:w*c+d*s,m=i?p.y:p.x;return [m-h,m+h]};
/** Lo que muestra una fachada: por cada vano exterior y cada muro visible, su posición a lo largo, su altura y su medida. */
export function facade(model,az){
 const side=az===90||az===270,h=side?1:0,n=side?0:1,sgn=az===0||az===270?-1:1,W=model.parts.filter(p=>p.t==='wall'&&p.len>.25);if(W.length<3)return null;
 const lo=Math.min(...W.map(p=>spanOf(p,h)[0])),hi=Math.max(...W.map(p=>spanOf(p,h)[1])),face=p=>{const q=spanOf(p,n);return sgn>0?q[1]:-q[0]},out=[];
 const F=W.map(p=>({p,s:spanOf(p,h),f:face(p),z0:p.z,z1:p.z+p.h})),edge=Math.max(...F.map(q=>q.f));
 const seen=(x,z,f)=>!F.some(q=>q.f>f+.05&&q.s[0]<x&&q.s[1]>x&&q.z0<z&&q.z1>z);
 for(const q of F){const a=((q.p.rot||0)+(q.p.along==='y'?90:0))*Math.PI/180,u=side?Math.abs(Math.sin(a)):Math.abs(Math.cos(a));
  if(u<.02){if(seen((q.s[0]+q.s[1])/2,(q.z0+q.z1)/2,q.f-1e-6)&&q.f>edge-.02)continue;continue}
  if(u<.98)return null;/* Muros en ángulo: no se comparan. */
  if(seen((q.s[0]+q.s[1])/2,(q.z0+q.z1)/2,q.f))out.push(['w',q.s[0],q.s[1],q.z0,q.z1,edge-q.f]);
  const dir=side?Math.sin(a):Math.cos(a),mid=side?q.p.y:q.p.x;
  for(const o of q.p.openings||[]){const x=mid+(o.at||0)*dir,z=q.p.z+(o.sill||0);if(seen(x,z+o.h/2,q.f))out.push(['o'+(o.door?'d':o.void?'v':'w')+(o.op||''),x-o.w/2,x+o.w/2,z,z+o.h,edge-q.f])}}
 for(const p of model.parts){if(!/^(roof|slab|column|beam|railing|stair)$/.test(p.k||''))continue;let a,b,z0,z1,f;
  if(p.t==='box'||p.t==='cyl'&&Number.isFinite(p.r)){[a,b]=spanOf(p,h);z0=p.z;z1=p.z+(p.h||0);f=face(p)}
  else if(p.t==='bar'){a=Math.min(p.a[h],p.b[h]);b=Math.max(p.a[h],p.b[h]);z0=Math.min(p.a[2],p.b[2]);z1=Math.max(p.a[2],p.b[2]);f=Math.max(sgn*p.a[n],sgn*p.b[n])}
  else if(p.t==='mesh'){const V=p.polys.flat();a=Math.min(...V.map(v=>v[h]));b=Math.max(...V.map(v=>v[h]));z0=Math.min(...V.map(v=>v[2]));z1=Math.max(...V.map(v=>v[2]));f=Math.max(...V.map(v=>sgn*v[n]))}
  else continue;
  /* Lo que queda adentro de la casa no se ve de afuera. */if(p.k==='slab'||p.k==='roof'?f<edge-.3:f<edge-.02&&!seenAll(a,b,z0,z1,f))continue;
  /* Una losa partida por el hueco de la escalera sigue siendo una sola tapa. */const q=out.find(q=>q[0]===p.k&&/^(slab|roof)$/.test(p.k)&&Math.abs(q[3]-z0)<.02&&Math.abs(q[4]-z1)<.02&&Math.abs(q[5]-Math.max(-9,edge-f))<.05&&a<=q[2]+.03&&b>=q[1]-.03);if(q){q[1]=Math.min(q[1],a);q[2]=Math.max(q[2],b)}else out.push([p.k,a,b,z0,z1,Math.max(-9,edge-f)])}
 function seenAll(a,b,z0,z1,f){const x=(a+b)/2;return [.1,.35,.65,.9].every(k=>seen(x,z0+(z1-z0)*k,f))}
 return {W:hi-lo,items:out.map(q=>[q[0],q[1]-lo,q[2]-lo,...q.slice(3)])};
}
const text=(S,flip)=>S.items.map(([k,a,b,...r])=>[k,...(flip?[S.W-b,S.W-a]:[a,b]).map(R),...r.map(R)].join()).filter((q,i,L)=>L.indexOf(q)===i).sort().join('|');
/** Map: la que queda → la repetida. */
export function twinViews(model,views){
 const out=new Map(),has=id=>views.some(v=>v.id===id);
 for(const [keep,drop,a,b] of [['right','left',90,270],['front','back',0,180]]){
  if(!has(keep)||!has(drop))continue;const p=facade(model,a),q=facade(model,b);
  if(!p||!q||!p.items.length||Math.abs(p.W-q.W)>.05)continue;const t=text(p,false);if(t===text(q,false)||t===text(q,true))out.set(keep,drop)}
 return out;
}
