'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),bim=require('../cad-bim.js');
const html=fs.readFileSync('index.html','utf8');
function extract(a,b,name){const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start);return new Function(html.slice(start,end)+';return '+name)();}
test('first run defaults to five minutes; explicit off and saved values preserved',()=>{
 const read=extract('function cadReadSaveMinutes(','try{cad2dSaveMinutes=cadReadSaveMinutes','cadReadSaveMinutes');
 for(const v of [null,'',' ','NaN','-1','121','2.5'])assert.equal(read(v),5);
 assert.equal(read('0'),0);assert.equal(read('15'),15);
});
test('PGP supports validated aliases and rejects collisions, duplicates and unsupported commands',()=>{
 const parse=extract('function cadParseAliasText(','let cadCustomAliases=','cadParseAliasText');
 const cmds=['LINE','MOVE','PGP'];assert.deepEqual({...parse('LL,*LINE\n; comment\nMM, MOVE',cmds)},{LL:'LINE',MM:'MOVE'});
 assert.throws(()=>parse('CALCO,*LINE',cmds,new Set(['CALCO'])));
 for(const s of ['LINE,*MOVE','LL,*UNSUPPORTED','LL,*LINE\nLL,*MOVE','LL,*LL','__PROTO__,*MOVE','LL,*LINE;ok\nPGP,*MOVE'])assert.throws(()=>parse(s,cmds));
});
test('live BIM totals update with edits and do not count XREF or unmeasured geometry as measured',()=>{
 const entities=[{id:1,type:'rect',a:{x:0,y:0},b:{x:4,y:5},bim:{class:'Space'}},{id:2,type:'blockRef',blockName:'PUERTA_001',params:{width:.9},scale:1},{id:3,type:'blockRef',blockName:'VENTANA_002'},{id:4,type:'blockRef',blockName:'PUERTA_XREF',xref:true},{id:5,type:'line',wall2d:{group:'A',face:0,guideA:{x:0,y:0},guideB:{x:5,y:0},thickness:.2}},{id:6,type:'line',wall2d:{group:'A',face:1,guideA:{x:0,y:0},guideB:{x:5,y:0},thickness:.2}}];
 const state={entities,blocks:{PUERTA_001:{},VENTANA_002:{},PUERTA_XREF:{xref:true}}};
 let totals=bim.liveTotals(bim.inventory(state,1000));assert.equal(totals.roomAreaM2,20);assert.equal(totals.wallLengthM,5);assert.equal(totals.doors,1);assert.equal(totals.windows,1);assert.equal(totals.openingsMeasured,1);
 entities[0].b.x=6;entities[1].params.width=1.2;let rows=bim.inventory(state,1000);totals=bim.liveTotals(rows);assert.equal(totals.roomAreaM2,30);assert.equal(rows.find(x=>x.class==='Door').widthM,1.2);
 entities.pop();assert.equal(bim.liveTotals(bim.inventory(state,1000)).wallsMeasured,0);
});
