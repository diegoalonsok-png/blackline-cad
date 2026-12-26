/* Capataz pasa las plantas de Plans a DXF y DWG por capas: corrige lo que la revisión marca (puertas, baños, muebles),
 * lleva cada objeto a su capa y pone en la tabla de capas el color y el espesor de la norma
 * (docs/architecture-plan-drawing-standard.md). No borra ni agrega muros, piezas ni textos.
 * Uso: node scripts/capataz-dwg.mjs [--write] [--only=T-2D-070a,…] [--dir=assets/arq-tipologias/v1] */
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';import {gunzipSync,gzipSync} from 'node:zlib';import {createRequire} from 'node:module';
globalThis.window=globalThis;createRequire(import.meta.url)('../cad-dxf-parser.js');
const O=await import('../axo/obra.mjs'),X=await import('../axo/obra-dxf.mjs'),AP=await import('../axo/plan.mjs'),AK=await import('../axo/check.mjs'),AM=await import('../axo/muebles.mjs'),AV=await import('../axo/verifica.mjs');
/* Lo que Axo levanta de la planta: muros, vanos y piezas, y lo que la comparación deja sin resolver. Capataz no puede cambiar esa lectura. */
/* La regla de la biblioteca para los baños (tests/bathroom-library.check.mjs): inodoro y bidé juntos a 25 cm, en la pared larga, nunca de frente a la puerta. */
const BV=createRequire(import.meta.url)('../research/arq-tipologias/banos.cjs');
function banos(t,J){if(!J)return true;const E=CAD2DDxfParser.parse(t,{}),B=E.entities.filter(e=>/SAN_/.test(e.blockName||''));
 for(const r of J.rooms.filter(r=>/bath|suite|toil/.test(r.kind))){const [x,y,w,h]=r.clearBounds,S=B.map(b=>{const k=/_WC/.test(b.blockName)?'san-wc':/BIDET/.test(b.blockName)?'san-bidet':null;if(!k)return null;const f=BV.fpB({catalogId:k,point:[b.p.x,b.p.y],rotation:b.rotation||0});return {k,f,v:(b.rotation||0)%180!==0}}).filter(q=>q&&(q.f[0]+q.f[2])/2>x&&(q.f[0]+q.f[2])/2<x+w&&(q.f[1]+q.f[3])/2>y&&(q.f[1]+q.f[3])/2<y+h),wc=S.find(q=>q.k==='san-wc'),bi=S.find(q=>q.k==='san-bidet');
  if(!wc)return false;for(const q of [wc,bi])if(q&&(q.v?h:w)<Math.max(w,h)/1.12-1e-6)return false;
  if(bi){const g=wc.v?Math.max(wc.f[1],bi.f[1])-Math.min(wc.f[3],bi.f[3]):Math.max(wc.f[0],bi.f[0])-Math.min(wc.f[2],bi.f[2]);if(Math.abs(g-.25)>.006)return false}
  if(!(r.kind==='toil'&&w*h<2.4))for(const d of BV.doorsOf(J,r.clearBounds)){const v=d.s==='S'||d.s==='N',a=Math.max(v?wc.f[0]:wc.f[1],d.c-d.w/2),b=Math.min(v?wc.f[2]:wc.f[3],d.c+d.w/2);if(b-a>.23)return false}}
 return true}
const axo=t=>{const p=AP.planOf(CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true})),F=AV.fix(p,AM.complete(p,AK.best(p,AP.raiseOf,{stacked:AP.stacked})));return [F.left.length,F.R.walls.length,F.R.openings.length,(F.R.things||[]).map(t=>t.o).sort().join()].join('|')};
const wasm=await import('../dwg-wasm/pkg/blackline_dwg.js');await wasm.default({module_or_path:readFileSync(new URL('../dwg-wasm/pkg/blackline_dwg_bg.wasm',import.meta.url))});
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1],write=process.argv.includes('--write');
const DIR=new URL('../'+(arg('dir')||'assets/arq-tipologias/v1').replace(/\/?$/,'/'),import.meta.url),only=arg('only')?new Set(arg('only').split(',')):null;
/* Espesor en centésimas de mm y color verdadero de cada capa, según la norma del estudio. */
export const NORMA=[[/^(MUROS|A-WALL)$/i,40,0xFFFFFF],[/HATCH_MUROS|MUROS-RELLENO|RELLENO/i,0,0x000000],[/PUERTAS_HOJA/i,5,0xF2BC79],[/PUERTA|PORTON/i,9,0xF2BC79],[/VIDRIO/i,0,0x82D5FF],[/VENTANA/i,9,0x82D5FF],
 [/SANITARIO|ARTEFACTO|GRIFERIA/i,15,0x8AE3DF],[/COCINA|MESADA/i,13,0xFFD17D],[/PLACAR/i,13,0xC9E28C],[/MOBILIARIO|MUEBLE|EQUIPAMIENTO|ESCALERA|BARANDA/i,13,0xE1B5FF],[/VEHICULO/i,13,0xB8CEE8],
 [/VEGETACION/i,9,0x7FBF7F],[/ACCESIB/i,9,null],[/HATCH_PISO|HATCH_TERRAZA|^PISO/i,5,null],[/COTA/i,0,0xFFFFFF],[/TEXTO|LOCALES|ROTULO/i,9,null]];
