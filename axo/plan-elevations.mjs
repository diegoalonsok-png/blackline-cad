/* AXO plan spot elevations. Draw in paper millimetres, never modify the model.
 * The declared project datum is only used when it matches the built base.
 * Geometry-only wall bases and slab faces are explicitly labelled reference. */
import {levelPresentation} from './access-grade.mjs?v=3';
const finite=Number.isFinite,eps=.06,F=n=>Number(n.toFixed(3)),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function levelText(z,lang='es',region='AR',unit=true){
 if(!finite(z))return '';
 if(region==='US'){
  if(Math.abs(z)<1e-8)return '±0′–0″';
  const exact=Math.abs(z)/.0254,hundredths=Math.round(exact*100),feet=Math.floor(hundredths/1200),inch=(hundredths%1200)/100,rounded=Math.abs(exact-hundredths/100)>1e-7,sign=z>0?'+':'−';
  return (rounded?'≈ ':'')+sign+feet+'′–'+inch.toFixed(2).replace(/\.?0+$/,'')+'″';
 }
 const sign=Math.abs(z)<.005?'±':z>0?'+':'−';
 return sign+new Intl.NumberFormat(lang==='es'?'es-AR':'en',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false}).format(Math.abs(z)<.005?0:Math.abs(z))+(unit?' m':'');
}
function verifiedGrade(spec,levels){
 const g=spec?.accessGrade,z=Math.min(...(levels||[]).map(x=>typeof x==='number'?x:x.z).filter(finite));return finite(g?.sidewalk)&&finite(g?.floor)&&finite(z)&&Math.abs(g.floor-z)<=eps?g:null;
}
export function gradeDatum(spec,levels){
 const g=verifiedGrade(spec,levels);if(!g)return 0;const p=levelPresentation(spec);
 return p.reference==='house'?g.floor:p.reference==='custom'?p.custom:g.sidewalk;
}
export function levelValue(z,spec,levels){
 if(!finite(z))return null;
 const grade=verifiedGrade(spec,levels),decl=(spec?.levels||[]).find(q=>finite(q.z)&&Math.abs(q.z-z)<=eps),p=levelPresentation(spec),matchGrade=grade&&Math.abs(grade.floor-z)<=eps;
 return {z:(matchGrade?grade.floor:decl?decl.z:z)-gradeDatum(spec,levels),provenance:matchGrade?'declared-grade':decl?'declared-level':'geometry-reference',...(p.region!=='AR'?{region:p.region}:{})};
}
export const floorLevelName=(region,lang)=>region==='US'?'FFE':lang==='es'?'NPT':'FFL';
export const terrainLevelName=(region,lang)=>region==='US'?'grade':region==='EU'?(lang==='es'?'terreno':'ground'):(lang==='es'?'vereda':'pavement');
export function spotLabel(value,lang='es'){
 return floorLevelName(value.region,lang)+(value.provenance==='geometry-reference'?' ref.':'')+' '+levelText(value.z,lang,value.region);
}
const intersects=(a,b,p=.025)=>Array.isArray(b)&&b.length>=4&&a[0]<b[2]+p&&a[2]>b[0]-p&&a[1]<b[3]+p&&a[3]>b[1]-p;
export const PAPER_SPOT={r:1.75,h:2.4,gap:.85,stroke:.23};
export function spotExtent(label){
 const {r,h,gap}=PAPER_SPOT;
 return {w:2*r+gap+label.length*h*.60+.6,h:Math.max(2*r,h)+.7};
}
/** Select one non-overlapping symbol wholly inside a measured, closed room span.
 * No synthetic room bounds, no label placed on a wall, no fallback over text. */
export function spotPlacement(rooms,blocked,u,label){
 if(!finite(u)||u<=0||!rooms?.length)return null;
 const size=spotExtent(label),w=size.w/u,h=size.h/u,candidates=[];
 for(const room of [...rooms].sort((a,b)=>b.area-a.area)){
  for(const s of [...(room.spans||[])].sort((a,b)=>(b.x1-b.x0)*(b.y1-b.y0)-(a.x1-a.x0)*(a.y1-a.y0))){
   if(![s.x0,s.x1,s.y0,s.y1].every(finite))continue;
   const lx=s.x0+w/2+.035,rx=s.x1-w/2-.035,by=s.y0+h/2+.035,ty=s.y1-h/2-.035;if(rx<lx||ty<by)continue;
   for(const fx of [.5,.25,.75,0,1])for(const fy of [.5,.25,.75,0,1]){
    const x=lx+(rx-lx)*fx,y=by+(ty-by)*fy,b=[x-w/2,y-h/2,x+w/2,y+h/2];if(blocked.some(q=>intersects(b,q)))continue;
    candidates.push({x,y,b,score:(room.area||0)*.1-Math.abs(fx-.5)-Math.abs(fy-.5)});
   }
  }
 }
 return candidates.sort((a,b)=>b.score-a.score)[0]||null;
}
/* Black and white quadrant level target. Paper-size glyph stays constant at 1:50
 * and 1:100. All geometry is vector and uses explicit contrast on tinted sheets. */
