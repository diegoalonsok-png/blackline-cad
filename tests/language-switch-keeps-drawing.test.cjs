'use strict';
// Cambiar EN/ES recarga la página: el dibujo debe guardarse antes y recuperarse después.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
test('el cambio de idioma guarda la copia local antes de recargar',()=>{
 const start=html.indexOf("cad2dLanguageSelect.addEventListener('change'");
 assert.ok(start>0);
 const handler=html.slice(start,html.indexOf('\n });',start));
 const save=handler.indexOf('await persistLocalBackup()'),reload=handler.indexOf('location.reload()');
 assert.ok(save>0,'persistLocalBackup se espera en el handler');
 assert.ok(reload>save,'la recarga ocurre después de guardar');
 assert.ok(!/setTimeout\(\(\)=>location\.reload\(\)/.test(handler),'sin recarga diferida que cancele el guardado');
 assert.match(handler,/sessionStorage\.setItem\(cadSplitRestoreKey\(\),'1'\)/);
 assert.match(handler,/if\(!await persistLocalBackup\(\)\)throw Error/,'failed backup must stop reload');
});
test('al iniciar tras el cambio de idioma se restaura el dibujo sin confirmación',()=>{
 const init=html.slice(html.indexOf('async function initializeLocalBackup'),html.indexOf('async function restoreLocalBackup'));
 assert.match(init,/sessionStorage\.getItem\(cadSplitRestoreKey\(\)\)/);
 assert.match(init,/sessionStorage\.removeItem\(cadSplitRestoreKey\(\)\)/);
 assert.match(html,/function cadSplitRestoreKey\(\)\{return 'cad2d-lang-restore'\+\(cadSplitPaneKey\(\)\?':\'\+cadSplitPaneKey\(\):''\)\}/);
 assert.match(init,/restoreLocalBackup\(true\)/);
 assert.match(html,/if\(silent!==true&&!window\.confirm\(/);
 assert.match(html,/\$\('restoreLocalBackup'\)\.onclick=restoreLocalBackup;/,'el botón manual sigue pidiendo confirmación');
});

test('language reload fails closed and preserves the live drawing if backup fails',async()=>{
 const start=html.indexOf("cad2dLanguageSelect.addEventListener('change'");
 const handler=html.slice(start,html.indexOf('\n });',start)+4);
 let callback,reloads=0,saved=0,flag=null,notice='';
 const select={value:'pt',disabled:false,addEventListener:(event,fn)=>{callback=fn}};
 const storage={getItem:()=>null,setItem(){},removeItem(){}};
 const session={setItem:(key,value)=>{flag=[key,value]}};
 let succeeds=false;
 new Function('cad2dLanguageSelect','state','cadBlockEdit','backupTimer','persistLocalBackup','sessionStorage','cadSplitRestoreKey','localStorage','window','location','toast','let cad2dAliasLanguage="en";'+handler)(
  select,{entities:[{id:1}]},null,null,async()=>{saved++;return succeeds},session,()=> 'cad2d-lang-restore:fixture-a',storage,{BlacklineUILanguage:{setLanguage(){}}},{reload(){reloads++}},s=>{notice=s});
 callback();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(saved,1);assert.equal(reloads,0);assert.equal(flag,null);assert.equal(select.disabled,false);assert.match(notice,/cancelled/);
 succeeds=true;select.value='pt';callback();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(saved,2);assert.equal(reloads,1);assert.deepEqual(flag,['cad2d-lang-restore:fixture-a','1']);
});
