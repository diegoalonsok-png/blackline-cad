import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
import {build,faces,solids,toCAD} from '../axo/model.mjs';import {fresh,cleanPiece,PIECES} from '../axo/pieces.mjs';
import {SHAPES,UNDER,stairPlan,stairFacts,stairNotes,toEditable} from '../axo/escalera-editable.mjs';import {stairSteps} from '../axo/escalones.mjs';import {editable,reshape,footprint} from '../axo/menu-escalera.mjs';
const slab=()=>fresh('slab',{z:2.7,p:{w:14,d:14,h:.2}}),near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`),area=P=>Math.abs(P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-q[0]*p[1]},0))/2;
test('todas las formas y fondos: alzadas iguales, llegada exacta, hueco en la losa y baranda del borde',()=>{
 for(const [shape] of SHAPES)for(const [under] of UNDER)for(const land of [true,false])for(const left of [false,true]){
  const e=fresh('stair-editable',{x:1,y:-1,p:{shape,under,land,left,h:2.9,n:17,outer:'rail',skirt:true,...(['curved','oval'].includes(shape)?{ri:.8,turn:200}:{})}}),m=build({type:'blank',ground:'none',extra:[slab(),e]}),name=[shape,under,land,left].join(' '),S=stairSteps(m.parts.filter(p=>p.own===2))[0];
  assert.equal(S?.steps.length,16,name);near(S.riser,2.9/17,1e-6);near(S.top,2.9,1e-6);assert.equal(m.stairOpenings.length,1,name);assert.ok(m.parts.some(p=>p.vg!=null),name);
  for(const p of solids(m.parts.filter(p=>p.own===2&&p.k==='stair')))faces(p,f=>{for(const v of f){assert.ok(v.every(Number.isFinite),name);assert.ok(v[2]>-.001&&v[2]<4.1,name)}});
 }
});
test('nariz, contrahuella, zócalo, eje y materiales responden a cada parámetro',()=>{
 const at=q=>build({type:'blank',ground:'none',extra:[fresh('stair-editable',{p:{shape:'straight',land:false,n:16,h:2.8,rail:'none',outer:'none',...q}})]}).parts,ext=P=>{let a=1/0;for(const p of solids(P))faces(p,f=>{for(const v of f)a=Math.min(a,v[1])});return a};
 near(ext(at({nose:0,riser:false,under:'none'}))-ext(at({nose:.04,riser:false,under:'none'})),.04,1e-6);
 assert.equal(at({riser:true,under:'none'}).filter(p=>p.fin).length,15);assert.equal(at({riser:false,under:'none'}).filter(p=>p.fin).length,0);assert.ok(at({skirt:true,under:'none',riser:false}).some(p=>p.t==='bar'&&p.fin));
 const w=at({mTread:'bim_walnut',mRiser:'tile',mBody:'concrete',under:'slab'});assert.deepEqual([...new Set(w.map(p=>p.m))].sort(),['bim_walnut','concrete','tile']);
 assert.ok(at({shape:'spiral',post:true}).some(p=>p.post));assert.ok(!at({shape:'spiral',post:false}).some(p=>p.post));
 for(const p of w.filter(p=>p.tread))near(p.h,.03);
});
test('compensada: sin rellano cambia el descanso por huellas en abanico que cubren la misma planta',()=>{
 for(const shape of ['l','u']){const p={...fresh('stair-editable',{p:{shape,land:true,n:18,gap:.2}}).p},a=stairPlan(p),b=stairPlan({...p,land:false,nw:5});assert.equal(a.steps.filter(s=>s.land).length,1);assert.equal(b.steps.filter(s=>s.turn).length,5);assert.equal(a.steps.length,b.steps.length);
  near(b.steps.filter(s=>s.turn).reduce((n,s)=>n+area(s.P),0),area(a.steps.find(s=>s.land).P),1e-6)}
});
test('caracol y óvalo: huellas de igual desarrollo en la línea de marcha',()=>{
 for(const shape of ['spiral','curved','oval']){const q=stairPlan(fresh('stair-editable',{p:{shape,ri:.9,turn:270,ov:1.6,land:false,n:19}}).p),mid=s=>{const m=e=>[(e[0][0]*.6+e[1][0]*.4),(e[0][1]*.6+e[1][1]*.4)],a=m(s.front),b=m(s.back);return Math.hypot(a[0]-b[0],a[1]-b[1])},L=q.steps.map(mid);assert.ok(Math.max(...L)/Math.min(...L)<1.12,shape)}
});
test('cualquier escalera pasa a editable en el mismo lugar, con su altura y sus alzadas',()=>{
 for(const o of Object.keys(PIECES).filter(o=>/^(?:stair|ustair|spiral|stair-[\w-]+)$/.test(o)&&!['stair-editable','stair-t'].includes(o))){const e=fresh(o,{x:3,y:2,z:.1,r:90,p:{h:3}}),n=editable(e);assert.ok(n,o);assert.equal(n.o,'stair-editable');near(n.p.h,3);const a=footprint(e),b=footprint(n);near(a[0],b[0],1e-3);near(a[1],b[1],1e-3);if(!/spiral|curved|semi/.test(o)){assert.ok(Math.abs(a[2]-b[2])<.6&&Math.abs(a[3]-b[3])<.6,o+' '+a+' / '+b)}}
 const u=fresh('ustair',{x:1,y:1,r:180,p:{h:2.9,w:1.1,d:.28,r:.162,gap:.2}}),n=editable(u),A=footprint(u),B=footprint(n);for(let i=0;i<4;i++)near(A[i],B[i],.011);assert.equal(n.p.gap,.2);
 for(const [s] of SHAPES){const q=reshape(n,s);assert.ok(q);const C=footprint(q);near(C[0],B[0],1e-3);near(C[1],B[1],1e-3);assert.equal(q.p.n,n.p.n);near(q.p.h,n.p.h)}
});
test('avisa por región cuando la alzada, la huella o el ancho no son cómodos',()=>{
 const p=q=>fresh('stair-editable',{p:{shape:'straight',n:17,h:2.9,d:.28,w:1.1,...q}}).p;assert.equal(stairNotes(p(),'ar').length,0);assert.ok(stairNotes(p({n:12}),'ar').length);assert.ok(stairNotes(p({w:.6}),'us').length);near(stairFacts(p()).rule,2*2.9/17+.28);
});
test('intercambio BIM: escalera y baranda con nivel, material y datos con nombre estándar',()=>{
 const m=build({type:'blank',ground:'none',levels:[{n:'PB',z:0},{n:'PA',z:2.9}],extra:[fresh('stair-editable',{p:{shape:'u',n:18,h:2.9}})]}),R=toCAD(m).records.filter(r=>r.ifcNativeProps?.NativeId==='AXO:1');assert.ok(R.some(r=>r.ifcClass==='stair'&&r.ifcMaterial==='wood-oak'));assert.ok(R.some(r=>r.ifcClass==='railing'));
 const s=R.find(r=>r.ifcClass==='stair').ifcNativeProps;assert.equal(s.NumberOfRiser,'18');assert.equal(s.NumberOfTreads,'17');assert.equal(s.NosingLengthM,'0.02');
 const src=fs.readFileSync(new URL('../cad3d-lab.js',import.meta.url),'utf8'),i=src.indexOf('function cad3dStairNativeProps('),j=src.indexOf('\n',i),f=vm.runInNewContext(src.slice(i,j)+';cad3dStairNativeProps');const q=f({ifcNativeProps:s},'stair');assert.equal(q.NumberOfRiser,18);near(q.RiserHeight,2.9/18,1e-4);assert.equal(q.NosingLength,.02);assert.deepEqual({...f({ifcNativeProps:s},'railing')},{});
});
test('medidas imposibles se acotan y la mirada desde el corte sigue leyendo los tramos',async()=>{
 const e=cleanPiece({o:'stair-editable',p:{n:999,nose:9,w:-3,shape:'x'}});assert.equal(e.p.n,60);assert.equal(e.p.nose,.06);assert.equal(e.p.w,.5);assert.equal(e.p.shape,'u');
 const {crossFlights,wallRails}=await import('../axo/barandas-corte.mjs'),m=build({type:'blank',ground:'none',extra:[fresh('stair-editable',{p:{shape:'u',n:18,h:2.9,under:'slab'}})]});const X=crossFlights(m.parts,{px:q=>q[0]*10,far:q=>q[1],cutAt:-.5,u:10});assert.equal(X.length,1);assert.equal(X[0].flights.length,2);void wallRails;
});
