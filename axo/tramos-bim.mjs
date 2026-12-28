// Generado por scripts/axo-catalogo.mjs desde cad3d-lab.js
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),finite=(x,d)=>Number.isFinite(x)?x:d;
export const RAILS=[
  {id:'rail-metal',name:'Baranda metálica recta',w:3,d:.06,h:1.00,railStyle:'metal',postSpacing:1,railRise:0},
  {id:'rail-wood',name:'Pasamanos de madera',w:3,d:.07,h:.95,railStyle:'wood',postSpacing:.9,railRise:0},
  {id:'rail-glass',name:'Baranda con vidrio',w:3,d:.07,h:1.05,railStyle:'glass',postSpacing:1.20,railRise:0},
  {id:'rail-cable',name:'Baranda · cables horizontales',w:3,d:.05,h:1.05,railStyle:'cable',postSpacing:1.2,railRise:0},
  {id:'rail-picket',name:'Baranda · barrotes verticales',w:3,d:.06,h:1.05,railStyle:'picket',postSpacing:1.1,railRise:0},
  {id:'rail-slope',name:'Baranda inclinada · escalera',w:3,d:.06,h:1,railStyle:'metal',postSpacing:.9,railRise:1.8},
  {id:'rail-glass-slope',name:'Baranda de vidrio · inclinada',w:3,d:.07,h:1.05,railStyle:'glass',postSpacing:1,railRise:1.5}
];
export const STAIRS=[
  {id:'stair-concrete',name:'Escalera recta · hormigón',w:4.16,d:1.1,h:2.80,stepCount:16,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-wood',name:'Escalera recta · madera',w:3.78,d:.95,h:2.70,stepCount:15,rails:'left',railStyle:'wood',railHeight:.90},
  {id:'stair-wide',name:'Escalera ancha · acceso',w:4.50,d:1.60,h:3.00,stepCount:17,rails:'both',railStyle:'glass',railHeight:1.00},
  {id:'stair-l',name:'Escalera en L · descanso',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'l',stairBuild:'waist',rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-u',name:'Escalera en U · descanso',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'u',stairBuild:'waist',landingDepth:1.10,stairGap:.12,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-t',name:'Escalera imperial en T · bifurcada',w:5.10,d:1.50,h:3.00,stepCount:18,stairLayout:'t',stairBuild:'waist',rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-landing',name:'Escalera recta · descanso intermedio',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'landing',stairBuild:'waist',landingDepth:1.20,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-spiral',name:'Escalera caracol · eje central',w:4.16,d:.90,h:2.80,stepCount:16,stairLayout:'spiral',stairBuild:'open',innerRadius:.10,turnAngle:360,rails:'left',railStyle:'metal',railHeight:.95},
  {id:'stair-curved',name:'Escalera curva · 90°',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'curved',stairBuild:'open',innerRadius:1.20,turnAngle:90,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-semicircle',name:'Escalera semicircular · 180°',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'curved',stairBuild:'open',innerRadius:.85,turnAngle:180,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-open-steel',name:'Escalera abierta · doble zanca',w:4.2,d:1.05,h:2.85,stepCount:16,stairBuild:'open',rails:'both',railStyle:'cable',railHeight:1},
  {id:'stair-waist-glass',name:'Escalera de losa inclinada · vidrio',w:4.5,d:1.2,h:3,stepCount:17,stairBuild:'waist',rails:'both',railStyle:'glass',railHeight:1},
  {id:'stair-wood-open',name:'Escalera madera · huellas abiertas',w:4,d:1,h:2.7,stepCount:15,stairBuild:'open',rails:'both',railStyle:'picket',railHeight:.95},
  {id:'stair-spiral-clockwise',name:'Escalera caracol · giro horario',w:4.2,d:.95,h:2.8,stepCount:16,stairLayout:'spiral',stairBuild:'open',innerRadius:.15,turnAngle:360,clockwise:true,rails:'left',railStyle:'picket',railHeight:.95}
];
function cad3dStairSpec(r){
 var n=clamp(Math.round(finite(r.stepCount,16)),cad3dStairLayout(r)==='straight'?3:6,48);
 return {n:n,run:Math.max(.2,finite(r.w,4)),width:Math.max(.30,finite(r.d,1)),
  rise:Math.max(.015,finite(r.h,2.8))/n,going:Math.max(.2,finite(r.w,4))/n};
}
function cad3dStairLayout(r){return ['l','u','t','landing','spiral','curved'].includes(r.stairLayout)?r.stairLayout:'straight';}
function cad3dStairRadial(r){return ['spiral','curved'].includes(cad3dStairLayout(r));}
function cad3dRadialStairPlan(r){
 var n=clamp(Math.round(finite(r.stepCount,16)),6,48),width=Math.max(.30,finite(r.d,1)),rise=Math.max(.015,finite(r.h,2.8))/n;
 var inner=clamp(finite(r.innerRadius,cad3dStairLayout(r)==='spiral'?.10:1.0),.06,20);
 var degrees=clamp(finite(r.turnAngle,cad3dStairLayout(r)==='spiral'?360:90),30,720),sweep=degrees*Math.PI/180*(r.clockwise?-1:1);
 return {n,width,rise,inner,outer:inner+width,sweep,going:Math.abs(sweep)*(inner+width/2)/n};
}
function cad3dStairLayoutPlan(r){
 var st=cad3dStairSpec(r),layout=cad3dStairLayout(r);
 if(layout==='straight'||cad3dStairRadial(r))return null;
 var n1=Math.floor(st.n/2),n2=st.n-n1,run1=n1*st.going,run2=n2*st.going,width=st.width;
 var depth=clamp(finite(r.landingDepth,width),width,Math.max(width,5)),gap=clamp(finite(r.stairGap,.12),0,2);
 if(layout==='l'||layout==='t')depth=width; // square corner landing ensures flush adjoining flights
 var x0=-st.run/2,end=x0+run1,z=n1*st.rise;
 var flight1={x:x0+run1/2,y:0,z:0,rot:0,w:run1,n:n1,h:z};
 if(layout==='t'||layout==='landing'){
 var p={x:end+depth/2,y:0,w:depth,d:width,z:z},flights=[flight1],rails=[];
 if(layout==='t'){
  flights.push({x:end+width/2,y:width/2+run2/2,z:z,rot:90,w:run2,n:n2,h:n2*st.rise},{x:end+width/2,y:-width/2-run2/2,z:z,rot:-90,w:run2,n:n2,h:n2*st.rise});
  rails.push({side:'left',a:[end+width-.055,-width/2],b:[end+width-.055,width/2]});
 }else{
  flights.push({x:end+depth+run2/2,y:0,z:z,rot:0,w:run2,n:n2,h:n2*st.rise});
  [-1,1].forEach(function(sign){rails.push({side:sign<0?'left':'right',a:[end,sign*(width/2-.055)],b:[end+depth,sign*(width/2-.055)]});});
 }
 return {flights:flights,landing:p,rails:rails};
 }
 var flight2=layout==='l'?{x:end+width/2,y:width/2+run2/2,z:z,rot:90,w:run2,n:n2,h:n2*st.rise}:
  {x:end-run2/2,y:width+gap,z:z,rot:180,w:run2,n:n2,h:n2*st.rise};
 var landing={x:end+depth/2,y:layout==='l'?0:(width+gap)/2,w:depth,d:layout==='l'?width:2*width+gap,z:z};
 // Only outer exposed landing edges; never close the walkable flight entrances.
 var inset=Math.min(.055,width*.15),rails=layout==='l'?[
  {side:'left',a:[end,-width/2+inset],b:[end+width-inset,-width/2+inset]},
  {side:'left',a:[end+width-inset,-width/2+inset],b:[end+width-inset,width/2]},
 ]:[
  {side:'left',a:[end,-width/2+inset],b:[end+depth-inset,-width/2+inset]},
  {side:'left',a:[end+depth-inset,-width/2+inset],b:[end+depth-inset,1.5*width+gap-inset]},
  {side:'left',a:[end+depth-inset,1.5*width+gap-inset],b:[end,1.5*width+gap-inset]},
  {side:'right',a:[end,width/2],b:[end,width/2+gap]}
 ];
 return {flights:[flight1,flight2],landing:landing,rails:rails};
}
export {cad3dStairSpec,cad3dStairLayout,cad3dStairRadial,cad3dRadialStairPlan,cad3dStairLayoutPlan};
