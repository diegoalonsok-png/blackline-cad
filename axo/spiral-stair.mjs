/* Native parametric spiral stair geometry (visual coordination, not structural or
   accessibility certification). A closed manifold annular-sector solid per
   tread; all dimensions in metres. Helical handrail follows tread midpoints. */
const TAU=2*Math.PI,RAD=Math.PI/180,EPS=1e-8;
export const SPIRAL_IDS=['spiral','stair-spiral','stair-spiral-clockwise','stair-spiral-metal','stair-spiral-concrete','stair-spiral-wood'];
export const isSpiral=o=>SPIRAL_IDS.includes(o);
export const metalFamily={id:'stair-spiral-metal',name:'Escalera caracol metálica · pasamanos',h:2.8,d:.9,stepCount:16,stairLayout:'spiral',stairBuild:'open',innerRadius:.1,diameter:2,turnAngle:360,railHeight:.95,rails:'left',railStyle:'metal',nativeMesh:true};
export const concreteFamily={id:'stair-spiral-concrete',en:'Concrete spiral stair · sloping waist',name:'Escalera caracol de hormigón · losa helicoidal',h:2.8,d:.95,stepCount:16,stairLayout:'spiral',stairBuild:'waist',innerRadius:.30,diameter:2.5,turnAngle:360,railHeight:.95,waistThickness:.14,centerPost:false,rails:'both',railStyle:'metal',nativeMesh:true};
export const woodFamily={id:'stair-spiral-wood',en:'Timber spiral stair · metal central post and brackets',name:'Escalera caracol de madera · eje y ménsulas metálicas',h:2.8,d:.9,stepCount:16,stairLayout:'spiral',stairBuild:'open',innerRadius:.10,diameter:2,turnAngle:360,railHeight:.95,treadThickness:.055,centerPost:true,rails:'both',railStyle:'wood',nativeMesh:true};
export const NATIVE_SPIRAL_FAMILIES=[metalFamily,concreteFamily,woodFamily];
export const isDiameterSpiral=o=>NATIVE_SPIRAL_FAMILIES.some(v=>v.id===o);
const finite=(v,d)=>Number.isFinite(v)?v:d;
export function spiralSpec(o,p){
 if(!isSpiral(o)||!p)return null;
 const legacy=o==='spiral',metal=o==='stair-spiral-metal',concrete=o==='stair-spiral-concrete',wood=o==='stair-spiral-wood',family=NATIVE_SPIRAL_FAMILIES.find(v=>v.id===o),h=p.h,inner=finite(p.innerRadius,legacy?.06:o==='stair-spiral-clockwise'?.15:family?.innerRadius??.1),outer=legacy?p.w:family?finite(p.diameter,family.diameter)/2:inner+p.d;
 const n=legacy?Math.round(p.n||Math.max(4,Math.ceil(h/(p.r||.19)-1e-6))):Math.round(p.n||16);
 const angle=legacy?p.a:p.turnAngle,clockwise=typeof p.clockwise==='boolean'?p.clockwise:o==='stair-spiral-clockwise';
 const turn=angle*RAD*(clockwise?-1:1),rise=h/n,thickness=concrete?finite(p.waistThickness,.14):finite(p.treadThickness,legacy?.05:.055),railHeight=finite(p.railHeight,legacy?.90:.95),railSide=p.railSide||'outer',centerPost=typeof p.centerPost==='boolean'?p.centerPost:!concrete,postEvery=family?Math.round(finite(p.postEvery,1)):1,railMaterial=family&&p.handrailMaterial==='wood'||wood&&p.handrailMaterial!== 'metal'?'wood':'metal';
 if(![h,inner,outer,n,turn,rise,thickness,railHeight].every(Number.isFinite)||h<.5||n<4||n>128||inner<.025||outer-inner<.15||outer>12||Math.abs(turn)<RAD*30||Math.abs(turn)/n>Math.PI/2+EPS||thickness<=0||(!concrete&&thickness>=rise-EPS||concrete&&thickness>Math.min(.40,h/2))||railHeight<=0||postEvery<1||postEvery>4||!['none','outer','both'].includes(railSide))return null;
 return {h,n,inner,outer,diameter:outer*2,turn,rise,thickness,railHeight,railSide,centerPost,metal,concrete,wood,postEvery,railMaterial,construction:concrete?'waist':'open',material:concrete?'concrete':wood?'wood':metal?'metal':null,clockwise,going:Math.abs(turn)/n*(inner+outer)/2};
}
const at=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
export function treadFaces(inner,outer,a,b,z,thickness,waistRise=0){
 if(![inner,outer,a,b,z,thickness].every(Number.isFinite)||inner<=0||outer<=inner||Math.abs(b-a)<EPS||Math.abs(b-a)>Math.PI/2+EPS||thickness<=0)return null;
 const lo=Math.min(a,b),hi=Math.max(a,b),n=Math.max(1,Math.ceil((hi-lo)/(Math.PI/18))),faces=[],low=angle=>waistRise?Math.max(0,z-thickness-waistRise*(1-(angle-a)/(b-a))):z-thickness;
 const I=[],O=[],i=[],o=[];for(let j=0;j<=n;j++){const a=lo+(hi-lo)*j/n;I.push(at(inner,a,z));O.push(at(outer,a,z));i.push(at(inner,a,low(a)));o.push(at(outer,a,low(a)))}
 for(let j=0;j<n;j++){const k=j+1;faces.push([I[j],O[j],O[k],I[k]]);if(waistRise)faces.push([i[k],o[k],o[j]],[i[k],o[j],i[j]]);else faces.push([i[k],o[k],o[j],i[j]]);faces.push([o[j],o[k],O[k],O[j]],[i[k],i[j],I[j],I[k]])}
 faces.push([i[0],o[0],O[0],I[0]],[o[n],i[n],I[n],O[n]]);
 return faces;
}
export function buildSpiral(k,s,c){
 if(!s)return false;
 const {n,inner,outer,h,rise,turn,thickness,railHeight,railSide,centerPost,concrete,wood,postEvery,railMaterial,material}=s,da=turn/n,step={k:'stair',spiralTread:true,...(material?{m:material}:{})},guard={k:'railing',m:'metal',spiralRail:true};
 if(centerPost)k.cyl(0,0,0,inner,h,concrete?c:5,{k:'stair',spiralPost:true,m:concrete?'concrete':'metal'});
 for(let j=0;j<n;j++){
  const z=(j+1)*rise,faces=treadFaces(inner,outer,j*da,(j+1)*da,z,thickness,concrete?rise:0);
  if(!faces)return false;k.add({t:'mesh',polys:faces,c,...step,tread:j+1,...(concrete?{spiralWaist:true}:{})});
  if(wood&&centerPost){const a=(j+.5)*da,sz=Math.min(.04,(rise-thickness)*.7),under=z-thickness-sz/2;k.bar(at(inner*.9,a,under),at(inner+(outer-inner)*.68,a,under),sz,5,{k:'stair',m:'metal',spiralSupport:true,tread:j+1})}
 }
 // Exact handrail elevation above each post on its tread, a continuous
 // polygonal approximation to the helix between midpoints of the treads.
 if(railSide!=='none'){
  const inset=Math.min(.045,(outer-inner)*.23),R=railSide==='both'?[inner+inset,outer-inset]:[outer-inset];
  for(const radius of R){
   for(let j=0;j<n;j++){if(j%(postEvery||1)!==0&&j!==n-1)continue;const a=(j+.5)*da,z=(j+1)*rise;k.bar(at(radius,a,z),at(radius,a,z+railHeight),.024,5,{...guard,spiralPost:true})}
   const levels=t=>rise*(1+Math.max(0,Math.min(n-1,t*n-.5)))+railHeight,knots=[0,...Array.from({length:n},(_,j)=>(j+.5)/n),1];
   let prev=at(radius,0,levels(0));for(let j=0;j+1<knots.length;j++){const a=knots[j],b=knots[j+1],N=Math.max(1,Math.ceil(Math.abs(turn)*(b-a)/(Math.PI/18)));for(let i=1;i<=N;i++){const t=a+(b-a)*i/N,next=at(radius,t*turn,levels(t));k.bar(prev,next,.045,railMaterial==='wood'?1:5,{...guard,m:railMaterial||'metal',spiralHandrail:true});prev=next}}
  }
 }
 k.riser=rise;return true;
}
