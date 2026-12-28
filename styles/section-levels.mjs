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
export function slabProfiles(S,{local,w,d,near,height,footprintLoops,footprintVoids,roomWhole,assumedThickness=.20,floorOverhang=0,roofOverhang=0}){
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
 const overhang=v=>roomWhole&&finite(v)?Math.max(0,Math.min(1,v)):0,profiles=[],append=(q)=>{const last=profiles.at(-1);if(last&&last.basis===q.basis&&Math.abs(last.z0-q.z0)<.001&&Math.abs(last.z1-q.z1)<.001&&Math.abs(last.b-q.a)<.005)last.b=q.b;else profiles.push(q)};
 // Explicit DXF profiles in a whole-house cut may extend past its wall box:
 // keep that actual extent. Only crop to the selected room for a room cut.
 for(const g of groups.values()){const lo=roomWhole?Math.min(0,...g.loops.flatMap(P=>P.map(p=>p[0]))):0,hi=roomWhole?Math.max(w,...g.loops.flatMap(P=>P.map(p=>p[0]))):w,shift=P=>P.map(L=>L.map(q=>[q[0]-lo,q[1],q[2]]));
  for(const [a,b] of cutIntervals(shift(g.loops),shift([...holes,...footprintVoids]),y,hi-lo,false))append({a:a+lo,b:b+lo,z0:g.z0,z1:g.z1,basis:g.basis});
 }
 const hasSourceRoof=[...groups.values()].some(q=>q.z0>=height-.20);
 // An indicative floor is measured room coverage plus actual wall footprints.
 // Exclude named courtyard/void and upper-level stair apertures; never create
 // a rectangle over an unrecognized or empty area.
 const roomName=r=>flatten((r.name?.en||'')+' '+(r.name?.es||'')),stair=r=>/\b(escalera|escaleras|stair|stairs|staircase|sube|baja)\b/.test(roomName(r)),outdoor=r=>/\b(patio|courtyard|void|vacio|hueco|jardin|garden|lightwell|shaft|terraza|terrace|balcon|balcony|deck|azotea|carport|cochera abierta|open porch)\b/.test(roomName(r)),spanLoops=rows=>rows.flatMap(r=>(r.spans||[]).map(s=>[[s.x0,s.y0],[s.x1,s.y0],[s.x1,s.y1],[s.x0,s.y1]].map(p=>local([...p,0]))));
 /* Use actual raised wall runs, not just their wall-fill fragments: openings split
    S.pieces but the indicative slab belongs beneath/above the full wall line.
    No inferred wall or thickness is added. */
 const fullWall=(roomWhole?S.raised?.walls||[]:[]).filter(q=>[q.x,q.y,q.w,q.t,q.r].every(finite)&&q.w>.02&&q.t>.015&&q.t<=1.5).map(q=>{const a=q.r*Math.PI/180,c=Math.cos(a),s=Math.sin(a),w=q.w/2,t=q.t/2;return [[-w,-t],[w,-t],[w,t],[-w,t]].map(([u,v])=>[q.x+u*c-v*s,q.y+u*s+v*c])});
 const rooms=S.rooms||[],walls=[...(S.pieces||[]),...fullWall].map(P=>P.map(p=>local([...p,0]))),stairs=spanLoops((S.activeLevel?.rank>0?rooms:[]).filter(stair)),voids=[...footprintVoids,...holes,...stairs],cutAt=Math.min(d-.01,near+.08);
 const addIndicative=(sections,{z0,z1,basis,flight=0})=>{const merged=[];
  for(const [a,b] of sections){const last=merged.at(-1);if(last&&Math.abs(last[1]-a)<.005)last[1]=b;else merged.push([a,b])}
  for(let k=0;k<merged.length;k++){const [a,b]=merged[k];append({a:k===0&&flight>0&&a<=.36?-flight:a,b:k===merged.length-1&&flight>0&&b>=w-.36?w+flight:b,z0,z1,basis})}
 };
 if(!real.length&&footprintLoops.length){
  const bottom=cutIntervals([...footprintLoops,...walls],voids,cutAt,w,true);
  addIndicative(bottom,{z0:-assumeThickness,z1:0,basis:'indicative',flight:overhang(floorOverhang)});
  // A separately selected enclosed room retains its existing indicative upper slab.
  if(!roomWhole)addIndicative(bottom,{z0:height,z1:height+assumeThickness,basis:'indicative',flight:0});
 }
 // Whole-house roof slab is opt-in and explicitly indicative, only for
 // named/recognized interior room spans. Exclude both levels' stairs, patios,
 // terraces and open carports. At exactly the front edge, a wall or doorway may
 // hide the interior spans from the section line: look no more than 35 cm
 // behind it and require actual measured room coverage, never a full bbox.
 if(roomWhole&&!hasSourceRoof){
  const covered=spanLoops(rooms.filter(r=>!stair(r)&&!outdoor(r)&&!!roomName(r).trim())),excluded=[...footprintVoids,...holes,...spanLoops(rooms.filter(r=>stair(r)||outdoor(r)))];
  // The indicative cover meets the real outer wall face, not the inner face
  // of the measured room span. Only wall slices touching room coverage are
  // admitted; a detached wall or patio cannot generate a roof. A small
  // room-detection tolerance (35 mm) may meet an adjacent wall, then all
  // explicitly excluded openings are subtracted again.
  const coverAt=y=>{const inside=cutIntervals(covered,excluded,y,w,true);if(!inside.length)return [];const adjacent=cutIntervals(walls,excluded,y,w,true).filter(p=>inside.some(q=>p[0]<=q[1]+.035&&p[1]>=q[0]-.035)),joined=[];
   for(const [a,b] of [...inside,...adjacent].sort((a,b)=>a[0]-b[0])){const p=joined.at(-1);if(p&&a<=p[1]+.035)p[1]=Math.max(p[1],b);else joined.push([a,b])}
   return cutIntervals(joined.map(([a,b])=>[[a,y-.003],[b,y-.003],[b,y+.003],[a,y+.003]]),excluded,y,w,true);
  };
  let top=coverAt(cutAt);
  if(near<.035&&d>.35){const inside=coverAt(Math.min(d-.01,near+.35));if(inside.length)top=inside}
  addIndicative(top,{z0:height,z1:height+assumeThickness,basis:'indicative-roof',flight:overhang(roofOverhang)});
 }
 return {profiles,source:real.length>0};
}