export function norma(text){
 const nl=text.includes('\r\n')?'\r\n':'\n',L=text.split(nl);let i=L.findIndex((x,k)=>x.trim()==='LAYER'&&L[k-1]?.trim()==='2'&&L[k-2]?.trim()==='TABLE'),n=0;if(i<0)return {text,n};
 const end=L.findIndex((x,k)=>k>i&&x.trim()==='ENDTAB');
 for(let k=i+1;k<end;k+=2){if(L[k].trim()!=='0'||L[k+1].trim()!=='LAYER')continue;let j=k+2,name=null,at={};for(;j<end&&L[j].trim()!=='0';j+=2){const c=L[j].trim();if(c==='2')name=L[j+1].trim();at[c]??=j}
  const rule=name&&NORMA.find(([re])=>re.test(name));if(!rule)continue;const [,mm,rgb]=rule,ins=[];
  if(at['370']!=null){if(L[at['370']+1].trim()!==String(mm)){L[at['370']+1]=String(mm);n++}}else{ins.push(['370',String(mm)]);n++}
  if(rgb!=null){if(at['420']!=null)L[at['420']+1]=String(rgb);else if(at['62']!=null)ins.push(['420',String(rgb)])}
  if(ins.length){const after=(at['420']??at['62']??at['6']??k)+2;const flat=ins.flat();L.splice(after,0,...flat);k+=flat.length}
 }
 return {text:L.join(nl),n};
}
const read=t=>O.level2D(CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true}));
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const files=readdirSync(DIR).filter(f=>/\.dxf(\.gz)?$/.test(f)&&(!only||only.has(f.replace(/\.dxf(\.gz)?$/,'')))).sort(),rep={plans:0,fixed:0,changes:0,weights:0,clean:0,left:[],errors:[],plain:[]};
 for(const f of files){const gz=f.endsWith('.gz'),code=f.replace(/\.dxf(\.gz)?$/,'');let t=gz?gunzipSync(readFileSync(new URL(f,DIR))).toString():readFileSync(new URL(f,DIR),'utf8');rep.plans++;
  try{const L=read(t);if(!L)throw Error('no se lee la planta');
   /* Primero con las correcciones; si al releer cambia la cantidad de muros o piezas, sólo capas y espesores. */
   const A0=axo(t),same=Z=>Z&&Z.walls.length===L.walls.length&&Z.items.length===L.items.length&&axo(w.text)===A0&&banos(w.text,J);
   /* El inodoro y el bidé quedan donde los puso la biblioteca (juntos, a 25 cm, en la pared larga: tests/bathroom-library.check.mjs); Capataz corrige el resto. */
   const J=(()=>{try{return JSON.parse(readFileSync(new URL(code+'.json',DIR)))}catch{return null}})(),keep=C=>({...C,moves:C.moves.filter(m=>!/^(?:wc|bidet)$/.test(m.k))}),CA=O.changes(L,O.correct(L).L);
   let C0=CA,r=X.edit(t,L,C0,{layers:true});if(!banos(norma(r.dxf).text,J)){C0=keep(CA);r=X.edit(t,L,C0,{layers:true})}
   let w=norma(r.dxf),Z=r.failed.length?null:read(w.text);
   if(!same(Z)){r=X.edit(t,L,C0);w=norma(r.dxf);Z=r.failed.length?null:read(w.text);
    if(!same(Z)){rep.plain.push(code);r=X.edit(t,L,{moves:[],doors:[]},{layers:true});w=norma(r.dxf);Z=read(w.text);if(!same(Z)){w=norma(t);Z=read(w.text);if(!same(Z))throw Error('cambió la lectura de la planta')}}}
   const out=w.text;
   const left=O.look(Z);if(!left.length)rep.clean++;else rep.left.push(code+': '+left.map(e=>e.en).join(' | '));
   rep.changes+=r.done.length;if(r.done.length)rep.fixed++;rep.weights+=w.n;if(!rep.before)rep.before=0;rep.before+=O.look(L).length?1:0;
   const dwg=wasm.dxf_to_dwg(new TextEncoder().encode(out));if(!dwg?.length||!wasm.dwg_to_dxf(dwg)?.length)throw Error('DWG');
   if(write&&out!==t){writeFileSync(new URL(f,DIR),gz?gzipSync(Buffer.from(out),{level:9}):out);writeFileSync(new URL(code+'.dwg',DIR),dwg)}
  }catch(e){rep.errors.push(code+': '+e.message)}}
 console.log(JSON.stringify({...rep,left:rep.left.length,leftList:rep.left.slice(0,40)},null,1));
}
