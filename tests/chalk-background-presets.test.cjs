const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('chalk presets use existing Background menu and do not change CAD geometry or dimensions',()=>{
 const js=read('blackline-modern.js'),css=read('blackline-modern.css');
 new vm.Script(js);
 const code=js.slice(js.indexOf('/* Optional matte chalk themes'));
 assert.match(code,/swatches\.after\(group\)/);
 for(const id of ['chalk-pastel','chalk-sage','chalk-clay','chalk-pearl','chalk-teal'])assert.ok(code.includes(id));
 assert.match(code,/window\.cadSetPaletteBackground/);
 assert.match(code,/window\.cadResetPaletteBackground/);
 assert.match(code,/reset\.addEventListener\('click',clear,true\)/);
 assert.match(code,/toggle\?\.addEventListener\('click',clear,true\)/);
 const patch=css.slice(css.indexOf('/* Background menu: five chalk palettes.'),css.indexOf('/* Theme-only correction:'));
 const chrome=patch.slice(patch.indexOf('.app.blackline-modern[data-bl-chalk]'));
 assert.ok(chrome.includes('#cad3dLab'));
 assert.ok(chrome.includes('#cadQuickbar'));
 assert.doesNotMatch(chrome,/(?:^|[;{])\s*(?:width|height|min-width|min-height|max-width|max-height|padding|margin|font-size|grid-template-rows|grid-template-columns|display|position)\s*:/m);
});
