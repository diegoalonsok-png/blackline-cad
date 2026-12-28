// Local, reversible presentation poses. Keys survive hiding a piece of furniture.
const D=Math.PI/180;
export const doorKey=e=>[e.x,e.y,e.z||0,e.r||0,e.p.w].map(v=>v.toFixed(4)).join('/');
export const poseable=e=>e.o==='door'&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&e.p?.w>.16&&/^(plain|double|panel|half|glazed|sliding|pocket|pocketGlass)$/.test(e.p.st||'plain');
export function poseDoors(parts,extra,openings={}){
 const leaves=[],moved=new Set(),boxes=[];
 for(const [index,e] of extra.entries()){
  if(!poseable(e))continue;
  const key=doorKey(e),pct=openings[key],own=index+1;
  if(!Number.isFinite(pct)||!parts.some(p=>p.own===own&&p.k==='door'))continue;
  const f=Math.min(1,Math.max(0,pct/100)),w=e.p.w,h=e.p.h||2.1,r=e.r||0,c=Math.cos(r*D),s=Math.sin(r*D),z=e.z||0;
  const style=e.p.st||'plain',sliding=style==='sliding',pocket=style.startsWith('pocket'),glass=/glazed|half|sliding|Glass/.test(style);
  const at=(x,y)=>[e.x+x*c-y*s,e.y+x*s+y*c],tint=parts.find(p=>p.own===own&&p.k==='door'&&p.c!==6)?.c??3;
  const add=([x,y],rot,width,d,b,H,color=tint)=>{if(width>.002&&H>0)boxes.push({t:'box',k:'door',own,rot,x,y,z:z+b,w:width,d,h:H,c:color})};
  moved.add(own);
  for(const sign of [-1,1])add(at(sign*(w-.025)/2,0),r,.025,.105,0,h,5);
  add(at(0,0),r,w,.1,h-.03,.03,5);
  const count=sliding?Math.max(2,Math.min(10,e.p.leaves||Math.round(w/.9))):style==='double'||pocket&&w>1.55?2:1;
  const span=(w-.05)/count;
  for(let i=0;i<count;i++){
   const sign=(count>1?i>0:e.p.hg==='right')?-1:1;
   const angle=r+(pocket||sliding?0:sign*(e.p.sg==='out'?-1:1)*90*f);
   const width=pocket?span*(1-f):span,pa=angle*D;
   if(width<.003)continue;
   const origin=sliding?at(-(w-.05)/2+(i+(i%2===0&&i<count-1?f:0))*span,i%2?.027:-.027):at(-sign*(w-.05)/2,0);
   const point=(a,b=0)=>[origin[0]+a*Math.cos(pa)-b*Math.sin(pa),origin[1]+a*Math.sin(pa)+b*Math.cos(pa)],dir=sliding?1:sign;
   const centre=point(dir*width/2),end=point(dir*width);
   leaves.push({key,origin,end,pct,e});
   if(glass&&width>.1){
    const base=style==='half'?h*.46:.075;
    add(centre,angle,width,.04,.01,base-.01);add(centre,angle,width,.04,h-.095,.06);
    for(const a of [.025,width-.025])add(point(dir*a),angle,.05,.04,base,h-.095-base);
    add(centre,angle,width-.10,.009,base,h-.095-base,6);
   }else{
    add(centre,angle,width,.04,.01,h-.045);
    if(style==='panel'&&width>.15)for(const b of [.14,h*.53])add(centre,angle,width-.14,.049,b,h*.39);
   }
   if(width>.18)for(const t of [-1,1])add(point(dir*(width-.092),t*.033),angle,sliding||pocket?.022:.105,.03,.96,sliding||pocket?.16:.024,5);
  }
 }
 return {parts:moved.size?[...parts.filter(p=>p.k!=='door'||!moved.has(p.own)),...boxes]:parts,leaves};
}
export function originalLeaf(segment,leaves){
 const [x,y,X,Y,layer]=segment;
 if(!/puert|door|batient|corrediz/i.test(layer||''))return false;
 return leaves.some(({e})=>{
  const a=(e.r||0)*D,c=Math.cos(a),s=Math.sin(a),w=e.p.w;
  return [[x,y],[X,Y]].every(([u,v])=>Math.abs((u-e.x)*c+(v-e.y)*s)<=w/2+.065&&Math.abs((v-e.y)*c-(u-e.x)*s)<=w+.13);
 });
}
