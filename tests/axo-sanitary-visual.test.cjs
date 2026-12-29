'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=Promise.all([import('../axo/model.mjs'),import('../axo/sanitary-visual.mjs'),import('../axo/kit.mjs'),import('../axo/convert.mjs')]);
const raw=extra=>({type:'blank',ground:'none',extra});const near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const dims=b=>b.max.map((v,i)=>v-b.min[i]);
function asset(id){const root=path.resolve(__dirname,'../axo/blocks3d'),i=JSON.parse(fs.readFileSync(path.join(root,'index.json'))).items.find(x=>x.id===id),B=fs.readFileSync(path.join(root,i.cat+'.bin')),D=new Uint16Array(B.buffer,B.byteOffset,B.byteLength/2),n=i.head.reduce((s,[,v,t])=>s+3*(v+t),0);return [i,D.subarray(i.o,i.o+n)]}
test('native toilet default has white closed top, bidet keeps actual recessed bowl, known source dimensions and 2D identity stay intact',async()=>{
 const [m]=await M;m.RICH.on=false;
 const source=[{o:'wc',x:1,y:-2,r:90,p:{w:.4,d:.65}},{o:'bidet',x:2,y:-2,p:{w:.36,d:.58}}],a=m.build(raw(source));
 assert.deepEqual(a.spec.extra.map(p=>[p.o,p.x,p.y,p.r,p.p.w,p.p.d]),[['wc',1,-2,90,.4,.65],['bidet',2,-2,0,.36,.58]]);
 const wc=a.parts.filter(p=>p.own===1),bi=a.parts.filter(p=>p.own===2);assert.ok(wc.every(p=>p.fr[4]==='wc'));assert.ok(bi.every(p=>p.fr[4]==='bidet'));
 assert.ok(near(dims(m.bounds(wc))[0],.65)&&near(dims(m.bounds(wc))[1],.4));assert.ok(near(dims(m.bounds(bi))[0],.36)&&near(dims(m.bounds(bi))[1],.58));
 // A broad, flat ceramic cap above the seat, not the old dark insert.
 let lid=false,bowl=false;for(const p of wc)m.faces(p,(V,N)=>{if(p.c===0&&N[2]>.99&&V.length>=12&&V.every(v=>near(v[2],.446)))lid=true});for(const p of bi)m.faces(p,(V,N)=>{if(p.c===4&&N[2]>.99&&V.length>=12&&V.every(v=>near(v[2],.285)))bowl=true});assert.ok(lid,'white closed lid');assert.ok(bowl,'recessed bidet cavity');
 const legacy=m.build(raw([{o:'wc'}]));assert.ok(near(dims(legacy.bounds)[0],.42)&&near(dims(legacy.bounds)[1],.59));assert.deepEqual(legacy.spec.extra[0].p,{});
 const wall=m.build(raw([{o:'wc',p:{w:.4,d:.65,wcType:'wallhung'}}]));assert.ok(wall.parts.every(p=>p.z>=.2));assert.ok(wall.parts.some(p=>p.c===0&&near(p.z,.427)));
});
test('implicit rich library toilet closes exactly its existing lid component; explicit kit retains original asset, dimensions and no mutation',async()=>{
 const [m,S,K,C]=await M;const [i,D]=asset('casa-inodoro');K.keep(i.id,C.unpack(i,D));const P=K.drawn(i.id),before=JSON.stringify(P),closed=S.closedToiletAsset(P);assert.ok(closed);assert.equal(closed,S.closedToiletAsset(P));assert.equal(JSON.stringify(P),before);
 const changed=closed.flatMap((p,j)=>p.polys.filter((t,k)=>t!==P[j].polys[k]));assert.equal(changed.length,288);assert.equal(closed.flatMap(p=>p.polys).length,P.flatMap(p=>p.polys).length);assert.ok(changed.flat().every(v=>v[2]>=.425&&v[2]<=.453&&v[1]>=-.355&&v[1]<=.169));
 assert.equal(S.closedToiletAsset([{c:0,polys:[[[0,0,0],[1,0,0],[0,1,0]]]}]),null);
 const src={o:'wc',p:{w:.4,d:.65}},explicit={...src,kit:i.id};m.RICH.on=true;try{const a=m.build(raw([src])),b=m.build(raw([explicit]));assert.ok(a.parts.every(p=>p.rich===1));assert.ok(near(dims(a.bounds)[0],.4)&&near(dims(a.bounds)[1],.65));assert.ok(b.bounds.max[2]-a.bounds.max[2]>.03,'explicit open asset still original');assert.equal(b.spec.extra[0].kit,i.id);assert.equal(JSON.stringify(P),before);assert.equal(a.parts.flatMap(p=>p.polys).length,b.parts.flatMap(p=>p.polys).length);}finally{m.RICH.on=false}
});
test('native kitchen source sink is an open recessed cavity, no sink means no new object, source offsets and counter footprint remain',async()=>{
 const [m,S]=await M;m.RICH.on=false;const e={o:'kitchen',p:{w:2.5,d:.6,sink:-.5,hob:'none',upper:false}},a=m.build(raw([e])),b=m.build(raw([{...e,p:{...e.p,sink:'none'}}]));assert.equal(a.spec.extra[0].p.sink,-.5);assert.equal(a.spec.extra[0].p.hob,'none');assert.equal(b.spec.extra[0].p.sink,'none');assert.ok(near(dims(a.bounds)[0],2.5)&&near(dims(a.bounds)[1],.6));assert.ok(near(dims(b.bounds)[0],2.5)&&near(dims(b.bounds)[1],.6));
 const O=S.sinkOpening(2.5,.6,-.5);assert.equal(O.x,-.5);let floor=false,blocked=false;for(const p of a.parts)m.faces(p,(V,N)=>{if(N[2]<.99)return;const z=V[0][2];if(V.every(v=>near(v[2],.756))&&V.length===8)floor=true;if(z>.8&&z<=.9&&V.every(v=>near(v[2],z))){let inside=false;for(let j=0,i=V.length-1;j<V.length;i=j++){const [a,b]=V[i],[c,d]=V[j];if((b>O.y)!==(d>O.y)&&O.x<(c-a)*(O.y-b)/(d-b)+a)inside=!inside}if(inside)blocked=true}});assert.ok(floor,'real recessed bowl bottom');assert.equal(blocked,false,'counter and cabinet leave the hole open');assert.ok(a.parts.some(p=>p.t==='cyl'&&near(p.z,.757)));assert.ok(!b.parts.some(p=>p.t==='mesh'||p.t==='cyl'));assert.ok(a.parts.length<35,'light native presentation');
});
