/* Exporta las primitivas de un DXF (bloques explotados, con su capa) para dibujar la miniatura. node scripts/dxf-prims.mjs archivo.dxf[.gz] > prims.json */
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createRequire} from 'node:module';
globalThis.window=globalThis;createRequire(import.meta.url)('../cad-dxf-parser.js');
const f=process.argv[2],t=f.endsWith('.gz')?gunzipSync(readFileSync(f)).toString():readFileSync(f,'utf8');
const P=p=>[+p.x.toFixed(4),+p.y.toFixed(4)],out=[];
for(const e of CAD2DDxfParser.parse(t,{explodeInserts:true}).entities){const l=e.layer;
 if(e.type==='line')out.push({t:'l',l,p:[P(e.a),P(e.b)]});else if(e.type==='polyline')out.push({t:'p',l,p:e.pts.map(P),c:!!e.closed});
 else if(e.type==='hatch'&&e.pts)out.push({t:'h',l,p:e.pts.map(P)});else if(e.type==='arc')out.push({t:'a',l,c:P(e.c),r:e.r,a0:e.a0,a1:e.a1});
 else if(e.type==='circle')out.push({t:'c',l,c:P(e.c),r:e.r});else if(e.type==='text')out.push({t:'t',l,p:P(e.p),h:e.h,s:e.text,r:e.rotation||0,al:e.align||e.halign||''});}
process.stdout.write(JSON.stringify(out));
