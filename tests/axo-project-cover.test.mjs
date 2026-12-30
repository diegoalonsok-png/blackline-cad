import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanProjectCover,projectCoverBlocks,projectCoverLayout} from '../axo/project-cover.mjs';
const room={x:10,y:10,w:370,h:260};
const model={levels:[{name:'Ground floor',covered:74.5},{name:'Upper floor',covered:32}]};
const sheets=[{code:'A-101',title:'Plan & sections'},{code:'A-601',title:'Schedules'}];
test('no inferred code or conditioned areas, no fictitious sheets, source unchanged',()=>{
 const before=JSON.stringify(model);const c=cleanProjectCover({});assert.equal(c.on,false);assert.equal(c.areas.total,null);assert.equal(c.codes.wind,'');assert.equal(cleanProjectCover({areas:{garage:' ',total:false}}).areas.garage,null);assert.equal(cleanProjectCover({areas:{garage:' ',total:false}}).areas.total,null);
 const b=projectCoverBlocks(c,model,sheets,[]),txt=b.flatMap(q=>q.lines).join('\n');
 assert.match(txt,/Conditioned \/ unconditioned floor areas: TBD/);assert.match(txt,/801.9 ft²/);assert.match(txt,/Occupancy classification: TBD/);assert.match(txt,/A-101   Plan & sections/);
 assert.doesNotMatch(txt,/R-3|Zone X|M-001|S-001|E-001/);assert.equal(JSON.stringify(model),before);
});
test('optional explicit declarations only; zero is not missing; unsafe map rejected',()=>{
 const raw={on:true,sheetCode:'A-001',project:{name:'Project <demo>'},codes:{seismic:'Entered by engineer',flood:'TBD',wind:'Entered by engineer'},areas:{floors:[{label:'L1',conditioned:600,unconditioned:0}],garage:150,total:750},vicinity:{map:'javascript:alert(1)'},scope:'Test & review'};
 const c=cleanProjectCover(raw);assert.equal(c.vicinity.map,'');assert.equal(c.areas.floors[0].unconditioned,0);
 const b=projectCoverBlocks(c,model,sheets,['N = North']);assert.ok(b.flatMap(q=>q.lines).includes('N = North'));
 const a=projectCoverLayout(c,model,sheets,['N = North'],room).map(q=>q.art).join('');assert.match(a,/data-cover-heading="true"[^>]*><text[^>]*font-size="4.7625"[^>]*>Project &lt;demo&gt;<\/text>/);assert.match(a,/data-cover-map-placeholder="true"/);assert.doesNotMatch(a,/data-cover-user-map/);assert.match(a,/Test &amp; review/);assert.match(a,/Unconditioned: 0 ft²/);assert.doesNotMatch(a,/javascript:/);assert.match(a,/font-size="4.7625"/);assert.match(a,/font-size="3.175"/);assert.match(a,/font-size="2.38125"/);
});
test('pagination preserves fonts and no overlap including long scope, index or map',()=>{
 const c={on:true,project:{name:'X'.repeat(450)},scope:'Verified scope words '.repeat(180),vicinity:{note:'Exact map supplied',map:'data:image/png;base64,aGVsbG8='},symbols:'Custom legend '.repeat(100)};
 const items=Array.from({length:20},(_,i)=>({code:'A-'+(101+i),title:'Verified actual page '+i}));
 const pages=projectCoverLayout(c,model,items,[],{x:3,y:4,w:200,h:140});
 assert.ok(pages.length>1);
 for(const p of pages)for(const [i,r] of p.positions.entries()){assert.ok(r.x>=3&&r.y>=4&&r.x+r.w<=203&&r.y+r.h<=144);for(const q of p.positions.slice(0,i))assert.ok(r.x+r.w<=q.x||q.x+q.w<=r.x||r.y+r.h<=q.y||q.y+q.h<=r.y)}
 const svg=pages.map(q=>q.art).join('');assert.equal((svg.match(/data-cover-user-map/g)||[]).length,1);assert.doesNotMatch(svg,/data-cover-map-placeholder/);assert.match(svg,/A-120/);assert.throws(()=>projectCoverLayout(c,model,items,[],{x:0,y:0,w:90,h:80}),/larger printable room/);
});
