// Genera los parámetros públicos del catálogo de carpinterías común a CAD y Axo.
// No ejecutar el editor ni copiar su DOM.
import {readFileSync,writeFileSync} from 'node:fs';
const src=readFileSync(new URL('../cad3d-lab.js',import.meta.url),'utf8');
const rows=['FIN','DOOR_OPS','DOOR_PAT','WIN_OPS','WIN_PAT'].map(k=>{
 const a=src.indexOf('const '+k+'=',src.indexOf('(function cad3dExtendOpeningCatalog()')),b=src.indexOf('];',a);
 if(a<0||b<0||b-a>4000)throw Error(k);
 return 'export '+src.slice(a,b+2);
});
writeFileSync(new URL('../axo/catalogo-bim.mjs',import.meta.url),'// Generado por scripts/axo-catalogo.mjs desde cad3d-lab.js\n'+rows.join('\n')+'\n');
// Los datos y la planta de cada escalera son funciones puras de cad3d-lab.
const table=src.indexOf("  {id:'stair-concrete'"),end=src.indexOf('\n ],',table);
if(table<0||end<table||end-table>8000)throw Error('stair');
const pick=k=>{
 const i=src.indexOf('function '+k+'('),j=src.indexOf('\nfunction ',i);
 if(i<0||j<i||j-i>3000)throw Error(k);
 return src.slice(i,j).split('/*')[0].trimEnd();
};
const names=['cad3dStairSpec','cad3dStairLayout','cad3dStairRadial','cad3dRadialStairPlan','cad3dStairLayoutPlan'];
const startRail=src.indexOf("  {id:'rail-metal'"),endRail=src.indexOf('\n ],',startRail);
if(startRail<0||endRail<startRail||endRail-startRail>4000)throw Error('railing');
const body=['// Generado por scripts/axo-catalogo.mjs desde cad3d-lab.js',
 'const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),finite=(x,d)=>Number.isFinite(x)?x:d;',
 'export const RAILS=[',src.slice(startRail,endRail),'];','export const STAIRS=[',src.slice(table,end),'];',...names.map(pick),'export {'+names.join(',')+'};'];
writeFileSync(new URL('../axo/tramos-bim.mjs',import.meta.url),body.join('\n').replace(/[ \t]+$/gm,'')+'\n');
