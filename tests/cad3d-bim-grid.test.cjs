const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const fn=n=>{const i=src.indexOf('function '+n+'(');return src.slice(i,src.indexOf('\nfunction ',i+10));};
const a='function cad3dEncodeIFCBim(model,randomBytes,meta){',s=src.indexOf(a),e=src.indexOf('function exportIFC(){',s);
const ctx={BigInt};vm.createContext(ctx);vm.runInContext(src.slice(s,e)+fn('cad3dBimGridSanitize')+fn('cad3dBimGridLetter')+fn('cad3dBimGridAxes'),ctx);
let seed=3;const random=()=>{const b=new Uint8Array(16);for(let i=0;i<16;i++){seed=(seed*1103515245+12345)>>>0;b[i]=seed>>>24;}return b;};
test('BIMGRID: axes 1..n and A..n from spans, origin and extension',()=>{
 const ax=JSON.parse(JSON.stringify(ctx.cad3dBimGridAxes({x:[0,4,9],y:[0,6],ox:-4,oy:-3,ext:1.5})));
 assert.deepEqual(ax.map(a=>a.tag),['1','2','3','A','B']);
 assert.deepEqual(ax[1].a,[0,-4.5]);assert.deepEqual(ax[1].b,[0,4.5]);
 assert.deepEqual(ax[4].a,[-5.5,3]);assert.equal(ctx.cad3dBimGridLetter(26),'AA');
 assert.equal(ctx.cad3dBimGridSanitize({x:['a'],y:[]}),null);
});
test('BIMGRID exports one IfcGrid with U and V IfcGridAxis tags',()=>{
 const grid=ctx.cad3dBimGridAxes({x:[0,4],y:[0,5,10],ox:0,oy:0,ext:1});
 const {content,report}=ctx.cad3dEncodeIFCBim({walls:[{id:1,x:2,y:0,z:0,w:4,d:.2,h:2.8,rot:0,level:{name:'PB',elevation:0}}],slabs:[],others:[],grid},random,{date:'2026-12-17T00:00:00'});
 assert.equal(report.gridAxes,5);assert.equal((content.match(/=IFCGRID\(/g)||[]).length,1);
 assert.equal((content.match(/=IFCGRIDAXIS\(/g)||[]).length,5);assert.match(content,/IFCGRIDAXIS\('C',#\d+,\.T\.\)/);
 assert.match(content,/\.RECTANGULAR\.\);/);
});
