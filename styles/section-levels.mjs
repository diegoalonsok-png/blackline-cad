/* Styles-only section slabs and spot levels. Keep DXF facts separate from
   indicative presentation dimensions; never infer a full bounding-box slab. */
import {cutIntervals} from './level-view.mjs';
const finite=Number.isFinite, EPS=.002;
const flatten=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const tokens=s=>flatten(s).split(/[^a-z0-9]+/).filter(Boolean);
function layerRole(layer){const T=tokens(layer);
 if(!T.some(x=>['losa','losas','slab','slabs'].includes(x)))return null;
 if(T.some(x=>['text','texto','dim','cota','cotas','annotation','anotacion','hatch','trama','detail','detalle','axis','ejes','stair','stairs','escalera'].includes(x)))return null;
 return T.some(x=>['hole','holes','void','voids','opening','openings','hueco','huecos','vacio','vacios','shaft','abertura'].includes(x))?'void':'slab';
}
const rectOf=P=>[Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];
const nearBox=(a,b)=>a[0]<=b[2]+.08&&a[2]>=b[0]-.08&&a[1]<=b[3]+.08&&a[3]>=b[1]-.08;
const clean=P=>{if(P.length>3&&Math.hypot(P[0][0]-P.at(-1)[0],P[0][1]-P.at(-1)[1])<EPS)return P.slice(0,-1);return P};
const valid=P=>P.length>=3&&P.length<=2000&&P.every(p=>p.length===2&&p.every(finite))&&Math.abs(P.reduce((sum,p,i)=>sum+p[0]*P[(i+1)%P.length][1]-p[1]*P[(i+1)%P.length][0],0))>.02;
const signature=(layer,P)=>flatten(layer)+'|'+clean(P).map(p=>p.map(v=>Math.round(v*1000)).join(',')).sort().join(';');
/* Only direct model-space polylines in an explicitly named slab layer get
   raw DXF elevation/thickness. The general 2D parser intentionally omits Z;
   block-transformed and curved shapes retain their outline, not guessed Z. */
function directThickness(raw,T,k){const out=new Map();if(typeof raw!=='string'||raw.length>64*1024*1024)return out;
 const L=raw.replace(/\r/g,'').split('\n');let section='',i=0;
 while(i+1<L.length){const code=+L[i].trim(),kind=L[i+1].trim();if(code!==0){i+=2;continue}i+=2;let j=i;while(j+1<L.length&&+L[j].trim()!==0)j+=2;
  if(kind==='SECTION'){for(let a=i;a<j;a+=2)if(+L[a].trim()===2)section=L[a+1].trim()}
  else if(kind==='ENDSEC')section='';
  else if(section==='ENTITIES'&&kind==='LWPOLYLINE'){let layer='',closed=false,paper=false,extrusion=true,curved=false,z=null,th=null,lastX=null;const P=[];
   for(let a=i;a<j;a+=2){const c=+L[a].trim(),v=L[a+1].trim(),n=+v;
    if(c===8)layer=v;else if(c===70)closed=!!(n&1);else if(c===67&&n===1||c===410&&v.toLowerCase()!=='model')paper=true;
    else if(c===210&&Math.abs(n)>1e-7||c===220&&Math.abs(n)>1e-7||c===230&&Math.abs(n-1)>1e-7)extrusion=false;
    else if(c===42&&Math.abs(n)>1e-7)curved=true;else if(c===38&&finite(n))z=n*k;else if(c===39&&finite(n))th=n*k;
    else if(c===10)lastX=n;else if(c===20&&lastX!==null){P.push(T(lastX,n));lastX=null}
   }
   if(!paper&&extrusion&&!curved&&closed&&layerRole(layer)==='slab'&&valid(P)&&th!==null&&Math.abs(th)>=.025&&Math.abs(th)<=1.5){const start=z??0,end=start+th;out.set(signature(layer,P),{thickness:Math.abs(th),base:Math.min(start,end),top:Math.max(start,end),explicitZ:z!==null})}
  }
  i=j;
 }
 return out;
}
export function sourceSlabs(d,at,raw){const k=at?.k,c=at?.c;if(!finite(k)||k<=0||!Array.isArray(c))return [];
 const T=(x,y)=>[(x-c[0])*k,(y-c[1])*k],layers=new Map((d.layers||[]).map(l=>[l.name,l])),out=[];
 for(const e of d.entities||[]){const role=layerRole(e.layer),layer=layers.get(e.layer);if(!role||e.type!=='polyline'||!e.closed||layer&&(layer.visible===false||layer.frozen)||!Array.isArray(e.pts))continue;
  const P=clean(e.pts.map(q=>T(q.x,q.y)));if(!valid(P))continue;out.push({layer:e.layer,role,points:P,box:rectOf(P)});
 }
 if(!out.some(q=>q.role==='slab'))return out;
 const exact=directThickness(raw,T,k);
 return out.map(q=>({...q,...(q.role==='slab'?exact.get(signature(q.layer,q.points)):null)}));
}
/* Only explicit source finished-floor references: not room numbers, arbitrary
   heights, the title "Level 1", or an unscoped elevation from another view. */
