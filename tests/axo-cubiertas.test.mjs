import test from 'node:test';import assert from 'node:assert/strict';
import {build,faces,solids,toCAD} from '../axo/model.mjs';import {fresh,cleanPiece,volume} from '../axo/pieces.mjs';import {roofSkin,area2} from '../axo/roof-geometry.mjs';import {MODELS} from '../axo/cubierta-modelos.mjs';
import {TYPES,GROUPS,convertRoof,flatSet,cluster,loopsOf,convexOnly} from '../axo/cubierta-tipos.mjs';import {addHole,drawnHole,solidHole,dormerAt} from '../axo/menu-cubierta.mjs';import {DORMERS} from '../axo/lucarnas.mjs';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`),clean={clean:cleanPiece};
/* Cada arista de la piel la comparten dos caras en sentidos opuestos. */
const closed=(polys,name)=>{const L=[];for(const p of polys)p.forEach((a,i)=>{const b=p[(i+1)%p.length];if(Math.hypot(...a.map((v,k)=>v-b[k]))>2e-5)L.push([a,b])});const pts=[],id=q=>{let i=pts.findIndex(v=>v.every((x,k)=>Math.abs(x-q[k])<2e-5));if(i<0)i=pts.push(q)-1;return i},m=new Map();for(const [a,b] of L){const i=id(a),j=id(b);if(i===j)continue;const k=Math.min(i,j)+'/'+Math.max(i,j);m.set(k,(m.get(k)||0)+(i<j?1:-1))}assert.equal([...m.values()].filter(v=>v).length,0,name)};
const flat=(x,y,w,d,o={})=>fresh('flatroof',{x,y,z:2.7,p:{w,d,h:.2,b:0},...o}),R=[[0,0],[12,0],[12,8],[0,8]],L=[[0,0],[8,0],[8,3],[3,3],[3,6],[0,6]],U=[[0,0],[10,0],[10,7],[7,7],[7,3],[3,3],[3,7],[0,7]],turn=P=>P.map(([x,y])=>[x*.8-y*.6+3,x*.6+y*.8-2]);
test('todos los modelos: piel cerrada, sin faltantes y con la misma superficie en planta',()=>{
 for(const [mode] of TYPES.slice(1))for(const [n,P,dir] of [['rect',R,90],['rect 0',R,0],['girado',turn(R),126.8699],['L',L,90],['U',U,0],['L girada',turn(L),126.8699]]){if(convexOnly(mode)&&/[LU]/.test(n))continue;const q=roofSkin(P,{mode,free:true,pitch:35,direction:dir,eave:.4,thick:.15}),name=mode+' '+n;assert.ok(!q.error,name+' '+q.error);closed(q.faces,name);near(q.area,Math.abs(area2(q.rim)),1e-3);assert.ok(q.zMax>.3&&q.zMin>-1.5,name);assert.ok(volume(q.faces)>q.area*.149,name)}
 assert.deepEqual(GROUPS.flatMap(g=>g[2]).sort(),TYPES.map(t=>t[0]).sort(),'todos están en el menú');assert.ok(MODELS.length>=18);
});
test('la losa plana de varios paños pasa a una sola cubierta y vuelve con la misma superficie',()=>{
 const E=[fresh('wall',{p:{w:4,h:2.7,t:.2}}),flat(0,0,8.6,3.6),flat(-2.5,3.3,3.6,3)],i=1;assert.deepEqual(cluster(E,i),[1,2]);const A=8.6*3.6+3.6*3;
 for(const mode of ['shed','gable','hip','butterfly','crossgable']){const q=convertRoof(E,i,mode,clean);assert.ok(!q.error,mode+' '+q.error);assert.equal(q.extra.length,2);const e=q.extra[q.at];assert.equal(e.p.mode,mode);assert.ok(e.p.free);near(e.p.eave,.3);const m=build({type:'blank',extra:q.extra});assert.ok(m.parts.some(p=>p.k==='roof'));
  const b=convertRoof(q.extra,q.at,'flat',clean);assert.ok(!b.error);near(b.extra.slice(b.at).reduce((s,e)=>s+e.p.w*e.p.d,0),A,.02)}
 assert.equal(convertRoof(E,i,'pyramid',clean).error,'mansard');for(const m of ['pyramid','cone','dutch'])assert.ok(!convertRoof([flat(0,0,8,6)],0,m,clean).error,m);
});
test('un patio interior queda abierto y las alas sueltas no se mezclan',()=>{
 const P=[flat(0,-3,8,2),flat(0,3,8,2),flat(-3,0,2,4),flat(3,0,2,4),flat(20,0,4,4)];assert.deepEqual(cluster(P,0),[0,1,2,3]);const l=loopsOf([[-4,-4,4,-2],[-4,2,4,4],[-4,-2,-2,2],[2,-2,4,2]]);assert.equal(l.length,2);assert.ok(area2(l[0])>0&&area2(l[1])<0);
 const q=convertRoof(P,0,'hip',clean);assert.ok(!q.error);assert.equal(q.extra[q.at].holes.length,1);
});
test('alero, espesor y parapeto de la cubierta plana',()=>{
 const E=[flat(0,0,8.6,3.6),flat(-2.5,3.3,3.6,3)],q=flatSet(E,0,{eave:.8},cleanPiece);assert.ok(!q.error);const A=q.extra.reduce((s,e)=>s+e.p.w*e.p.d,0);assert.ok(A>8.6*3.6+3.6*3+8);const back=flatSet(q.extra,q.at,{eave:.3},cleanPiece);near(back.extra.reduce((s,e)=>s+e.p.w*e.p.d,0),8.6*3.6+3.6*3,.02);
 const h=flatSet(E,0,{h:.35,b:.6},cleanPiece);assert.ok(h.extra.every(e=>e.p.h===.35&&e.p.b===.6));
});
test('los tímpanos suben el muro hasta la cubierta',()=>{
 const at=ends=>build({type:'blank',extra:[fresh('roofskin',{z:2.6,pts:R.map(([x,y])=>[x-6,y-4]),p:{mode:'gable',pitch:40,direction:90,eave:.4,thick:.15,ends}})]}).parts.filter(p=>p.gable);assert.equal(at(false).length,0);const G=at(true);assert.ok(G.length>=4);const top=Math.max(...G.flatMap(p=>p.polys.flat().map(v=>v[2])));near(top,2.6+4*.4,1e-6);for(const p of G)closed(p.polys,'tímpano');
});
const vol=(parts,k)=>parts.filter(p=>p.k===k).reduce((n,p)=>{let v=0;for(const s of solids([p])){const F=[];faces(s,f=>F.push(f.map(q=>q.slice())));v+=volume(F)}return n+v},0);
test('agujeros por contorno o por sólido en losas, techos planos y cubiertas con pendiente',()=>{
 const S=fresh('slab',{x:2,y:1,z:2.7,r:30,p:{w:8,d:6,h:.2}}),H=[[2,1],[3,1],[3,2.5],[2,2.5]],q=addHole([S],0,H);assert.ok(q);near(vol(build({type:'blank',extra:q}).parts,'slab'),(48-1.5)*.2,1e-6);
 const C=[[2,1],[4,1],[4,2],[3,2],[3,3],[2,3]],c=addHole([S],0,C);near(vol(build({type:'blank',extra:c}).parts,'slab'),(48-3)*.2,1e-6);
 for(const mode of ['gable','hip','barrel','crossgable']){const e=fresh('roofskin',{x:1,y:-1,z:2.7,r:20,pts:R.map(([x,y])=>[x-6,y-4]),p:{mode,pitch:40,direction:90,eave:.4,thick:.15}}),v=E=>vol(build({type:'blank',extra:E}).parts,'roof'),h=addHole([e],0,[[0,-2],[2,-2],[2,1],[0,1]]);near(v([e])-v(h),6*.15,1e-3);/* Superficie cerrada: la suma de las áreas orientadas es cero. */const F=build({type:'blank',extra:h}).parts.find(p=>p.holed).polys,N=[0,0,0];for(const f of F)f.forEach((a,i)=>{const b=f[(i+1)%f.length];N[0]+=(a[1]-b[1])*(a[2]+b[2]);N[1]+=(a[2]-b[2])*(a[0]+b[0]);N[2]+=(a[0]-b[0])*(a[1]+b[1])});for(const v of N)near(v,0,1e-4)}
 const two=[flat(0,0,6,4),flat(5,0,4,4)],w=addHole(two,0,[[2,-1],[4,-1],[4,1],[2,1]]);assert.ok(w[0].holes&&w[1].holes);near(vol(build({type:'blank',extra:w}).parts,'roof'),(24+16-4)*.2,1e-6);
 assert.equal(addHole([S],0,[[50,50],[51,50],[51,51]]),null);assert.ok(drawnHole(fresh('rect',{x:1,y:1,p:{w:2,d:1}})));assert.equal(drawnHole(fresh('wall')),null);
 const cyl=fresh('cylinder',{x:2,y:1,z:2,p:{w:1,h:2}});if(cyl){const P=solidHole(S,cyl);assert.ok(P.length>8);assert.ok(addHole([S],0,P))}assert.equal(solidHole(S,fresh('box',{x:2,y:1,z:8,p:{w:1,d:1,h:1}})),null);
});
test('lucarnas: todas se arman, miran al bajo del faldón y abren la cubierta',()=>{
 const e=fresh('roofskin',{z:2.7,mt:'rooftile',pts:R.map(([x,y])=>[x-6,y-4]),p:{mode:'gable',pitch:80,direction:90,eave:.4,thick:.15}});for(const [k] of DORMERS){const q=dormerAt([e],0,[1,-2.6],k);assert.ok(q&&!q.error,k);const d=q.extra[q.at];near(d.r,0);near(d.p.slope,80);assert.equal(q.extra[0].holes.length,1);const m=build({type:'blank',extra:q.extra});for(const p of solids(m.parts))faces(p,f=>assert.ok(f.flat().every(Number.isFinite),k));assert.ok(m.parts.some(p=>p.k==='window'),k)}
 near(dormerAt([e],0,[1,2.6],'gable').extra[1].r,180);assert.equal(dormerAt([fresh('roofskin',{pts:R,p:{mode:'flatout'}})],0,[10,2],'gable').error,'flat');
});
test('la cubierta y la losa con agujeros llegan al proyecto BIM',()=>{const S=addHole([fresh('slab',{z:2.7,p:{w:8,d:6,h:.2}})],0,[[0,0],[1,0],[1,1],[0,1]]),r=toCAD(build({type:'blank',ground:'none',extra:[...S,fresh('roofskin',{z:5,pts:R,p:{mode:'dutch'}})]})).records;assert.ok(r.filter(q=>q.type==='slab').length>2);assert.ok(r.some(q=>q.ifcClass==='roof'))});
