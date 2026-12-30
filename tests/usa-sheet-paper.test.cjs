'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),K=require('../cad-sheets.js');
const eps=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const inside=(r,b)=>r.x>=b.x-1e-7&&r.y>=b.y-1e-7&&r.x+r.w<=b.x+b.w+1e-7&&r.y+r.h<=b.y+b.h+1e-7;
test('Autodesk US and ISO physical paper formats in both orientations',()=>{
 const families={arch:{A:[12,9],B:[18,12],C:[24,18],D:[36,24],E2:[38,26],E3:[39,27],E1:[42,30],E:[48,36]},ansi:{A:[11,8.5],B:[17,11],C:[22,17],D:[34,22],E:[44,34]}};
 for(const [family,formats] of Object.entries(families))for(const [name,[w,h]] of Object.entries(formats))for(const portrait of [false,true]){
 const S=K.sheet({family,name,portrait,lang:'en'});eps(S.w,25.4*(portrait?h:w));eps(S.h,25.4*(portrait?w:h));assert.equal(K.find(family,name).label,family.toUpperCase()+' '+name)}
 for(const family of ['iso','iram']){const S=K.sheet({family,name:'A1',portrait:false,lang:'es'});assert.equal(S.w,841);assert.equal(S.h,594);assert.equal(S.kind,'corner');assert.equal(S.approvalStampRect,undefined)}
});
test('Opt-in American residential ARCH D title band and blank professional/municipal areas',()=>{
 const fields={studio:'Test Studio',project:'House',location:'1 Example Street',apn:'123-45',author:'Example architect',rev:'A',revDate:'2026-12-30',revNote:'Permit issue',rev2:'B',rev2Date:'2027-01-01',rev2Note:'Updated plan',title:'Floor plan',number:'A-101'};
 const S=K.sheet({family:'arch',name:'D',title:'strip',usResidential:true,approvalStamp:3.5,portrait:false,lang:'en',fields});
 eps(S.w,914.4);eps(S.h,609.6);eps(S.frame.x,25.4);eps(S.frame.y,12.7);eps(S.frame.w,876.3);eps(S.frame.h,584.2);
 eps(S.block.w,101.6);eps(S.block.h,S.frame.h);eps(S.block.x+S.block.w,S.frame.x+S.frame.w);eps(S.block.y,S.frame.y);
 assert.ok(S.room.x+S.room.w<S.block.x);assert.ok(inside(S.approvalStampRect,S.block));eps(S.approvalStampRect.w,88.9);eps(S.approvalStampRect.h,88.9);
 for(const text of ['FOR MUNICIPAL/CITY APPROVAL STAMP ONLY',"ARCHITECT'S SEAL AND SIGNATURE",'KEY PLAN','REVISION SCHEDULE','Architect / studio','Project address','Parcel / APN','Test Studio','1 Example Street','123-45','A-101','Permit issue','Updated plan'])assert.ok(S.texts.some(t=>t.text===text),text);
 const p=S.approvalStampRect;assert.ok(!S.texts.some(t=>t.x>=p.x&&t.x<=p.x+p.w&&t.y>=p.y&&t.y<=p.y+p.h),'approval square contains no printed content');
 const seal=S.rects.find(r=>r.professionalSeal);eps(seal.w,63.5);eps(seal.h,63.5);assert.ok(seal.y+seal.h<S.approvalStampRect.y);assert.ok(!S.texts.some(t=>t.x>=seal.x&&t.x<=seal.x+seal.w&&t.y>=seal.y&&t.y<=seal.y+seal.h),'professional seal is blank');
 const svg=K.svg(S);assert.match(svg,/width="914.4mm" height="609.6mm"/);assert.match(svg,/width="88.9" height="88.9" stroke-width="0.35" data-approval-stamp/);
 for(const inches of [3,3.5,4]){const A=K.sheet({family:'arch',name:'D',usResidential:true,approvalStamp:inches});eps(A.approvalStampRect.w,inches*25.4);eps(A.approvalStampRect.h,inches*25.4);assert.ok(inside(A.approvalStampRect,A.block))}
 assert.equal(K.sheet({family:'arch',name:'D',usResidential:true,approvalStamp:0}).approvalStampRect,null);
 assert.equal(K.sheet({family:'arch',name:'A',usResidential:true,approvalStamp:3.5}).approvalStampUnavailable,true);
 const old=K.sheet({family:'arch',name:'D'});eps(old.frame.x,38.1);assert.equal(old.approvalStampRect,undefined);
});
test('Architectural and engineering scales are physically exact, separate, and preserve neutral unsupported ratio labels',()=>{
 const arch=[[192,'1/16"'],[96,'1/8"'],[48,'1/4"'],[24,'1/2"'],[16,'3/4"'],[12,'1"'],[8,'1-1/2"'],[4,'3"']];
 for(const [n,label] of arch){assert.equal(K.SCALES.architectural.find(q=>q[0]===n)[1].split(' = ')[0],label);eps(304.8/n,25.4*12/n)}
 for(const ft of [10,20,30,40,50,100]){const n=ft*12;assert.equal(K.SCALES.engineering.find(q=>q[0]===n)[1],`1" = ${ft}'`);eps(ft*304.8/n,25.4)}
 assert.equal(K.scaleName(1,true),'1:1');assert.equal(K.scaleName(150,true),'1:150');assert.equal(K.scaleName(48,false),'1:48');
 assert.equal(new Set(K.SCALES.imperial.map(q=>q[0])).size,K.SCALES.imperial.length);
});

test('Independent US, DIN and IRAM title templates do not change selected ISO paper',()=>{
 for(const titleTemplate of ['US','DIN','IRAM']){const S=K.sheet({family:'iso',name:'A1',titleTemplate,approvalStamp:3.5,fields:{approved:'Approved person',sheetPage:'2',number:'A-101'},lang:'es'});assert.equal(S.w,841);assert.equal(S.h,594);assert.equal(S.titleTemplate,titleTemplate);assert.equal(S.kind,titleTemplate==='US'?'strip':'corner');assert.ok(inside(S.block,S.frame));if(titleTemplate==='US'){eps(S.approvalStampRect.w,88.9);assert.ok(S.room.x+S.room.w<S.block.x)}else assert.ok(S.texts.some(t=>t.text==='Approved person'))}
});
