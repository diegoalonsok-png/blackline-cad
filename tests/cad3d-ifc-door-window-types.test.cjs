const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8'),a='function cad3dEncodeIFCBim(model,randomBytes,meta){',s=src.indexOf(a),e=src.indexOf('function exportIFC(){',s);
const ctx={BigInt};vm.createContext(ctx);vm.runInContext(src.slice(s,e),ctx);
let seed=7;const random=()=>{const b=new Uint8Array(16);for(let i=0;i<16;i++){seed=(seed*1103515245+12345)>>>0;b[i]=seed>>>24;}return b;};
const door=(id,offset,w)=>({id,kind:'door',styleId:'single-swing',offset,w,h:2.1,sill:0,operation:'hinged',leaves:1,hinge:'left',parts:[]});
test('IFC: equal doors share one IfcDoorType, different sizes get their own, all declared in the project',()=>{
 const model={walls:[{id:1,name:'Muro',x:0,y:0,z:0,w:8,d:.2,h:2.8,rot:0,level:{name:'PB',elevation:0},openings:[door(11,-2.5,.9),door(12,0,.9),door(13,2.5,.8),
  {id:14,kind:'window',styleId:'fixed',offset:3.4,w:.6,h:1,sill:1,leaves:1,parts:[]}]}],slabs:[],others:[]};
 const {content,report}=ctx.cad3dEncodeIFCBim(model,random,{date:'2026-12-17T00:00:00'});
 assert.equal(report.doorTypes,2);assert.equal(report.windowTypes,1);
 assert.equal((content.match(/=IFCDOORTYPE\(/g)||[]).length,2);assert.equal((content.match(/=IFCWINDOWTYPE\(/g)||[]).length,1);
 const rels=[...content.matchAll(/=IFCRELDEFINESBYTYPE\([^(]*\(([^)]*)\)/g)].map(m=>m[1].split(',').length).sort();
 assert.deepEqual(rels,[1,1,1,2]); // el cuarto es la familia del muro
 assert.match(content,/IFCDOORTYPE\('[^']+',\$,'Puerta 900 x 2100 \\X2\\00B7\\X0\\ single-swing',\$,\$,\$,\$,\$,\$,\.DOOR\.,\.SINGLE_SWING_LEFT\.,\.F\.,\$\)/);
 assert.match(content,/=IFCRELDECLARES\(/);
});
