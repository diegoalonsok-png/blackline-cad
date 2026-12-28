/* Semantic review of sanitary fixtures. No DXF edits and no inferred additions:
   only objects already in a recognised room are reclassified. A doubtful
   incompatible object becomes a neutral measured solid + a Foreman warning. */
import {roomsIn,barsOf} from './rooms.mjs';
const BATH=/\b(?:baño|bano|bathroom|bath|toilette|w\.?c\.?|lavatory|washroom)\b/i;
const NOT_BATH=/\b(?:cocina|kitchen|living|estar|comedor|dining|bedroom|dormitorio|lavadero|laundry)\b/i;
const KITCHEN=/\b(?:cocina|kitchen)\b/i;
const NOT_KITCHEN=/\b(?:ba[ñn]o|bathroom|bath|toilette|w\.?c\.?|lavatory|washroom|living|estar|sala|comedor|dining|bedroom|dormitorio|lavadero|laundry|studio|estudio|garage|cochera)\b/i;
const KITCHEN_INCOMPATIBLE=/^(?:wc|bidet)$/;
const sinkLayer=/(?:cocina?|kitchen|kitch|kq)[\s_-]*(?:bacha|sink|pileta|fregadero)|(?:bacha|sink|pileta|fregadero)[\s_-]*(?:cocina?|kitchen)/i;
const WET=/^(?:wc|bidet|basin|tub|shower)$/;
export const BATH_INCOMPATIBLE=/^(?:kitchen|island|fridge|hob|oven|sofa|armchair)$/;
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),round=x=>Math.round(x*1000)/1000;
const taps=/grifer|faucet|\btaps?\b|valv|canill/i;
const segSize=s=>Math.hypot(s[2]-s[0],s[3]-s[1]);
function shape(p,t,tapSegments){
 const src=(p.things||[]).find(q=>q.ids?.some(i=>t.ids?.includes(i))),g=src||t.draw;
 const w=g?.w??t.p?.w??.7,d=g?.d??t.p?.d??.65,r=g?.r??(t.r||0),a=r*rad;
 const L=Math.max(w,d),S=Math.min(w,d),long=w>=d;
 let central=0,ink=0;
 for(const s of tapSegments){
  const x=(s[0]+s[2])/2-t.x,y=(s[1]+s[3])/2-t.y,u=x*Math.cos(a)+y*Math.sin(a),v=y*Math.cos(a)-x*Math.sin(a);
  if(Math.abs(u)>w/2+.015||Math.abs(v)>d/2+.015)continue;
  ink+=segSize(s);
  if(Math.abs(long?u:v)<L*.24&&Math.abs(long?v:u)<S*.3)central++;
 }
 return {src,w,d,L,S,central,ink,long};
}
function inMeasuredRoom(t,r){return r.spans?.some(s=>t.x>=s.x0-.027&&t.x<=s.x1+.027&&t.y>=s.y0-.027&&t.y<=s.y1+.027)}
/** A front-load washer symbol: 4 outer sides of a 45–78 cm square and
 * a centred circular drum. A chair/seat or a tap circle alone is not enough. */
