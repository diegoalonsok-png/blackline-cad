import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.window=globalThis;
await import('../cad-dxf-parser.js');
const P=await import('../axo/plan.mjs'),K=await import('../axo/check.mjs'),M=await import('../axo/muebles.mjs'),V=await import('../axo/verifica.mjs');
const {build}=await import('../axo/model.mjs'),{level2D,look}=await import('../axo/obra.mjs');
const {framesOf,placedOpenings,auditModel,windowIssues,windowIds}=await import('../axo/ventanas.mjs');
const {recoverWindows,windowOrder}=await import('../axo/capataz-ventanas.mjs');
const parse=path=>CAD2DDxfParser.parse(readFileSync(new URL('../assets/'+path+'.dxf',import.meta.url),'utf8'),{explodeInserts:true,tagBlocks:true});
const stock=id=>parse('plans-vectorized/v1/trace-202612'+id);
function raise(d){
 const p=P.planOf(d),R=V.fix(p,M.complete(p,K.best(p,P.raiseOf,{stacked:P.stacked}))).R;
 const parts=P.piecesOf(R,2.7,{roof:true}),model=build({type:'blank',extra:parts});
 const actual=auditModel(p,R,model);
 return {p,R,model,actual};
}
const mm=v=>Math.round(v*1000),windows=a=>a.filter(o=>o.o==='window');
test('living de la casa lineal, con y sin rayado y deck, mantiene sus diez vanos en el 3D',()=>{
 const d=stock('12-01');
 assert.equal(d.entities.filter(e=>e.type==='hatch').length,31);
 for(const entities of [d.entities,d.entities.filter(e=>e.type!=='hatch'),d.entities.filter(e=>e.type!=='hatch'&&!/deck/i.test(e.layer))]){
  const {R,model,actual}=raise({...d,entities});
  assert.equal(R.verify.left,0);
  assert.equal(model.stats.windows,10);
  assert.equal(model.stats.doors,5);
  assert.deepEqual(windows(actual).map(o=>mm(o.w)).sort((a,b)=>a-b),[1118,1690,1716,2184,2366,2392,3042,3042,3042,3042]);
  const end=windows(actual).filter(o=>o.y>9).sort((a,b)=>a.x-b.x);
  assert.deepEqual(end.map(o=>[mm(o.x),mm(o.y),mm(o.w)]),[[-1248,9724,2392],[1261,9724,2366]]);
  assert.equal(mm(end[1].x-end[0].x-(end[1].w+end[0].w)/2),130);
  assert.equal(R.review.issues.length,0);
 }
 assert.equal(level2D(d).walls.flatMap(w=>w.op).filter(o=>o.kind==='window').length,10);
});
test('otras plantas y el ventanal de 5,20 m se verifican por ubicación, ancho y orientación',()=>{
 for(const [d,n] of [[parse('ambientes/v1/amb-suite-12'),2],[stock('12-03'),13],[stock('13-03'),18],[stock('13-05'),14]]){
  const {R,actual}=raise(d);
  assert.equal(R.frames.length,n);
  assert.deepEqual(windowIssues(R.frames,actual),[]);
  if(n===2)assert.deepEqual(windows(actual).map(o=>mm(o.w)).sort(),[2300,5200]);
 }
});
test('trazos de planta sin bloques, giro arbitrario, marco en capa 0 y descarte de rayados',()=>{
 const segs=[[0,-.1,0,.1,'MUROS'],[2,-.1,2,.1,'MUROS'],[0,.04,2,.04,'Ventanas'],[2,-.04,0,-.04,'Ventanas']];
 const turn=(x,y)=>[x*.8-y*.6,x*.6+y*.8],rot=segs.map(([x,y,X,Y,l])=>[...turn(x,y),...turn(X,Y),l]);
 const [f]=framesOf({segs:rot});
 assert.equal(mm(f.w),2000);
 assert.equal(mm(f.x),800);
 assert.equal(mm(f.y),600);
 const bars=layer=>segs.map((s,i)=>i<2?s:[...s.slice(0,4),layer,0]);
 assert.equal(framesOf({segs:bars('0'),windowIds:windowIds([{name:'WINDOW_01',layer:'0'}])}).length,1);
 for(const l of ['Ventanas_HATCH','SOMBREADO','DECK','COTAS'])assert.equal(framesOf({segs:bars(l)}).length,0);
 assert.equal(framesOf({segs:segs.slice(0,3)}).length,0);
});
test('si hay una puerta, Axo y Capataz marcan el conflicto sin taparla',()=>{
 const d=stock('12-02'),{R,actual}=raise(d);
 assert.equal(R.review.issues.filter(q=>q.k==='windowConflict').length,1);
 assert.match(K.report(R,(_,s)=>s),/ventana superpuesta/);
 assert.ok(actual.some(o=>o.o==='door'&&Math.hypot(o.x-4.716,o.y+8.634)<.02));
 assert.ok(look(level2D(d)).some(q=>q.spot&&q.es.includes('superpone')));
});
test('la revisión final detecta una ventana que quedó sin muro, incluso si hay otra de más',()=>{
 const {p,R,model}=raise(stock('12-01'));
 const wall=model.parts.find(q=>q.openings?.some(o=>mm(o.w)===2392));
 wall.openings[0].at-=.25;
 auditModel(p,R,model);
 assert.ok(R.review.issues.some(q=>q.k==='window'));
 assert.doesNotMatch(K.report(R,(_,s)=>s),/nada pendiente/i);
});
test('Capataz recupera el frente en una guía anterior, respeta ediciones, no duplica y permite cancelar',()=>{
 const {p,model}=raise(stock('12-01'));
 const guide={o:'group',l:'Plano',parts:p.segs.map(([x,y,X,Y,lay])=>({t:'bar',k:'line',lay,a:[x,y,.006],b:[X,Y,.006],s:.012,c:2}))};
 const extra=[guide,...model.spec.extra.filter(e=>!(e.y>9&&['wall','window'].includes(e.o)))];
 const wide=extra.find(e=>e.o==='window'&&mm(e.y)===-4446);
 wide.p.w=4.394;wide.y=-5.122;
 const old=build({type:'blank',lock:['Plano'],extra}),before=JSON.stringify(old.spec);
 assert.equal(old.stats.windows,8);
 const result=recoverWindows(old);
 assert.equal(result.restored,2);
 assert.equal(result.resized,1);
 assert.equal(JSON.stringify(old.spec),before);
 const fixed=build({...old.spec,extra:result.extra});
 assert.equal(fixed.stats.windows,10);
 assert.deepEqual(windowIssues(framesOf(p),placedOpenings(fixed)),[]);
 assert.equal(recoverWindows(fixed).n,0);
 assert.equal(recoverWindows(build({...old.spec,lock:['walls']})).n,0);
 assert.equal(recoverWindows(model).checked,0);
 wide.p.h=1.8;
 const manual=recoverWindows(build({type:'blank',extra}));
 assert.equal(manual.resized,0);
 assert.equal(manual.issues.length,1);
});
test('la orden de ventanas no intercepta insertar ni cambiar de estilo',()=>{
 for(const s of ['Capataz, arreglá las ventanas','reparar las ventanas faltantes','fix the missing windows'])assert.equal(windowOrder(s),true);
 for(const s of ['ventana 1.2','cambiar ventana','puerta','mover ventana'])assert.equal(windowOrder(s),false);
});
