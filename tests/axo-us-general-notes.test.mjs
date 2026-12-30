import test from 'node:test';
import assert from 'node:assert/strict';
import {NOTE_TEXT_MM,NOTE_FIELDS,normalizeGeneralNotes,noteLines,layoutGeneralNotes,generalNotesSVG} from '../axo/us-general-notes.mjs';
const room={x:29.4,y:12,w:766.7,h:540.6},title={x:800.1,y:12,w:101.6,h:540.6};
const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
test('optional profile starts off, no invented survey or universal numeric requirement',()=>{
 const q=normalizeGeneralNotes();assert.equal(q.enabled,false);assert.equal(noteLines(q).length,0);assert.equal(generalNotesSVG(layoutGeneralNotes(q,{room})), '');
 assert.deepEqual(Object.values(q.fields),NOTE_FIELDS.map(()=>''));const lines=noteLines({...q,enabled:true});
 assert.equal(lines.filter(x=>x.includes('TBD — verify')).length,8);const prose=lines.join(' ');
 assert.match(prose,/locally adopted/);assert.match(prose,/811/);assert.match(prose,/state-specific notification periods/);
 assert.doesNotMatch(prose,/\bNAVD88\b|\b48\s*hours\b|\b5\s*%|\b6\s*in(?:ches)?\b/i);
 assert.match(prose,/PROJECT-SPECIFIC REVIEW REQUIRED/);
});
test('actual printed 3/32 inch body, notes fit alongside title only when unobstructed',()=>{
 assert.ok(Math.abs(NOTE_TEXT_MM-2.38125)<1e-10);
 const occupied=[{x:room.x,y:room.y,w:450,h:230},title];
 const result=layoutGeneralNotes({enabled:true},{room,occupied});assert.equal(result.reason,'fit');assert.ok(result.box.x>=room.x&&result.box.x+result.box.w<=room.x+room.w);
 assert.equal(occupied.some(o=>intersects(result.box,o)),false);
 const svg=generalNotesSVG(result);assert.match(svg,/data-us-general-notes="true"/);assert.match(svg,/GENERAL NOTES/);
 assert.ok([...svg.matchAll(/font-size="([\d.]+)"/g)].slice(1).every(m=>Math.abs(+m[1]-NOTE_TEXT_MM)<1e-10));
 for(const line of result.lines)assert.ok(Array.from(line).length*NOTE_TEXT_MM*1.15<=result.box.w-result.pad*2+1e-7);
});
test('full page requests separate only rather than reducing font, overlapping, or adding empty page',()=>{
 const a=layoutGeneralNotes({enabled:true},{room,occupied:[room]});assert.equal(a.reason,'no-space');assert.equal(a.separate,'G-001');assert.equal(a.box,null);
 assert.equal(generalNotesSVG(a),'');
 const b=layoutGeneralNotes({enabled:true,placement:'C-101'},{room});assert.equal(b.reason,'separate-requested');assert.equal(b.separate,'C-101');assert.equal(b.box,null);
 const c=layoutGeneralNotes({enabled:true,placement:'C-101'},{room,separate:true});assert.equal(c.reason,'fit');assert.equal(c.separate,'C-101');assert.ok(c.lines.length>12);
 const d=layoutGeneralNotes({enabled:true,notes:''},{room,separate:true});assert.equal(d.reason,'empty');assert.equal(d.box,null);assert.equal(d.separate,null);
 const long=layoutGeneralNotes({enabled:true,notes:'W'.repeat(7000)},{room:{x:0,y:0,w:100,h:50},separate:true});assert.equal(long.reason,'no-space');assert.equal(long.box,null);
});
test('edited project data round-trips without default fact creation and SVG uses escaped text',()=>{
 const raw={enabled:true,placement:'G-001',fields:{survey:'Site survey <A>',datum:'Actual benchmark',ffe:'101.32 ft',codes:'Local adopted editions confirmed'},notes:'Project-specific clause & review <required>.'};
 const q=normalizeGeneralNotes(raw);assert.deepEqual(normalizeGeneralNotes(JSON.parse(JSON.stringify(q))),q);
 const result=layoutGeneralNotes(q,{room,separate:true}),svg=generalNotesSVG(result);assert.match(svg,/Site survey &lt;A&gt;/);assert.match(svg,/clause &amp; review/);assert.doesNotMatch(svg,/<A>|<required>/);
 assert.match(svg,/101\.32 ft/);assert.match(svg,/Actual benchmark/);assert.match(svg,/TBD — verify/);
});
