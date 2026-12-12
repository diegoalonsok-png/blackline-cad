"use strict";
const fs=require('node:fs'),path=require('node:path');
function testQuality(engine,arq,libsrc){
 const m={exports:{}},l={exports:{}};new Function("module",engine)(m);new Function("module",libsrc)(l);
 const start=arq.indexOf("function arqCheckSanitary("),end=arq.indexOf("async function insertCataloguePlanById(",start);
 const qa=new Function(arq.slice(start,end)+";return arqCheckSanitary")(),check=(v,s)=>{if(!v)throw Error(s)};
 const plan=m.exports.run("crear una casa de 75 m2"),before=JSON.stringify(plan),result=qa(plan,l.exports.library,{preserveFixtures:true});check(result.issues.length===0,"sanitary QA");check(JSON.stringify(plan)===before,"source mutation");
 const pair=result.plan.blocks.filter(b=>["toilet","bidet"].includes(b.role));check(pair.length===2&&pair[0].rotation===pair[1].rotation,"paired WC and bidet");check(pair[0].nominalSize[0]===.4&&pair[1].nominalSize[0]===.38,"fixture scale");check(result.plan.blocks.length===plan.blocks.length,"fixture count");
 const kitchen=plan.blocks.filter(b=>b.layer==="KITCHEN");check(kitchen.length===4&&kitchen.some(b=>b.catalogId==="kq-mesada"),"counter absent");check(kitchen.every(b=>b.rotation===kitchen[0].rotation),"not a straight run");
 const room=plan.rooms.find(r=>r.kind==="kitchen"),[x,y,w,d]=room.clearBounds;for(const b of kitchen){const [X,Y,W,D]=b.envelope;check(X>=x-1e-7&&Y>=y-1e-7&&X+W<=x+w+1e-7&&Y+D<=y+d+1e-7,"outside kitchen");}
 for(const area of [50,60,75,100,120,150]){const p=m.exports.run("crear una casa de "+area+" m2");check(p.rooms.filter(r=>r.kind==="bedroom").length===2,"room program "+area);check(p.areaFit.withinTolerance,"area "+area);const v=qa(p,l.exports.library,{preserveFixtures:true});check(v.plan.blocks.length===p.blocks.length,"fixture count "+area);}
 return {bath:pair.map(b=>({role:b.role,rotation:b.rotation,point:b.point})),kitchen:kitchen.map(b=>({role:b.role,rotation:b.rotation,envelope:b.envelope})),areas:6};
}
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');console.log(testQuality(read('architecture/blackline-engine.js'),read('cad-arq-pro.js'),read('assets/cad2d-arq-generators.js')));
