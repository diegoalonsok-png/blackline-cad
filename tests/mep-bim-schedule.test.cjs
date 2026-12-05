// Run: node tests/mep-bim-schedule.test.cjs
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const root=join(__dirname,'..');
const bim=require(join(root,'cad-bim.js'));
const env={performance};
vm.runInNewContext(readFileSync(join(root,'cad-dxf-parser.js'),'utf8'),env);
const parsed=env.CAD2DDxfParser.parse(readFileSync(join(root,'examples/mep/pilot-residential-80m2.dxf'),'utf8'));
const rows=bim.mepSchedule(parsed,1000);
assert.equal(rows.length,11);
assert.equal(rows.reduce((s,r)=>s+r.entityCount,0),84);
const by=Object.fromEntries(rows.map(r=>[r.layer,r]));
for(const [layer,length] of Object.entries({'P-COLD':6.35,'P-HOT':4.85,'P-SAN':8.65,'P-VENT':.95,'P-RAIN':8.25,'P-GAS':1.9,'E-POWER':20})){
 assert.ok(Math.abs(by[layer].planLengthM-length)<1e-9,layer);
}
for(const layer of ['E-LIGHT','E-BOARD','M-HVAC','F-FIRE'])assert.equal(by[layer].planLengthM,null);
const sample={layers:[{id:'a',name:'P-COLD'}],entities:[
 {id:1,layer:'a',type:'line',a:{x:0,y:0},b:{x:3000,y:4000},bim:{level:'PB'}},
 {id:2,layer:'a',type:'line',a:{x:0,y:0},b:{x:0,y:0},bim:{level:'PB'}},
 {id:3,layer:'a',type:'line',a:{x:0,y:0,z:3},b:{x:1,y:1},bim:{level:'PB'}},
 {id:4,layer:'a',type:'line',a:{x:0,y:0},b:{x:10,y:0},xref:true},
 {id:5,layer:'a',type:'line',a:{x:0,y:0},b:{x:10,y:0},cadHidden:true},
 {id:6,layer:'OTHER',type:'line',a:{x:0,y:0},b:{x:10,y:0}}
]};
const before=JSON.stringify(sample);
const a=bim.mepSchedule(sample,1);
assert.equal(a.length,1);assert.equal(a[0].planLengthM,5);
assert.equal(a[0].unmeasured,2);assert.equal(a[0].entityCount,3);
assert.equal(JSON.stringify(sample),before);
assert.throws(()=>bim.mepSchedule(sample,0));
assert.equal(bim.liveSchedule(a,'mep','PB').data.length,1);
assert.equal(bim.liveSchedule(a,'mep','PA').data.length,0);
assert.match(bim.quantityWorkbook([],rows),/ss:Name="MEP schematic"/);
assert.match(bim.scheduleCSV(rows,['layer','planLengthM']),/P-COLD/);
console.log('PASS: MEP pilot, units, unsupported geometry, layer IDs, filtering, read-only behavior, workbook and CSV');
