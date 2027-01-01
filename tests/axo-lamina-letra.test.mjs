import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync} from 'node:fs';
import {foldTables} from '../axo/acomodar.mjs';import {sheetDXF} from '../axo/lamina-dxf.mjs';
globalThis.window=globalThis.window||globalThis;const src=readFileSync(new URL('../cad-sheets.js',import.meta.url),'utf8');
test('la planilla se pliega en columnas sin pisar cuadros',()=>{
 for(const S of [[[12,90],[8,70],[3,120],[5,80],[20,60]],[[30,110],[4,40]],[[6,200],[6,200],[6,200]]]){
  const T=S.map(([n,w])=>[Array.from({length:n},()=>['a','b']),[w*.6,w*.4]]),D=foldTables({tables:T}),B=D.at.map((a,i)=>[a.x,a.y,a.x+S[i][1],a.y+4.6*S[i][0]+1]);
  for(const b of B)assert.ok(b[0]>=0&&b[1]>=0&&b[2]<=D.w+.01&&b[3]<=D.h+.01);
  for(let i=0;i<B.length;i++)for(let j=0;j<i;j++)assert.ok(B[i][0]>=B[j][2]||B[j][0]>=B[i][2]||B[i][1]>=B[j][3]||B[j][1]>=B[i][3],'se pisan');
  assert.ok(D.w<=430);
 }
});
test('letras artísticas: archivo, licencia y estilo aparte para los títulos en el DXF',()=>{
 const ids=[...src.matchAll(/id:'([a-z-]+)',art:true/g)].map(m=>m[1]);assert.ok(ids.length>=10);
 for(const u of [...src.matchAll(/FB\+'(sheets\/[^']+)'/g)].map(m=>m[1]))assert.ok(existsSync(new URL('../assets/fonts/'+u,import.meta.url)),u);
 for(const id of ids)if(id!=='architects-daughter')assert.ok(existsSync(new URL('../assets/fonts/sheets/'+id+'-LICENSE.txt',import.meta.url)),id);
 const svg=(a,b)=>`<svg viewBox="0 0 420 297" data-bltype-dxf="${a}|${b}" data-bltype=""><text data-viewport-caption="" x="10" y="20" font-size="5">Planta<tspan> 1:50</tspan></text><text x="10" y="40" font-size="2">Nota</text></svg>`;
 const d=sheetDXF(svg('arial.ttf','Cinzel-Regular.ttf')).dxf;assert.match(d,/TITULOS[\s\S]*Cinzel-Regular\.ttf/);assert.equal((d.match(/\r\n\s*7\r\nTITULOS/g)||[]).length,1);assert.ok((d.match(/\r\n\s*7\r\nARIAL/g)||[]).length>=2);
 assert.doesNotMatch(sheetDXF(svg('arial.ttf','arial.ttf')).dxf,/\r\n\s*7\r\nTITULOS/);
});
