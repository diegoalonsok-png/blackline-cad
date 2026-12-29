/* Blackline AXO native example catalogue and editable DXF export.
 * The reference model is deliberately an example only; it is never merged into the project or used as structural design. */
import {build} from './model.mjs';
import {sectionGeometry,linkedCutCard,CUT_DETAIL_NAMES} from './cut-details.mjs?v=4';
export const DETAIL_LIBRARY=['window-head','window-sill','window-jamb','door-threshold','stair-slab','wall-roof','wall-column','column-slab','column-beam','wall-footing'];
export const GENERATED_DETAIL_LIBRARY=['wall-slab','wall-beam','door-head','door-jamb','stair-wall','roof-eave','roof-parapet','slab-step','stair-landing','wall-paving'];
export const ALL_DETAIL_LIBRARY=[...DETAIL_LIBRARY,...GENERATED_DETAIL_LIBRARY];
const LABEL=['Example only; not project geometry. Not for construction.','Solo ejemplo; no es geometría del proyecto. No apto para obra.'];
let modelSection,stairSection;
const extraSections=new Map();
// Explicit illustrative reference pieces: not measurements or construction recommendations.
const EXAMPLE_MODELS={
  'wall-slab':[{o:'wall',p:{w:3.4,h:2.7,t:.24}},{o:'slab',z:2.7,p:{w:3.4,d:2.6,h:.22}}],
  'wall-beam':[{o:'wall',p:{w:3.4,h:2.7,t:.24}},{o:'beam',z:2.7,p:{w:3.4,d:.30,h:.35}},{o:'slab',z:3.05,p:{w:3.4,d:2.6,h:.20}}],
  'stair-wall':[{o:'stair',p:{h:2.52,measured:true,d:.28,w:1.1,rail:'none'}},{o:'wall',x:.67,y:0,z:0,r:90,p:{w:4.2,h:2.7,t:.24}}],
  'roof-eave':[{o:'wall',x:-1.5,r:90,p:{w:3.2,h:2.7,t:.24}},{o:'roofskin',z:2.7,pts:[[-1.62,-1.6],[1.62,-1.6],[1.62,1.6],[-1.62,1.6]],p:{mode:'gable',pitch:30,direction:0,eave:.35,thick:.18}}],
  'roof-parapet':[{o:'wall',x:-1.5,r:90,p:{w:3.2,h:2.7,t:.24}},{o:'flatroof',z:2.7,p:{w:3.24,d:3.2,h:.22,b:.48}}],
  'stair-landing':[{o:'ustair',p:{h:2.9,w:1,d:.28,r:.18,gap:.1,rail:'none'}}],
  'slab-step':[{o:'slab',x:-1.4,z:-.22,p:{w:2.8,d:2.4,h:.22}},{o:'slab',x:1.4,z:-.34,p:{w:2.8,d:2.4,h:.22}}],
  'wall-paving':[{o:'wall',p:{w:3.4,h:2.7,t:.24}},{o:'plate',y:1.12,z:-.06,p:{w:3.4,d:2,h:.06}}],
  'wall-roof':[{o:'wall',p:{w:3.4,h:2.7,t:.24}},{o:'flatroof',z:2.7,p:{w:3.8,d:2.6,h:.22,b:.46}}],
  'wall-column':[{o:'wall',x:-.9,p:{w:1.8,h:2.7,t:.22}},{o:'column',x:.16,p:{s:'square',w:.32,h:2.7}},{o:'slab',x:-.2,z:2.7,p:{w:3.2,d:2.2,h:.24}}],
  'column-slab':[{o:'column',p:{s:'square',w:.3,h:2.7}},{o:'slab',x:-.72,z:2.7,p:{w:1.4,d:2.3,h:.24}},{o:'slab',x:.72,z:2.7,p:{w:1.4,d:2.3,h:.24}}],
  'column-beam':[{o:'column',p:{s:'square',w:.32,h:2.7}},{o:'beam',x:.6,z:2.7,p:{w:2.5,d:.28,h:.36}},{o:'slab',x:.6,z:3.06,p:{w:2.8,d:2.1,h:.19}}],
  'wall-footing':[{o:'wall',p:{w:2.4,h:2.7,t:.22}},{o:'group',n:'Illustrative buried footing outline',parts:[{t:'box',k:'footing',x:0,y:0,z:-.4,w:2.8,d:.7,h:.4,c:4,rot:0}]},{o:'slab',y:.95,z:-.14,p:{w:2.4,d:1.68,h:.14}},{o:'slab',y:-.95,z:-.14,p:{w:2.4,d:1.68,h:.14}}]
};
export function exampleDetail(kind){
 if(!ALL_DETAIL_LIBRARY.includes(kind))return null;
 if(EXAMPLE_MODELS[kind]){if(!extraSections.has(kind))extraSections.set(kind,sectionGeometry(build({type:'blank',ground:'none',extra:EXAMPLE_MODELS[kind]}),kind==='stair-landing'?[1,0,0,-.55]:['wall-roof','wall-footing','wall-slab','wall-beam','wall-paving'].includes(kind)?[1,0,0,0]:[0,-1,0,0]));const section=extraSections.get(kind),hit=section.candidates.find(q=>q.kind===kind);return hit?{section,hit}:null}
 if(!modelSection)modelSection=sectionGeometry(build({type:'blank',ground:'none',extra:[{o:'wall',p:{w:6,h:2.7,t:.24},op:[{at:-1.5,w:1.25,sill:.9,h:1.1},{at:1.5,w:.9,sill:0,h:2.1,door:true}]},{o:'slab',z:-.16,p:{w:6,d:2.6,h:.16}}]}),[0,-1,0,0]);
 if(kind==='stair-slab'&&!stairSection)stairSection=sectionGeometry(build({type:'blank',ground:'none',extra:[{o:'stair',x:0,y:0,p:{h:2.52,measured:true,d:.28,w:1.1}},{o:'slab',z:-.2,p:{w:4,d:3.5,h:.2}}]}),[1,0,0,0]);
 const section=kind==='stair-slab'?stairSection:modelSection,hit=section.candidates.find(q=>q.kind===kind);return hit?{section,hit}:null;
}
export function exampleCard(record,t){const data=exampleDetail(record.kind);if(!data)return null;const card=linkedCutCard({...record,key:data.hit.key,cutLabel:t('Example catalogue','Catálogo de ejemplos')},data.section,t);card.anchor=null;card.catalogue=true;card.note=t(...LABEL);return card}
const layers={wall:['A-WALL',35],slab:['A-SLAB',35],roof:['A-ROOF',35],column:['S-COLUMN-GEOM',35],beam:['S-BEAM-GEOM',35],footing:['S-FOUNDATION-GEOM',35],stair:['A-STAIR',30],window:['A-WINDOW',25],door:['A-DOOR',25],paving:['A-PAVING',30]};
for(const k of Object.keys(layers))layers[k+'-hatch']=[layers[k][0]+'-CUT-HATCH',9];
const asci=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7E]/g,' ').slice(0,160);
// DXF coordinates are source model metres, not paper millimetres. The paper annotation is separated from the editable geometry block.
export function detailDXF(card){
 if(!card?.geometryCount||!card.crop)throw Error('No source geometry available');
 const list=card.prims.filter(q=>q.t==='line'&&q.layer);if(!list.length)throw Error('Empty geometry');
 const out=[],p=(...a)=>out.push(...a.map(String)),section=n=>p(0,'SECTION',2,n),end=()=>p(0,'ENDSEC'),f=x=>Number(x.toFixed(8)),sc=card.detailScale/1000,block='AXO_DETAIL_'+asci(card.detailRef).replace(/[^a-zA-Z0-9_]/g,'_'),used=[...new Map(list.map(q=>[layers[q.layer]?.[0]||'A-GEOMETRY',layers[q.layer]||['A-GEOMETRY',25]])).values()];
 section('HEADER');p(9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,6,9,'$MEASUREMENT',70,1,9,'$LUNITS',70,2,9,'$LUPREC',70,3);end();
 section('TABLES');p(0,'TABLE',2,'LTYPE',5,'FF00',70,1,0,'LTYPE',2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB');p(0,'TABLE',2,'LAYER',5,'FF01',70,used.length+2);for(const [n,w] of [['0',25],...used,['A-DETAIL-NOTES',18]])p(0,'LAYER',2,n,70,0,62,7,6,'CONTINUOUS',370,w);p(0,'ENDTAB');end();
 section('BLOCKS');p(0,'BLOCK',8,'0',2,block,70,0,10,0,20,0,30,0,3,block,1,'');
 const xy=a=>[f((a[0]-6)*sc),f((83-a[1])*sc)];for(const q of list){const a=xy(q.a),b=xy(q.b);p(0,'LINE',8,layers[q.layer]?.[0]||'A-GEOMETRY',10,a[0],20,a[1],30,0,11,b[0],21,b[1],31,0)}p(0,'ENDBLK',8,'0');end();
 section('ENTITIES');p(0,'INSERT',8,'0',2,block,10,0,20,0,30,0,41,1,42,1,43,1,50,0);const note=(s,y)=>p(0,'TEXT',8,'A-DETAIL-NOTES',10,0,20,f(y),30,0,40,.12,1,asci(s));note(card.title,68*sc+.20);note(card.catalogue?'EXAMPLE ONLY / SOLO EJEMPLO - NOT PROJECT GEOMETRY':'SOURCE CUT GEOMETRY / GEOMETRIA DEL CORTE',-.25);note('NOT FOR CONSTRUCTION / NO APTO PARA OBRA',-.45);note('VERIFY MATERIALS, CONNECTIONS AND CALCULATIONS / VERIFICAR',-.65);note('MODEL UNITS: METRES / UNIDADES: METROS',-.85);end();p(0,'EOF');return out.join('\r\n')+'\r\n';
}
export function detailDownload(card,dwg=false){const bytes=new TextEncoder().encode(detailDXF(card)),name='blackline-detalle-'+asci(card.detailRef).replace(/[^\w-]/g,'-');const save=(data,ext)=>{const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'})),a=document.createElement('a');a.href=url;a.download=name+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)};if(!dwg){save(bytes,'dxf');return Promise.resolve()}
 return new Promise((resolve,reject)=>{const worker=new Worker(new URL('../cad-dwg-local-worker.js?v=20261128-trailer-v1',import.meta.url),{type:'module'});const done=(err,out)=>{clearTimeout(timer);worker.terminate();if(err)reject(Error(err));else{save(out,'dwg');resolve()}};const timer=setTimeout(()=>done('DWG conversion timed out'),120000);worker.onerror=e=>done(e.message||'DWG engine failed');worker.onmessage=e=>{const d=e.data||{};if(d.error)return done(d.error);if(!(d.output instanceof ArrayBuffer)||!/^AC10\d\d/.test(new TextDecoder().decode(new Uint8Array(d.output,0,6))))return done('Invalid DWG output');done(null,d.output)};worker.postMessage({bytes:bytes.buffer,direction:'dxf-dwg'},[bytes.buffer])})}
