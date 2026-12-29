/* Native parametric spiral stair geometry (visual coordination, not structural or
   accessibility certification). A closed manifold annular-sector solid per
   tread; all dimensions in metres. Helical handrail follows tread midpoints. */
const TAU=2*Math.PI,RAD=Math.PI/180,EPS=1e-8;
export const SPIRAL_IDS=['spiral','stair-spiral','stair-spiral-clockwise','stair-spiral-metal'];
export const isSpiral=o=>SPIRAL_IDS.includes(o);
export const metalFamily={id:'stair-spiral-metal',name:'Escalera caracol metálica · pasamanos',h:2.8,d:.9,stepCount:16,stairLayout:'spiral',stairBuild:'open',innerRadius:.1,diameter:2,turnAngle:360,railHeight:.95,rails:'left',railStyle:'metal'};
const finite=(v,d)=>Number.isFinite(v)?v:d;
export function spiralSpec(o,p){
 if(!isSpiral(o)||!p)return null;
 const legacy=o==='spiral',metal=o==='stair-spiral-metal',h=p.h,inner=finite(p.innerRadius,legacy?.06:o==='stair-spiral-clockwise'?.15:.1),outer=legacy?p.w:metal?finite(p.diameter,2)/2:inner+p.d;
 const n=legacy?Math.round(p.n||Math.max(4,Math.ceil(h/(p.r||.19)-1e-6))):Math.round(p.n||16);
 const angle=legacy?p.a:p.turnAngle,clockwise=typeof p.clockwise==='boolean'?p.clockwise:o==='stair-spiral-clockwise';
 const turn=angle*RAD*(clockwise?-1:1),rise=h/n,thickness=finite(p.treadThickness,legacy?.05:.055),railHeight=finite(p.railHeight,legacy?.90:.95),railSide=p.railSide||'outer',centerPost=p.centerPost!==false;
 if(![h,inner,outer,n,turn,rise,thickness,railHeight].every(Number.isFinite)||h<.5||n<4||n>128||inner<.025||outer-inner<.15||outer>12||Math.abs(turn)<RAD*30||Math.abs(turn)/n>Math.PI/2+EPS||thickness<=0||thickness>=rise-EPS||railHeight<=0||!['none','outer','both'].includes(railSide))return null;
 return {h,n,inner,outer,diameter:outer*2,turn,rise,thickness,railHeight,railSide,centerPost,metal,clockwise,going:Math.abs(turn)/n*(inner+outer)/2};
}
const at=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
export function treadFaces(inner,outer,a,b,z,thickness){
 if(![inner,outer,a,b,z,thickness].every(Number.isFinite)||inner<=0||outer<=inner||Math.abs(b-a)<EPS||Math.abs(b-a)>Math.PI/2+EPS||thickness<=0)return null;
 const lo=Math.min(a,b),hi=Math.max(a,b),n=Math.max(1,Math.ceil((hi-lo)/(Math.PI/18))),faces=[],low=z-thickness;
 const I=[],O=[],i=[],o=[];for(let j=0;j<=n;j++){const a=lo+(hi-lo)*j/n;I.push(at(inner,a,z));O.push(at(outer,a,z));i.push(at(inner,a,low));o.push(at(outer,a,low))}
 for(let j=0;j<n;j++){const k=j+1;faces.push([I[j],O[j],O[k],I[k]],[i[k],o[k],o[j],i[j]],[o[j],o[k],O[k],O[j]],[i[k],i[j],I[j],I[k]])}
 faces.push([i[0],o[0],O[0],I[0]],[o[n],i[n],I[n],O[n]]);
 return faces;
}
export function buildSpiral(k,s,c){
 if(!s)return false;
 const {n,inner,outer,h,rise,turn,thickness,railHeight,railSide,centerPost,metal}=s,da=turn/n,step={k:'stair',spiralTread:true,...(metal?{m:'metal'}:{})},guard={k:'railing',m:'metal',spiralRail:true};
 if(centerPost)k.cyl(0,0,0,inner,h,5,{k:'stair',spiralPost:true,m:'metal'});
 for(let j=0;j<n;j++){
  const z=(j+1)*rise,faces=treadFaces(inner,outer,j*da,(j+1)*da,z,thickness);
  if(!faces)return false;k.add({t:'mesh',polys:faces,c,...step,tread:j+1});
 }
 // Exact handrail elevation above each post on its tread, a continuous
 // polygonal approximation to the helix between midpoints of the treads.
 if(railSide!=='none'){
  const inset=Math.min(.045,(outer-inner)*.23),R=railSide==='both'?[inner+inset,outer-inset]:[outer-inset];
  for(const radius of R){
   for(let j=0;j<n;j++){const a=(j+.5)*da,z=(j+1)*rise;k.bar(at(radius,a,z),at(radius,a,z+railHeight),.024,5,{...guard,spiralPost:true})}
   const levels=t=>rise*(1+Math.max(0,Math.min(n-1,t*n-.5)))+railHeight,knots=[0,...Array.from({length:n},(_,j)=>(j+.5)/n),1];
   let prev=at(radius,0,levels(0));for(let j=0;j+1<knots.length;j++){const a=knots[j],b=knots[j+1],N=Math.max(1,Math.ceil(Math.abs(turn)*(b-a)/(Math.PI/18)));for(let i=1;i<=N;i++){const t=a+(b-a)*i/N,next=at(radius,t*turn,levels(t));k.bar(prev,next,.045,5,{...guard,spiralHandrail:true});prev=next}}
  }
 }
 k.riser=rise;return true;
}
