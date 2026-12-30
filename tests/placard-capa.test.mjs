import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
const DIR=new URL('../assets/arq-tipologias/v1/',import.meta.url);
test('los placares de las plantas de Plans están en la capa PLACARD, con su bloque redibujado (casco, hojas y barral con perchas)',()=>{let n=0;
 for(const f of readdirSync(DIR).filter(f=>f.endsWith('.dxf.gz'))){const t=gunzipSync(readFileSync(new URL(f,DIR))).toString().replace(/\r/g,'');
  const ins=t.split('\n  0\n').filter(r=>r.startsWith('INSERT\n')&&/\n  2\nCAD2D3D_MOB_PLACARD/.test(r));for(const r of ins){assert.equal(r.match(/\n  8\n([^\n]+)/)[1].trim(),'PLACARD',f);n++}
  if(ins.length)assert.match(t,/\n  0\nLAYER\n[\s\S]*?\n  2\nPLACARD\n/,f)}
 assert.ok(n>800,String(n))});
test('el bloque de placard nuevo trae casco con fondo, dos hojas corredizas y perchas sobre el barral',async()=>{const {strokes}=await import('../scripts/placard-capa.mjs');
 const S=strokes(2,.62,false);assert.ok(S.length>25);assert.ok(S.some(p=>p.length===2&&Math.abs(p[0][1]-(.62-.018))<1e-9));const bat=strokes(.9,.62,true);assert.ok(bat.filter(p=>p.length===5).length>=3)});
