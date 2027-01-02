/* Una misma terna local para planta y corte. En el plano de corte se
   conserva la escala de planta. Los puntos del fondo fugan al ojo. */
import {floorContours,cutIntervals} from './level-view.mjs';
import {northSVG} from './north-export.mjs?v=1';import {northVector,solarDirection,apertureBeam,apertureFloorPatch,projectedNorthAngle} from './solar-orientation.mjs?v=1';
import {slabProfiles,levelReference} from './section-levels.mjs?v=3';
import {piecesOf} from '../axo/plan.mjs';
import {build,solids,faces} from '../axo/model.mjs';
import {LOOKS,LOOK_NAMES} from '../axo/looks.js?v=9';
import {curtainParts,objectLamps,windowOpenings} from './presentation.mjs?v=2';
import {detailMaterial,detailPatterns,patternFor,tone as detailTone} from './visual-detail.mjs?v=1';
import {solarProjector,solarDetailSVG} from './solar-detail.mjs?v=9';
import {makeWindowWallLight} from './window-wall-light.mjs?v=1';

const F=n=>+n.toFixed(3),xy=p=>p.map(F).join(','),D=Math.PI/180;
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const mix=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('');
const hobGraphicPath=(segments,c)=>'<path data-hob-graphic="true" d="'+segments.map(P=>'M'+P.map(xy).join('L')+'Z').join('')+'" fill="'+c+'" stroke="none"/>';
const poly=(pts,ink,attr='')=>'<polygon points="'+pts.map(xy).join(' ')+'" fill="'+ink+'" '+attr+'/>';
const line=(a,b,s='')=>'<path d="M'+xy(a)+'L'+xy(b)+'" fill="none" '+s+'/>';
const txt=(x,y,s,h,more='')=>'<text x="'+F(x)+'" y="'+F(y)+'" font-size="'+F(h)+'" '+more+'>'+esc(s)+'</text>';
const rect=(x,y,w,h,fill,attr='')=>'<rect x="'+F(x)+'" y="'+F(y)+'" width="'+F(w)+'" height="'+F(h)+'" fill="'+fill+'" '+attr+'/>';
const limits=pts=>[0,1].flatMap(i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))]);
const corners=([a,b,c,d])=>[[a,c],[b,c],[b,d],[a,d]];
// Explicit modeled opening components share the horizontal wall presentation cut.
export function overheadOpeningKind(p,e){
 if(p.stylesCurtain)return 'curtain';
 if(p.k==='window'||p.k==='door')return p.k;
 if(e?.o==='curtain'||e?.o==='window')return 'window';
 if(e?.o==='door'||e?.o==='glassdoor')return 'door';
 return '';
}
const wet=/^(basin|shower|tub|bidet|wc|kitchen|island|fridge|laundrySink|washer)$/;
function roomKind(r,items){if(r.whole)return 'whole';const name=((r.name?.en||'')+' '+(r.name?.es||'')).toLowerCase();if(/dormit|bedroom|habitaci[oó]n|\bbed\b/.test(name))return 'bed';if(/ba[ñn]o|bath|toilette|aseo|\bwc\b/.test(name))return 'bath';if(/kitchen|cocina|laundry|lavadero/.test(name)&&!/living|estar|sala/.test(name))return 'kitchen';if(/living|estar|comedor|dining|sala/.test(name))return 'living';if(/study|estudio|office|oficina/.test(name))return 'study';if(/hall|paso|pasillo|corridor/.test(name))return 'hall';if(/garage|cochera/.test(name))return 'garage';if(/kitchen|cocina|laundry|lavadero/.test(name))return 'kitchen';if(items.some(e=>/^(basin|shower|tub|bidet|wc)$/.test(e.o)))return 'bath';if(items.some(e=>/^(kitchen|island|fridge|laundrySink|washer)$/.test(e.o)))return 'kitchen';if(items.some(e=>e.o==='bed'))return 'bed';return 'dry'}
export function interiorModel(S){
 const extra=piecesOf(S.raised);
 if(!extra.length)return null;
 const rooms=S.rooms.filter(r=>r.area>1&&r.spans?.length).map(r=>{
  const b=r.spans.reduce((best,q)=>q.wx*q.wy>best.wx*best.wy?q:best);
  return {box:[b.x0,b.x1,b.y0,b.y1],name:r.name,area:r.area};
 });
 const [x,y,X,Y]=S.box;
 rooms.push({box:[x,X,y,Y],name:{en:'Whole drawing',es:'Dibujo completo'},whole:true,kind:'whole'});
 for(const r of rooms){
  const [a,b,c,d]=r.box,inside=extra.filter(e=>e.x>=a-.03&&e.x<=b+.03&&e.y>=c-.03&&e.y<=d+.03),items=inside.filter(e=>wet.test(e.o));
  r.kind=roomKind(r,inside);r.score=items.length;
  const score=[0,0,0,0];
  const facingItems=r.kind==='bath'||r.kind==='kitchen'||r.whole?items:inside.filter(e=>/^(bed|sofa|desk|armchair)$/.test(e.o));
  for(const e of facingItems){
   const i=((Math.round((e.r||0)/90)%4)+4)%4;
   score[i]+=(/^(basin|kitchen|bed|sofa)$/.test(e.o)?4:1)*(e.p?.w||.55);
  }
  // En cocinas abiertas una barra puede dar a un lado sin muro.
  // Para la primera vista exigir una cara trasera cuando esté dibujada.
  const supported=[false,false,false,false];
  for(const w of S.raised.walls){
   const t=w.r*D,lim=(w.t||.15)/2+.18;
   if(Math.abs(Math.sin(t))<.05&&Math.min(b,w.x+w.w/2)-Math.max(a,w.x-w.w/2)>.32){
    if(Math.abs(w.y-d)<lim)supported[0]=true;
    if(Math.abs(w.y-c)<lim)supported[2]=true;
   }
   if(Math.abs(Math.cos(t))<.05&&Math.min(d,w.y+w.w/2)-Math.max(c,w.y-w.w/2)>.32){
    if(Math.abs(w.x-a)<lim)supported[1]=true;
    if(Math.abs(w.x-b)<lim)supported[3]=true;
   }
  }
  const facing=score.map((v,i)=>supported.some(Boolean)&&!supported[i]?-1:v);
  r.side=facing.indexOf(Math.max(...facing));
 }
 const best=rooms.length===1?0:rooms.slice(0,-1).reduce((k,r,i)=>r.score>rooms[k].score?i:k,0);
 return {S,extra,rooms,best};
}
function hull(P){
 const D=[...new Map(P.map(p=>[p.map(F).join(','),p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 if(D.length<3)return D;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),chain=L=>{const out=[];for(const p of L){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p)}return out.slice(0,-1)};
 return chain(D).concat(chain(D.slice().reverse()));
}
function clip(P,i,b,sign){
 const A=[];
 for(let j=0;j<P.length;j++){
  const p=P[j],q=P[(j+1)%P.length],x=(p[i]-b)*sign,y=(q[i]-b)*sign;
  if(x>=0)A.push(p);
  if((x<0)!==(y<0))A.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)));
 }
 return A;
}
export function interiorSheet(data,{W=297,H=420,es=false,room=data.best,side,cut=0,height=2.7,look='stone',title,subtitle,studio,shadows=true,roomLights=false,objectLights=false,clearGlass=false,curtains=false,areas=true,dimensions=true,shadowColor=null,shadowStrength=40,wallLight=false,wallLightAngle=45,wallLightStrength=85,wallLightColor='#fffdf3',sunlight=false,sunStrength=65,sunColor="#fff1ca",sunAltitude=35,sunAzimuth=null,northTurn=0,northBasis='plan-reference',showNorth=true,enhanced=false,perspectivePlan=false,clouds=false,showSlabs=false,slabThickness=.20,floorOverhang=0,roofOverhang=0,levelMarks=false,levelDatum=null,wholeLabel,viewport=false}={}){
 if(wallLight)sunlight=false; // Suppress ordinary floor/room sun only during the separate wall-only effect.
 const {S,extra,rooms}=data,r=rooms[room]||rooms[data.best],turn=side??r.side;
 const L=(en,sp)=>es?sp:en,st=Object.hasOwn(LOOKS,look)?LOOKS[look]:LOOKS.stone,ink=st.line,dark=st.cut||ink;
 const safeColor=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f,clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(+v)?+v:a));
 const shadowInk=safeColor(shadowColor,st.shade||ink),str=clamp(shadowStrength,0,100)/100,solarInk=safeColor(sunColor,'#fff1ca'),sunPower=clamp(sunStrength,0,100)/100,solarSlope=1/Math.tan(clamp(sunAltitude,15,75)*D),direction=solarDirection(northTurn,sunAzimuth);
 const paper=look==='stone'?'#ffffff':st.paper,styleName=LOOK_NAMES[look]?.[es?1:0]||LOOK_NAMES.stone[es?1:0];
 const c=Math.cos(turn*Math.PI/2),s=Math.sin(turn*Math.PI/2);
 const rot=(x,y)=>[x*c+y*s,y*c-x*s];
 const [a,b,m,n]=limits(corners(r.box).map(p=>rot(...p))),w=b-a,d=n-m;
 if(!(w>.15&&d>.15&&w<=250&&d<=250))throw Error('room bounds');
 const near=d*Math.min(.8,Math.max(0,cut/100)),eye=Math.max(w*.88,d*.9,2.3),oh=Math.min(1.47,height*.55);
 // A house plan stays in original DXF orientation when the cut facing changes.
 // The common presentation scale reserves enough width for either cut direction.
 const fixedPlan=!!r.whole,pw=fixedPlan?r.box[1]-r.box[0]:w,pd=fixedPlan?r.box[3]-r.box[2]:d;
 const U=Math.min(W,H)/297,h=height;
 const local=([x,y,z])=>{const [u,v]=rot(x,y);return [u-a,v-m,z]};
 const unlocal=([x,y,z])=>[(x+a)*c-(y+m)*s,(x+a)*s+(y+m)*c,z];
 const upperLocal=p=>fixedPlan?[p[0]-r.box[0],p[1]-r.box[2],p[2]]:local(p),upperFromLocal=p=>fixedPlan?upperLocal(unlocal(p)):p,upperRot=(x,y)=>fixedPlan?[x,y]:rot(x,y),fromUpper=p=>fixedPlan?local([p[0]+r.box[0],p[1]+r.box[2],p[2]]):p,toSectionNormal=N=>fixedPlan?[...rot(N[0],N[1]),N[2]]:N;
 const footprint=floorContours(S,{preferRooms:!!r.whole}),localContours=L=>L.map(P=>P.map(p=>local([...p,0]))),footprintLoops=localContours(footprint.loops),footprintVoids=localContours(footprint.voids);
 const slabView=showSlabs?slabProfiles(S,{local,w,d,near,height:h,footprintLoops,footprintVoids,roomWhole:!!r.whole,assumedThickness:slabThickness,floorOverhang,roofOverhang}):{profiles:[],source:false},slabBelow=Math.max(0,...slabView.profiles.map(q=>-q.z0)),slabAbove=Math.max(0,...slabView.profiles.map(q=>q.z1-h)),slabLeft=Math.max(0,...slabView.profiles.map(q=>-q.a)),slabRight=Math.max(0,...slabView.profiles.map(q=>q.b-w)),levelPad=levelMarks?58*U:0;
 const scale=Math.min((W-46*U-levelPad)/(Math.max(fixedPlan?Math.max(pw,pd):w,w+slabLeft+slabRight)+.36),(H-104*U)/(pd+h+.6+slabBelow+slabAbove));
 const x0=(W-(w+slabLeft+slabRight)*scale)/2+slabLeft*scale,px0=(W-pw*scale)/2,y0=38*U+Math.max(0,H-110*U-(pd+h+slabBelow+slabAbove)*scale)*.38,foot=y0+pd*scale,top=foot+37*U+slabAbove*scale,bottom=top+h*scale;
 const plan=(x,y)=>{const [u,v]=upperLocal([x,y,0]);return [px0+u*scale,foot-v*scale]};
 const roofless=!!r.whole;
 const cropFloor=(L,front=0,z=0)=>L.map(P=>{let V=P.map(q=>[q[0],q[1],z]);for(const [i,b,sign] of [[0,0,1],[0,w,-1],[1,front,1],[1,d,-1]])V=clip(V,i,b,sign);return V}).filter(P=>P.length>2);
 // A luminance mask only exposes the white footprint. Keep identical paths,
 // but avoid asking Chromium to allocate a paper-sized bitmap for every floor.
 // Intersect the padded projected footprint with the former page mask bounds.
 const footprintProjection=(L,fn,front=0,z=0)=>cropFloor(L,front,z).map(P=>P.map(fn));
 const footprintPath=L=>L.map(P=>'M'+P.map(xy).join('L')+'Z').join('');
 const floorMask=(id,fn,front=0,z=0)=>{
  const white=footprintProjection(footprintLoops,fn,front,z),black=footprintProjection(footprintVoids,fn,front,z);
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const P of white)for(const [x,y] of P){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
  // Two full millimetres of bleed include rounding and anti-aliasing.
  const x=Math.max(0,Math.floor(left-2)),y=Math.max(0,Math.floor(top-2)),X=Math.min(W,Math.ceil(right+2)),Y=Math.min(H,Math.ceil(bottom+2));
  const box=Number.isFinite(x+y+X+Y)&&X>x&&Y>y?[x,y,X-x,Y-y]:[0,0,W,H];
  return '<mask id="'+id+'" maskUnits="userSpaceOnUse" x="'+box[0]+'" y="'+box[1]+'" width="'+box[2]+'" height="'+box[3]+'" mask-type="luminance"><path d="'+footprintPath(white)+'" fill="#ffffff" fill-rule="'+(footprint.union?'nonzero':'evenodd')+'"/><path d="'+footprintPath(black)+'" fill="#000000" fill-rule="nonzero"/></mask>';
 };
 const proj=([x,y,z])=>{const k=eye/(eye+y-near);return [x0+(w/2+(x-w/2)*k)*scale,bottom-(oh+(z-oh)*k)*scale]};
 const floorPlanProjection=p=>{const [x,y]=upperFromLocal(p);return [px0+x*scale,foot-y*scale]};
 const X=x0+w*scale,pX=px0+pw*scale,thin=F((look==='warmstudy'?.15:.16)*U),pale=mix(ink,paper,look==='warmstudy'?.24:.46),wood=look==='stone'?'#c5a37d':st.inks[1];
 const tile=st.tile||(look==='stone'?'#b9c9c4':mix(st.inks[2],paper,.64));
 const zone=r.kind||roomKind(r,extra.filter(e=>e.x>=r.box[0]&&e.x<=r.box[1]&&e.y>=r.box[2]&&e.y<=r.box[3])),wetRoom=zone==='bath'||zone==='kitchen';
 const floor=st.rooms?.[zone]?.[0]||st.floor?.[0]||st.ground;
 const measuredRooms=S.rooms.filter(q=>q.spans?.length).map(q=>({...q,z:q.z||0,h}));
 const model=build({type:'blank',ground:'none',extra:extra.map(e=>e.o==='wall'?{...e,p:{...e.p,h}}:e)});
 const within=(x,y)=>{const p=local([x,y]);return p[0]>=-.2&&p[0]<=w+.2&&p[1]>=-.2&&p[1]<=d+.2};
 const windows=windowOpenings(model,measuredRooms).filter(q=>within(q.x,q.y)),lamps=objectLights?objectLamps(model,measuredRooms).filter(q=>within(q.x,q.y)):[];
 const exteriorGlass=(p,e)=>clouds&&!curtains&&p.k==='window'&&p.c===6&&windows.some(q=>{const x=(p.x??e.x)-q.x,y=(p.y??e.y)-q.y;return Math.abs(x*q.u[0]+y*q.u[1])<=q.w/2+.12&&Math.abs(x*q.n[0]+y*q.n[1])<q.th/2+.18});
 const lighting=lamps.map(q=>({...q,local:local([q.x,q.y,q.z])}));
 // Direct sunlight projects the real solids through recognized apertures, not
 // a single convex footprint per item. Use the same model in both sheet views.
 const allParts=solids(model.parts),solarWindows=direction?windows.filter(q=>apertureBeam(q,direction)):windows,detailSun=sunlight&&sunPower>0&&!curtains&&solarWindows.length?solarProjector(solarWindows,allParts,{local,rot,faces,slope:solarSlope,height:h,direction}):null;
 const wallProject=wallLight&&!curtains?makeWindowWallLight(windows,allParts,{local,rot,faces,height:h},{angle:wallLightAngle,power:Math.max(0,Math.min(1,(+wallLightStrength||0)/100)),ink:wallLightColor}):null;
 const detailLight=(V,N,p,project,shadowOnly=false)=>wallLight?(shadowOnly?'':wallProject?.(V,N,p,project)||''):detailSun?solarDetailSVG(detailSun(V,N,p,shadows&&str>0,shadowOnly?0:(p?.k==='wall'?.1:0)),project,{lightInk:solarInk,shadowInk,power:sunPower,strength:str,clearGlass,shadowOnly,detailed:enhanced,hardContrast:!!st.solarContrast,surface:p?.k==='wall'?'wall':p?'object':'floor',owner:p?(extra[p.own-1]?.o||p.k):'floor'}):'';
 // Project rays from the actual low/high edges of each recognized glass aperture.
 // Clip to its measured room spans and the selected view bounds; opaque modeled
 // furniture is painted over these floor footprints. Presentation-only lighting.
 function sunPatches(q,front=0,inset=0){
  const P=apertureFloorPatch(q,{local,rot,slope:solarSlope,height:h,direction,inset});if(P.length<3)return [];
  const result=[];
  for(const b of q.room.spans||[]){const [x,X,y,Y]=limits(corners([b.x0,b.x1,b.y0,b.y1]).map(p=>local([...p,0])));let V=P;for(const [i,b,s] of [[0,Math.max(0,x),1],[0,Math.min(w,X),-1],[1,Math.max(front,y),1],[1,Math.min(d,Y),-1]])V=clip(V,i,b,s);if(V.length>=3)result.push(V)}
  return result;
 }
 const cutPen='stroke="'+ink+'" stroke-width="'+F(.17*U)+'"';
 const fmt=v=>v.toFixed(2).replace('.',es?',':'.'),name=(r.whole&&wholeLabel)||r.name?.[es?'es':'en']||L('Interior','Interior');
 const border=Math.min(.15*scale,5*U),xL=x0-border,xR=X+border,pxL=px0-border,pxR=pX+border;
 const grades=new Map(),di='section-detail',grade=(base,N)=>{const key=base+'|'+(Math.abs(N[2])>.8?'top':N[0]>0?'right':'left');if(!grades.has(key)){const id=di+'-g'+grades.size,a=detailTone(base,paper,Math.abs(N[2])>.8?.22:.13),b=detailTone(base,ink,N[0]<0?.19:.11);grades.set(key,{id,svg:'<linearGradient id="'+id+'" x1="0" y1="0" x2="'+(N[0]>0?'0.8':'1')+'" y2="1"><stop stop-color="'+a+'"/><stop offset=".48" stop-color="'+base+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>'})}return 'url(#'+grades.get(key).id+')'};
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'mm" height="'+H+'mm" viewBox="0 0 '+W+' '+H+'" font-family="Arial, sans-serif" fill="'+ink+'" stroke-linejoin="round" data-view="'+(perspectivePlan?'perspective-section':'section')+'" data-room-kind="'+zone+'"'+(S.activeLevel?' data-level-rank="'+F(S.activeLevel.rank)+'" data-level-z="'+F(S.activeLevel.z)+'"':'')+(enhanced?' data-enhanced="true"':'')+'>',
  '<defs><clipPath id="floorCrop">'+rect(pxL,y0-border,pxR-pxL,foot-y0+2*border,paper)+'</clipPath><clipPath id="secCrop">'+rect(x0,top,w*scale,h*scale,paper)+'</clipPath>'+floorMask('realPlanFloor',floorPlanProjection)+floorMask('realSectionFloor',proj,near)+floorMask('realSectionCeiling',proj,near,h),
  ...(showSlabs?['<pattern id="sectionSlabHatch" width="'+F(3*U)+'" height="'+F(3*U)+'" patternUnits="userSpaceOnUse">'+line([0,3*U],[3*U,0],'stroke="'+ink+'" stroke-width="'+F(.15*U)+'" stroke-opacity=".65"')+'</pattern>']:[]),
  '<linearGradient id="glass" x2="0.3" y2="1"><stop stop-color="#f9ffff"/><stop offset="1" stop-color="'+st.inks[6]+'"/></linearGradient>',
  '<linearGradient id="shade" x2="0" y2="1"><stop stop-color="'+shadowInk+'" stop-opacity="'+F(str*.425)+'"/><stop offset=".18" stop-opacity="0"/><stop offset=".8" stop-opacity="0"/><stop offset="1" stop-color="'+shadowInk+'" stop-opacity="'+F(str*.3)+'"/></linearGradient>',
  '<radialGradient id="fixtureGlow"><stop stop-color="#fff4cf" stop-opacity=".46"/><stop offset="1" stop-color="#fff4cf" stop-opacity="0"/></radialGradient>',
  '<pattern id="timber" width="'+F(1.8*U)+'" height="'+H+'" patternUnits="userSpaceOnUse">'+rect(0,0,1.8*U,H,wood,'stroke="none"')+line([0,0],[0,H],'stroke="'+mix(wood,ink,.38)+'" stroke-width="'+thin+'"')+'</pattern>'+(enhanced?detailPatterns(di,U,ink)+'<!--DETAIL_GRADES-->':'')+'</defs>',rect(0,0,W,H,paper)];
 function dim(x,y,len,v,angle=0){
  if(!dimensions)return;
  out.push('<g transform="translate('+xy([x,y])+') rotate('+angle+')" stroke="'+pale+'" stroke-width="'+thin+'">',line([0,0],[len,0]));
  for(const t of [0,len])out.push(line([t,-1.5*U],[t,2.7*U]),line([t-.85*U,.85*U],[t+.85*U,-.85*U]));
  out.push(txt(len/2,-1.5*U,fmt(v),3*U,'text-anchor="middle" stroke="none"'),'</g>');
 }
 let cutRail=[];
 function northMark(project){if(!showNorth)return;const [nx,ny]=northVector(northTurn),cx=(r.box[0]+r.box[1])/2,cy=(r.box[2]+r.box[3])/2,A=project([cx,cy,0]),B=project([cx+nx,cy+ny,0]),N=projectedNorthAngle(A,B,northTurn),mx=W-15*U,my=24*U;
  out.push('<g data-styles-north="true" data-north-turn="'+F(northTurn)+'" data-north-basis="'+esc(northBasis)+'" data-north-screen="'+F(N.angle)+'" aria-label="'+L('North arrow','Marca norte')+'">'+northSVG(mx,my,3.9*U,N.angle,{ink,paper,pen:.22*U})+txt(mx,my+9*U,L('NORTH','NORTE')+' '+F(northTurn)+'°',2.2*U,'text-anchor="middle"')+'</g>')}
 function sectionMark(A,B,dirA,dirB,projected=false){
  const p=(v,D)=>{const len=Math.hypot(D[0]-v[0],D[1]-v[1])||1,u=[(D[0]-v[0])/len,(D[1]-v[1])/len],n=[-u[1],u[0]],end=[v[0]+u[0]*4*U,v[1]+u[1]*4*U],base=[v[0]+u[0]*.5*U,v[1]+u[1]*.5*U];return poly([end,[base[0]+n[0]*1.6*U,base[1]+n[1]*1.6*U],[base[0]-n[0]*1.6*U,base[1]-n[1]*1.6*U]],ink,'stroke="'+paper+'" stroke-width="'+F(.23*U)+'"')+txt(v[0]-u[0]*3*U,v[1]-u[1]*3*U,'A',3.8*U,'font-weight="bold" text-anchor="middle" stroke="'+paper+'" stroke-width="'+F(.85*U)+'" paint-order="stroke"')};
  out.push('<g data-section-mark="A–A"'+(projected?' data-perspective-cut="true"':'')+'>',line(A,B,'stroke="'+paper+'" stroke-width="'+F(.95*U)+'" stroke-opacity=".9"'),line(A,B,'stroke="'+ink+'" stroke-dasharray="5 1 1 1" stroke-width="'+F(.43*U)+'"'),p(A,dirA),p(B,dirB),'</g>');
 }
 const tag=(y,t)=>out.push(txt(12*U,y,t,3*U,'letter-spacing="'+F(.45*U)+'" font-weight="bold"'));
 tag(12*U,perspectivePlan?L('01   PERSPECTIVE PLAN · NOT TO SCALE','01   PLANTA EN PERSPECTIVA · SIN ESCALA'):L('01   FLOOR PLAN','01   PLANTA'));
 out.push(txt(W-12*U,12*U,(areas&&r.area?fmt(r.area)+' m²'+(dimensions?'    /    ':''):'')+(dimensions?L('Dimensions in m','Cotas en m'):''),3*U,'text-anchor="end"'));
 if(perspectivePlan){
  // Real pinhole projection of the same room model, pitched 12° from vertical.
  // Wall solids are clipped at a declared presentation height so furniture stays visible.
  const tilt=12*D,cs=Math.cos(tilt),sn=Math.sin(tilt),distance=Math.max(pw,pd,h)*2.8,wallCut=Math.min(1.05,h);
  const camera=[pw/2,pd/2-distance*sn,distance*cs],raw=([x,y,z])=>{const k=distance/(distance+(y-pd/2)*sn-z*cs);return [(x-pw/2)*k,-((y-pd/2)*cs+z*sn)*k]};
  const bounds=limits([-.18,pw+.18].flatMap(x=>[-.18,pd+.18].flatMap(y=>[0,h].map(z=>raw([x,y,z]))))),[l,R,t,bot]=bounds;
  const k=Math.min((W-42*U)/(R-l),(foot-y0-4*U)/(bot-t)),cx=W/2-k*(l+R)/2,cy=(y0+foot)/2-k*(t+bot)/2;
  const P=q=>{const [x,y]=raw(q);return [cx+x*k,cy+y*k]},Pcut=q=>P(upperFromLocal(q)),shape=(V,color,attr='')=>poly(V.map(P),color,attr),trace=(p,q,pen)=>line(P(p),P(q),pen);
  const surfaces=[],floorV=[[0,0,0],[pw,0,0],[pw,pd,0],[0,pd,0]],pen='stroke="'+mix(floor,ink,.22)+'" stroke-width="'+F(.12*U)+'"';
  out.push('<defs>'+floorMask('realOverheadFloor',Pcut)+'</defs>','<g data-perspective-plan="true" data-projection="pinhole" data-wall-cut-m="'+F(wallCut)+'"><g data-real-floor="overhead" mask="url(#realOverheadFloor)">',shape(floorV,enhanced?grade(roomLights?mix(floor,'#fff5df',.20):floor,[0,0,1]):roomLights?mix(floor,'#fff5df',.20):floor,cutPen));
  if(roomLights){out.push('<g data-overhead-room-light="true" fill-opacity=".15">');for(const q of measuredRooms)for(const b of q.spans){let V=corners([b.x0,b.x1,b.y0,b.y1]).map(p=>upperLocal([...p,0]));for(const [i,b,s] of [[0,0,1],[0,pw,-1],[1,0,1],[1,pd,-1]])V=clip(V,i,b,s);if(V.length>=3)out.push(shape(V,'#fff2d0','stroke="none"'))}out.push('</g>')}
  if(enhanced)out.push(shape(floorV,'url(#'+di+'-'+(look==='warmstudy'||look==='oak'?'wood':'stone')+')','stroke="none" data-detail-floor="true"'));
  if(!['blueline','techgrey','maquette'].includes(look)){
   for(let x=.6;x<pw;x+=.6)out.push(trace([x,0,0],[x,pd,0],pen));
   for(let y=.6;y<pd;y+=.6)out.push(trace([0,y,0],[pw,y,0],pen));
  }
  const ps=allParts,depth=V=>V.reduce((q,v)=>q+(v[1]-pd/2)*sn-v[2]*cs,0)/V.length;
  if(sunlight&&sunPower>0&&!curtains){out.push('<g data-overhead-sunlight="true" fill-opacity="'+F(sunPower*(st.solarContrast?(clearGlass?.94:.60):(clearGlass?.78:.48)))+'">');for(const q of solarWindows)for(const V of sunPatches(q))out.push(shape(V.map(upperFromLocal),solarInk,'data-sun-aperture="'+(q.curtainWall?'curtain-wall':'window')+'" stroke="'+mix(solarInk,paper,.55)+'" stroke-width="'+F(.6*U)+'" stroke-opacity="'+F(.7*sunPower)+'"'));for(const q of solarWindows)for(const V of sunPatches(q,0,.075))out.push(shape(V.map(upperFromLocal),mix(solarInk,'#ffffff',.08),'data-sun-core="true" fill-opacity="'+F(sunPower*(st.solarContrast?(clearGlass?.98:.68):(clearGlass?.84:.62)))+'" stroke="none"'));out.push('</g>')}
  if(shadows&&detailSun)out.push('<g data-overhead-shadows="true" data-directional-solar="true">',detailLight(floorV.map(fromUpper),[0,0,1],null,Pcut,true),'</g>');
  if(shadows&&!detailSun){out.push('<g data-overhead-shadows="true" fill-opacity="'+F(str*.6)+'" stroke="none">');for(const p of ps){const e=extra[p.own-1];if(!e||p.k==='wall'||p.k==='slab'||p.k==='window'||p.k==='door'||!within(e.x,e.y))continue;const V=[];faces(p,F=>{for(const v of F){const [x,y,z]=upperLocal(v);if(z>=0&&z<=h)V.push([x+Math.min(z,1.8)*.22*solarSlope,y-Math.min(z,1.8)*.34*solarSlope,0])}});let C=hull(V);for(const [i,b,s] of [[0,0,1],[0,pw,-1],[1,0,1],[1,pd,-1]])C=clip(C,i,b,s);if(C.length>=3)out.push(shape(C,shadowInk))}out.push('</g>')}
  out.push('</g>');
  for(const p of [...ps,...(curtains?curtainParts(model,measuredRooms):[])]){
   const e=p.stylesCurtain?{o:'curtain',x:p.x,y:p.y}:extra[p.own-1];if(!e||p.k==='slab')continue;
   const wall=p.k==='wall',opening=overheadOpeningKind(p,e),glass=p.c===6,cap=wall||opening?wallCut:h,intersections=[],paint=[],capPart=wall||opening&&p.t==='box'&&p.z<cap-1e-7&&p.z+p.h>cap+1e-7;
   if(!wall&&!within(e.x,e.y))continue;
   const bounds=[[0,-.18,1],[0,pw+.18,-1],[1,-.18,1],[1,pd+.18,-1],[2,0,1],[2,cap,-1]];
   faces(p,(face,N0,curve)=>{
    let V=face.map(upperLocal),N=[...upperRot(N0[0],N0[1]),N0[2]];
    if(capPart)for(let j=0;j<V.length;j++){const a=V[j],b=V[(j+1)%V.length];if((a[2]<cap)!==(b[2]<cap))intersections.push(a.map((q,i)=>q+(b[i]-q)*(cap-a[2])/(b[2]-a[2])))}
    if(N.reduce((sum,v,i)=>sum+v*(camera[i]-V[0][i]),0)<=1e-6)return;
    for(const [i,b,s] of bounds){V=clip(V,i,b,s);if(V.length<3)return}
    if(p.hobGraphic){paint.push({xy:V.map(P),depth:depth(V)});return}
    let color=wall?(N[2]>.8?dark:mix(st.wallSide||st.paper,ink,N[0]<0?.23:.12)):st.inks[p.c]||st.inks[0];
    if(roomLights)color=mix(color,'#fff5df',.13);
    if(objectLights)for(const q of lighting){const m=V.reduce((a,v)=>a.map((x,i)=>x+v[i]/V.length),[0,0,0]),d2=m.reduce((a,v,i)=>a+(v-upperFromLocal(q.local)[i])**2,0);if(d2<5)color=mix(color,'#fff0c7',.23/(1+d2))}
    const material=enhanced&&!wall&&!glass?patternFor(p.visualMaterial||detailMaterial(e.o)):null,attr=curve?'stroke="none"':cutPen;
    const beam=glass?'':detailLight(V.map(fromUpper),toSectionNormal(N),p,Pcut);
    let path=shape(V,glass?'url(#glass)':enhanced&&!wall?grade(color,N):color,beam&&!curve?'stroke="none"':attr)+beam;
    if(material)path+=shape(V,'url(#'+di+'-'+material+')','stroke="none" data-detail-plan-material="true"');
    if(beam&&!curve)path+=shape(V,'none',cutPen);
    if(glass)path=(exteriorGlass(p,e)?shape(V,'url(#windowClouds)','data-window-clouds="true" stroke="none"'):'')+'<g data-overhead-glazing="true" opacity="'+(p.k==='window'&&clearGlass?.14:.65)+'">'+path+'</g>';
    if(opening)path='<g data-overhead-opening-kind="'+opening+'" data-opening-owner="'+(p.own||0)+'" data-opening-z-max="'+F(Math.max(...V.map(q=>q[2])))+'">'+path+'</g>';
    surfaces.push({depth:depth(V),path});
   });
   if(paint.length)surfaces.push({depth:paint.reduce((s,q)=>s+q.depth,0)/paint.length,path:hobGraphicPath(paint.map(q=>q.xy),st.inks[p.c]||st.inks[0])});
   if(capPart&&intersections.length>=3){let V=hull(intersections);for(const [i,b,s] of bounds.slice(0,4))V=clip(V,i,b,s);if(V.length>=3){const cross=wall?shape(V,dark,cutPen+' data-overhead-wall-cap="true"'):shape(V,glass?st.inks[6]:st.inks[p.c]||dark,cutPen+' data-overhead-opening-cap="'+opening+'" data-opening-owner="'+(p.own||0)+'" data-opening-z-max="'+F(cap)+'"'+(glass&&clearGlass?' fill-opacity=".22"':''));surfaces.push({depth:depth(V),path:cross})}}
  }
  out.push('<g data-overhead-solids="true">',surfaces.sort((a,b)=>b.depth-a.depth).map(q=>q.path).join(''),'</g>');
  if(objectLights){out.push('<g data-overhead-lights="true">');for(const q of lighting){if(q.local[2]<0||q.local[2]>h)continue;const v=Pcut(q.local);out.push('<circle cx="'+F(v[0])+'" cy="'+F(v[1])+'" r="'+F(5*U)+'" fill="url(#fixtureGlow)"/>')}out.push('</g>')}
  if(areas){out.push('<g data-room-areas="true">');for(const q of measuredRooms){const b=q.spans.reduce((a,v)=>v.wx*v.wy>a.wx*a.wy?v:a),v=upperLocal([(b.x0+b.x1)/2,(b.y0+b.y1)/2,0]);if(v[0]<0||v[0]>pw||v[1]<0||v[1]>pd||!(q.area>0))continue;const p=P(v),size=3*U,attr='text-anchor="middle" stroke="'+paper+'" stroke-width="'+F(.7*U)+'" paint-order="stroke"';out.push(txt(p[0],p[1],(q.name?.[es?'es':'en']||L('Room','Ambiente')).slice(0,26),size,attr),txt(p[0],p[1]+size*1.2,fmt(q.area)+' m²',size*.9,attr))}out.push('</g>')}
  const dimP=(a,b,metres)=>{if(!dimensions)return;const A=P(a),B=P(b),x=(A[0]+B[0])/2,y=(A[1]+B[1])/2,attr='stroke="'+ink+'" stroke-width="'+thin+'"';out.push('<g data-dim-metres="'+F(metres)+'">',line(A,B,attr),...([A,B].map(p=>line([p[0]-U,p[1]+U],[p[0]+U,p[1]-U],attr))),txt(x,y-1.5*U,fmt(metres)+' m',3*U,'text-anchor="middle" font-weight="bold" stroke="'+paper+'" stroke-width="'+F(.7*U)+'" paint-order="stroke"'),'</g>')};
  dimP([0,-.36,0],[pw,-.36,0],pw);dimP([-.36,0,0],[-.36,pd,0],pd);
  cutRail=Array.from({length:17},(_,i)=>Pcut([w/2,d*i*.05,0]));
  const A=Pcut([-.20,near,0]),B=Pcut([w+.20,near,0]);
  sectionMark(A,B,Pcut([-.20,near+.45,0]),Pcut([w+.20,near+.45,0]),true);out.push('</g>');northMark(p=>P(upperLocal(p)));
  out.push(txt(12*U,foot+9*U,L('Walls cut for presentation at ','Muros cortados para presentación a ')+fmt(wallCut)+' m',2.8*U));
 }else{
 dim(px0,y0-border-14*U,pw*scale,pw);dim(pxL-7*U,foot,pd*scale,pd,-90);
 // Cadena de cotas de las piezas que se apoyan en el muro del fondo.
 if(!fixedPlan||turn===0){const marks=[0];
 for(const e of extra){
  if(!wet.test(e.o)&&!['window','door','wardrobe'].includes(e.o))continue;
  const [x,y]=local([e.x,e.y]),ang=(e.r||0)*D-turn*Math.PI/2;
  if(y<Math.max(near,d-.64)||y>d+.15||x<0||x>w)continue;
  const half=(Math.abs(Math.cos(ang))*(e.p?.w||0)+Math.abs(Math.sin(ang))*(e.p?.d||0))/2;
  if(half>.05)marks.push(x-half,x+half);
 }
 let start=0;
 for(const t of marks.sort((a,b)=>a-b).concat(w)){
  if((t-start)*scale<12*U||t!==w&&(w-t)*scale<12*U)continue;
  if(t<w||start>0)dim(x0+start*scale,y0-border-6*U,(t-start)*scale,t-start);
  start=t;
 }}
 out.push('<g data-floor="true" clip-path="url(#floorCrop)"><g data-real-floor="orthogonal" mask="url(#realPlanFloor)">',rect(px0,y0,pw*scale,pd*scale,enhanced?grade(mix(floor,paper,.38),[0,0,1]):mix(floor,paper,.38)));if(enhanced)out.push(rect(px0,y0,pw*scale,pd*scale,'url(#'+di+'-'+(look==='warmstudy'||look==='oak'?'wood':'stone')+')','stroke="none" data-detail-plan-floor="true"'));if(roomLights){out.push('<g data-plan-room-light="true" fill-opacity=".14">');for(const q of measuredRooms)for(const b of q.spans)out.push(poly(corners([b.x0,b.x1,b.y0,b.y1]).map(p=>plan(...p)),'#fff2d0','stroke="none"'));out.push('</g>')}
 if(!['blueline','techgrey','maquette'].includes(look)){
  const pen='stroke="'+mix(floor,ink,.16)+'" stroke-width="'+F(.11*U)+'"';
  for(let u=.6;u<pw;u+=.6)out.push(line([px0+u*scale,y0],[px0+u*scale,foot],pen));
  for(let v=.6;v<pd;v+=.6)out.push(line([px0,y0+v*scale],[pX,y0+v*scale],pen));
 }
 if(detailSun){
  const footprint=[];
  for(const p of allParts){
   const e=extra[p.own-1];if(!e||!within(e.x,e.y)||!['furniture','plant','tree','person'].includes(p.k)||p.c===6)continue;
   faces(p,(V,N)=>{if(N[2]>.25&&V.every(v=>v[2]>=-.02&&v[2]<=h+.02))footprint.push(poly(V.map(v=>plan(v[0],v[1])),'#000000','stroke="none"'))});
  }
  out.push('<defs><mask id="planSolarMask" maskUnits="userSpaceOnUse" x="'+F(px0)+'" y="'+F(y0)+'" width="'+F(pw*scale)+'" height="'+F(pd*scale)+'" style="mask-type:luminance">',rect(px0,y0,pw*scale,pd*scale,'#ffffff','stroke="none"'),...footprint,'</mask></defs><g data-plan-solar-mask="true" mask="url(#planSolarMask)">');
 }
 if(sunlight&&sunPower>0&&!curtains){out.push('<g data-plan-sunlight="true" fill-opacity="'+F(sunPower*(st.solarContrast?(clearGlass?.94:.60):(clearGlass?.78:.48)))+'" stroke="none">');for(const q of solarWindows)for(const V of sunPatches(q))out.push(poly(V.map(floorPlanProjection),solarInk,'data-sun-aperture="'+(q.curtainWall?'curtain-wall':'window')+'" stroke="'+mix(solarInk,paper,.55)+'" stroke-width="'+F(.6*U)+'" stroke-opacity="'+F(.7*sunPower)+'"'));for(const q of solarWindows)for(const V of sunPatches(q,0,.075))out.push(poly(V.map(floorPlanProjection),mix(solarInk,'#ffffff',.08),'data-sun-core="true" fill-opacity="'+F(sunPower*(st.solarContrast?(clearGlass?.98:.68):(clearGlass?.84:.62)))+'" stroke="none"'));out.push('</g>')}
 if(shadows&&detailSun)out.push('<g data-plan-directional-shadows="true">',detailLight([[0,0,0],[w,0,0],[w,d,0],[0,d,0]],[0,0,1],null,floorPlanProjection,true),'</g>');
 if(detailSun)out.push('</g>');
 if(enhanced&&shadows){out.push('<g data-detail-plan-contact="true" fill-opacity="'+F(str*.32)+'" stroke="none">');for(const i of S.items){if(i.tree)continue;for(const loop of i.loops||[]){if(loop.length>2)out.push(poly(loop.map(p=>{const [x,y]=plan(...p);return [x+.55*U,y+.85*U]}),shadowInk))}}out.push('</g>')}
 out.push('</g>');
 for(const pts of S.pieces)out.push(poly(pts.map(p=>plan(...p)),dark,cutPen));
 const lines=(segs,color,width)=>{
  const path=[];
  for(const [x,y,X,Y] of segs){
   const p=plan(x,y),q=plan(X,Y);
   if(Math.min(p[0],q[0])>pxR||Math.max(p[0],q[0])<pxL||Math.min(p[1],q[1])>foot+border||Math.max(p[1],q[1])<y0-border)continue;
   path.push('M'+xy(p)+'L'+xy(q));
  }
  out.push('<path fill="none" stroke="'+color+'" stroke-width="'+F(width*U)+'" d="'+path.join('')+'"/>');
 };
 lines(S.lines.map(q=>q.s),pale,.16);
 for(const i of S.items){if(enhanced&&i.loops?.length&&!i.tree){const kind=detailMaterial(i.o||i.from),k=patternFor(kind);out.push('<g data-detail-plan-item="'+kind+'">');const d=i.loops.map(P=>'M'+P.map(p=>xy(plan(...p))).join('L')+'Z').join('');out.push('<path d="'+d+'" fill-rule="evenodd" fill="'+grade(mix(st.inks[1],paper,.58),[0,0,1])+'" stroke="none" opacity=".72"/>');if(k)out.push('<path d="'+d+'" fill-rule="evenodd" fill="url(#'+di+'-'+k+')" stroke="none"/>');lines(i.lines,ink,.20);out.push('</g>')}else lines(i.lines,ink,.2)}
 if(areas){out.push('<g data-room-areas="true">');for(const q of measuredRooms){const b=q.spans.reduce((a,v)=>v.wx*v.wy>a.wx*a.wy?v:a),p=plan((b.x0+b.x1)/2,(b.y0+b.y1)/2);if(p[0]<px0||p[0]>pX||p[1]<y0||p[1]>foot||!(q.area>0))continue;const size=Math.min(4*U,Math.max(2.5*U,Math.min(b.x1-b.x0,b.y1-b.y0)*scale*.1)),style='text-anchor="middle" stroke="'+paper+'" stroke-width="'+F(.7*U)+'" paint-order="stroke"';out.push(txt(p[0],p[1],(q.name?.[es?'es':'en']||L('Room','Ambiente')).slice(0,26),size,style),txt(p[0],p[1]+size*1.2,fmt(q.area)+' m²',size*.9,style))}out.push('</g>');}
 out.push('</g>');
  cutRail=Array.from({length:17},(_,i)=>floorPlanProjection([w/2,d*i*.05,0]));
  sectionMark(floorPlanProjection([-.20,near,0]),floorPlanProjection([w+.20,near,0]),floorPlanProjection([-.20,near+.45,0]),floorPlanProjection([w+.20,near+.45,0]));northMark(p=>plan(p[0],p[1]));
 }
 tag(foot+20*U,L('02   PERSPECTIVE SECTION   A–A','02   CORTE PERSPECTIVADO   A–A')+(direction&&sunlight?L(' · AZ ',' · AZ ')+F(sunAzimuth)+'° '+L('FROM N','DESDE N'):''));if(direction&&sunlight)out.push('<g data-manual-sun="true" data-sun-azimuth="'+F(sunAzimuth)+'" data-sun-world-angle="'+F(direction.angle)+'" data-sun-apertures="'+solarWindows.length+'"><title>'+L('Illustrative solar azimuth, not geographic time','Azimut solar ilustrativo, sin hora geográfica')+'</title></g>');
 dim(xR+7*U,bottom,h*scale,h,-90);
 const sectionStart=out.length;
 out.push('<g data-section="true" clip-path="url(#secCrop)" stroke="'+ink+'" stroke-width="'+thin+'">');
 const projLine=(p,q,tone=pale)=>line(proj(p),proj(q),'stroke="'+tone+'"');
 const surface=(pts,fill)=>poly(pts.map(proj),fill);
 const plane=z=>[[0,near,z],[w,near,z],[w,d,z],[0,d,z]];
 if(!roofless)out.push('<g mask="url(#realSectionCeiling)" data-assumed-ceiling="true">',surface(plane(h),mix(st.paper,paper,.55)),'</g>');
 out.push('<g data-real-floor="section" mask="url(#realSectionFloor)">',surface(plane(0),enhanced?grade(floor,[0,0,1]):floor));if(enhanced)out.push(poly(plane(0).map(proj),'url(#'+di+'-'+(look==='warmstudy'||look==='oak'?'wood':'stone')+')','data-detail-floor="true" stroke="none"'));
 if(look==='warmstudy'){for(let x=.24;x<w;x+=.24)out.push(projLine([x,near,0],[x,d,0]));for(let row=0,x=0;x<w;row++,x+=.24)for(let y=near+.48+(row%3)*.36;y<d;y+=1.2)out.push(projLine([x,y,0],[Math.min(w,x+.24),y,0]));}else{for(let t=.6;t<w;t+=.6)out.push(projLine([t,near,0],[t,d,0]));for(let t=d-.6;t>near;t-=.6)out.push(projLine([0,t,0],[w,t,0]));}
 const body=[],walls=[],caps=[];
 const back=new Set(),edge=new Set(),parts=allParts,silhouettes=new Map(),contacts=new Map();
 // Directional presentation shadows from real furniture footprints; clip to the room floor.
 // They are illustrative and do not claim a physical lighting calculation.
  if(sunlight&&sunPower>0&&!curtains){out.push('<g data-window-light="true" fill-opacity="'+F(sunPower*(st.solarContrast?(clearGlass?.94:.60):(clearGlass?.78:.48)))+'" stroke="none">');for(const q of solarWindows)for(const V of sunPatches(q,near))out.push(poly(V.map(proj),solarInk,'data-sun-aperture="'+(q.curtainWall?'curtain-wall':'window')+'" stroke="'+mix(solarInk,paper,.55)+'" stroke-width="'+F(.6*U)+'" stroke-opacity="'+F(.7*sunPower)+'"'));for(const q of solarWindows)for(const V of sunPatches(q,near,.075))out.push(poly(V.map(proj),mix(solarInk,'#ffffff',.08),'data-sun-core="true" fill-opacity="'+F(sunPower*(st.solarContrast?(clearGlass?.98:.68):(clearGlass?.84:.62)))+'" stroke="none"'));out.push('</g>')}
 if(shadows){for(const p of parts){const e=extra[p.own-1];if(!e||p.k==='wall'||p.k==='window'||p.k==='door'||p.k==='slab'||!p.own||!within(e.x,e.y))continue;const P=silhouettes.get(p.own)||[];faces(p,V=>{for(const v of V){const [x,y,z]=local(v);if(z>=0&&z<=h)P.push([x+Math.min(z,1.8)*.22*solarSlope,y-Math.min(z,1.8)*.34*solarSlope,0]);if(enhanced&&z>=-.01&&z<=.12){const q=contacts.get(p.own)||[];q.push([x,y,0]);contacts.set(p.own,q)}}});if(P.length)silhouettes.set(p.own,P)}
 if(detailSun)out.push('<g data-cast-shadows="true" data-directional-solar="true">',detailLight(plane(0),[0,0,1],null,proj,true),'</g>');else{out.push('<g data-cast-shadows="true" fill-opacity="'+F(str*.60)+'" stroke="none">');for(const P of silhouettes.values()){let C=hull(P);for(const [i,v,sign] of [[0,0,1],[0,w,-1],[1,near,1],[1,n-m,-1]]){C=clip(C,i,v,sign);if(C.length<3)break}if(C.length>=3)out.push(surface(C,shadowInk))}out.push('</g>')}if(enhanced){out.push('<g data-contact-shadows="true" fill-opacity="'+F(str*.38)+'" stroke="none">');for(const P of contacts.values()){let C=hull(P);for(const [i,v,sign] of [[0,0,1],[0,w,-1],[1,near,1],[1,d,-1]]){C=clip(C,i,v,sign);if(C.length<3)break}if(C.length>=3)out.push(surface(C,shadowInk))}out.push('</g>')}}
 out.push('</g>');
 for(const p of [...parts,...(curtains?curtainParts(model,measuredRooms):[])]){
  const e=p.stylesCurtain?{o:'curtain',x:p.x,y:p.y}:extra[p.own-1];if(!e)continue;
  const wall=p.k==='wall',opening=overheadOpeningKind(p,e),item=e.o,glass=p.c===6;
  if(!wall){
   const [x,y]=local([e.x,e.y]);
   if(x<-.18||x>w+.18||y<-.01||y>d+.2)continue;
  }
  const cross=[],paint=[];
  faces(p,(face,normal,curve)=>{
   let P=face.map(local),N=[...rot(normal[0],normal[1]),normal[2]],V=P[0];
   // Cortar los sólidos que atraviesan A–A, incluso si el centro queda del otro lado.
   if(!wall&&p.t==='box'&&N[2]>.99){
    for(let i=0;i<P.length;i++){
     const [x,y]=P[i],[u,v]=P[(i+1)%P.length];
     if((y<near)!==(v<near))cross.push(x+(u-x)*(near-y)/(v-y));
    }
   }
   if(N[0]*(w/2-V[0])+N[1]*(near-eye-V[1])+N[2]*(oh-V[2])<=.000001)return;
   if(wall&&P.every(q=>q[1]<.2))return;
   for(const [i,bound,sign] of [[0,-.18,1],[0,w+.18,-1],[1,near,1],[1,d+.2,-1],[2,0,1],[2,h,-1]]){
    P=clip(P,i,bound,sign);if(P.length<3)return;
   }
   const depth=P.reduce((s,p)=>s+p[1],0)/P.length;
   const rear=wall&&N[1]<-.99&&depth>d-.24;
   if(rear)back.add(e);
   if(wall&&P.some(q=>Math.abs(q[1]-near)<.1)&&Math.abs(N[0])>.95)edge.add(N[0]>0?0:1);
   if(p.hobGraphic){paint.push({xy:P.map(proj),depth});return}
   const cabinet=['kitchen','basin','wardrobe','dresser','island'].includes(item);
   let color=wall?(rear&&wetRoom?tile:mix(st.wallSide||st.paper,ink,N[0]<0?.18:.06)):st.inks[p.c]||st.inks[0];
   if(roomLights)color=mix(color,'#fff5df',.13);
   for(const q of lighting){const m=P.reduce((a,v)=>a.map((x,i)=>x+v[i]/P.length),[0,0,0]),d2=m.reduce((t,v,i)=>t+(v-q.local[i])**2,0);if(d2<5)color=mix(color,'#fff0c7',.23/(1+d2))}
   const baseFace=mix(color,ink,Math.max(0,.065-N[2]*.09-N[0]*.065)),faceInk=glass?'url(#glass)':cabinet&&p.c===1&&N[1]<-.9?'url(#timber)':enhanced?grade(baseFace,N):baseFace;
   const projected=P.map(proj),beam=glass?'':detailLight(P,N,p,proj);
   let path=poly(projected,faceInk,curve||beam?'stroke="none"':'')+beam;
   if(enhanced&&!wall&&!glass){const kind=p.visualMaterial||detailMaterial(item),k=patternFor(kind);if(k)path+=poly(projected,'url(#'+di+'-'+k+')','data-detail-material="'+kind+'" stroke="none"');if(!curve&&projected.length>2){const e=projected.map((v,i)=>[v,projected[(i+1)%projected.length]]).sort((a,b)=>(a[0][1]+a[1][1])-(b[0][1]+b[1][1]))[0];path+=line(e[0],e[1],'data-detail-edge="true" stroke="'+detailTone(baseFace,paper,.44)+'" stroke-width="'+F(.24*U)+'" stroke-opacity=".7"')}}
   if(rear&&wetRoom){
    path='<g data-wet-rear-finish="true">'+path;
    const [x0,x1,z0,z1]=limits(P.map(([x,,z])=>[x,z]));
    const tint=look==='warmstudy'?mix(tile,ink,.30):st.tile?mix(tile,paper,.42):mix(tile,ink,.27);
    if(look==='warmstudy'){for(let row=0,z=z0;z<z1;row++,z+=.14){if(row)path+=projLine([x0,depth,z],[x1,depth,z],tint);for(let x=x0+(row%2?.14:.28);x<x1;x+=.28)path+=projLine([x,depth,z],[x,depth,Math.min(z+.14,z1)],tint)}}else{for(let x=Math.ceil(x0/.12)*.12;x<x1;x+=.12)path+=projLine([x,depth,z0],[x,depth,z1],tint);for(let z=Math.ceil(z0/.6)*.6;z<z1;z+=.6)path+=projLine([x0,depth,z],[x1,depth,z],tint)}
    path+='</g>';
   }
   if(beam&&!curve)path+=poly(projected,'none','');
   if(rear&&shadows&&!detailSun)path+=surface(P,'url(#shade)');
   const group=wall?walls:body;
   if(opening)path='<g data-section-opening-kind="'+opening+'" data-opening-owner="'+(p.own||0)+'" data-opening-z-max="'+F(Math.max(...P.map(q=>q[2])))+'">'+path+'</g>';
   group.push({depth,path:glass?(exteriorGlass(p,e)?poly(projected,'url(#windowClouds)','data-window-clouds="true" stroke="none"'):'')+'<g data-glazing="'+(p.k==='window'?'window':'other')+'" opacity="'+(p.k==='window'&&clearGlass?.14:item==='shower'?.26:item==='basin'?1:.76)+'">'+path+'</g>':p.stylesCurtain?'<g data-interior-curtain="true">'+path+'</g>':path});
  });
  if(paint.length)body.push({depth:paint.reduce((s,q)=>s+q.depth,0)/paint.length,path:hobGraphicPath(paint.map(q=>q.xy),st.inks[p.c]||st.inks[0])});
  if(cross.length===2){
   const [l,r]=cross.sort((x,y)=>x-y),z=Math.max(0,p.z),end=Math.min(h,p.z+p.h);
   if(r-l>.002&&end>z)caps.push(surface([[l,near,z],[r,near,z],[r,near,end],[l,near,end]],mix(st.inks[p.c]||wood,ink,.28)));
  }
 }
 const draw=list=>list.sort((a,b)=>b.depth-a.depth).map(q=>q.path).join('');
 out.push(draw(walls),shadows&&!detailSun&&!roofless?rect(x0,top,w*scale,h*scale,'url(#shade)','stroke="none" opacity=".48"'):'',draw(body),...caps);
 if(roomLights)out.push('<g data-room-light="true" stroke="none"'+(roofless?' mask="url(#realSectionFloor)"':'')+'>'+rect(x0,top,w*scale,h*scale,'#fff6df','opacity=".075"')+'</g>');
 if(objectLights){out.push('<g data-object-lights="true" stroke="none">');for(const q of lighting){const [x,y,z]=q.local;if(x<0||x>w||y<near||y>d||z>h||z<0)continue;const p=proj(q.local),radius=Math.max(4*U,Math.min(34*U,scale*.65));out.push('<circle cx="'+F(p[0])+'" cy="'+F(p[1])+'" r="'+F(radius)+'" fill="url(#fixtureGlow)"/>')}out.push('</g>')}out.push('</g>');
 for(const i of edge)out.push(rect(i?X:xL,top,border,h*scale,dark,cutPen));
 const cutAt=Math.min(d-.01,near+.08),sections=cutIntervals(footprintLoops,footprintVoids,cutAt,w,footprint.union);for(const [a,b] of sections){const x=x0+a*scale,span=(b-a)*scale;if(!roofless)out.push(rect(x,top-border,span,border,dark,cutPen+' data-presentation-section-edge="true"'));out.push(rect(x,bottom,span,border,dark,cutPen+' data-presentation-section-edge="true"'))}
 // Optional slab profiles live outside the furniture/wall clip. They are
 // cut intervals of source contours or explicitly indicative room footprint.
 if(showSlabs&&slabView.profiles.length){
  out.push('<g data-section-slabs="true">');
  for(const q of slabView.profiles){const x=x0+q.a*scale,y=bottom-q.z1*scale,sw=(q.b-q.a)*scale,sh=(q.z1-q.z0)*scale,assumed=q.basis==='indicative'||q.basis==='indicative-roof'||q.basis==='source-outline';
   const attr='data-section-slab="true" data-slab-basis="'+q.basis+'" data-slab-thickness-m="'+F(q.z1-q.z0)+'" data-slab-z0="'+F(q.z0)+'" data-slab-z1="'+F(q.z1)+'" data-slab-a-m="'+F(q.a)+'" data-slab-b-m="'+F(q.b)+'" data-slab-left-overhang-m="'+F(Math.max(0,-q.a))+'" data-slab-right-overhang-m="'+F(Math.max(0,q.b-w))+'"';
   out.push(rect(x,y,sw,sh,mix(st.paper,ink,.34),attr+' stroke="'+ink+'" stroke-width="'+F(.28*U)+'"'+(assumed?' stroke-dasharray="'+F(1.3*U)+' '+F(.65*U)+'"':'')),rect(x,y,sw,sh,'url(#sectionSlabHatch)','stroke="none"'));
  }
  out.push('</g>');
 }
 if(levelMarks){
  const ref=levelReference(S,levelDatum),elev=v=>Math.abs(v)<.005?'±'+fmt(0):(v>0?'+':'−')+fmt(Math.abs(v)),baseLabel={source:L('DXF reference','Referencia DXF'),manual:L('User reference','Referencia elegida'),model:L('Estimated model level','Nivel modelado estimado'),reference:L('Local reference','Referencia local')}[ref.basis],lx=X+slabRight*scale+(dimensions?14:5)*U;
  const spot=(y,value,key,basis,label,note)=>{
   const pen='stroke="'+ink+'" stroke-width="'+F(.27*U)+'"',paint='stroke="'+paper+'" stroke-width="'+F(.75*U)+'" paint-order="stroke"';
   out.push('<g data-level-mark="'+key+'" data-level-elevation-m="'+F(value)+'" data-level-basis="'+basis+'">',line([X,y],[lx+2.2*U,y],pen),poly([[lx,y],[lx+2.2*U,y-2.3*U],[lx+4.4*U,y]],ink,'stroke="'+paper+'" stroke-width="'+F(.20*U)+'"'),line([lx,y],[lx+25*U,y],pen),txt(lx+5*U,y-1.4*U,label+' '+elev(value)+' m',3.1*U,'font-weight="bold" '+paint),txt(lx+5*U,y+3.1*U,note,2.3*U,paint),'</g>');
  };
  out.push('<g data-section-level-marks="true">');spot(bottom,ref.value,'floor',ref.basis,L('FFL','NPT'),baseLabel);
  spot(top,ref.value+h,'clear-height','selected-height',L('Ceiling','Cielorraso'),L('Selected height (assumed)','Altura elegida (supuesta)'));out.push('</g>');
 }
 const footer=H-19*U;
 if(showSlabs){const profiles=slabView.profiles,bases=new Set(profiles.map(q=>q.basis)),notes=[];
  if(!profiles.length)notes.push(L('No slab contour at this cut.','No hay contorno de losa en este corte.'));
  if(bases.has('indicative'))notes.push(L('Indicative slab · assumed '+fmt(slabThickness)+' m; no structural measurement.','Losa indicativa · supuesta '+fmt(slabThickness)+' m; no es medición estructural.'));
  if(bases.has('indicative-roof'))notes.push(L('Indicative upper slab · assumed '+fmt(slabThickness)+' m over recognised rooms; not a structural measurement.','Losa superior indicativa · supuesta '+fmt(slabThickness)+' m sobre ambientes reconocidos; no es medición estructural.'));
  const f=Math.max(0,...profiles.filter(q=>q.basis==='indicative'&&q.z1<=0.01).map(q=>Math.max(0,-q.a,q.b-w))),r=Math.max(0,...profiles.filter(q=>q.basis==='indicative-roof').map(q=>Math.max(0,-q.a,q.b-w)));
  if(f>0||r>0)notes.push(L('Indicative overhang · lower '+Math.round(f*100)+' cm / upper '+Math.round(r*100)+' cm (exterior only).','Vuelo indicativo · inferior '+Math.round(f*100)+' cm / superior '+Math.round(r*100)+' cm (solo exterior).'));
  if(bases.has('source-outline'))notes.push(L('DXF slab outline · assumed '+fmt(slabThickness)+' m and position.','Contorno de losa DXF · espesor supuesto '+fmt(slabThickness)+' m y posición supuesta.'));
  const measured=[...new Set(profiles.filter(q=>['source-thickness','source-z','source-model-z'].includes(q.basis)).map(q=>fmt(q.z1-q.z0)))].join(' / ');if(bases.has('source-thickness'))notes.push(L('DXF slab thickness '+measured+' m · floor alignment assumed.','Espesor de losa DXF '+measured+' m · referencia al piso supuesta.'));
  if(bases.has('source-z'))notes.push(L('DXF slab '+measured+' m · elevation relative to source FFL.','Losa DXF '+measured+' m · nivel relativo al NPT de origen.'));
  if(bases.has('source-model-z'))notes.push(L('DXF slab '+measured+' m · model floor datum estimated.','Losa DXF '+measured+' m · cota de piso modelada estimada.'));
  out.push('<g data-section-slab-note="true">');let yy=footer-8*U-(notes.length-1)*3.2*U;for(const note of notes){out.push(txt(12*U,yy,note,2.55*U));yy+=3.2*U}out.push('</g>');
 }

 if(!viewport)out.push(line([12*U,footer-5*U],[W-12*U,footer-5*U],'stroke="'+pale+'" stroke-width="'+thin+'"'),
  txt(12*U,footer+2*U,(title||name).slice(0,50),5*U,'font-weight="bold"'),
  txt(12*U,footer+8*U,(subtitle||styleName+L(' · Assumed height',' · Altura supuesta')).slice(0,64),3.2*U),
  txt(W-12*U,footer+2*U,(studio||'Blackline Styles').slice(0,32),3.8*U,'text-anchor="end"'),
  txt(W-12*U,footer+8*U,L('Section height ','Altura del corte ')+fmt(h)+' m',3.1*U,'text-anchor="end"'));else out.push(txt(12*U,H-6*U,L('Section height (assumed) ','Altura del corte (supuesta) ')+fmt(h)+' m',2.8*U));out.push('</svg>');
 const solarCut=/data-solar-face-light="true"|data-sun-aperture=/.test(out.slice(sectionStart).join(''));
 return {solarCut,svg:out.join('').replace('<!--DETAIL_GRADES-->',[...grades.values()].map(q=>q.svg).join('')),W,H,fits:true,scale,faces:body.length+caps.length,back:back.size,fixtures:lamps.length,windows:windows.length,sunApertures:solarWindows.length,manualSun:!!direction,floorContours:footprint.loops.length,cutRail,slabCount:slabView.profiles.length};
}
