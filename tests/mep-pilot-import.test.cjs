// Run: node tests/mep-pilot-import.test.cjs
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const root=join(__dirname,'..');
const env={performance};
vm.runInNewContext(readFileSync(join(root,'cad-dxf-parser.js'),'utf8'),env);
const d=env.CAD2DDxfParser.parse(readFileSync(join(root,'examples/mep/pilot-residential-80m2.dxf'),'utf8'));
assert.equal(d.unitCode,6);
assert.equal(d.entities.length,159);
assert.equal(d.warnings.length,0);
const layers=new Set(d.layers.map(x=>x.id));
assert.equal(layers.size,18);
const required=['A-WALL','A-DOOR','A-WINDOW','A-FIXTURE','A-ROOM','P-COLD','P-HOT','P-SAN','P-VENT','P-RAIN','E-LIGHT','E-POWER','E-BOARD','M-HVAC','P-GAS','F-FIRE','M-NOTES'];
for(const l of required){assert.ok(layers.has(l));assert.ok(d.entities.some(e=>e.layer===l),l);}
const walls=d.entities.filter(e=>e.layer==='A-WALL').flatMap(e=>[e.a,e.b]);
assert.equal(Math.min(...walls.map(p=>p.x)),0);
assert.equal(Math.max(...walls.map(p=>p.x)),10);
assert.equal(Math.min(...walls.map(p=>p.y)),0);
assert.equal(Math.max(...walls.map(p=>p.y)),8);
console.log('PASS: production DXF parser preserves metric MEP pilot, 159 entities and 17 populated layers');