export function spotSVG(cx,cy,label,provenance){
 const {r,h,gap,stroke}=PAPER_SPOT,x=F(cx),y=F(cy),e=esc(label),size=spotExtent(label),tx=F(cx-size.w/2+r+.3),ty=y;
 return '<g data-plan-level="'+esc(provenance)+'" aria-label="'+e+'"><g transform="translate('+tx+' '+ty+')"><circle r="'+r+'" fill="#fff" stroke="#111" stroke-width="'+stroke+'"/><path d="M0 0 L0 -'+r+' A'+r+' '+r+' 0 0 1 '+r+' 0Z M0 0 L0 '+r+' A'+r+' '+r+' 0 0 1 -'+r+' 0Z" fill="#111"/><path d="M-'+r+' 0H'+r+' M0 -'+r+'V'+r+'" fill="none" stroke="#111" stroke-width="'+stroke+'"/><text x="'+F(r+gap)+'" y="'+F(h*.33)+'" font-size="'+h+'" fill="#111" stroke="#fff" stroke-width=".65" paint-order="stroke" stroke-linejoin="round">'+e+'</text></g></g>';
}
/** Exact modeled slab top immediately on either side of an actual door. A
 * reference, not a declaration of the surface finish or an inferred stair. */
function slabAt(parts,x,y,z){
 const values=[];
 for(const p of parts||[]){
  if(p.k!=='slab'||p.t!=='box'||![p.x,p.y,p.z,p.h,p.w,p.d].every(finite)||p.h<=0||p.h>.6)continue;
  const top=p.z+p.h;if(top<z-.55||top>z+.55)continue;
  const r=((p.rot||0)+(p.along==='y'?90:0))*Math.PI/180,c=Math.cos(r),s=Math.sin(r),dx=x-p.x,dy=y-p.y;
  if(Math.abs(dx*c+dy*s)>p.w/2-.025||Math.abs(-dx*s+dy*c)>p.d/2-.025)continue;
  if(!values.some(v=>Math.abs(v-top)<.015))values.push(top);
 }
 return values.length===1?values[0]:null;
}
export function stepCandidates(parts,level){
 if(!finite(level?.z))return [];const out=[];
 for(const door of level.ops||[]){
  if(!door.door||door.void||![door.x,door.y,door.r,door.w].every(finite)||door.w<.55)continue;
  const a=door.r*Math.PI/180,n=[-Math.sin(a),Math.cos(a)],offset=Math.max(.25,(door.t||.12)/2+.17);
  const [left,right]=[-1,1].map(s=>slabAt(parts,door.x+n[0]*offset*s,door.y+n[1]*offset*s,level.z));
  if(!finite(left)||!finite(right))continue;const dh=Math.abs(left-right);
  if(dh<.045||dh>.35||Math.min(Math.abs(left-level.z),Math.abs(right-level.z))>eps)continue;
  const lower=left<right?-1:1,low=left<right?left:right,high=Math.max(left,right);
  if(out.some(v=>Math.hypot(v.x-door.x,v.y-door.y)<.1))continue;
  out.push({x:door.x,y:door.y,n:n.map(v=>v*lower),low,high,w:door.w});
 }
 return out;
}
/* User's S + ticks drafting convention. Ticks point toward the lower surface.
 * Paper coordinate transform n maps local downward axis to actual lower side.
 * Both elevations are geometry references when not declared. */
export function stepSVG(x,y,n,low,high,lang='es',side=1,region='AR'){
 const a=Math.atan2(-n[0],-n[1])*180/Math.PI,lo=esc(levelText(low,lang,region)),hi=esc(levelText(high,lang,region)),tx=F(x+side*3),anchor=side<0?'end':'start';
 return '<g data-plan-step="geometry-reference" aria-label="'+(lang==='es'?'Desnivel de losas, referencia':'Slab step, reference')+' '+hi+' / '+lo+'"><g transform="translate('+F(x)+' '+F(y)+') rotate('+F(a)+')"><path d="M1.5 -2.1C-2.3 -2.1 -2.3 -.2 0 0C2.3 .2 2.3 2.1 -1.5 2.1 M-1.5 2.7v1.05 M0 2.7v1.05 M1.5 2.7v1.05" fill="none" stroke="#fff" stroke-width=".95" stroke-linecap="round"/><path d="M1.5 -2.1C-2.3 -2.1 -2.3 -.2 0 0C2.3 .2 2.3 2.1 -1.5 2.1 M-1.5 2.7v1.05 M0 2.7v1.05 M1.5 2.7v1.05" fill="none" stroke="#111" stroke-width=".26" stroke-linecap="round"/></g><text x="'+tx+'" text-anchor="'+anchor+'" y="'+F(y-1.7)+'" font-size="2.1" fill="#111" stroke="#fff" stroke-width=".55" paint-order="stroke">'+(lang==='es'?'Sup. ':'High ')+hi+' ref.</text><text x="'+tx+'" text-anchor="'+anchor+'" y="'+F(y+1.2)+'" font-size="2.1" fill="#111" stroke="#fff" stroke-width=".55" paint-order="stroke">'+(lang==='es'?'Inf. ':'Low ')+lo+' ref.</text></g>';
}
/** Reserve the symbol and its upright labels; if no room, omit it rather than
 * overlap names/dimensions/another step. Threshold ink itself is intentional. */
export function stepPlacement(q,u,blocked,within=()=>true){
 if(!finite(u)||u<=0||q.w*u<4)return null;
 // Keep the glyph on the actual threshold, but it can slide along the opening
 // and the upright text can occupy either free side.
 for(const offset of [0,-.2,.2,-.35,.35])for(const side of [1,-1]){
  const shift=Math.sign(offset)*Math.min(Math.abs(q.w*offset),Math.max(0,q.w/2-2.5/u)),x=q.x-q.n[1]*shift,y=q.y+q.n[0]*shift,b=[x-(side<0?30:4)/u,y-5/u,x+(side>0?30:4)/u,y+5/u];
  if(within(b)&&!blocked.some(p=>intersects(b,p)))return {x,y,b,side};
 }
 return null;
}
