import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {guards} from '../axo/barandas.mjs';
import {stairInk,stairWells,slabEdge} from '../axo/escalera-corte.mjs';
import {build,solids,faces} from '../axo/model.mjs';
import {loops} from '../axo/caps.mjs';
import {planOf,archPlan,piecesOf,raiseOf,stacked} from '../axo/plan.mjs';
import {best} from '../axo/check.mjs';
import {complete} from '../axo/muebles.mjs';
import {fix} from '../axo/verifica.mjs';
import {guardedSheet,viewsOf} from '../axo/sheets.mjs';

globalThis.window=globalThis;
createRequire(import.meta.url)('../cad-dxf-parser.js');
const file=new URL('../assets/ambientes/v1/amb-casa-2p-01.dxf',import.meta.url);
const plan=planOf(CAD2DDxfParser.parse(readFileSync(file,'latin1'),{explodeInserts:true,tagBlocks:true}));
const R=fix(plan,complete(plan,best(plan,raiseOf,{stacked}))).R;
const extra=piecesOf(R,2.7,{roof:true}),model=build({type:'blank',extra});
const rails=m=>m.spec.extra.filter(e=>e.o==='railing');
const drawn=(m,z)=>archPlan(m,z,{solids,faces}).filter(q=>q.kind==='railing');

test('Casa Gabriela · barandas por el eje del DXF sólo en el frente y lateral de la terraza',()=>{
 const L=rails(model);
 assert.equal(L.length,2);
 assert.equal(L.find(p=>p.r===0).y,-7.16);
 assert.equal(L.find(p=>p.r===90).x,-13.16);
 assert.ok(L.every(p=>p.z===3.22&&p.y<0));
 assert.equal(guardedSheet(model),model);
 assert.equal(drawn(model,1.2).length,0);
 const top=drawn(model,4.4);
 assert.ok(top.length>4&&top.every(q=>q.closed&&q.pts.length===4));
 /* Dos de la terraza y tres del borde del hueco de escalera. */
 assert.equal(top.filter(q=>Math.hypot(q.pts[2][0]-q.pts[0][0],q.pts[2][1]-q.pts[0][1])>1).length,5);
});

test('Proyecto previo · la lámina completa las barandas una sola vez y deja intacta la fuente',()=>{
 const old=build({type:'blank',extra:extra.filter(e=>e.o!=='railing')});
 const saved=JSON.stringify(old),sheet=guardedSheet(old);
 assert.equal(JSON.stringify(old),saved);
 assert.equal(rails(sheet).length,2);
 assert.equal(guardedSheet(sheet),sheet);
 assert.ok(drawn(sheet,4.4).length>2);
 assert.equal(drawn(sheet,1.2).length,0);
 const closed=build({type:'blank',extra:old.spec.extra.filter(e=>e.o!=='door')});
 assert.equal(guardedSheet(closed),closed);
});

test('Unir paños accesibles, dejar libre el acceso y descontar barandas ya dibujadas',()=>{
 const decks=[[0,0,3,1.4],[3,0,5,1.4]],walls=[{x:2.5,y:1.5,r:0,w:5,t:.2}];
 const door={o:'door',x:1,y:1.5,r:0};
 const rail=(d,plan={},existing=[])=>guards(decks,3,walls,d,plan,existing);
 assert.equal(rail([{...door,o:'window'}]).length,0);
 assert.equal(rail([{...door,y:2.6}]).length,0);
 const label=s=>({labels:[{s,x:1,y:.6}]});
 assert.equal(rail([],label('Balcón')).length,3);
 assert.equal(rail([door],label('Terraza no transitable')).length,0);
 assert.equal(rail([door],label('Cubierta verde')).length,0);
 assert.equal(rail([door]).length,3);
 assert.equal(rail([door],{},[[[0,.07],[5,.07]]]).length,2);
 assert.equal(guards([[0,0,5,.3]],3,[],[],label('Balcón')).length,0);
});

test('Cortes A–A y B–B · rayado y perfil en gris, pluma de pelo también en los dos cantos del hueco',()=>{
 const cuts=viewsOf(model,model.spec,e=>e,true).filter(v=>v.side);
 assert.equal(cuts.length,2);
 /* El corte automático pasa por un tramo; acá se mide el del ojo, con el otro tramo a la vista. */for(const v of cuts)if(v.az===90)v.side=[1,0,0,-11.72];
 for(const v of cuts)for(const u of [10,1000/75,20,40]){
  const i=v.az===90?1:0,px=p=>p[i]*u,pz=z=>-z*u,far=p=>i?-p[0]:p[1];
  const wells=stairWells(model.parts,px,pz,far,-v.side[3],u);
  assert.equal(wells.length,1);
  const w=wells[0];
  assert.equal(w.projection.length,i?8:0);
  const P=model.parts.filter(p=>p.k==='stair').flatMap(p=>loops(p,v.side.slice(0,3),v.side[3]-.0008)).map(L=>L.map(v=>[px(v),pz(v[2])]));
  const svg=stairInk(P);
  assert.match(svg,/data-stair="hatch" data-lineweight-mm="0.00"/);
  assert.match(svg,/data-stair="profile" data-lineweight-mm="0.00"/);
  assert.doesNotMatch(svg,/stroke="#111"|#b9bdc1|stroke-width="0"/);
  const q={z0:3,z1:3.2},all=[[w.a-30,w.b+30]],edge=slabEdge(q,all,wells,[],pz);
  assert.deepEqual(edge.normal,[[w.a-30,w.a],[w.b,w.b+30]]);
  assert.match(edge.svg,/data-stair="slab" data-lineweight-mm="0.00"[^>]+d="M[^"]+HM?[^"]+M[^"]+H/);
  const actual=[{a:w.a,b:w.b,top:pz(3.2),bottom:pz(3)}];
  assert.deepEqual(slabEdge(q,all,wells,actual,pz),{normal:all,svg:''});
  assert.deepEqual(slabEdge({z0:5.9,z1:6.1},all,wells,[],pz),{normal:all,svg:''});
  assert.deepEqual(stairWells(model.parts,px,pz,far,50,u),[]);
  assert.deepEqual(stairWells(model.parts,px,pz,far,null,u),[]);
 }
});
test('El rayado continuo no deja juntas verticales entre peldaños ni tapa los vacíos',()=>{
 const s=stairInk([[[0,0],[2,0],[2,2],[0,2]],[[2,0],[4,0],[4,3],[2,3]]]);
 assert.match(s,/M0 0L4 0/);
 assert.doesNotMatch(s,/M2 0L2 2|M2 2L2 0/);
 assert.equal(stairInk([]),'');
});
