'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),B=require('../cad-bim.js');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const size=new Function(src.slice(src.indexOf('function cad3dRenderImageSize('),src.indexOf('function cad3dRenderPreview('))+';return cad3dRenderImageSize')();
test('image render preserves dimensions within limit and bounds large inputs',()=>{
 assert.deepEqual(size(1600,1000),{width:1600,height:1000,scaled:false});
 for(const [w,h] of [[8000,6000],[1,100000],[4096,4096]]){const r=size(w,h);assert.ok(r.width*r.height<=4000000);assert.ok(Math.max(r.width,r.height)<=4096);assert.ok(r.scaled);}
 for(const [w,h] of [[0,1],[Infinity,2],[1.5,2]])assert.throws(()=>size(w,h));
});
test('active Render dialog uses the bundled RGB worker and external local image',()=>{
 const s=src.slice(src.indexOf('function cad3dRenderPreview('),src.indexOf('/* Vista de planta limpia:'));
 assert.match(s,/cad3d-rgb-finish-worker\.js\?v=2/);assert.match(s,/data-rp-file/);assert.match(s,/URL\.createObjectURL\(file\)/);assert.match(s,/ticket!==serial/);assert.match(s,/worker\.terminate\(\)/);assert.match(s,/data-rp-compare/);
 assert.doesNotMatch(s,/fetch\(|\/croquis\/render/);
});
test('BIM audits unmeasured beams and retains valid measured beams',()=>{
 const tag={class:'Beam',level:'PB',material:'Concrete',heightM:.45};
 const state={entities:[{id:1,type:'rect',a:{x:0,y:0},b:{x:4,y:.25},bim:tag},{id:2,type:'rect',a:{x:0,y:0},b:{x:4,y:.25},bim:{...tag,heightM:null}},{id:3,type:'line',a:{x:0,y:0},b:{x:4,y:0},bim:tag}]};
 const before=JSON.stringify(state),rows=B.inventory(state,1000),report=B.validationReport(rows);
 assert.equal(report.affected,2);assert.equal(report.counts['missing-beam-depth'],1);assert.equal(report.counts['invalid-or-unsupported-footprint'],1);assert.equal(JSON.stringify(state),before);
 assert.equal(B.audit([{...rows[0],heightM:Infinity}])[0].issues[0],'missing-beam-depth');
});
