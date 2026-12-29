/* Additional native family geometry, in model metres. Geometric examples and
 * editable representation only: no structural/guard/headroom certification. */
import {A,BLACK,GLASS,PALE,WHITE} from './colors.mjs';
export const NATIVE_RECT_STAIRS=[
 {id:'stair-l-steel',en:'Open steel L stair · double stringer',name:'Escalera en L metálica · doble zanca',w:4.16,d:1.1,h:2.8,stepCount:16,stairLayout:'l',stairBuild:'open',rails:'both',railStyle:'metal',railHeight:.95,treadThickness:.045,stringerSize:.10,landingThickness:.11,treadMaterial:'metal',stringerMaterial:'metal',nativeMesh:true},
 {id:'stair-u-wood',en:'Open timber U stair · wooden treads and stringers',name:'Escalera en U de madera · huellas y zancas',w:4.16,d:1.1,h:2.8,stepCount:16,stairLayout:'u',stairBuild:'open',stairGap:.12,landingDepth:1.1,rails:'both',railStyle:'wood',railHeight:.95,treadThickness:.05,stringerSize:.12,landingThickness:.15,treadMaterial:'wood',stringerMaterial:'wood',nativeMesh:true}
];
export const isNativeRectStair=o=>NATIVE_RECT_STAIRS.some(v=>v.id===o);
export const nativeRectValid=p=>!!p&&[p.h,p.n,p.d,p.w,p.treadThickness,p.stringerSize,p.landingThickness].every(Number.isFinite)&&p.treadThickness>0&&p.treadThickness<p.h/p.n&&p.stringerSize>0&&p.stringerSize<Math.min(p.d/2,p.h/p.n-p.treadThickness)&&p.landingThickness>0&&p.landingThickness<Math.floor(p.n/2)*p.h/p.n;
export const NATIVE_RAIL_FAMILIES=[
 {id:'rail-glass-frameless',en:'Frameless glass railing · continuous shoe',name:'Baranda de vidrio sin postes · perfil inferior',w:3,h:1.05,d:.05,railRise:0,postSpacing:1.2,panelThickness:.012,baseHeight:.08,cap:true,c:BLACK,nativeMesh:true},
 {id:'rail-timber-balusters',en:'Timber railing · vertical balusters',name:'Baranda de madera · balaustres verticales',w:3,h:.95,d:.065,railRise:0,postSpacing:1.1,postSize:.085,infillSpacing:.13,infillSize:.035,c:A,nativeMesh:true},
 {id:'rail-metal-cross',en:'Metal railing · X infill',name:'Baranda metálica · cruces en X',w:3,h:1.05,d:.05,railRise:0,postSpacing:1.2,postSize:.045,infillSize:.025,c:BLACK,nativeMesh:true},
 {id:'rail-concrete-parapet',en:'Solid concrete parapet · geometric example',name:'Baranda maciza de hormigón · parapeto',w:3,h:.95,d:.18,railRise:0,panelThickness:.14,cap:true,c:PALE,nativeMesh:true},
 {id:'rail-wall-handrail',en:'Wall-side handrail · visible brackets',name:'Pasamanos lateral de muro · soportes',w:3,h:.90,d:.045,railRise:1.2,postSpacing:.9,wallOffset:.10,c:BLACK,nativeMesh:true}
];
export const isNativeRail=o=>NATIVE_RAIL_FAMILIES.some(v=>v.id===o);
export function nativeRailValid(o,p){if(!isNativeRail(o)||!p||!Number.isFinite(p.h)||!Number.isFinite(p.d))return false;if(o==='rail-glass-frameless')return p.baseHeight+(p.cap?p.d:0)<p.h-.02;if(o==='rail-timber-balusters')return p.infillSpacing>p.infillSize&&p.postSize<Math.min(p.postSpacing,p.w)&&p.h>p.d+p.infillSize;if(o==='rail-metal-cross')return p.postSize<Math.min(p.postSpacing,p.w)&&p.h>p.d+p.infillSize;return true}
const R=(m,role)=>({k:'railing',m,railRole:role,nativeRail:true});
// A closed sloped extrusion in local XZ, with constant W along y and explicit geometry.
function panel(k,x0,x1,z0,z1,h,d,c,m,role){if(!(x1>x0&&h>0&&d>0))return;const poly=[[x0,z0],[x1,z1],[x1,z1+h],[x0,z0+h]],a=poly.map(([x,z])=>[x,-d/2,z]),b=poly.map(([x,z])=>[x,d/2,z]),polys=[a,b.slice().reverse()];for(let i=0;i<4;i++){const j=(i+1)%4;polys.push([a[i],b[i],b[j],a[j]])}k.add({t:'mesh',polys,c,...R(m,role)})}
export function nativeRailPieces({P,S,O}){return Object.fromEntries(NATIVE_RAIL_FAMILIES.map(v=>{
 const {id,en,name,c}=v,common=[P('w','Length','Largo',.3,40,.05,'m',v.w),P('h','Height','Altura',.35,2.5,.01,'m',v.h),P('railRise','Rise','Desnivel',-12,12,.01,'m',v.railRise)];
 const spacing=P('postSpacing',id==='rail-glass-frameless'?'Panel spacing':'Post / bracket spacing',id==='rail-glass-frameless'?'Módulo de panel':'Separación de postes / soportes',.25,3,.05,'m',v.postSpacing??1.2),d=P('d',id==='rail-concrete-parapet'?'Coping width':'Handrail width',id==='rail-concrete-parapet'?'Ancho de coronamiento':'Ancho de pasamanos',.025,id==='rail-concrete-parapet'?.6:.15,.005,'m',v.d);
 const post=P('postSize','Post width','Ancho de poste',.025,.16,.005,'m',v.postSize??.045),infill=P('infillSize','Infill width','Ancho de relleno',.012,.10,.002,'m',v.infillSize??.025);
 let params=[...common,d];
 if(id==='rail-concrete-parapet')params.push(P('panelThickness','Parapet thickness','Espesor de parapeto',.05,.5,.005,'m',v.panelThickness),S('cap','Coping','Coronamiento',v.cap));
 else if(id==='rail-glass-frameless')params.push(spacing,P('panelThickness','Glass thickness','Espesor de vidrio',.006,.04,.001,'m',v.panelThickness),P('baseHeight','Base shoe height','Altura de perfil inferior',.03,.18,.005,'m',v.baseHeight),S('cap','Top handrail','Pasamanos superior',v.cap));
 else if(id==='rail-wall-handrail')params.push(spacing,P('wallOffset','Offset from wall plane','Separación del plano del muro',.045,.25,.005,'m',v.wallOffset),O('handrailMaterial','Handrail material','Material del pasamanos',[['metal','Metal','Metal'],['wood','Wood','Madera']],'metal'));
 else{params.push(spacing,post,infill);if(id==='rail-timber-balusters')params.push(P('infillSpacing','Baluster module','Módulo de balaustre',.07,.4,.01,'m',v.infillSpacing))}
 return [id,{en,es:name,g:'stairs',c,draw:'line',bim:v,params,build(k,p,c){const a=-p.w/2,b=p.w/2,z=x=>p.railRise*(x-a)/p.w,n=Math.max(1,Math.ceil(p.w/(p.postSpacing||p.w))),xs=Array.from({length:n+1},(_,i)=>a+p.w*i/n),bar=(x1,x2,h1,h2,d,m,role,col=c,y1=0,y2=0)=>k.bar([x1,y1,z(x1)+h1],[x2,y2,z(x2)+h2],d,col,R(m,role));
  if(id==='rail-concrete-parapet'){const capH=p.cap?Math.min(.06,p.h*.16):0;panel(k,a,b,z(a),z(b),p.h-capH,p.panelThickness,c,'concrete','panel');if(capH)panel(k,a,b,z(a)+p.h-capH,z(b)+p.h-capH,capH,p.d,WHITE,'concrete','coping');return}
  if(id==='rail-glass-frameless'){const capH=p.cap?p.d:0,base=p.baseHeight;panel(k,a,b,z(a),z(b),base,Math.max(.05,p.panelThickness+.03),BLACK,'metal','base');for(let i=0;i<n;i++){const g=Math.min(.012,(xs[i+1]-xs[i])*.1),x0=xs[i]+g/2,x1=xs[i+1]-g/2;panel(k,x0,x1,z(x0)+base,z(x1)+base,p.h-base-capH,p.panelThickness,GLASS,'glass','panel')}if(p.cap)bar(a,b,p.h-p.d/2,p.h-p.d/2,p.d,'metal','handrail',BLACK);return}
  if(id==='rail-wall-handrail'){const off=p.wallOffset,top=p.h-p.d/2,mt=p.handrailMaterial,col=mt==='wood'?A:c;bar(a,b,top,top,p.d,mt,'handrail',col,off,off);for(const x of xs){const q=top-.055;k.box(x,0,z(x)+q-.035,.065,.018,.07,BLACK,R('metal','bracketPlate'));bar(x,x,q,q,.024,'metal','bracket',BLACK,0,off);bar(x,x,q,top-p.d*.25,.024,'metal','bracket',BLACK,off,off)}return}
  const wood=id==='rail-timber-balusters',m=wood?'wood':'metal',top=p.h-p.d/2,bottom=Math.min(.13,p.h*.2);for(const x of xs)bar(x,x,0,top,p.postSize,m,'post');bar(a,b,top,top,p.d,m,'handrail');bar(a,b,bottom,bottom,p.infillSize,m,'bottomRail');
  for(let i=0;i<n;i++){const x0=xs[i],x1=xs[i+1],inset=Math.min(p.postSize/2,(x1-x0)*.18),l=x0+inset,r=x1-inset;if(wood){const nn=Math.max(1,Math.ceil((x1-x0)/p.infillSpacing));for(let j=1;j<nn;j++){const x=x0+(x1-x0)*j/nn;bar(x,x,bottom,top-p.d/2,p.infillSize,m,'baluster')}}else if(r>l){bar(l,r,bottom,top-p.d/2,p.infillSize,m,'cross');bar(l,r,top-p.d/2,bottom,p.infillSize,m,'cross')}}
 }}];
}));}
