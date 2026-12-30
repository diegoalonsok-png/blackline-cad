'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('../cad-dxf-parser.js');const Sheets=require('../cad-sheets.js');
const source=()=>CAD2DDxfParser.parse(fs.readFileSync(path.resolve(__dirname,'../viewer/example.dxf'),'utf8'),{explodeInserts:true});
test('cream paper note wraps and escapes text, stays inside paper and away from the title block',async()=>{
 const N=await import('../viewer/notes.mjs'),V=await import('../viewer/geometry.mjs'),d=source(),before=JSON.stringify(d),S=V.makeSheet(d,{unitCode:6,paper:'A3',scale:50},Sheets);
 const text='Revisar nivelación <obra>&.\n'+('MMMM y ancho '.repeat(15)),note={id:3,text,x:S.block.x+10,y:S.block.y+10},q=N.noteLayout(note,S);assert.ok(q&&q.lines.length>4);assert.ok(q.x>=S.room.x&&q.y>=S.room.y&&q.x+q.w<=S.room.x+S.room.w+.001&&q.y+q.h<=S.room.y+S.room.h+.001);assert.ok(q.x+q.w<=S.block.x||q.y+q.h<=S.block.y);
 const art=N.notesSVG([note],S);assert.match(art,/fill="#fff2ce"/);assert.match(art,/&lt;obra&gt;&amp;/);assert.doesNotMatch(art,/<obra>/);assert.equal((art.match(/<tspan/g)||[]).length,q.lines.length);assert.ok(N.noteText('x'.repeat(400)).length===300);
 const a=V.makeSheet(d,{unitCode:6,paper:'A3',scale:50,notes:[note]},Sheets);assert.equal(a.k,S.k);assert.deepEqual(a.T({x:0,y:0}),S.T({x:0,y:0}));assert.equal(JSON.stringify(d),before);assert.match(a.svg,/data-paper-note="3"/);
 const B=V.makeSheet(d,{unitCode:6,paper:'A4',scale:100,portrait:true,notes:[note]},Sheets);const n=N.noteLayout(note,B);assert.ok(n&&n.w===q.w&&n.x+n.w<=B.room.x+B.room.w+.001);assert.equal(JSON.stringify(d),before);
});
test('gray and custom margins change presentation and physical fit, never source scale',async()=>{
 const V=await import('../viewer/geometry.mjs'),d=source(),before=JSON.stringify(d),s=V.makeSheet(d,{unitCode:6,paper:'A3',scale:50,gray:true,margin:15},Sheets);assert.ok(s.fit);assert.equal(s.k,20);assert.deepEqual([s.w,s.h],[420,297]);assert.equal(s.room.x,19);assert.equal(s.room.y,19);
 const model=s.svg.split('data-viewer-model="true"')[1].split('data-viewer-overlays="true"')[0],colors=[...model.matchAll(/(?:fill|stroke)="(#[0-9a-f]{6})"/gi)].map(m=>m[1]);assert.ok(colors.length);for(const c of colors)assert.ok(c.slice(1,3)===c.slice(3,5)&&c.slice(3,5)===c.slice(5,7));assert.equal(JSON.stringify(d),before);
});

test('physical fit suggestion uses actual large drawing extents, partial warning space and explicit scale',async()=>{
 const V=await import('../viewer/geometry.mjs'),P=await import('../viewer/presentation.mjs');
 for(const width of [67,1400]){const d={entities:[{type:'line',id:'1',layer:'A',a:{x:0,y:0},b:{x:width,y:28},color:'#e12121'}],layers:[{id:'A',color:'#e12121'}]},before=JSON.stringify(d),opt={unitCode:6,paper:'A3',scale:50,portrait:false,partial:true,es:false,margin:15},s=V.makeSheet(d,opt,Sheets);assert.equal(s.reason,'overflow');assert.equal(s.fit,false);assert.equal(V.fitSuggestion(s.drawing,{...opt,unitCode:0},Sheets),null);const q=V.fitSuggestion(s.drawing,opt,Sheets);assert.ok(q&&q.scale>50);if(width===1400)assert.ok(q.scale>1000);const fitted=V.makeSheet(d,{...opt,...q,presentation:P.fromSet(0)},Sheets);assert.ok(fitted.fit);assert.equal(fitted.k,1000/q.scale);assert.match(fitted.svg,/RECOVERED GEOMETRY · SOURCE INCOMPLETE/);assert.match(fitted.svg,/stroke="#86a9d4"/);assert.equal(JSON.stringify(d),before);assert.equal(opt.scale,50);}
});
