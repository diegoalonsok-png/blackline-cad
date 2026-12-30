import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
const R=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,R),'utf8');
test('el sector Placard + Vestidor tiene sus placares, vestidores y dormitorios en DXF, DWG y SVG, cada placard como bloque en la capa PLACARD',()=>{
 const I=JSON.parse(read('assets/ambientes/v1/index.json')).items.filter(x=>x.cat==='closet');assert.ok(I.length>=14,String(I.length));
 for(const x of I){for(const e of ['dxf','dwg','svg'])assert.ok(existsSync(new URL('assets/ambientes/v1/'+x.id+'.'+e,R)),x.id+'.'+e);
  const t=read('assets/ambientes/v1/'+x.id+'.dxf').replace(/\r/g,'');assert.match(t,/\n  2\nPLACARD\n/,x.id);
  const ins=t.split('\n  0\n').filter(r=>r.startsWith('INSERT\n')&&/\n  2\nPlacard /.test(r));assert.ok(ins.length>=1,x.id);for(const r of ins)assert.equal(r.match(/\n  8\n([^\n]+)/)[1].trim(),'PLACARD',x.id)}
 const S=JSON.parse(read('mind/stock.json'));assert.ok(S.filter(x=>x.cat==='closet').length>=14)});
test('Placard + Vestidor está en la paleta del CAD, en ArqAssist y en Plans',()=>{
 assert.match(read('assets/ambientes/franja.js'),/\['closet','Closets & walk-ins','Placard \+ Vestidor'/);
 assert.match(read('cad-ambientes.js'),/'closet','PLACARES'/);
 const b=read('cad-block-browser.js');assert.match(b,/\['Placard \+ Vestidor','Closets & walk-ins'\]/);assert.match(b,/vestidores\?\|roperos\?\|closets\?[^\n]*return 'closet'/);
 assert.match(read('plans/index.html'),/closet:\['Placard \+ Vestidor','Closets & walk-ins'\]/)});
