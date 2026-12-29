/* Edición transaccional de la vista previa. Se vuelve a construir el modelo
   después de cada alta y se cotejan los huecos reales, incluidos otros pisos. */
import {build,bounds} from './model.mjs';
import {drainageAudit} from './drainage.mjs';
import {gradeAudit} from './access-grade.mjs';
import {bench,settle} from './sheets.mjs';
import {fresh,PIECES} from './pieces.mjs';
import {layerOf,itemLayer,openingLayer} from './colors.mjs';
import {fits,vertex} from './imanes.mjs';
import {placedOpenings,windowIssues,matches} from './ventanas.mjs';
import {flightsOf} from './tramos.mjs';
import {openingAt,restyle} from './openings.js?v=2';
import {controls} from './mesa-ui.mjs';
const D=Math.PI/180;
const off=(s,k)=>k&&(s.lock?.includes(k)||s.hide?.includes(k));
const furniture=o=>['bath','furniture'].includes(PIECES[o]?.g);
const kind=e=>e.l||itemLayer(e.o)||({wall:'walls',beam:'structure',column:'structure',window:'windows',door:openingLayer({door:true,st:e.p?.st})})[e.o]||(PIECES[e.o]?.g==='stairs'?'stairs':'furniture');
const isRail=o=>o==='railing'||o.startsWith('rail-');
const line=w=>((w.rot||0)+(w.along==='y'?90:0))*D;
function project(w,[x,y]){
 const a=line(w),u=(x-w.x)*Math.cos(a)+(y-w.y)*Math.sin(a),v=Math.abs((x-w.x)*Math.sin(a)-(y-w.y)*Math.cos(a));
 return {u,v};
}
function hitAt(m,L,p){
 const h=openingAt(m.parts,[...p,L.z+.04],true);
 if(!h||Math.abs(h.w.z-L.z)>.05||off(m.spec,layerOf(h.w))||off(m.spec,'openings')||off(m.spec,openingLayer(h.o))||off(m.spec,m.spec.extra?.[h.o.own-1]?.l))return;
 if(!h.o.own&&!h.w.own)return;
 return h;
}
const structures=(model,L)=>Object.entries(model.spec.extra||[]).flatMap(([i,e])=>{
 if(!['column','beam'].includes(e.o)&&PIECES[e.o].g!=='stairs')return [];
 if(e.z<L.z-.05||e.z>L.z+L.h+.04||e.o==='beam'&&Math.abs(e.z-L.z-L.h)>.5)return [];
 const ps=model.parts.filter(p=>p.own===+i+1);if(!ps.length)return [];
 const {min:a,max:b}=bounds(ps);
 return [{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,w:e.o==='beam'?e.p.w:b[0]-a[0],d:e.o==='beam'?e.p.d:b[1]-a[1],r:e.o==='beam'?e.r:0,stairs:PIECES[e.o].g==='stairs'&&!isRail(e.o)}];
});
export function scene(input,issues=[],model=build(input)){
 const s=model.spec,x=s.extra||[],levels=bench(model,s),made=placedOpenings(model);
 // These issues are geometry/metadata checks, never room furniture moves.
 for(const L of levels)L.drainageIssues=[];
 const gradeLevel=Number.isFinite(s.accessGrade?.floor)?levels.reduce((a,b)=>!a||Math.abs(b.z-s.accessGrade.floor)<Math.abs(a.z-s.accessGrade.floor)?b:a,null):levels[0];if(gradeLevel)gradeLevel.drainageIssues.push(...gradeAudit(s,model));
 for(const q of drainageAudit(x)){const e=x[q.piece-1],z=(e?.z||0)+(e?.p?.h||0),L=levels.reduce((a,b)=>!a||Math.abs(b.z-z)<Math.abs(a.z-z)?b:a,null);if(L)L.drainageIssues.push({...q,spot:[e.x,e.y]})}
 for(const L of levels){
  const checks=(s.checks||[]).filter(c=>Math.abs(c.z-L.z)<.06),placed=made.filter(o=>Math.abs(o.z-L.z)<.05);
  L.pending=checks.filter(c=>!c.k.startsWith('window'));
  const frames=checks.filter(c=>c.k.startsWith('window')&&c.w);
  if(Math.abs(L.z)<.05)for(const f of issues)if(!frames.some(t=>matches(t,f)))frames.push(f);
  L.windowIssues=windowIssues(frames,placed);
  L.structure=structures(model,L);
  for(const w of L.walls)for(const o of w.op)o.locked||=!!(off(s,'walls')||off(s,x[w.own-1]?.l)||off(s,x[o.own-1]?.l)||off(s,'openings')||off(s,openingLayer(o.src)));
  for(const item of L.items){
   const e=x[+item.id.slice(1)-1];item.locked||=!e||!!off(s,kind(e));
  }
 }
 const base=levels.find(L=>Math.abs(L.z)<.05);
 if(base){
  // También sirve para un modelo anterior si aún conserva la guía.
  const strokes=model.parts.filter(p=>p.t==='bar'&&p.k==='line'&&/^(plan|plano)$/i.test(p.l)&&Math.abs(p.a[2])<.08&&/escaler|stair/i.test(p.lay)&&!/hatch|deck|sombr|rail|barand/i.test(p.lay)).map(p=>[...p.a.slice(0,2),...p.b.slice(0,2),'stairs']);
  for(const f of flightsOf(strokes)){
   if(!base.structure.some(o=>o.stairs&&Math.hypot(o.x-f.x,o.y-f.y)<Math.max(o.w,o.d)*.7+.3))
    base.pending.push({k:'stair',x:f.x,y:f.y,part:f});
  }
 }
 return {levels,model,extra:x,checks:s.checks||[],made};
}
export function deskOf(input,issues=[],styles,initial){
 let cur=scene(input,issues);
 const stack=[];
 function target(i,q,v){
  const L=cur.levels[i],{parts,spec}=cur.model;let best;
  for(const w of parts){
   if(w.t!=='wall'||Math.abs(L.z-w.z)>.05)continue;
   const {u,v:d}=project(w,q);if(d>w.th/2+.16||Math.abs(u)>w.len/2+.13)continue;
   const h=fits(parts,spec,w,u,v);
   if(!h)continue;
   const dist=Math.hypot(h.x-q[0],h.y-q[1]);
   if(!best||dist<best.dist)best={...h,dist};
  }
  return best;
 }
 function suggest(i,e){
  const L=cur.levels[i];
  if(e.missingWindow&&e.missingWindow.k==='window'){
   const v=fresh('window',{p:{w:e.missingWindow.w}});
   const h=target(i,e.spot,v);
   if(h&&h.dist<.16)return {v,q:e.spot};
  }
  if(e.check?.part)return {v:e.check.part,q:e.spot};
  if(e.missingRoom===undefined)return;
  const v=fresh('door',{p:{w:.8}});
  for(const w of L.walls){
   if(w.w<.9||w.glass)continue;
   const a=w.r*D,c=Math.cos(a),s=Math.sin(a);
   for(const u of [0,-.24,.24,-.38,.38]){
    const q=[w.x+w.w*u*c,w.y+w.w*u*s],h=target(i,q,v);
    if(!h||h.dist>.08||L.items.some(b=>Math.hypot(b.x-h.x,b.y-h.y)<Math.max(b.w,b.d)*.5+.48))continue;
    const sides=[-1,1].map(k=>L.rooms.at?.(h.x-k*s*(w.t/2+.24),h.y+k*c*(w.t/2+.24)));
    if(sides.every(Boolean)&&sides[0].id!==sides[1].id&&sides.some(r=>r.id===e.missingRoom))return {v,q};
   }
  }
 }
 function put(i,edits,order,q,end){
  if(!order||!PIECES[order.o])return false;
  const {o,swap,mt}=order,{model,levels,extra,checks,made}=cur,L=levels[i],s=model.spec;
  let e=fresh(o,{p:order.p,mt,x:q[0],y:q[1],z:L.z,r:order.r||0});
  if(off(s,kind(e)))return false;
  let copy=settle(extra,edits),expected=0,es=q;
  if(o==='window'||o==='door'){
   if(swap){
    const h=hitAt(model,L,q);
    if(!h||!!h.o.door!==(o==='door')||h.o.st===e.p.st)return false;
    copy=restyle(copy,h,e.p.st,false);
   }else{
    const b=target(i,q,e);if(!b)return false;
    copy.push({...e,x:b.x,y:b.y,z:b.z,r:b.r,f:b.f});expected=1;
   }
  }else if(o==='wall'||o==='beam'||isRail(o)){
   if(!end)return false;
   const [x,y]=end,dx=x-q[0],dy=y-q[1],w=Math.hypot(dx,dy);
   if(w<.2||w>PIECES[o].params.find(q=>q.key==='w').max)return false;
   es=[x-dx/2,y-dy/2];
   if(o==='wall'&&L.walls.some(b=>Math.hypot(b.x-es[0],b.y-es[1])<.07&&Math.abs(w-b.w)<.25&&Math.abs(dx*Math.sin(b.r*D)-dy*Math.cos(b.r*D))<.08))return false;
   copy.push({...e,p:{...e.p,w},x:es[0],y:es[1],z:L.z+(o==='beam'?L.h:0),r:Math.atan2(dy,dx)/D});
  }else if(swap&&furniture(o)){
   const item=L.items.filter(b=>{
    if(b.locked||!furniture(copy[+b.id.slice(1)-1]?.o))return false;
    const {u,v}=project({...b,rot:b.r},q);return Math.abs(u)<=b.w/2+.06&&v<=b.d/2+.06;
   }).sort((a,b)=>a.w*a.d-b.w*b.d)[0];
   if(!item)return false;
   const k=+item.id.slice(1)-1,old=copy[k];
   copy[k]={...e,x:old.x,y:old.y,z:old.z,r:old.r,f:old.f};
  }else{
   if(PIECES[o].g==='stairs'&&L.structure.some(b=>b.stairs&&Math.hypot(b.x-q[0],b.y-q[1])<.3))return false;
   if(o==='column')e.p.h=L.h;
   copy.push(e);
  }
  const left=checks.filter(v=>!(Math.abs(v.z-L.z)<.05&&Math.hypot(v.x-es[0],v.y-es[1])<.3&&(v.k===o||furniture(o)&&['kind','piece'].includes(v.k))));
  const next=scene({...s,checks:left,extra:copy},issues);
  if(next.extra.length!==copy.length||next.levels.length!==levels.length||next.made.length!==made.length+expected||
   !made.every(a=>next.made.some(b=>a.o===b.o&&Math.abs(a.z-b.z)<.02&&Math.abs(a.w-b.w)<.01&&Math.hypot(a.x-b.x,a.y-b.y)<.03)))return false;
  stack.push(cur);cur=next;return true;
 }
 return {get levels(){return cur.levels},get extra(){return cur.extra},get checks(){return cur.checks},
  hit:(i,p)=>hitAt(cur.model,cur.levels[i],p),styles,initial,controls,put,suggest,undo:()=>{if(stack.length)cur=stack.pop()},
  snap(i,pt,screen,x,y){return vertex(cur.model.parts,cur.model.spec,screen,x,y,0,cur.levels[i].z,10)?.p.slice(0,2)||pt}};
}
