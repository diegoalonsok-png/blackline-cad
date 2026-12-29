import {NATIVE_SPIRAL_FAMILIES,isDiameterSpiral,isSpiral,spiralSpec,buildSpiral} from './spiral-stair.mjs';
import {NATIVE_RECT_STAIRS,nativeRailPieces,isNativeRectStair} from './stair-rail-families.mjs';
import {STAIRS,RAILS,cad3dStairLayoutPlan,cad3dStairSpec,cad3dStairRadial,cad3dRadialStairPlan} from './tramos-bim.mjs';
const en=['Concrete stair','Wood stair','Wide entry stair','L stair','U stair','Imperial stair','Straight with landing','Spiral stair with post','Quarter turn stair','Semicircular stair','Steel open stair','Stair with glass railing','Open wooden stair','Clockwise spiral stair','Metal spiral stair with handrail'];
export const stairsBIM=({P,S,O,loft,put,rail})=>Object.fromEntries([...STAIRS,...NATIVE_SPIRAL_FAMILIES,...NATIVE_RECT_STAIRS].map((v,j)=>{
 const radial=cad3dStairRadial(v);
 const params=[P('h','Height','Altura',.5,12,.01,'m',v.h),isDiameterSpiral(v.id)?P('diameter','Outer diameter','Diámetro exterior',.9,8,.01,'m',v.diameter):P('d','Width','Ancho',.3,6,.01,'m',v.d),P('n','Steps','Escalones',6,48,1,'',v.stepCount)];
 if(radial)params.push(P('innerRadius','Inner radius','Radio interior',.06,20,.01,'m',v.innerRadius),P('turnAngle','Turn','Giro',30,720,5,'°',v.turnAngle));
 else params.push(P('w','Total run','Desarrollo',.5,18,.01,'m',v.w));
 if(v.stairLayout==='l')params.push(P('firstRun','First flight (0 = auto)','Primer tramo (0 = auto)',0,18,.01,'m',0));
 if(v.stairLayout==='u')params.push(P('stairGap','Gap','Ojo',0,2,.01,'m',v.stairGap));
 if(['u','landing'].includes(v.stairLayout))params.push(P('landingDepth','Landing depth','Fondo de descanso',.3,5,.01,'m',v.landingDepth||v.d));
 if(isSpiral(v.id))params.push(P('railHeight','Handrail height','Altura de pasamanos',.3,2.5,.01,'m',v.railHeight),v.id==='stair-spiral-concrete'?P('waistThickness','Vertical waist thickness','Espesor vertical de losa',.06,.40,.005,'m',v.waistThickness):P('treadThickness','Tread thickness','Espesor de huella',.015,.20,.005,'m',v.treadThickness??.055),O('railSide','Handrails','Pasamanos',[['outer','Outer','Exterior'],['both','Both sides','Ambos lados'],['none','None','Sin pasamanos']],'outer'),S('centerPost','Center post','Eje central',v.centerPost!==false),S('clockwise','Clockwise','Giro horario',!!v.clockwise),S('roofAccess','Explicit roof access','Acceso a cubierta explícito',false));
 if(isDiameterSpiral(v.id))params.push(P('postEvery','Post every N treads','Poste cada N huellas',1,4,1,'',1),O('handrailMaterial','Handrail material','Material del pasamanos',[['metal','Metal','Metal'],['wood','Wood','Madera']],v.id==='stair-spiral-wood'?'wood':'metal'));
 if(isNativeRectStair(v.id))params.push(P('treadThickness','Tread thickness','Espesor de huella',.015,.20,.005,'m',v.treadThickness),P('stringerSize','Stringer graphic section','Sección gráfica de zanca',.025,.25,.005,'m',v.stringerSize),P('landingThickness','Landing thickness','Espesor de descanso',.03,.40,.005,'m',v.landingThickness));
 if(!radial)params.push(P('railHeight','Railing height','Altura de baranda',.3,2.5,.01,'m',v.railHeight));
 return [v.id,{en:v.en||en[j],es:v.name,g:'stairs',params,c:v.id.includes('wood')?1:4,bim:v,build(k,p,c){
  const r={...v,...p,stepCount:p.n},st=cad3dStairSpec(r),native=isNativeRectStair(v.id),step={k:'stair',...(native?{m:v.treadMaterial}: {})},guard={k:'railing'};
  const style=r.railStyle==='glass'?'glass':r.railStyle==='cable'?'wires':r.railStyle==='wood'?'wood':r.railStyle==='metal'?'metal':'bars',height=r.railHeight;
  if(isSpiral(v.id)){buildSpiral(k,spiralSpec(v.id,p),c);return}
  if(radial){
   const a=cad3dRadialStairPlan(r),da=a.sweep/a.n;
   if(v.stairLayout==='spiral')k.cyl(0,0,0,a.inner,p.h+height,5,step);
   for(let i=0;i<a.n;i++){
    const z=(i+1)*a.rise,point=(t,r,h)=>[r*Math.cos(t),r*Math.sin(t),h];
    const arc=(t,u)=>{const l=[[a.inner,t],[a.outer,t],[a.outer,u],[a.inner,u]];if(da<0)l.reverse();
     loft(k,[z-Math.min(a.rise,.055),z].map(h=>l.map(([R,b])=>point(b,R,h))),c,step)};
    const n=Math.ceil(Math.abs(da)/.22);for(let s=0;s<n;s++)arc((i+s/n)*da,(i+(s+1)/n)*da);
    for(const R of (r.rails==='both'?[a.inner+.035,a.outer-.035]:[a.outer-.035])){
     const x=point((i+.5)*da,R,z),y=point((i+.5)*da,R,z+height);
     k.bar(x,y,.024,5,guard);if(i)k.bar(point((i-.5)*da,R,z+height-a.rise),y,.041,c,guard);
    }
   }
   return;
  }
  const plan=cad3dStairLayoutPlan(r)||{flights:[{x:0,y:0,z:0,rot:0,w:p.w,n:p.n,h:p.h}],rails:[]};
  const land=plan.landing;
  if(v.stairLayout==='l'&&p.firstRun>0&&p.firstRun<p.w-.2){
   const [first,last]=plan.flights,n1=Math.max(2,Math.min(p.n-2,Math.round(p.n*p.firstRun/p.w))),dx=n1*st.going-first.w;
   first.w+=dx;first.x+=dx/2;last.x+=dx;last.w-=dx;last.y-=dx/2;land.x+=dx;
   first.n=n1;last.n=p.n-n1;land.z=first.h=last.z=n1*st.rise;last.h=last.n*st.rise;
   for(const b of plan.rails){b.a[0]+=dx;b.b[0]+=dx}
  }
  if(land){const thick=native?p.landingThickness:.16;k.box(land.x,land.y,land.z-thick,land.w,land.d,thick,c,{...step,...(native?{nativeStairRole:'landing'}:{})})}
  for(const a of plan.flights)put(k,a.x,a.y,a.z,a.rot,()=>{
   const dx=a.w/a.n,z=a.h/a.n,from=-a.w/2;
   for(let i=0;i<a.n;i++){
    const h=(i+1)*z,u=r.stairBuild==='open'?(native?p.treadThickness:Math.min(z,.055)):r.stairBuild==='waist'?Math.min(h,z+.14):h;
    k.box(from+dx*(i+.5),0,h-u,dx,p.d,u,c,{...step,...(native?{nativeStairRole:'tread'}:{})});
   }
   for(const side of [-1,1]){
    const y=side*(p.d/2-.045);
    if(r.stairBuild==='open'){if(native){const ss=p.stringerSize,yy=side*(p.d/2-ss/2),start=[from+dx/2,yy,z-p.treadThickness-ss/2],end=[-from-dx/2,yy,a.h-p.treadThickness-ss/2];const col=v.stringerMaterial==='wood'?1:5;k.bar(start,end,ss,col,{k:'stair',m:v.stringerMaterial,nativeStairRole:'stringer'});if(start[2]>.001)k.bar([start[0],yy,0],start,ss,col,{k:'stair',m:v.stringerMaterial,nativeStairRole:'foot'})}else k.bar([from,y,0],[-from,y,a.h-.055],.087,5,step)}
    if(r.rails==='both'||r.rails===(side===1?'left':'right')){const start=k.parts.length;rail(k,[from,y,z],[-from,y,a.h],height,style,c);if(native)for(const p of k.parts.slice(start))p.m=style==='wood'&&p.c!==5?'wood':'metal'}
   }
  });
  for(const b of plan.rails)if(Math.hypot(b.a[0]-b.b[0],b.a[1]-b.b[1])>.01){const start=k.parts.length;rail(k,[...b.a,land.z],[...b.b,land.z],height,style,c);if(native)for(const p of k.parts.slice(start))p.m=style==='wood'&&p.c!==5?'wood':'metal'}
  k.riser=st.rise;
 }}];
}));
const railsEn=['Straight metal railing','Timber handrail','Glass railing','Horizontal cable railing','Vertical picket railing','Sloping stair handrail','Sloping glass railing'];
export const railsBIM=({P,S,O,rail})=>({...Object.fromEntries(RAILS.map((v,i)=>[v.id,{
 en:railsEn[i],es:v.name,g:'stairs',draw:'line',c:i===1?1:5,bim:v,
 params:[P('w','Length','Largo',.2,60,.05,'m',v.w),P('h','Height','Altura',.3,2.5,.05,'m',v.h),
 P('railRise','Rise','Desnivel',-12,12,.01,'m',v.railRise),P('postSpacing','Post spacing','Separación',.25,3,.05,'m',v.postSpacing),
 P('d','Handrail','Pasamanos',.025,.15,.005,'m',v.d)],
 build(k,p,c){const style=({cable:'wires',picket:'bars'})[v.railStyle]||v.railStyle;
  rail(k,[-p.w/2,0,0],[p.w/2,0,p.railRise],p.h,style,c,p.postSpacing,p.d)}
}])) ,...nativeRailPieces({P,S,O})});
