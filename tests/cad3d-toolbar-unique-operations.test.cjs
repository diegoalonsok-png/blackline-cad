'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('cad3d-lab.js','utf8');
const a=s.indexOf('function cad3dToolbarCommandKey('),b=s.indexOf('function cad3dIndependentSelector(',a);
const ctx={};vm.createContext(ctx);vm.runInContext(s.slice(a,b),ctx);
test('same operations appear once across ribbon groups; distinct commands remain',()=>{
 const groups=ctx.cad3dUniqueToolbarRows([['A',[['3DMOVE'],['PRESSPULL'],['MOVE'],['IFCOUT']]],['B',[['3DMOVE'],['EXTRUDEFACE'],['OFFSETFACE'],['IFCOUT'],['3DROTATE']]]]);
 assert.equal(JSON.stringify(groups),JSON.stringify([['A',[['3DMOVE'],['PRESSPULL'],['MOVE'],['IFCOUT']]],['B',[['3DROTATE']]]]));
 assert.notEqual(ctx.cad3dToolbarCommandKey('EXTRUDE'),ctx.cad3dToolbarCommandKey('EXTRUDEFACE'));
 assert.notEqual(ctx.cad3dToolbarCommandKey('SECTIONCUT'),ctx.cad3dToolbarCommandKey('SECTIONDISPLAY'));
});
test('primary toolbar owns operation; hiding it releases it to the next bar, and the ribbon always shows its whole group',()=>{
 function button(dataset){const c=new Set();return {dataset,hiddenOwner:false,closest(){return this.hiddenOwner?{}:null;},classList:{toggle(k,on){on?c.add(k):c.delete(k)},contains:k=>c.has(k)}}}
 const primary=button({solidCommand:'extrudeface'}),extra=button({independentCommand:'PRESSPULL'}),alias=button({independentCommand:'OFFSETFACE'}),ribbon=button({ribbonCommand:'EXTRUDEFACE'}),newTool=button({independentCommand:'MEASUREANGLE'});
 const host={querySelectorAll(sel){if(sel.includes('data-solid-command'))return [primary];if(sel.includes('data-independent-command'))return [extra,alias,newTool];if(sel.includes('data-ribbon-command'))return [ribbon];return [];}};
 const hidden=b=>b.classList.contains('cad3dDuplicateTool');
 ctx.cad3dSyncUniqueToolbarTools(host);assert.deepEqual([primary,extra,alias,ribbon,newTool].map(hidden),[false,true,true,false,false]);
 primary.hiddenOwner=true;ctx.cad3dSyncUniqueToolbarTools(host);assert.deepEqual([extra,alias,ribbon,newTool].map(hidden),[false,true,false,false]);
 extra.hiddenOwner=true;alias.hiddenOwner=true;ctx.cad3dSyncUniqueToolbarTools(host);assert.equal(hidden(ribbon),false);
 primary.hiddenOwner=false;ctx.cad3dSyncUniqueToolbarTools(host);assert.equal(hidden(ribbon),false);
});
