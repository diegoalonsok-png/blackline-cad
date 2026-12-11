const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const M=require('../cad-comandos-extra.js');
const near=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t,`${a} ≠ ${b}`);
test('rectangle area, perimeter and centroid',()=>{
 const p=M.entityProps({type:'rect',a:{x:1,y:1},b:{x:5,y:4}});
 near(p.area,12);near(p.perimeter,14);near(p.centroid.x,3);near(p.centroid.y,2.5);
});
test('closed polyline direction does not change area',()=>{
 const ccw=M.entityProps({type:'polyline',closed:true,pts:[{x:0,y:0},{x:4,y:0},{x:4,y:5},{x:0,y:5}]});
 const cw=M.entityProps({type:'polyline',closed:true,pts:[{x:0,y:0},{x:0,y:5},{x:4,y:5},{x:4,y:0}]});
 near(ccw.area,20);near(cw.area,20);near(ccw.perimeter,18);
});
test('polyline closed by repeating its first vertex',()=>{
 const p=M.entityProps({type:'polyline',pts:[{x:0,y:0},{x:2,y:0},{x:2,y:2},{x:0,y:2},{x:0,y:0}]});
 near(p.area,4);near(p.perimeter,8);
});
test('open polyline is rejected',()=>assert.equal(M.entityProps({type:'polyline',pts:[{x:0,y:0},{x:2,y:0},{x:2,y:2}]}),null));
test('outward semicircle on a counter-clockwise square adds a half disc',()=>{
 // Lado inferior 0→2 con bulge 1: semicírculo hacia abajo, fuera del cuadrado.
 const p=M.entityProps({type:'polyline',closed:true,pts:[{x:0,y:0},{x:2,y:0},{x:2,y:2},{x:0,y:2}],bulges:[1,0,0,0]});
 near(p.area,4+Math.PI/2,1e-9);near(p.perimeter,6+Math.PI,1e-9);
 // Centroide: cuadrado (1,1) área 4 y semicírculo (1,-4/(3π)) área π/2.
 const cy=(4*1+Math.PI/2*(-4/(3*Math.PI)))/(4+Math.PI/2);
 near(p.centroid.x,1,1e-9);near(p.centroid.y,cy,1e-9);
});
test('same outward arc keeps area when the outline is drawn clockwise',()=>{
 // Recorrido horario 2→0 en el lado inferior: el arco hacia abajo queda a la izquierda → bulge −1.
 const p=M.entityProps({type:'polyline',closed:true,pts:[{x:0,y:2},{x:2,y:2},{x:2,y:0},{x:0,y:0}],bulges:[0,0,-1,0]});
 near(p.area,4+Math.PI/2,1e-9);
});
test('inward arc removes a half disc',()=>{
 const p=M.entityProps({type:'polyline',closed:true,pts:[{x:0,y:0},{x:2,y:0},{x:2,y:2},{x:0,y:2}],bulges:[-1,0,0,0]});
 near(p.area,4-Math.PI/2,1e-9);
});
test('full circle from two semicircle bulges',()=>{
 const p=M.entityProps({type:'polyline',closed:true,pts:[{x:-1,y:0},{x:1,y:0}],bulges:[1,1]});
 // Con dos vértices no es contorno válido (mínimo 3): se rechaza.
 assert.equal(p,null);
 const q=M.entityProps({type:'polyline',closed:true,pts:[{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}],bulges:Array(4).fill(Math.tan(Math.PI/8))});
 near(q.area,Math.PI,1e-9);near(q.perimeter,2*Math.PI,1e-9);near(q.centroid.x,0,1e-9);near(q.centroid.y,0,1e-9);
});
test('circle and ellipse',()=>{
 const c=M.entityProps({type:'circle',c:{x:2,y:3},r:2});near(c.area,4*Math.PI);near(c.perimeter,4*Math.PI);
 const e=M.entityProps({type:'ellipse',c:{x:0,y:0},rx:3,ry:3});near(e.perimeter,6*Math.PI,1e-9);
});
test('text case modes',()=>{
 assert.equal(M.changeCase('baño principal','upper'),'BAÑO PRINCIPAL');
 assert.equal(M.changeCase('ESTAR COMEDOR','title'),'Estar Comedor');
 assert.equal(M.changeCase('ESTAR. COCINA','sentence'),'Estar. Cocina');
 assert.equal(M.changeCase('AbC','toggle'),'aBc');
 assert.equal(M.caseMode('min'),'lower');assert.equal(M.caseMode('x'),null);
});
test('readable rotation keeps text upright',()=>{
 assert.equal(M.readableRotation(180),0);assert.equal(M.readableRotation(270),90);
 assert.equal(M.readableRotation(-90),90);assert.equal(M.readableRotation(135),-45);assert.equal(M.readableRotation(45),45);
});
test('numbering follows reading order',()=>{
 const items=[{id:1,p:{x:5,y:0},h:.2,text:'a'},{id:2,p:{x:0,y:10},h:.2,text:'b'},{id:3,p:{x:0,y:0},h:.2,text:'c'},{id:4,p:{x:5,y:10.05},h:.2,text:'d'}];
 assert.deepEqual(M.numberTexts(items,{start:101}).map(r=>[r.id,r.text]),[[2,'101'],[4,'102'],[3,'103'],[1,'104']]);
 assert.deepEqual(M.numberTexts(items,{start:1,mode:'prefix',how:'x'}).map(r=>r.id),[2,3,4,1]);
 assert.equal(M.numberTexts([{id:1,p:{x:0,y:0},text:'Local'}],{start:1,mode:'suffix',prefix:'L'})[0].text,'Local L1');
});
test('block count and text merge',()=>{
 assert.deepEqual(M.countBlocks([{type:'blockRef',blockName:'WC'},{type:'blockRef',blockName:'P80'},{type:'blockRef',blockName:'WC'},{type:'line'}]),[['WC',2],['P80',1]]);
 const m=M.mergeTexts([{type:'text',id:1,p:{x:1,y:0},h:.2,text:'segunda'},{type:'text',id:2,p:{x:0,y:1},h:.2,text:'primera'}]);
 assert.equal(m.text,'primera\nsegunda');assert.deepEqual(m.p,{x:0,y:1});
 assert.equal(M.mergeTexts([{type:'text',p:{x:0,y:0},text:'sola'}]),null);
});
test('editor wires the commands and loads the module after the core',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const a=html.indexOf('cad-comandos-plus.js'),b=html.indexOf('cad-comandos-extra.js');
 assert.ok(a>0&&b>a,'extra commands load after cad-comandos-plus.js');
 for(const k of ['CONTARBLOQUES','NUMERAR','PROPMASA','TEXTOAMTEXTO'])assert.ok(html.includes(`'${k}'`),k+' listed in command help');
});
test('CAD3D (~1 MB) is not parsed before the 2D editor opens',()=>{
 const html=fs.readFileSync('index.html','utf8');
 for(const f of ['cad3d-lab.js','cad3d-solid-ops.js','cad3d-entourage.js','cad3d-croquis-studio.js'])
  assert.doesNotMatch(html,new RegExp('<script[^>]*src="'+f.replace('.','\\.')),f+' must load on demand, not as a startup <script src>');
 assert.match(html,/window\.BlacklineCAD3DLoad=load/);
 const link=html.match(/<a\b[^>]*id="cad3dOpen"[\s\S]*?<\/a>/)?.[0];
 assert.ok(link,'3D launcher is a native link');
 assert.match(link,/href="\/\?mode=3d"/);
 assert.match(link,/target="_blank"/);
 const handler=link.match(/onclick="([^"]+)"/)?.[1];
 assert.ok(handler,'3D launcher click handler present');
 assert.match(handler,/\(function w\(n\)\{if\(window\.BlacklineCAD3D\)/,'3D launcher keeps waiting for module');
 const pending=[];let prevented=0,loaded=0,opened=0;
 const win={};const activate=new Function('event','window','setTimeout','alert',handler);
 const event={preventDefault(){prevented++}};
 activate({...event,metaKey:true},win,fn=>pending.push(fn),()=>{throw Error('unexpected alert')});
 assert.equal(prevented,0,'modified click retains browser link behavior');
 assert.equal(pending.length,0);
 activate(event,win,fn=>pending.push(fn),()=>{throw Error('unexpected alert')});
 assert.equal(prevented,1,'ordinary click stays in editor');
 assert.equal(pending.length,1,'waits when lazy loader not available yet');
 win.BlacklineCAD3DLoad=()=>{loaded++;win.BlacklineCAD3D={open(){opened++}}};
 pending.shift()();assert.equal(loaded,1,'starts lazy loader once available');
 pending.shift()();assert.equal(opened,1,'opens 3D in editor');
 assert.match(html,/#cadContextMenu,#cad3dOpen/,'native link context menu is not intercepted');
});
test('social preview image exists with declared size',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/og:image" content="https:\/\/blackline-cad\.org\/assets\/social\/cad2d3d-editor-1200x630\.jpg"/);
 const b=fs.readFileSync('assets/social/cad2d3d-editor-1200x630.jpg');
 assert.equal(b[0],0xff);assert.equal(b[1],0xd8);assert.ok(b.length<200*1024,'preview under 200 KB');
});
test('extra commands never override commands the editor already has',()=>{
 const src=fs.readFileSync('cad-comandos-extra.js','utf8');
 assert.match(src,/hasOwnProperty\.call\(EXT\.commands,n\)/);
 assert.doesNotMatch(src,/reg\(\['REEMPLAZARBLOQUE'/);
});
test('CAD3D toolbar menus rise above floating palettes while open',()=>{
 const lab=fs.readFileSync('cad3d-lab.js','utf8');
 assert.match(lab,/root\.addEventListener\('toggle',function\(e\)\{[\s\S]{0,200}details\.ioMenu, details\.viewSaveMenu/);
 assert.match(lab,/el\.style\.zIndex='400'/);
});
