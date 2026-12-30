'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const L=import('../viewer/looks.mjs'),P=import('../viewer/presentation.mjs'),E=import('../styles/engine.mjs'),G=import('../viewer/geometry.mjs');
const Sheets=require('../cad-sheets.js');
const pt=(x,y)=>({x,y});
test('Viewer named vector looks match real Styles palette values, not inferred architectural effects',async()=>{
 const {LOOKS,presentationLook}=await L,{STYLES}=await E,{validPalette}=await P;
 assert.equal(LOOKS.length,17);assert.equal(new Set(LOOKS.map(q=>q.id)).size,17);assert.equal(presentationLook('unknown'),null);assert.equal(presentationLook('rooms'),null);assert.equal(presentationLook('warm-light'),null);
 for(const entry of LOOKS){const actual=STYLES.find(s=>s.id===entry.id);assert.ok(actual,entry.id);for(const k of ['en','es','paper','ink','wall','hatch','floor','accentInk','thin','flat'])assert.equal(entry[k],actual[k],entry.id+': '+k);
 const q=presentationLook(entry.id);assert.ok(validPalette(q));assert.equal(q.ink,actual.ink);assert.equal(q.paper,actual.paper);assert.equal(q.hatch,actual.hatch||actual.wall);assert.equal(q.area,actual.floor);assert.equal(q.border,actual.ink);assert.equal(q.lineScale,actual.thin?.82:1);assert.ok(q.solidAlpha<=.45&&q.patternAlpha<=.12);assert.ok(!('room' in q)&&!('shadow' in q));q.ink='#ffffff';assert.equal(presentationLook(entry.id).ink,actual.ink)}
});
test('Viewer look colours preserve actual source paths, coordinates, dimensions, physical paper and source reset',async()=>{
 const {LOOKS,presentationLook}=await L,{makeSheet}=await G;
 const d={unitCode:6,layers:[{id:'L',color:'#ff0000'}],entities:[
 {id:1,type:'line',layer:'L',color:'#ff0000',a:pt(0,3),b:pt(10,3),lineweight:.25},
 {id:2,type:'polyline',layer:'L',color:'#ff0000',closed:true,pts:[pt(0,0),pt(10,0),pt(10,6),pt(0,6)]},
 {id:3,type:'hatch',layer:'L',color:'#112233',hatchStyle:'solid',pts:[pt(2,1),pt(4,1),pt(4,2),pt(2,2)],holes:[]},
 {id:4,type:'text',layer:'L',p:pt(4,2.8),h:.2,text:'Actual source'}]};
 const settings={unitCode:6,paper:'A3',scale:100,overlays:[{id:'m',type:'overall'}],fields:{project:'Exact source',number:'A-01'},es:false};
 const before=JSON.stringify(d),original=makeSheet(d,settings,Sheets);assert.ok(original.fit);assert.equal(original.k,10);
 for(const look of LOOKS){const p=presentationLook(look.id),s=makeSheet(d,{...settings,presentation:p},Sheets);assert.ok(s.fit);assert.equal(s.k,10);assert.deepEqual([s.w,s.h],[original.w,original.h]);assert.deepEqual(s.T(pt(10,3)),original.T(pt(10,3)));assert.deepEqual(s.toModel(s.T(pt(3,4))),original.toModel(original.T(pt(3,4))));assert.match(s.svg,new RegExp('data-entity="1".*?stroke="'+p.ink+'"'));assert.match(s.svg,new RegExp('data-entity="2".*?fill="none"'));assert.match(s.svg,new RegExp('data-entity="3".*?fill="'+p.hatch+'"'));assert.match(s.svg,/10.00 m/);assert.match(s.svg,/Actual source/);if(look.id==='technical')assert.match(s.svg,/stroke-width="0.205"/);if(['blueprint','navy-gold','negative'].includes(look.id)){assert.match(s.svg,new RegExp('<g font-family="[^"]+" fill="'+p.ink+'"><text'));assert.doesNotMatch(s.svg,/<rect x="[\d.-]+" y="[\d.-]+" width="[\d.-]+" height="[\d.-]+" fill="#fff"\/>/)};assert.equal(JSON.stringify(d),before)}
 assert.deepEqual(makeSheet(d,settings,Sheets).svg,original.svg);
});
