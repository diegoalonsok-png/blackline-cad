import {SPIRAL_IDS,isSpiral,spiralSpec,isDiameterSpiral} from './spiral-stair.mjs';
/* Native AXO family/type editing. No replacement mesh or separate model store. */
import {DOOR_PAT,WIN_PAT,FIN} from './catalogo-bim.mjs';
import {bimOf,DOOR_MODELS,WINDOW_MODELS} from './carpinteria.mjs';
import {STAIRS,RAILS} from './tramos-bim.mjs';
import {NATIVE_RECT_STAIRS,NATIVE_RAIL_FAMILIES,isNativeRectStair,isNativeRail} from './stair-rail-families.mjs';
import {PIECES,cleanPiece} from './pieces.mjs';
const rectStairs=[...STAIRS,...NATIVE_RECT_STAIRS].filter(q=>!q.stairLayout||['l','u','landing'].includes(q.stairLayout));
const opening=e=>['door','window','glassdoor'].includes(e?.o),door=e=>e.o==='door';
const stairs=e=>['stair','ustair'].includes(e?.o)||rectStairs.some(q=>q.id===e?.o);
const railFamilies=[...RAILS,...NATIVE_RAIL_FAMILIES];
const rails=e=>e?.o==='railing'||railFamilies.some(q=>q.id===e?.o);
const opts=(a)=>a.map(([id,es,en])=>[id,en,es]);
const legacy=(e)=>door(e)?({double:'double',sliding:'double-sliding',folding:'double-fold',pocket:'pocket',pocketGlass:'pocket'}[e.p.st]||'swing'):({panes:'fixed',fixed:'fixed',sliding:'double-sliding',casement:'casement',transom:'hopper'}[e.p.st]||'fixed');
const config=e=>bimOf({door:door(e),st:e.p.st})||{op:legacy(e),pat:'plain',tone:'white'};
const validStyle=(e,st)=>PIECES[e.o].params.find(p=>p.key==='st')?.opts.some(q=>q[0]===st);
const key=(op,tone,pat)=>'bl-carp3-'+op+'-'+tone+'-'+pat;
const field=(key,en,es,opts,value)=>({key,en,es,opts,value});
export function familyFields(e){
 if(opening(e)){
  const s=config(e),ops=door(e)?DOOR_MODELS:WINDOW_MODELS,patterns=door(e)?DOOR_PAT:WIN_PAT;
  const fields=[field('op','Operation family','Familia de apertura',opts(ops),s.op)];
  if(bimOf({door:door(e),st:e.p.st}))fields.push(field('pat','Panel type','Tipo de hoja',opts(patterns).filter(q=>validStyle(e,key(s.op,s.tone,q[0]))),s.pat),field('tone','Frame finish','Acabado del marco',opts(FIN),s.tone));
  else fields[0].opts.unshift(['','Current style (choose a BIM family)','Estilo actual (elegí familia BIM)']),fields[0].value='';
  return fields;
 }
 if(isSpiral(e?.o))return [field('type','Spiral family / type','Familia / tipo de caracol',SPIRAL_IDS.map(o=>[o,PIECES[o].en,PIECES[o].es]),e.o)];
 if(stairs(e)||rails(e)){
  const S=stairs(e)?rectStairs:railFamilies;
  return [field('type','Family / type','Familia / tipo',[...(!S.some(q=>q.id===e.o)?[[e.o,PIECES[e.o].en,PIECES[e.o].es]]:[]),...S.map(q=>[q.id,PIECES[q.id].en,PIECES[q.id].es])],e.o)];
 }
 return [];
}
export function familyChange(e,field,value){
 if(!familyFields(e).some(q=>q.key===field&&q.opts.some(o=>o[0]===value)))return null;
 if(opening(e)){
  if(!value)return null;
  const s={...config(e),[field]:value};
  let st=key(s.op,s.tone,s.pat);if(!validStyle(e,st))st=key(s.op,s.tone,'plain');
  if(!validStyle(e,st))return null;
  return cleanPiece({...e,p:{...e.p,st,frame:e.p.frame??.046}});
 }
 if(field!=='type'||value===e.o)return null;
 const p={...e.p};let r=e.r;
 if(isSpiral(e.o)&&isSpiral(value)){const s=spiralSpec(e.o,e.p);if(!s||value!=='spiral'&&s.n>48)return null;const q={...p,h:s.h,n:s.n,innerRadius:s.inner,w:s.outer,d:s.outer-s.inner,diameter:s.diameter,a:Math.abs(s.turn)*180/Math.PI,turnAngle:Math.abs(s.turn)*180/Math.PI,r:Math.min(.24,Math.max(.12,s.rise)),clockwise:s.clockwise,...(isDiameterSpiral(value)?{handrailMaterial:value==='stair-spiral-wood'?'wood':'metal'}:{})};return cleanPiece({...e,o:value,p:q,r,...(value==='stair-spiral-metal'?{mt:'metal',c:PIECES[value].c,tint:false}:isDiameterSpiral(value)?{mt:undefined,c:PIECES[value].c,tint:false}:{})})}
 if(stairs(e)){
  if(['stair','ustair'].includes(e.o)){
   const n=Math.max(6,Math.ceil(p.h/p.r-1e-6)),w=p.w,going=p.d;
   p.n=n;p.w=n*going;p.d=w;p.stairGap=p.gap;r=(e.r||0)+90;
  }
  // Keep equal rise and going across both flights. A different layout may
  // occupy a different footprint; the editor asks the user to inspect it.
  if(value==='stair-u'||value==='stair-u-wood')p.landingDepth=Math.max(p.d,p.landingDepth||p.d);
 }
 if(value==='rail-concrete-parapet'||e.o==='rail-concrete-parapet'){const target=PIECES[value].params.find(q=>q.key==='d');if(target)p.d=target.def}
 return cleanPiece({...e,o:value,p,r,...(isNativeRectStair(value)||isNativeRail(value)?{mt:undefined,c:PIECES[value].c,tint:false}:{})});
}
export function stairDimensions(e){
 if(isSpiral(e?.o)){const s=spiralSpec(e.o,e.p);return s?{rise:s.rise,going:s.going,rises:s.n,diameter:s.diameter,spiral:true}:null}
 if(!rectStairs.some(q=>q.id===e?.o))return null;
 const {h,w,n}=e.p;return n>0?{rise:h/n,going:w/n,rises:n}:null;
}
