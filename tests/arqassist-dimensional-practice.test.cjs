'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const D=require('../ml/arqassist/dimensional_practice.cjs');
const A=require('../architecture/blackline-engine.js');
test('metric drawing rules accept native wall topology and 1:1 layered blocks of a generated house',()=>{
 const p=A.run('casa de 150 m2 3 dormitorios 2 baños cocina living'),before=JSON.stringify(p),r=D.evaluate(p);
 assert(r.checks>100);assert.equal(JSON.stringify(p),before);
 assert(!r.findings.some(f=>/wall-|opening-|block-/.test(f.code)),JSON.stringify(r.findings));
});
test('detect detached wall ends, wrong layer, invalid block scale and malformed opening',()=>{
 const p={units:'m',rooms:[{id:'r',kind:'bedroom',clearBounds:[0,0,2,2]}],walls:[{id:'w',a:[0,0],b:[2,0],thickness:.15,layer:'0',join:'none'}],blocks:[{catalogId:'x',scale:2,layer:'0',point:[0,0],envelope:[0,0,1,1]}],openings:[{host:'w',kind:'swing-door',layer:'0',width:.5,offset:.1}]};
 const codes=D.evaluate(p).findings.map(x=>x.code);
 for(const c of ['practice-room-width','practice-room-equipment','practice-wall-tip-connection','practice-native-wall-layer','practice-native-block-scale','practice-block-layer','practice-opening-layer','practice-opening-host-bounds','practice-door-width'])assert(codes.includes(c),c);
});
test('overlapping hosted openings are flagged',()=>{
 const p={units:'m',rooms:[],blocks:[],walls:[{id:'w',a:[0,0],b:[5,0],thickness:.15,layer:'WALLS',join:'native'}],openings:[{host:'w',kind:'swing-door',width:1,offset:2,layer:'OPENINGS'},{host:'w',kind:'framed-window',width:1,offset:2.4,layer:'OPENINGS'}]};
 assert(D.evaluate(p).findings.some(x=>x.code==='practice-opening-overlap'));
});

test('explicit service toilette is not incorrectly required to have a shower',()=>{
 const p=A.run('casa de 150 m2 3 dormitorios 2 baños cocina living');
 const service=p.rooms.find(r=>r.use==='toilette');
 assert(service);assert.equal(service.kind,'bathroom');
 const checks=D.evaluate(p);assert(!checks.findings.some(f=>f.id===service.id));
 const full=JSON.parse(JSON.stringify(p));delete full.rooms.find(r=>r.id===service.id).use;
 assert(D.evaluate(full).findings.some(f=>f.id===service.id&&f.code==='practice-room-equipment'));
});
