'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {test}=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function script(){const m=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('const CAD2D_TYPED_ALIASES='));assert.ok(m,'script principal con alias CAD');return m[1]}
const main=script();
const aliasSection=main.match(/const CAD2D_TYPED_ALIASES=\{([\s\S]*?)\n\};/);
assert.ok(aliasSection,'registro de alias');
function typed(alias){const entries=[...aliasSection[1].matchAll(/([A-Z][A-Z0-9_]*):'([A-Z0-9_]+)'/g)];const item=entries.find(m=>m[1]===alias);return item?.[2]||alias}
test('H resuelve HATCH y no PLINE en el buscador y la barra',()=>{
 assert.equal(typed('H'),'HATCH');
 assert.match(main,/H:'hatch',HATCH:'hatch'/);
 assert.match(main,/let cmd=cad2dNormalizeCommand\(value\);if\(aliases\[cmd\]\)/);
});
test('H en el lienzo escribe el alias estándar; Enter inicia HATCH, no PLINE',()=>{
 assert.doesNotMatch(main,/ev\.key\.toUpperCase\(\)==='H'[^\n]*runCommand\(\)/);
 assert.match(html,/window\.addEventListener\('keydown',function\(ev\)/);
 assert.match(html,/command\.value=command\.value\+insert/);
 assert.equal(typed('H'),'HATCH');
 assert.match(main,/if\(t==='hatch'&&state\.selected\.length\)return hatchSelected\(\)/);
 assert.match(main,/if\(t==='hatch'\)return cadHatchAtPoint\(p\)/);
});
test('PL sigue siendo polilínea y L sigue siendo línea',()=>{
 assert.equal(typed('POL'),'PLINE');
 assert.equal(typed('LINEA'),'LINE');
 assert.match(main,/PL:'polyline'/);
 assert.match(main,/L:'line'/);
});
test('no hay alias repetidos con destinos contradictorios en registro',()=>{
 const seen=new Map();
 for(const match of aliasSection[1].matchAll(/([A-Z][A-Z0-9_]*):'([A-Z0-9_]+)'/g)){
  if(seen.has(match[1]))assert.equal(seen.get(match[1]),match[2],match[1]);
  seen.set(match[1],match[2]);
 }
});
test('teclas de función están cableadas sin pasar por órdenes geométricas',()=>{
 for(const key of ['F1','F2','F3','F7','F8','F9','F10','F11'])assert.ok(main.includes("ev.key==='"+key+"'"),key);
});

test('idioma de alias: colisiones intencionales B D LI AR',()=>{
 assert.match(main,/en:\{\s*B:'BLOCK',E:'ERASE',D:'DIMSTYLE',LI:'LIST',AR:'ARRAY'/);
 assert.match(main,/es:\{\s*B:'ERASE',BOR:'ERASE',D:'MOVE',DESPL:'MOVE',LI:'LINE',AR:'ARC'/);
 assert.match(main,/const profile=forceEnglish\?'en':cad2dAliasLanguage/);
 assert.ok(main.includes("forceEnglish=/^\\.?_/.test(typed)"));
});
test('selector de idioma visible y persistente',()=>{
 assert.match(html,/id="cadAliasLanguage"/);
 assert.match(main,/localStorage\.setItem\('cad2d-alias-language'/);
 assert.match(main,/cad2dAliasLanguage=ui==='es'\?'es':'en'/);
});

test('2D catalog advertises the actual English alias, and command prefixes resolve',()=>{
 const vm=require('node:vm');
 const a=main.indexOf('const CAD2D_TYPED_ALIASES='),b=main.indexOf('let cad2dAliasLanguage=',a);
 const c=main.indexOf('function cad2dNormalizeCommand('),d=main.indexOf('// Additional bilingual command synonyms',c);
 const ctx={cad2dAliasLanguage:'en',cadCustomAliases:{}};
 vm.runInNewContext(main.slice(a,b)+main.slice(c,d),ctx);
 for(const [alias,expected] of Object.entries({L:'LINE',PL:'PLINE',POL:'POLYGON',CP:'COPY',CO:'COPY',T:'MTEXT',DT:'TEXT',LT:'LTYPE',REC:'RECTANGLE','._LINE':'LINE','._POL':'POLYGON'})){
  assert.equal(ctx.cad2dNormalizeCommand(alias),expected,alias);
 }
 ctx.cad2dAliasLanguage='es';
 assert.equal(ctx.cad2dNormalizeCommand('._B'),'BLOCK');
 assert.equal(ctx.cad2dNormalizeCommand('B'),'ERASE');
 assert.ok(main.includes("['PLINE','PL',"));
 assert.ok(main.includes("['MTEXT','MT / T',"));
});