export function sourceDatum(S){const b=S.activeLevel?.box||S.box;if(!Array.isArray(b))return null;const values=[];
 const pattern=/(?:\bn\s*\.?\s*p\s*\.?\s*t\s*\.?|\bffl\b|finished\s+floor\s+level|nivel(?:\s+de)?\s+piso(?:\s+terminado)?|\bnivel\b|\blevel\b)\s*[:=]?\s*([+\-±]?\s*\d{1,4}[.,]\d{1,3})\s*(?:m\b)?/i;
 for(const t of S.texts||[]){if(!t.p||t.p[0]<b[0]-.1||t.p[0]>b[2]+.1||t.p[1]<b[1]-.1||t.p[1]>b[3]+.1)continue;
  for(const q of t.s||[]){const m=pattern.exec(flatten(q));if(!m)continue;const value=+(m[1].replace(/\s/g,'').replace('±','').replace(',','.'));if(finite(value)&&Math.abs(value)<10000&&!values.some(x=>Math.abs(x-value)<.015))values.push(value)}
 }
 return values.length===1?values[0]:null;
}
export function levelReference(S,manual){if(finite(manual)&&Math.abs(manual)<10000)return {value:manual,basis:'manual'};
 const source=sourceDatum(S);if(finite(source))return {value:source,basis:'source'};
 const level=S.activeLevel;if(level&&finite(level.z)&&Math.abs(level.z)>.005)return {value:level.z,basis:'model'};
 return {value:0,basis:'reference'};
}
/* Floor profiles intersect the same cut and current room bounds. For a source
   slab contour missing Z/thickness, show explicit indicative thickness only.
   A closed DXF outline alone is not proof of structure or its elevation. */
export function slabProfiles(S,{local,w,d,near,height,footprintLoops,footprintVoids,roomWhole,assumedThickness=.20}){
 const assumeThickness=finite(assumedThickness)?Math.max(.05,Math.min(.60,assumedThickness)):.20;
 const slab=(S.slabs||[]).filter(q=>nearBox(q.box,S.activeLevel?.box||S.box)),real=slab.filter(q=>q.role==='slab'),holes=slab.filter(q=>q.role==='void').map(q=>q.points.map(p=>local([...p,0])));
 const y=Math.min(d-.004,near+.003),datum=sourceDatum(S),groups=new Map();
 for(const q of real){const P=q.points.map(p=>local([...p,0])),th=finite(q.thickness)?q.thickness:assumeThickness;
  let z0=-th,z1=0,basis=finite(q.thickness)?'source-thickness':'source-outline';
  if(finite(q.base)&&finite(q.top)&&q.explicitZ){const ref=finite(datum)?datum:finite(S.activeLevel?.z)?S.activeLevel.z:0,a=q.base-ref,b=q.top-ref;
   // Only slabs close to the floor or ceiling of this selected level are shown.
   // With no explicit NPT, normalize an unambiguous floor slab to its top.
   if(finite(datum)&&((a<=.04&&b>=-.30&&b<=.04)||(a>=height-.20&&a<=height+.65))){z0=a;z1=b;basis='source-z'}
   else if(!finite(datum)&&a>=height-.16&&a<=height+.65){z0=a;z1=b;basis='source-model-z'}
   else if(Math.abs(b)<=.35||Math.abs(a)<=.12){z0=-th;z1=0}
   else continue;
  }
  const key=[z0,z1,basis].map(x=>typeof x==='number'?x.toFixed(4):x).join('|');let g=groups.get(key);if(!g){g={z0,z1,basis,loops:[]};groups.set(key,g)}g.loops.push(P);
 }
 const profiles=[],append=(q)=>{const last=profiles.at(-1);if(last&&last.basis===q.basis&&Math.abs(last.z0-q.z0)<.001&&Math.abs(last.z1-q.z1)<.001&&Math.abs(last.b-q.a)<.005)last.b=q.b;else profiles.push(q)};
 for(const g of groups.values())for(const [a,b] of cutIntervals(g.loops,[...holes,...footprintVoids],y,w,false))append({a,b,z0:g.z0,z1:g.z1,basis:g.basis});
 if(real.length)return {profiles,source:true};
 if(!footprintLoops.length)return {profiles,source:false};
 // An indicative floor is measured room coverage plus actual wall footprints,
 // never a bounding rectangle. Subtract a named courtyard/void and, on upper
 // floors, the recognized stair-room footprint as a conservative opening.
 const walls=(S.pieces||[]).map(P=>P.map(p=>local([...p,0]))),stairs=(S.activeLevel?.rank>0?S.rooms||[]:[]).filter(r=>/\b(escalera|escaleras|stair|stairs|sube|baja)\b/.test(flatten((r.name?.en||'')+' '+(r.name?.es||'')))).flatMap(r=>(r.spans||[]).map(s=>[[s.x0,s.y0],[s.x1,s.y0],[s.x1,s.y1],[s.x0,s.y1]].map(p=>local([...p,0]))));
 const cutAt=Math.min(d-.01,near+.08);
 for(const [a,b] of cutIntervals([...footprintLoops,...walls],[...footprintVoids,...holes,...stairs],cutAt,w,true)){
  append({a,b,z0:-assumeThickness,z1:0,basis:'indicative'});
  // Only a separately selected enclosed room already showing an illustrative
  // ceiling receives an indicative upper slab. No inferred whole-house roof.
  if(!roomWhole)append({a,b,z0:height,z1:height+assumeThickness,basis:'indicative'});
 }
 return {profiles,source:false};
}
