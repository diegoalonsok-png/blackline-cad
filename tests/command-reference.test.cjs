'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=require('../assets/cad-command-reference.js');
const root=path.join(__dirname,'..');
const sources=['index.html',...fs.readdirSync(root).filter(f=>/\.js$/.test(f)),...fs.readdirSync(path.join(root,'assets')).filter(f=>/\.js$/.test(f)&&f!=='cad-command-reference.js').map(f=>'assets/'+f)]
 .map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
const names=r=>[r.cmd,...(r.es+','+r.en).split(',').map(x=>x.trim()).filter(Boolean)];
test('documented Ctrl shortcuts are wired in the editor keyboard handler',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const [k,cmd] of [['KeyC','COPYBASE'],['KeyV','PASTEBLOCK'],['Digit8','CAL']])
  assert.match(html,new RegExp("ev\\.code==='"+k+"'[^\\n]*run\\('"+cmd+"'\\)"),k+' → '+cmd);
 assert.match(html,/if\(!\/\^\[0-3\]\$\|\^9\$\/\.test\(k\)\)return;/,'Ctrl+0..3 and Ctrl+9 handler');
 assert.match(html,/key\.toLowerCase\(\)==='j'\)\{\s*ev\.preventDefault\(\);if\(cad2dLastCommand\)/);
});
test('reference is complete, alphabetical and has a description for every command',()=>{
 assert.ok(R.commands.length>=250,'at least 250 commands documented');
 const c=new Intl.Collator('es',{sensitivity:'base'});
 for(let i=1;i<R.commands.length;i++)assert.ok(c.compare(R.commands[i-1].cmd,R.commands[i].cmd)<=0,'alphabetical at '+R.commands[i].cmd);
 const seen=new Set();
 for(const r of R.commands){assert.ok(r.desc.length>10,r.cmd);assert.ok(r.cat,r.cmd);assert.ok(!seen.has(r.cmd),'duplicate '+r.cmd);seen.add(r.cmd)}
});
test('every documented name exists in the editor code (no invented commands)',()=>{
 const missing=[];
 for(const r of R.commands)for(const n of names(r)){
  // Búsqueda de bloques por nombre de objeto: palabras en minúscula en el reconocedor de ArqAssist.
  if(r.cmd==='INODORO'){if(!sources.toLowerCase().includes(n.toLowerCase()))missing.push(r.cmd+' → '+n);continue}
  const esc=n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  // El nombre tiene que figurar como palabra en mayúsculas en el código del editor (clave, cadena o propiedad).
  if(!new RegExp(`(^|[^A-Z0-9_])${esc}($|[^A-Z0-9_])`).test(sources))missing.push(r.cmd+' → '+n);
 }
 assert.deepEqual(missing,[]);
});
test('page renders the reference and no third-party product names',()=>{
 const html=fs.readFileSync(path.join(root,'manual-comandos.html'),'utf8');
 assert.match(html,/<!--CMD-REF:START[\s\S]*<!--CMD-REF:END-->/,'generated block present');
 const {execFileSync}=require('node:child_process');
 const before=html;execFileSync(process.execPath,[path.join(root,'scripts/build-command-reference.cjs')],{cwd:root});
 assert.equal(fs.readFileSync(path.join(root,'manual-comandos.html'),'utf8'),before,'page is up to date with assets/cad-command-reference.js (run scripts/build-command-reference.cjs)');
 assert.match(html,/id="az"/);
 assert.doesNotMatch(html,/AutoCAD|Autodesk/i);
 for(const k of ['LINE','TRIM','NUMERAR','PROPMASA','BIM5D'])assert.ok(html.includes('>'+k+'<'),k+' rendered in static HTML');
});