function washerSymbol(p,t,s){
 if(s.src?.sure||s.S<.45||s.L>.78||s.L/s.S>1.12||s.ink>.025)return false;
 const ids=new Set(t.ids||[]),segs=(p.segs||[]).filter(q=>ids.has(q[5]));
 if(!ids.size||segs.length<16||segs.length>90)return false;
 const sides=segs.filter(q=>segSize(q)>=s.S*.82);
 if(sides.length!==4)return false;
 const arc=segs.filter(q=>segSize(q)<s.S*.3),radii=arc.flatMap(q=>[Math.hypot(q[0]-t.x,q[1]-t.y),Math.hypot(q[2]-t.x,q[3]-t.y)]);
 if(arc.length<12||radii.length<24)return false;
 const mean=radii.reduce((a,b)=>a+b,0)/radii.length;
 return mean>s.S*.22&&mean<s.S*.44&&radii.every(v=>Math.abs(v-mean)<mean*.12);
}
export function reviewBathroomFixtures(p,R){
 if(!R?.walls?.length||!R.things?.length)return {R,corrected:[],doubtful:[]};
 const rooms=roomsIn(R.walls,R.things.map(t=>({x:t.x,y:t.y,n:t.o})),R.glass||[],barsOf(p.segs||[])),corrected=[],doubtful=[],bathRooms=[];
 const source=R.things,updated=source.map(t=>({...t,p:{...t.p}}));
 const labelOf=r=>(p.labels||[]).filter(l=>inMeasuredRoom(l,r)).map(l=>l.s).join(' ');
 const tapSegments=(p.segs||[]).filter(s=>taps.test(s[4]||'')),cache=new Map(),g=t=>{if(!cache.has(t))cache.set(t,shape(p,t,tapSegments));return cache.get(t)};
 const revise=(t,o,params,reason)=>{
  const index=source.indexOf(t),q=updated[index];
  if(q.o===o)return;
  corrected.push({from:q.o,to:o,x:t.x,y:t.y,reason});
  q.o=o;q.p=params;delete q.kit;delete q.kt;
  if(o==='box'){q.c=0;q.fixtureReview=true;q.fixtureContext=reason.includes('kitchen')?'kitchen':'bath'}
 };
 for(const r of rooms){
  const items=source.filter(t=>inMeasuredRoom(t,r)),labels=labelOf(r),name=(r.name?.en||'')+' '+(r.name?.es||'');
  if(!items.length)continue;
  // A kitchen from explicit text (not an inferred name), or two different
  // source-named kitchen anchors. Do not use the misclassified WC itself to
  // decide the room, and do not recategorize a mixed or unlabelled wet room.
  const certain=items.map(t=>g(t).src).filter(s=>s?.sure);
  const sourceKitchen=certain.some(s=>s.k==='kitchen')&&certain.some(s=>s.k==='fridge')&&!certain.some(s=>/^(?:wc|bidet|shower|tub|bed|sofa|dining)$/.test(s.k))&&!items.some(t=>/^(?:bed|sofa|dining|shower|tub)$/.test(t.o));
  const kitchen=!NOT_KITCHEN.test(labels)&&(KITCHEN.test(labels)||sourceKitchen);
  if(kitchen){
   for(const t of items){
    if(t.o==='box'&&t.fixtureReview&&t.fixtureContext==='kitchen'){doubtful.push({x:t.x,y:t.y,k:'kitchenFixture'});continue}
    if(!KITCHEN_INCOMPATIBLE.test(t.o))continue;
    const {src,w,d,L,S,ink}=g(t),ids=new Set(t.ids||[]),layers=(p.segs||[]).filter(q=>ids.has(q[5])).map(q=>String(q[4]||''));
    // A sink-specific kitchen source/layer plus a plausible footprint and
    // independent tap lines is needed to reconstruct an existing kitchen sink.
    // A WC name or a tap alone is never evidence of a stove/fridge or sink.
    if(!src?.sure&&L>=.38&&L<=.95&&S>=.28&&S<=.65&&ink>.025&&(src?.sub==='sink'||layers.some(l=>sinkLayer.test(l)))){
     revise(t,'kitchen',{w:round(w),d:round(d),sink:0,hob:'none',upper:false},'kitchen-sink-evidence');continue;
    }
    revise(t,'box',{w:round(clamp(w,.2,4)),d:round(clamp(d,.2,2)),h:.45},'unconfirmed-kitchen-fixture');
    doubtful.push({x:t.x,y:t.y,k:'kitchenFixture'});
   }
   continue;
  }
  // Mixed text is not sufficient evidence for either room.
  if(KITCHEN.test(labels)||NOT_BATH.test(labels)||!(BATH.test(labels)||BATH.test(name)||r.area<=15&&items.filter(t=>WET.test(t.o)).length>=2))continue;
  bathRooms.push(r);
  const confirmedWetTypes=new Set(certain.filter(s=>WET.test(s.k)).map(s=>s.k)),explicitBath=BATH.test(labels)||confirmedWetTypes.size>=2;
  const already=items.some(t=>t.o==='bidet');
  // Strong evidence: a bidet has a drain in the bowl on the tap layer,
  // unlike a WC with a rear flushing tank. Do not create another toilet/bidet.
  const wc=items.filter(t=>t.o==='wc'),candidate=wc.map(t=>({t,...g(t)})).filter(v=>!v.src?.sure&&v.central>=6&&v.S>=.24&&v.S<=.6&&v.L>=.38&&v.L<=.9);
  if(!already&&wc.length>=2&&candidate.length===1){const v=candidate[0];revise(v.t,'bidet',{w:round(v.S),d:round(v.L)},'tap-in-bowl')}
  else if(!already&&wc.length>=2&&candidate.length!==1&&wc.every(t=>!g(t).src?.sure))doubtful.push({x:wc[0].x,y:wc[0].y,k:'bathFixture'});
  for(const t of items){
   if(t.o==='box'&&t.fixtureReview){doubtful.push({x:t.x,y:t.y,k:'bathFixture'});continue}
   const size=g(t);
   if(t.o==='box'&&size.src?.k==='ledge'){updated[source.indexOf(t)].c=0;continue}
   if((t.o==='chair'||t.o==='armchair')&&washerSymbol(p,t,size)){
    revise(t,'washer',{},'square-with-circular-drum');continue;
   }
   const tableInBath=explicitBath&&/^(?:table|dining)$/.test(t.o);
   if(!BATH_INCOMPATIBLE.test(t.o)&&!tableInBath)continue;
   const {src,L,S,central,ink}=size,cert=!!src?.sure;
   // A misread table in a confirmed bathroom can be a vanity only with
   // source family and faucet evidence; otherwise preserve its footprint for review.
   if(tableInBath&&!cert&&/^(?:san|top|fix)$/.test(src?.fam||'')&&ink>.04&&L>=.45&&L<=2.45&&S>=.24&&S<=.8){revise(t,'basin',{w:round(L),d:round(S)},'bath-vanity-from-table');continue}
   if((t.o==='sofa'||t.o==='armchair')&&!cert&&L>=1.1&&L<=2.4&&S>=.55&&S<=1.18&&(src?.fam==='san'||ink>.06||L/S>=1.6)){
    revise(t,'tub',{w:round(L),d:round(S)},'elongated-wet-fixture');continue;
   }
   if(/^(?:kitchen|island|hob)$/.test(t.o)&&!cert&&L>=.38&&L<=.9&&S>=.24&&S<=.56&&central>=6&&src?.fam==='san'&&!items.some(i=>updated[source.indexOf(i)].o==='bidet')){
    revise(t,'bidet',{w:round(S),d:round(L)},'tap-in-bowl');continue;
   }
   if(/^(?:kitchen|island)$/.test(t.o)&&!cert&&L>=.45&&L<=2.45&&S>=.24&&S<=.8&&(ink>.04||src?.fam==='top'||t.p?.sink===0)){
    revise(t,'basin',{w:round(L),d:round(S)},'bath-vanity');continue;
   }
   // Unknown incompatible source: keep its location/footprint, not a fictional appliance.
   revise(t,'box',{w:round(clamp(L,.2,4)),d:round(clamp(S,.2,2)),h:.45},'unconfirmed-bath-fixture');
   doubtful.push({x:t.x,y:t.y,k:'bathFixture'});
  }
 }
 // A toilet-only room is valid. A bidet without a detected WC in the same
 // bathroom is only a localized discrepancy: never manufacture another fixture.
 for(const r of bathRooms){const items=updated.filter(t=>inMeasuredRoom(t,r)),bidet=items.find(t=>t.o==='bidet');if(bidet&&!items.some(t=>t.o==='wc'))doubtful.push({x:bidet.x,y:bidet.y,k:'bidetWithoutWc'})}
 return {R:{...R,things:updated},corrected,doubtful};
}
