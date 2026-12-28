/* Una misma terna local para planta y corte. En el plano de corte se
   conserva la escala de planta. Los puntos del fondo fugan al ojo. */
import {piecesOf} from '../axo/plan.mjs';
import {build,solids,faces} from '../axo/model.mjs';
import {LOOKS,LOOK_NAMES} from '../axo/looks.js?v=4';
import {curtainParts,objectLamps,windowOpenings} from './presentation.mjs';
import {detailMaterial,detailPatterns,patternFor,tone as detailTone} from './visual-detail.mjs?v=1';

const F=n=>+n.toFixed(3),xy=p=>p.map(F).join(','),D=Math.PI/180;
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const mix=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('');
const poly=(pts,ink,attr='')=>'<polygon points="'+pts.map(xy).join(' ')+'" fill="'+ink+'" '+attr+'/>';
const line=(a,b,s='')=>'<path d="M'+xy(a)+'L'+xy(b)+'" fill="none" '+s+'/>';
const txt=(x,y,s,h,more='')=>'<text x="'+F(x)+'" y="'+F(y)+'" font-size="'+F(h)+'" '+more+'>'+esc(s)+'</text>';
const rect=(x,y,w,h,fill,attr='')=>'<rect x="'+F(x)+'" y="'+F(y)+'" width="'+F(w)+'" height="'+F(h)+'" fill="'+fill+'" '+attr+'/>';
const limits=pts=>[0,1].flatMap(i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))]);
const corners=([a,b,c,d])=>[[a,c],[b,c],[b,d],[a,d]];
const wet=/^(basin|shower|tub|bidet|wc|kitchen|island|fridge|laundrySink|washer)$/;
export function interiorModel(S){
 const extra=piecesOf(S.raised);
 if(!extra.length)return null;
 const rooms=S.rooms.filter(r=>r.area>1&&r.spans?.length).map(r=>{
  const b=r.spans.reduce((best,q)=>q.wx*q.wy>best.wx*best.wy?q:best);
  return {box:[b.x0,b.x1,b.y0,b.y1],name:r.name,area:r.area};
 });
 const [x,y,X,Y]=S.box;
 rooms.push({box:[x,X,y,Y],name:{en:'Whole drawing',es:'Dibujo completo'}});
 for(const r of rooms){
  const [a,b,c,d]=r.box,items=extra.filter(e=>wet.test(e.o)&&e.x>=a-.03&&e.x<=b+.03&&e.y>=c-.03&&e.y<=d+.03);
  r.score=items.length;
  const score=[0,0,0,0];
  for(const e of items){
   const i=((Math.round((e.r||0)/90)%4)+4)%4;
   score[i]+=(e.o==='basin'||e.o==='kitchen'?4:1)*(e.p?.w||.55);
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
export function interiorSheet(data,{W=297,H=420,es=false,room=data.best,side,cut=0,height=2.7,look='stone',title,subtitle,studio,shadows=true,roomLights=false,objectLights=false,clearGlass=false,curtains=false,areas=true,dimensions=true,shadowColor=null,shadowStrength=40,sunlight=false,sunStrength=65,sunColor="#fff1ca",sunAltitude=35,enhanced=false}={}){
 const {S,extra,rooms}=data,r=rooms[room]||rooms[data.best],turn=side??r.side;
 const L=(en,sp)=>es?sp:en,st=Object.hasOwn(LOOKS,look)?LOOKS[look]:LOOKS.stone,ink=st.line,dark=st.cut||ink;
 const safeColor=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f,clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(+v)?+v:a));
 const shadowInk=safeColor(shadowColor,st.shade||ink),str=clamp(shadowStrength,0,100)/100,solarInk=safeColor(sunColor,'#fff1ca'),sunPower=clamp(sunStrength,0,100)/100,solarSlope=1/Math.tan(clamp(sunAltitude,15,75)*D);
 const paper=look==='stone'?'#ffffff':st.paper,styleName=LOOK_NAMES[look]?.[es?1:0]||LOOK_NAMES.stone[es?1:0];
 const c=Math.cos(turn*Math.PI/2),s=Math.sin(turn*Math.PI/2);
 const rot=(x,y)=>[x*c+y*s,y*c-x*s];
 const [a,b,m,n]=limits(corners(r.box).map(p=>rot(...p))),w=b-a,d=n-m;
 if(!(w>.15&&d>.15&&w<=250&&d<=250))throw Error('room bounds');
 const near=d*Math.min(.8,Math.max(0,cut/100)),eye=Math.max(w*.88,d*.9,2.3),oh=Math.min(1.47,height*.55);
 const U=Math.min(W,H)/297,h=height,scale=Math.min((W-46*U)/(w+.36),(H-104*U)/(d+h+.6));
 const x0=(W-w*scale)/2,y0=38*U+Math.max(0,H-110*U-(d+h)*scale)*.38,foot=y0+d*scale,top=foot+37*U,bottom=top+h*scale;
 const local=([x,y,z])=>{const [u,v]=rot(x,y);return [u-a,v-m,z]};
 const plan=(x,y)=>{const [u,v]=local([x,y]);return [x0+u*scale,foot-v*scale]};
 const proj=([x,y,z])=>{const k=eye/(eye+y-near);return [x0+(w/2+(x-w/2)*k)*scale,bottom-(oh+(z-oh)*k)*scale]};
 const X=x0+w*scale,thin=F((look==='warmstudy'?.15:.16)*U),pale=mix(ink,paper,look==='warmstudy'?.24:.46),wood=look==='stone'?'#c5a37d':st.inks[1];
 const tile=st.tile||(look==='stone'?'#b9c9c4':mix(st.inks[2],paper,.64));
 const zone=extra.some(e=>/^(basin|tub|wc|bidet|shower)$/.test(e.o)&&e.x>=r.box[0]&&e.x<=r.box[1]&&e.y>=r.box[2]&&e.y<=r.box[3])?'bath':'kitchen';
 const floor=st.rooms?.[zone]?.[0]||st.floor?.[0]||st.ground;
 const measuredRooms=S.rooms.filter(q=>q.spans?.length).map(q=>({...q,z:q.z||0,h}));
 const model=build({type:'blank',ground:'none',extra:extra.map(e=>e.o==='wall'?{...e,p:{...e.p,h}}:e)});
 const within=(x,y)=>{const p=local([x,y]);return p[0]>=-.2&&p[0]<=w+.2&&p[1]>=-.2&&p[1]<=d+.2};
 const windows=windowOpenings(model,measuredRooms).filter(q=>within(q.x,q.y)),lamps=objectLights?objectLamps(model,measuredRooms).filter(q=>within(q.x,q.y)):[];
 const lighting=lamps.map(q=>({...q,local:local([q.x,q.y,q.z])}));
 const cutPen='stroke="'+ink+'" stroke-width="'+F(.17*U)+'"';
 const fmt=v=>v.toFixed(2).replace('.',es?',':'.'),name=r.name?.[es?'es':'en']||L('Interior','Interior');
 const border=Math.min(.15*scale,5*U),xL=x0-border,xR=X+border;
 const grades=new Map(),di='section-detail',grade=(base,N)=>{const key=base+'|'+(Math.abs(N[2])>.8?'top':N[0]>0?'right':'left');if(!grades.has(key)){const id=di+'-g'+grades.size,a=detailTone(base,paper,Math.abs(N[2])>.8?.22:.13),b=detailTone(base,ink,N[0]<0?.19:.11);grades.set(key,{id,svg:'<linearGradient id="'+id+'" x1="0" y1="0" x2="'+(N[0]>0?'0.8':'1')+'" y2="1"><stop stop-color="'+a+'"/><stop offset=".48" stop-color="'+base+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>'})}return 'url(#'+grades.get(key).id+')'};
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'mm" height="'+H+'mm" viewBox="0 0 '+W+' '+H+'" font-family="Arial, sans-serif" fill="'+ink+'" stroke-linejoin="round" data-view="section"'+(enhanced?' data-enhanced="true"':'')+'>',
  '<defs><clipPath id="floorCrop">'+rect(xL,y0-border,xR-xL,foot-y0+2*border,paper)+'</clipPath><clipPath id="secCrop">'+rect(x0,top,w*scale,h*scale,paper)+'</clipPath>',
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
 const tag=(y,t)=>out.push(txt(12*U,y,t,3*U,'letter-spacing="'+F(.45*U)+'" font-weight="bold"'));
 tag(12*U,L('01   FLOOR PLAN','01   PLANTA'));
 out.push(txt(W-12*U,12*U,(areas&&r.area?fmt(r.area)+' m²'+(dimensions?'    /    ':''):'')+(dimensions?L('Dimensions in m','Cotas en m'):''),3*U,'text-anchor="end"'));
 dim(x0,y0-border-14*U,w*scale,w);dim(xL-7*U,foot,d*scale,d,-90);
 // Cadena de cotas de las piezas que se apoyan en el muro del fondo.
 const marks=[0];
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
 }
 out.push('<g data-floor="true" clip-path="url(#floorCrop)">',rect(x0,y0,w*scale,d*scale,mix(floor,paper,.38)));
 if(!['blueline','techgrey','maquette'].includes(look)){
  const pen='stroke="'+mix(floor,ink,.16)+'" stroke-width="'+F(.11*U)+'"';
  for(let u=.6;u<w;u+=.6)out.push(line([x0+u*scale,y0],[x0+u*scale,foot],pen));
  for(let v=.6;v<d;v+=.6)out.push(line([x0,y0+v*scale],[X,y0+v*scale],pen));
 }
 for(const pts of S.pieces)out.push(poly(pts.map(p=>plan(...p)),dark,cutPen));
 const lines=(segs,color,width)=>{
  const path=[];
  for(const [x,y,X,Y] of segs){
   const p=plan(x,y),q=plan(X,Y);
   if(Math.min(p[0],q[0])>xR||Math.max(p[0],q[0])<xL||Math.min(p[1],q[1])>foot+border||Math.max(p[1],q[1])<y0-border)continue;
   path.push('M'+xy(p)+'L'+xy(q));
  }
  out.push('<path fill="none" stroke="'+color+'" stroke-width="'+F(width*U)+'" d="'+path.join('')+'"/>');
 };
 lines(S.lines.map(q=>q.s),pale,.16);
 for(const i of S.items){if(enhanced&&i.loops?.length&&!i.tree){const kind=detailMaterial(i.o||i.from),k=patternFor(kind);out.push('<g data-detail-plan-item="'+kind+'">');const d=i.loops.map(P=>'M'+P.map(p=>xy(plan(...p))).join('L')+'Z').join('');out.push('<path d="'+d+'" fill-rule="evenodd" fill="'+grade(mix(st.inks[1],paper,.58),[0,0,1])+'" stroke="none" opacity=".72"/>');if(k)out.push('<path d="'+d+'" fill-rule="evenodd" fill="url(#'+di+'-'+k+')" stroke="none"/>');lines(i.lines,ink,.20);out.push('</g>')}else lines(i.lines,ink,.2)}
 if(areas){out.push('<g data-room-areas="true">');for(const q of measuredRooms){const b=q.spans.reduce((a,v)=>v.wx*v.wy>a.wx*a.wy?v:a),p=plan((b.x0+b.x1)/2,(b.y0+b.y1)/2);if(p[0]<x0||p[0]>X||p[1]<y0||p[1]>foot||!(q.area>0))continue;const size=Math.min(4*U,Math.max(2.5*U,Math.min(b.x1-b.x0,b.y1-b.y0)*scale*.1)),style='text-anchor="middle" stroke="'+paper+'" stroke-width="'+F(.7*U)+'" paint-order="stroke"';out.push(txt(p[0],p[1],(q.name?.[es?'es':'en']||L('Room','Ambiente')).slice(0,26),size,style),txt(p[0],p[1]+size*1.2,fmt(q.area)+' m²',size*.9,style))}out.push('</g>');}
 out.push('</g>');
 const cutY=foot-near*scale;
 out.push(line([xL-3*U,cutY],[xR+3*U,cutY],'stroke="'+ink+'" stroke-dasharray="5 1 1 1" stroke-width="'+thin+'"'));
 for(const x of [xL-3*U,xR+3*U])out.push(poly([[x-1.15*U,cutY],[x,cutY-2.6*U],[x+1.15*U,cutY]],ink),txt(x,cutY+4.2*U,'A',3*U,'text-anchor="middle"'));
 tag(foot+20*U,L('02   PERSPECTIVE SECTION   A–A','02   CORTE PERSPECTIVADO   A–A'));
 dim(xR+7*U,bottom,h*scale,h,-90);
 out.push('<g data-section="true" clip-path="url(#secCrop)" stroke="'+ink+'" stroke-width="'+thin+'">');
 const projLine=(p,q,tone=pale)=>line(proj(p),proj(q),'stroke="'+tone+'"');
 const surface=(pts,fill)=>poly(pts.map(proj),fill);
 const plane=z=>[[0,near,z],[w,near,z],[w,d,z],[0,d,z]];
 out.push(surface(plane(0),enhanced?grade(floor,[0,0,1]):floor),surface(plane(h),mix(st.paper,paper,.55)));if(enhanced)out.push(poly(plane(0).map(proj),'url(#'+di+'-'+(look==='warmstudy'||look==='oak'?'wood':'stone')+')','data-detail-floor="true" stroke="none"'));
 if(look==='warmstudy'){for(let x=.24;x<w;x+=.24)out.push(projLine([x,near,0],[x,d,0]));for(let row=0,x=0;x<w;row++,x+=.24)for(let y=near+.48+(row%3)*.36;y<d;y+=1.2)out.push(projLine([x,y,0],[Math.min(w,x+.24),y,0]));}else{for(let t=.6;t<w;t+=.6)out.push(projLine([t,near,0],[t,d,0]));for(let t=d-.6;t>near;t-=.6)out.push(projLine([0,t,0],[w,t,0]));}
 const body=[],walls=[],caps=[];
 const back=new Set(),edge=new Set(),parts=solids(model.parts),silhouettes=new Map(),contacts=new Map();
 // Directional presentation shadows from real furniture footprints; clip to the room floor.
 // They are illustrative and do not claim a physical lighting calculation.
 if(shadows){for(const p of parts){const e=extra[p.own-1];if(!e||p.k==='wall'||p.k==='window'||p.k==='door'||p.k==='slab'||!p.own||!within(e.x,e.y))continue;const P=silhouettes.get(p.own)||[];faces(p,V=>{for(const v of V){const [x,y,z]=local(v);if(z>=0&&z<=h)P.push([x+Math.min(z,1.8)*.22*solarSlope,y-Math.min(z,1.8)*.34*solarSlope,0]);if(enhanced&&z>=-.01&&z<=.12){const q=contacts.get(p.own)||[];q.push([x,y,0]);contacts.set(p.own,q)}}});if(P.length)silhouettes.set(p.own,P)}
 out.push('<g data-cast-shadows="true" fill-opacity="'+F(str*.60)+'" stroke="none">');for(const P of silhouettes.values()){let C=hull(P);for(const [i,v,sign] of [[0,0,1],[0,w,-1],[1,near,1],[1,n-m,-1]]){C=clip(C,i,v,sign);if(C.length<3)break}if(C.length>=3)out.push(surface(C,shadowInk))}out.push('</g>');if(enhanced){out.push('<g data-contact-shadows="true" fill-opacity="'+F(str*.38)+'" stroke="none">');for(const P of contacts.values()){let C=hull(P);for(const [i,v,sign] of [[0,0,1],[0,w,-1],[1,near,1],[1,d,-1]]){C=clip(C,i,v,sign);if(C.length<3)break}if(C.length>=3)out.push(surface(C,shadowInk))}out.push('</g>')}}
 if(sunlight&&!curtains){out.push('<g data-window-light="true" fill-opacity="'+F(sunPower*(clearGlass?.55:.32))+'" stroke="none">');for(const q of windows){const E=local([q.x,q.y,q.z]),u=rot(...q.u),v=rot(...q.n),a=E[0],b=E[1],z0=E[2];if(z0<0||z0>h)continue;const travel=Math.min(3.8,Math.max(.25,z0)*solarSlope),length=Math.min(2.4,q.h*solarSlope),P=[[-1,0],[1,0],[1,1],[-1,1]].map(([s,t])=>[a+u[0]*q.w*s/2+v[0]*(travel+t*length),b+u[1]*q.w*s/2+v[1]*(travel+t*length),0]);let C=P;for(const [i,bound,sign] of [[0,0,1],[0,w,-1],[1,near,1],[1,n-m,-1]]){C=clip(C,i,bound,sign);if(C.length<3)break}if(C.length>=3)out.push(surface(C,solarInk))}out.push('</g>');}
 for(const p of [...parts,...(curtains?curtainParts(model,measuredRooms):[])]){
  const e=p.stylesCurtain?{o:'curtain',x:p.x,y:p.y}:extra[p.own-1];if(!e)continue;
  const wall=p.k==='wall',item=e.o,glass=p.c===6;
  if(!wall){
   const [x,y]=local([e.x,e.y]);
   if(x<-.18||x>w+.18||y<-.01||y>d+.2)continue;
  }
  const cross=[];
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
   const cabinet=['kitchen','basin','wardrobe','dresser','island'].includes(item);
   let color=wall?(rear?tile:mix(st.paper,ink,N[0]<0?.18:.06)):st.inks[p.c]||st.inks[0];
   if(roomLights)color=mix(color,'#fff5df',.13);
   for(const q of lighting){const m=P.reduce((a,v)=>a.map((x,i)=>x+v[i]/P.length),[0,0,0]),d2=m.reduce((t,v,i)=>t+(v-q.local[i])**2,0);if(d2<5)color=mix(color,'#fff0c7',.23/(1+d2))}
   const baseFace=mix(color,ink,Math.max(0,.065-N[2]*.09-N[0]*.065)),faceInk=glass?'url(#glass)':cabinet&&p.c===1&&N[1]<-.9?'url(#timber)':enhanced?grade(baseFace,N):baseFace;
   const projected=P.map(proj);let path=poly(projected,faceInk,curve?'stroke="none"':'');
   if(enhanced&&!wall&&!glass){const kind=detailMaterial(item),k=patternFor(kind);if(k)path+=poly(projected,'url(#'+di+'-'+k+')','data-detail-material="'+kind+'" stroke="none"');if(!curve&&projected.length>2){const e=projected.map((v,i)=>[v,projected[(i+1)%projected.length]]).sort((a,b)=>(a[0][1]+a[1][1])-(b[0][1]+b[1][1]))[0];path+=line(e[0],e[1],'data-detail-edge="true" stroke="'+detailTone(baseFace,paper,.44)+'" stroke-width="'+F(.24*U)+'" stroke-opacity=".7"')}}
   if(rear){
    const [x0,x1,z0,z1]=limits(P.map(([x,,z])=>[x,z]));
    const tint=look==='warmstudy'?mix(tile,ink,.30):st.tile?mix(tile,paper,.42):mix(tile,ink,.27);
    if(look==='warmstudy'){for(let row=0,z=z0;z<z1;row++,z+=.14){if(row)path+=projLine([x0,depth,z],[x1,depth,z],tint);for(let x=x0+(row%2?.14:.28);x<x1;x+=.28)path+=projLine([x,depth,z],[x,depth,Math.min(z+.14,z1)],tint)}}else{for(let x=Math.ceil(x0/.12)*.12;x<x1;x+=.12)path+=projLine([x,depth,z0],[x,depth,z1],tint);for(let z=Math.ceil(z0/.6)*.6;z<z1;z+=.6)path+=projLine([x0,depth,z],[x1,depth,z],tint)}
    if(shadows)path+=surface(P,'url(#shade)');
   }
   const group=wall?walls:body;
   group.push({depth,path:glass?'<g data-glazing="'+(p.k==='window'?'window':'other')+'" opacity="'+(p.k==='window'&&clearGlass?.14:item==='shower'?.26:item==='basin'?1:.76)+'">'+path+'</g>':p.stylesCurtain?'<g data-interior-curtain="true">'+path+'</g>':path});
  });
  if(cross.length===2){
   const [l,r]=cross.sort((x,y)=>x-y),z=Math.max(0,p.z),end=Math.min(h,p.z+p.h);
   if(r-l>.002&&end>z)caps.push(surface([[l,near,z],[r,near,z],[r,near,end],[l,near,end]],mix(st.inks[p.c]||wood,ink,.28)));
  }
 }
 const draw=list=>list.sort((a,b)=>b.depth-a.depth).map(q=>q.path).join('');
 out.push(draw(walls),shadows?rect(x0,top,w*scale,h*scale,'url(#shade)','stroke="none" opacity=".48"'):'',draw(body),...caps);
 if(roomLights)out.push('<g data-room-light="true" stroke="none">'+rect(x0,top,w*scale,h*scale,'#fff6df','opacity=".075"')+'</g>');
 if(objectLights){out.push('<g data-object-lights="true" stroke="none">');for(const q of lighting){const [x,y,z]=q.local;if(x<0||x>w||y<near||y>d||z>h||z<0)continue;const p=proj(q.local),radius=Math.max(4*U,Math.min(34*U,scale*.65));out.push('<circle cx="'+F(p[0])+'" cy="'+F(p[1])+'" r="'+F(radius)+'" fill="url(#fixtureGlow)"/>')}out.push('</g>')}out.push('</g>');
 for(const i of edge)out.push(rect(i?X:xL,top,border,h*scale,dark,cutPen));
 out.push(rect(xL,top-border,xR-xL,border,dark,cutPen),rect(xL,bottom,xR-xL,border,dark,cutPen));
 const footer=H-19*U;
 out.push(line([12*U,footer-5*U],[W-12*U,footer-5*U],'stroke="'+pale+'" stroke-width="'+thin+'"'),
  txt(12*U,footer+2*U,(title||name).slice(0,50),5*U,'font-weight="bold"'),
  txt(12*U,footer+8*U,(subtitle||styleName+L(' · Assumed height',' · Altura supuesta')).slice(0,64),3.2*U),
  txt(W-12*U,footer+2*U,(studio||'Blackline Styles').slice(0,32),3.8*U,'text-anchor="end"'),
  txt(W-12*U,footer+8*U,L('Section height ','Altura del corte ')+fmt(h)+' m',3.1*U,'text-anchor="end"'),'</svg>');
 return {svg:out.join('').replace('<!--DETAIL_GRADES-->',[...grades.values()].map(q=>q.svg).join('')),W,H,fits:true,scale,faces:body.length+caps.length,back:back.size,fixtures:lamps.length,windows:windows.length};
}
