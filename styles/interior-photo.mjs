/* One-point interior photograph of the actual raised room. Everything is in
 * metres until rasterisation. No edits are applied to the drawing or spec.
 * CPU depth buffers also work on computers without WebGL. */
import {build,solids,faces,RICH,RICH_KIT} from '../axo/model.mjs';
import {need} from '../axo/kit.mjs';
import {LOOKS} from '../axo/looks.js?v=4';
import {windowOpenings,blindParts,curtainParts,objectLamps} from './presentation.mjs?v=3';
import {solarDirection,automaticSun} from './solar-orientation.mjs?v=2';
import {poseDoors} from './door-pose.mjs';

const rad=Math.PI/180,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const rgb=hex=>[1,3,5].map(k=>parseInt(hex.slice(k,k+2),16));
const joint=(x,period,width)=>Math.abs(x-period*Math.round(x/period))<width;
export async function loadInteriorBlocks(extra){
 const ids=new Set([...RICH_KIT,...extra.map(e=>e.kit).filter(id=>/^casa-[a-z0-9-]+$/.test(id))]);
 await need(Array.from(ids,id=>({o:'kit',id})));
}
function clip(P,axis,bound,sign){
 const out=[];
 for(let j=0;j<P.length;j++){
  const a=P[j],b=P[(j+1)%P.length],da=(a[axis]-bound)*sign,db=(b[axis]-bound)*sign;
  if(da>=0)out.push(a);
  if((da<0)!==(db<0))out.push(a.map((x,i)=>x+(b[i]-x)*da/(da-db)));
 }
 return out;
}
// Projected inverse depth for camera, height along parallel rays for sun.
// Both are linear over a triangle. Rasterise at pixel centres.
function buffer(w,h,labels){
 const z=new Float32Array(w*h),id=labels?new Uint32Array(w*h):null;
 function draw(P,tag){
  const [ax,ay,az]=P[0];
  for(let i=2;i<P.length;i++){
   const [bx,by,bz]=P[i-1],[cx,cy,cz]=P[i];
   const l=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),r=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5));
   const t=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),b=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5));
   if(l>r||t>b)continue;
   const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(det)<1e-9)continue;
   const ux=(cy-ay)/det,uy=(ax-cx)/det,vx=(ay-by)/det,vy=(bx-ax)/det;
   for(let y=t;y<=b;y++){
    let u=ux*(l+.5-ax)+uy*(y+.5-ay),v=vx*(l+.5-ax)+vy*(y+.5-ay);
    for(let x=l,j=y*w+l;x<=r;x++,j++,u+=ux,v+=vx){
     if(u<-.000001||v<-.000001||u+v>1.000001)continue;
     const depth=az+u*(bz-az)+v*(cz-az);
     if(depth>z[j]){z[j]=depth;if(id)id[j]=tag}
    }
   }
  }
 }
 return {draw,z,id};
}
export function interiorPhoto({extra,rooms,box,kind},options={}){
 const {look='warmstudy',side=0,cut=0,height:h=2.7,lens=22,eyeHeight=1.38,position=50,
  sunlight=true,sunAzimuth=null,northTurn=0,sunStrength=80,sunAltitude=20,sunColor='#fff6df',clearGlass=true,
  shadows=true,shadowStrength=45,shadowColor,roomLights=false,objectLights=false,blinds=0,
  curtains=false,openings={},enhanced=true,size=1400,clouds=false}=options;
 const st=Object.hasOwn(LOOKS,look)?LOOKS[look]:LOOKS.warmstudy;
 const W=Math.round(clamp(size,120,2200)),H=W;
 const turn=side*90*rad,c=Math.cos(turn),s=Math.sin(turn),rot=(x,y)=>[x*c+y*s,y*c-x*s];
 const [a,b,m,n]=box,[x1,y1]=rot(a,m),[x2,y2]=rot(b,n),w=Math.abs(x2-x1),d=Math.abs(y2-y1);
 if(![w,d,h].every(v=>Number.isFinite(v)&&v>.1&&v<250))throw Error('room size');
 const local=([x,y,z])=>[x*c+y*s-Math.min(x1,x2),y*c-x*s-Math.min(y1,y2),z];
 const within=e=>e.x>a-.24&&e.x<b+.24&&e.y>m-.24&&e.y<n+.24;
 const was=RICH.on;let model;
 // Preserve the drawing's true wall/aperture associations when cropping.
 const scene=extra.filter(e=>e.o==='wall'||within(e)).map(e=>e.o==='wall'?{...e,p:{...e.p,h}}:e);
 try{RICH.on=enhanced;model=build({type:'blank',ground:'none',extra:scene})}finally{RICH.on=was}
 const wins=windowOpenings(model,rooms).filter(within);
 const lamps=objectLights?objectLamps(model,rooms).filter(within).map(q=>local([q.x,q.y,q.z])):[];
 const {parts,leaves}=poseDoors(solids(model.parts),scene,openings);
 parts.push(...blindParts(wins,blinds));
 if(curtains)parts.push(...curtainParts(model,rooms).filter(within));
 const direction=solarDirection(northTurn,sunAzimuth)||automaticSun(wins,rot),V=direction&&wins.length?rot(...direction.ray):null,[vx,vy]=V||[1,0],alt=clamp(sunAltitude,15,75)*rad;
 const sa=Math.sin(alt),ca=Math.cos(alt),rise=sa/ca;
 const power=sunlight&&V&&!curtains?clamp(sunStrength/100):0;
 const sources=wins.map(q=>{
  const [x,y]=local([q.x,q.y]),[nx,ny]=rot(...q.n),k=nx*vx+ny*vy;
  return {x,y,nx,ny,k,low:q.z,high:q.z+q.h,half:q.w/2};
 }).filter(q=>q.k>.02);
 // This aperture test prevents light leaks through absent walls, the cut
 // plane or ceiling. Opaque rails and slats take part in the depth test.
 function enters(x,y,z){
  for(const q of sources){
   const len=((x-q.x)*q.nx+(y-q.y)*q.ny)/q.k;
   if(len<0)continue;
   const at=z+len*rise;
   if(at<q.low||at>q.high)continue;
   if(Math.abs((x-q.x-vx*len)*q.ny-(y-q.y-vy*len)*q.nx)<q.half)return true;
  }
  return false;
 }
 const cam=buffer(W,H,true),N=Math.min(2304,Math.max(W,1024)),sun=power?buffer(N,N,false):null;
 const sx=(N-4)/(Math.abs(vy)*w+Math.abs(vx)*d+.8),sy=(N-4)/((Math.abs(vx)*w+Math.abs(vy)*d+.8)*sa+h*ca);
 const u0=N/2-(-vy*w+vx*d)*.5*sx,v0=N/2-((vx*w+vy*d)*sa+h*ca)*.5*sy;
 const shadow=([x,y,z])=>[u0+(-vy*x+vx*y)*sx,v0+((vx*x+vy*y)*sa+z*ca)*sy,z];
 const cx=w*clamp(position/100,.12,.88),cy=d*clamp(cut/100,0,.8)+.025,cz=clamp(eyeHeight,.5,h-.1),focal=W*lens/36;
 const screen=([x,y,z])=>[W/2+(x-cx)*focal/(y-cy),H/2-(z-cz)*focal/(y-cy),1/(y-cy)];
 const palette=st.inks.map(rgb),floor=rgb(st.rooms?.[kind]?.[0]||st.floor?.[0]||st.ground),paper=rgb(st.paper),ink=rgb(st.line);
 const style=look==='warmstudy',wet=kind==='bath'||kind==='kitchen',shade=rgb(shadowColor||'#474557');
 const tags=[null],slot=(P,normal,material)=>{
  const [x,y,z]=normal;
  if(x*(cx-P[0][0])+y*(cy-P[0][1])+z*(cz-P[0][2])<.000001)return;
  let polygon=P;
  if(P.some(v=>v[1]<cy+.075))polygon=clip(P,1,cy+.075,1);
  if(polygon.length<3)return;
  const face={material,x,y,z,incidence:Math.max(0,sa*z-ca*(vx*x+vy*y)),ambient:(style?.78:.89)+.10*z-.025*x-.025*y};
  cam.draw(polygon.map(screen),tags.push(face)-1);
 };
 const plane=z=>[[0,0,z],[w,0,z],[w,d,z],[0,d,z]];
 slot(plane(0),[0,0,1],{base:floor,floor:true});
 slot(plane(h),[0,0,-1],{base:paper,ceiling:true});
 let triangles=0;
 for(const part of parts){
  const e=scene[part.own-1],type=e?.o;
  const wall=part.k==='wall',glass=part.c===6;
  const base=wall?palette[0]:part.stylesBlind?(style?[93,106,98]:palette[5]):palette[part.c]||palette[0];
  const material={base,wall,glass,window:glass&&part.k==='window',blind:part.stylesBlind,door:part.k==='door',type,
   timber:/^(wardrobe|shelf|dining|table|desk|kitchen|coffee|island)$/.test(type)&&part.c===1,
   cloth:/^(armchair|sofa|bed|chair)$/.test(type)||part.stylesCurtain};
  if(part.k==='slab'||part.k==='roof'||part.k==='ground')continue;
  faces(part,(face,normal)=>{
   let P=face.map(local);
   if(P.every(p=>p[1]<-.24)||P.every(p=>p[1]>d+.24)||P.every(p=>p[0]<-.24)||P.every(p=>p[0]>w+.24))return;
   if(P.some(p=>p[2]<0))P=clip(P,2,0,1);
   if(P.some(p=>p[2]>h))P=clip(P,2,h,-1);
   if(P.length<3)return;
   const nx=normal[0]*c+normal[1]*s,ny=normal[1]*c-normal[0]*s,nz=normal[2];
   if(sun&&!glass&&(shadows||wall||part.stylesBlind||part.k==='window'||part.k==='door')&&nz*sa-(vx*nx+vy*ny)*ca>0)sun.draw(P.map(shadow));
   // The removed front face still casts shadows.
   if((wall||part.k==='window'||part.k==='door'||part.stylesBlind||part.stylesCurtain)&&P.every(p=>p[1]<.022))return;
   slot(P,[nx,ny,nz],material);triangles+=P.length-2;
  });
 }
 const bytes=new Uint8ClampedArray(W*H*4),tint=rgb(sunColor);
 const strength=shadows?clamp(shadowStrength/100):0;
 const pen=enhanced?Math.max(1,Math.round(W/1100)):1;
 const {z:depth,id}=cam,neighbours=[1,-1,W,-W],distances=[3*pen,8*pen,19*pen];
 let pixels=0,litPixels=0,litWalls=0,blocked=0;
 for(let py=0,i=0;py<H;py++)for(let px=0;px<W;px++,i++){
  const face=tags[id[i]],j=i*4;
  bytes[j+3]=255;
  if(!face){for(let k=0;k<3;k++)bytes[j+k]=paper[k];continue}
  const m=face.material,dist=1/depth[i],x=cx+(px+.5-W/2)*dist/focal,y=cy+dist,z=cz+(H/2-py-.5)*dist/focal;
  let brightness=face.ambient,beam=0,edge=0,contact=0,lamp=roomLights?.105:0;
  if(m.window)brightness=1.03;
  if(m.wall||m.floor||m.ceiling){
   const margin=m.floor||m.ceiling?Math.min(x,w-x,d-y):Math.min(z,h-z);
   brightness-=.08*Math.exp(-7*Math.max(0,margin));
  }
  if(power&&face.incidence>.003&&!m.glass&&enters(x,y,z)){
   const l=Math.floor(u0+(-vy*x+vx*y)*sx),t=Math.floor(v0+((vx*x+vy*y)*sa+z*ca)*sy);
   let hit=0;
   if(l>0&&t>0&&l<N-1&&t<N-1){
    const k=t*N+l,bias=.0025+1.18/(sy*Math.max(.12,face.incidence));
    for(let dy=-N;dy<=N;dy+=N)for(let dx=-1;dx<=1;dx++)if(sun.z[k+dy+dx]>z+bias)hit++;
   }
   const visibility=1-hit/9;
   beam=power*visibility*(.52+.48*face.incidence)*(clearGlass?1:.79);
   if(hit>5)blocked++;
   if(beam>.08){litPixels++;if(m.wall)litWalls++}
  }
  for(const l of lamps)lamp+=.38/(1+3*((x-l[0])**2+(y-l[1])**2+(z-l[2])**2));
  const scale=dist/focal;
  if(px>=pen&&px<W-pen&&py>=pen&&py<H-pen){
   for(let a=0;a<4;a++){
    const di=neighbours[a],q=i+di*pen,other=tags[id[q]];
    if(other!==face){
     if(depth[q]===0||1/depth[q]-dist>Math.max(.009,scale*pen*5))edge=1;
     else if(other&&face.x*other.x+face.y*other.y+face.z*other.z<.74)edge=Math.max(edge,.64);
     else if(other&&other.material.base!==m.base)edge=Math.max(edge,.36);
    }
    if(enhanced&&shadows)for(let n=0;n<3;n++){
     if(a<2&&(px<distances[n]||px+distances[n]>=W))continue;
     const v=i+di*distances[n];
     if(depth[v]>depth[i]&&id[v]!==id[i]&&tags[id[v]]?.material!==m){
      const delta=dist-1/depth[v];
      if(delta>scale*distances[n]*1.6&&delta<.45)contact+=.035;
     }
    }
   }
  }
  // Room-space joints and marks do not swim when moving the viewpoint.
  if(enhanced){
   const width=Math.min(.006,scale*.58),u=Math.abs(face.x)>.6?y:x;
   if(m.floor){
    if(style&&!wet){
     const row=Math.floor(x/.205);
     if(joint(x,.205,width)||joint(y+.43*(row%4),1.55,width))edge=Math.max(edge,.59);
     brightness+=.025*Math.sin(row*64)+.012*Math.sin(x*136+Math.sin(y*2.4+x*52));
    }else if(joint(x,.6,width)||joint(y,.6,width))edge=Math.max(edge,.44);
   }else if(m.wall&&Math.abs(face.z)<.1){
    if(z<.084)brightness+=.044;
    if(joint(z-.084,h,width))edge=Math.max(edge,.6);
    if((wet||style&&face.x<-.92)&&z>.085){
     const pitch=wet?.16:.095;
     if(joint(z,pitch,width)||joint(u+.135*(Math.floor(z/pitch)%2),.27,width))edge=Math.max(edge,.29);
    }
   }else if(m.timber)brightness+=.022*Math.sin(110*u+Math.sin(z*2+u*8));
   if(m.cloth)brightness+=.024*Math.sin(160*u)*Math.cos(z*180);
   let hash=Math.imul(i,0x9e3779b1);hash=Math.imul(hash^(hash>>>16),0x21f0aaad);
   brightness+=((hash>>>0)/4294967296-.5)*.018;
  }
  for(let k=0;k<3;k++){
   const channel=m.base[k],outline=ink[k]*.62;
   let value=channel*brightness;
   if(m.window){
    const sky=clouds?Math.sin(x*3.1+y*2.2+z*1.9)*8+Math.cos(z*6)*3:0;
    value=clearGlass?Math.min(254,229+z*7+sky):channel*.95;
   }
   value-=Math.max(0,value-shade[k])*contact*strength*1.5;
   value+=lamp*(k===0?255:k===1?202:125)*(1-value/310);
   // Direct light is additive on the receiver. Keep reflected colour and
   // fine linework in the lit patch and never dim the whole image.
   value+=beam*(tint[k]/255)*(.45*channel+.15*(250-value));
   bytes[j+k]=Math.min(255,value)*(1-.79*edge)+outline*.79*edge;
  }
  pixels++;
 }
 return {bytes,width:W,height:H,triangles,pixels,litPixels,litWalls,blocked,windows:wins.length,fixtures:lamps.length,doors:leaves.length};
}
