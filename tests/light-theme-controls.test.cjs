const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('calculator launcher delegates colors to theme CSS, keeping its size synchronization',()=>{
 const js=read('blackline-modern.js'),start=js.indexOf('function sync(){',js.indexOf('function engineeringLauncher()')),end=js.indexOf('sync();window.addEventListener',start);
 assert.ok(start>=0&&end>start);
 const sync=js.slice(start,end);
 assert.doesNotMatch(sync,/'background-color'|'background-image'|'color'|'box-shadow'/);
 assert.match(sync,/getBoundingClientRect/);
});
test('light and custom palettes cover calculator, layout buttons and plan badge',()=>{
 const css=read('blackline-modern.css'),at=css.indexOf('/* Theme-only correction:'),next=css.indexOf('/*',at+2),patch=css.slice(at,next<0?undefined:next);
 for(const theme of ['.bl-light','[data-lexicon-background]']){
  for(const id of ['#cadEngineeringOpen','#cadSpaceTabs button','#cadPlanBadge'])assert.ok(patch.split('\n').some(s=>s.includes(theme)&&s.includes(id)));
 }
 assert.match(patch,/#cadSpaceTabs button\.active/);
 assert.match(patch,/stroke:currentColor/);
 assert.doesNotMatch(patch,/\b(?:width|height|padding|margin|font-size|grid-template-columns)\s*:/);
});
