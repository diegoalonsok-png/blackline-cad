/* AXO section paths. The sheet shows true intersections of existing solids;
 * offset sections share one horizontal datum/direction. Connecting jogs are
 * printed in plan and omitted from the projected profile, never unfolded as extra width. */
import {solids,faces} from './model.mjs';
import {loops} from './caps.mjs';
import {cutMaterial} from './technical-section.mjs?v=2';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), finite=(v,f)=>Number.isFinite(+v)?+v:f;
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1], area=p=>p.reduce((a,q,i)=>a+q[0]*p[(i+1)%p.length][1]-q[1]*p[(i+1)%p.length][0],0)/2;
const KINDS=new Set(['wall','slab','roof','column','beam','stair','footing','railing','window','door']);
export const PATH_DEFAULT={diagonal:{angle:35,shift:50},offset:{angle:0,first:27,middle:64,last:37,break1:33,break2:67}};
export function normalisePath(kind,input={}){
 const D=PATH_DEFAULT[kind];if(!D)return null;
 if(kind==='diagonal')return {angle:clamp(finite(input.angle,D.angle),1,179),shift:clamp(finite(input.shift,D.shift),5,95)};
 const b1=clamp(finite(input.break1,D.break1),10,75),b2=clamp(finite(input.break2,D.break2),b1+10,90);
 return {angle:Math.abs(finite(input.angle,D.angle)-90)<45?90:0,first:clamp(finite(input.first,D.first),5,95),middle:clamp(finite(input.middle,D.middle),5,95),last:clamp(finite(input.last,D.last),5,95),break1:b1,break2:b2};
}
function projectedBounds(B,u,n){
 const P=[B.min[0],B.max[0]].flatMap(x=>[B.min[1],B.max[1]].map(y=>[x,y]));
 const s=P.map(p=>dot(p,u)),w=P.map(p=>dot(p,n));
 return [Math.min(...s),Math.max(...s),Math.min(...w),Math.max(...w)];
}
export function cutPath(B,kind,input={}){
 if(!B?.min||!B?.max||![...B.min,...B.max].every(Number.isFinite)||!PATH_DEFAULT[kind])return null;
 const state=normalisePath(kind,input),theta=state.angle*Math.PI/180,u=[Math.cos(theta),Math.sin(theta)],n=[-Math.sin(theta),Math.cos(theta)],b=projectedBounds(B,u,n);
 if(b[1]-b[0]<.01||b[3]-b[2]<.01)return null;
 const at=(t,w)=>[u[0]*t+n[0]*w,u[1]*t+n[1]*w],d=(p)=>b[2]+(b[3]-b[2])*p/100,s=(p)=>b[0]+(b[1]-b[0])*p/100;
 let segments=[];
 if(kind==='diagonal'){
  const w=d(state.shift),P=[];
  for(const x of [B.min[0],B.max[0]])if(Math.abs(n[1])>1e-10){const y=(w-n[0]*x)/n[1];if(y>=B.min[1]-1e-8&&y<=B.max[1]+1e-8)P.push(dot([x,y],u))}
  for(const y of [B.min[1],B.max[1]])if(Math.abs(n[0])>1e-10){const x=(w-n[1]*y)/n[0];if(x>=B.min[0]-1e-8&&x<=B.max[0]+1e-8)P.push(dot([x,y],u))}
  if(P.length<2)return null;segments=[{lo:Math.min(...P),hi:Math.max(...P),w}];
 }else{const q=[b[0],s(state.break1),s(state.break2),b[1]],v=[state.first,state.middle,state.last];segments=v.map((q_,i)=>({lo:q[i],hi:q[i+1],w:d(q_)}))}
 segments=segments.map((q,i)=>({...q,index:i,a:at(q.lo,q.w),b:at(q.hi,q.w),normal:[...n,0]}));
 return {kind,state,u,n,normalSpan:b[3]-b[2],segments,min:segments[0].lo,max:segments.at(-1).hi,points:segments.flatMap(q=>[q.a,q.b]),seams:segments.slice(0,-1).map(q=>q.hi),label:kind==='diagonal'?'C':'S'};
}
function excluded(p,model){
 if(!KINDS.has(p.k)||p.lay==='site')return true;
 const src=model.spec?.extra?.[p.own-1];
 return p.k==='slab'&&src&&['plate','pool','terrain','road'].includes(src.o);
}
const sourceParts=model=>solids(model.parts||[]).filter(p=>!excluded(p,model));
export function cutPathBounds(model,fallback){
 const min=fallback.min.slice(),max=fallback.max.slice();
 for(const p of sourceParts(model))faces(p,poly=>{for(const q of poly)for(let i=0;i<3;i++)if(Number.isFinite(q[i])){min[i]=Math.min(min[i],q[i]);max[i]=Math.max(max[i],q[i])}});
 for(let i=0;i<2;i++)if(max[i]-min[i]<.02){min[i]-=.1;max[i]+=.1}return {min,max};
}
export function pathIntersections(model,path,bounds){
 if(!path)return null;
 const pieces=sourceParts(model),groups=[];let points=0;
 for(const [i,p] of pieces.entries()){
  let U=[Infinity,-Infinity],N=[Infinity,-Infinity];faces(p,f=>{for(const q of f){const a=dot(q,path.u),b=dot(q,path.n);U=[Math.min(U[0],a),Math.max(U[1],a)];N=[Math.min(N[0],b),Math.max(N[1],b)]}});
  for(const seg of path.segments){
   if(U[1]<=seg.lo+1e-8||U[0]>=seg.hi-1e-8||N[0]>=seg.w-1e-8||N[1]<=seg.w+1e-8)continue;
   const polys=loops(p,seg.normal,seg.w).map(l=>l.map(q=>[dot(q,path.u),q[2]])).filter(l=>l.length>2&&l.every(q=>q.every(Number.isFinite))&&Math.abs(area(l))>1e-8);
   if(!polys.length)continue;
   const visible=polys.some(l=>Math.min(...l.map(q=>q[0]))<seg.hi-1e-8&&Math.max(...l.map(q=>q[0]))>seg.lo+1e-8);if(!visible)continue;
   points+=polys.reduce((n,q)=>n+q.length,0);if(points>60000)return {path,groups:[],limited:true,minZ:bounds.min[2],maxZ:bounds.max[2]};
   const src=model.spec?.extra?.[p.own-1],kind=p.k==='slab'&&['roof','flatroof'].includes(src?.o)?'roof':p.k;groups.push({segment:seg.index,index:i,source:p.own||null,kind,material:cutMaterial(p),polys});
  }
 }
 return {path,groups,minZ:bounds.min[2],maxZ:bounds.max[2]};
}
const f=n=>String(+n.toFixed(3));
const ATTR=/^[a-z0-9~-]+$/i;
export function pathProfileSVG(profile,{id='cut',x=0,y=0,u=1,hatch=true,t,ink='line',graphics=null}={}){
 const {path,groups,minZ,maxZ}=profile;if(!path||!ATTR.test(id)||!(u>0))return '';
 const X=a=>f(x+(a-path.min+.3)*u),Y=z=>f(y+(maxZ-z+.3)*u),H=(maxZ-minZ+.6)*u;
 const pid='path-cut-'+id,colors=graphics?.fills||{neutral:'#d6d9dc',concrete:'#c6c9cb',masonry:'#ece2d7',wood:'#e6dfd3',insulation:'#eee'},line=graphics?.line||'#151515',labels={diagonal:'C',offset:'S'};
 let def=path.segments.map(q=>`<clipPath id="${pid}-${q.index}"><rect x="${X(q.lo)}" y="${Y(maxZ)-1}" width="${f((q.hi-q.lo)*u)}" height="${f(H+2)}"/></clipPath>`).join('');
 // A conservative generic cut hatch. Colour corresponds only to known visual assignment.
 if(hatch){const rows=graphics?Object.entries(graphics.hatches):[['','#687078']];for(const [k,hc] of rows)def+=`<pattern id="${pid}-hatch${k?'-'+k:''}" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V2.6" stroke="${hc}" stroke-width=".13"/></pattern>`}
 let art='';
 for(const seg of path.segments){
  let p='';for(const g of groups.filter(q=>q.segment===seg.index)){
   const d=g.polys.map(l=>'M'+l.map(q=>X(q[0])+' '+Y(q[1])).join('L')+'Z').join('');
   let fill=g.kind==='window'?(graphics?.window||'#c5d8e4'):g.kind==='door'?(graphics?.door||'#e5e0d9'):colors[g.material]||colors.neutral;if(!graphics&&ink==='line'&&g.kind==='window')fill='#eaf2f6';
   p+=`<path data-path-part="${g.kind}" data-path-source="${g.source??'base'}" data-path-material="${g.material}" d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${line}" stroke-width=".35" stroke-linejoin="round"/>`;
   if(hatch&&!['window','door','railing'].includes(g.kind))p+=`<path d="${d}" fill="url(#${pid}-hatch${graphics?'-'+(graphics.hatches[g.material]?g.material:'neutral'):''})" fill-rule="evenodd" stroke="none"/>`;
  }
  art+=`<g data-path-segment="${seg.index}" clip-path="url(#${pid}-${seg.index})">${p}</g>`;
 }
 for(const q of path.seams)art+=`<path data-path-seam="" d="M${X(q)} ${Y(maxZ)}V${Y(minZ)}" stroke="#626970" stroke-dasharray="2 1" stroke-width=".22" fill="none"/><path d="M${X(q)} ${Y(maxZ)}l-1.6 -2m1.6 2l1.6 -2" stroke="#626970" stroke-width=".2" fill="none"/>`;
 if(!groups.length)art+=`<text data-path-warning="" x="${X((path.min+path.max)/2)}" y="${Y((maxZ+minZ)/2)}" font-size="3" text-anchor="middle">${profile.limited?t('Cut too complex','Corte demasiado complejo'):t('No model solids intersect','No intersecta sólidos del modelo')}</text>`;
 return `<g data-path-profile="${path.kind}"${graphics?` data-section-graphic="${graphics.kind}" data-section-palette="${graphics.look}"`:``} data-path-span="${f(path.max-path.min)}" data-path-zrange="${f(maxZ-minZ)}"><defs>${def}</defs>${art}</g>`;
}
export function pathPlanSVG(path,project,t){
 const P=path.points.map(project),N=path.n;
 const marks=path.segments.map((s,i)=>{const [a,b]=[project(s.a),project(s.b)];return `<path data-path-plan-segment="${i}" d="M${a.map(f).join(' ')}L${b.map(f).join(' ')}" stroke="#111" stroke-width=".58" fill="none"/>`}).join('');
 const jogs=path.segments.slice(0,-1).map((s,i)=>`<path data-path-plan-jog="" d="M${project(s.b).map(f).join(' ')}L${project(path.segments[i+1].a).map(f).join(' ')}" stroke="#111" stroke-width=".45" fill="none" stroke-dasharray="2 1"/>`).join('');
 const cap=(p)=>{const [x,y]=project(p),n=[N[0],-N[1]],a=[x+n[0]*5,y+n[1]*5],l=[x+n[0]*1.5+n[1]*1.8,y+n[1]*1.5-n[0]*1.8],r=[x+n[0]*1.5-n[1]*1.8,y+n[1]*1.5+n[0]*1.8];return `<circle cx="${f(x)}" cy="${f(y)}" r="2.8" fill="#fff" stroke="#111" stroke-width=".35"/><text x="${f(x)}" y="${f(y+1)}" text-anchor="middle" font-size="3.4" font-weight="700">${path.label}</text><path d="M${a.map(f).join(' ')}L${l.map(f).join(' ')}L${r.map(f).join(' ')}Z" fill="#111"/>`};
 return `<g data-path-plan="${path.kind}" aria-label="${path.kind==='diagonal'?t('Diagonal section C–C','Corte diagonal C–C'):t('Offset section S–S','Corte quebrado S–S')}">${marks}${jogs}${cap(path.segments[0].a)}${cap(path.segments.at(-1).b)}</g>`;
}
