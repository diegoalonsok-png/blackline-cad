/* Original architectural passenger car. Long axis X, nose +X; same placement
   as the legacy block, so its plan orientation, ownership and scale stay intact.
   Each component is a closed native solid, not a screen-space decoration. */
import {WHITE,A,C,PALE,BLACK,GLASS} from './colors.mjs';

// Convex transverse sections in YZ, CCW viewed from +X.
const ring=(x,w,z0,z1,t=.14)=>[
 [x,-w+t,z0],[x,w-t,z0],[x,w,z0+Math.min(.075,(z1-z0)*.25)],[x,w,z1-Math.min(.065,(z1-z0)*.25)],
 [x,w-t,z1],[x,-w+t,z1],[x,-w,z1-Math.min(.065,(z1-z0)*.25)],[x,-w,z0+Math.min(.075,(z1-z0)*.25)]
];
function loft(k,rings,c){
 const polys=[rings[0].slice().reverse()],n=rings[0].length;
 for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
  const a=rings[i-1][j],b=rings[i-1][(j+1)%n],d=rings[i][j],e=rings[i][(j+1)%n];
  // Keep planar quads intact for vector export. Only split genuinely skewed
  // bevels, without introducing an artificial panel edge in the raster.
  const u=b.map((v,i)=>v-a[i]),v=e.map((v,i)=>v-a[i]),w=d.map((v,i)=>v-a[i]);
  const nn=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(Math.abs(nn.reduce((sum,x,i)=>sum+x*w[i],0))<=1e-8)polys.push(Object.assign([a,b,e,d],{curve:1}));
  else polys.push(Object.assign([a,b,e],{curve:1}),Object.assign([a,e,d],{curve:1}));
 }
 polys.push(rings.at(-1));k.add({t:'mesh',c,polys});
}
function fascia(k,x,shape,c,depth=.022){
 const s=shape.map(([y,z])=>[x-depth/2,y,z]),t=shape.map(([y,z])=>[x+depth/2,y,z]);
 // Keep outward winding, including mirrored optical clusters.
 const area=shape.reduce((sum,p,i)=>{const q=shape[(i+1)%shape.length];return sum+p[0]*q[1]-q[0]*p[1]},0);
 loft(k,area>0?[s,t]:[s.reverse(),t.reverse()],c);
}
export function car(k,{c=A}={}){
 // Contemporary fastback: low nose, long wheelbase stance, one continuous
 // roof arc and a panoramic canopy. Footprint stays that of the plan block.
 const axles=[-1.38,1.42],r=.35,cz=.35,arch=.40;
 // Raised underside follows both wheel arches. Narrow undertray below
 // connects the body without covering the visible sidewall of the tires.
 const archBottom=x=>Math.max(.21,...axles.map(a=>Math.abs(x-a)<arch?cz+Math.sqrt(arch*arch-(x-a)**2):.21));
 const lerp=(T,x)=>{let i=0;while(i<T.length-2&&x>T[i+1][0])i++;const [a,b]=[T[i],T[i+1]],u=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));return a.slice(1).map((v,j)=>v+(b[j+1]-v)*u)};
 // Half width and shoulder height along the body, tail to nose.
 const SKIN=[[-2.25,.66,.80],[-2.18,.78,.875],[-2.02,.865,.915],[-1.70,.905,.925],[-1.00,.905,.905],[-.20,.89,.865],[.70,.895,.845],[1.42,.905,.825],[1.80,.88,.775],[2.05,.80,.705],[2.18,.69,.635],[2.25,.54,.565]];
 const cut=[[-2.25,.44],[-2.18,.33],[-2.02,.25],[2.02,.21],[2.18,.26],[2.25,.36]];
 const xs=new Set([...SKIN.map(q=>q[0]),-.6,.25,1.02]);for(const a of axles)for(const q of [-1,-.9,-.62,0,.62,.9,1])xs.add(+(a+q*arch).toFixed(4));
 loft(k,[...xs].sort((a,b)=>a-b).map(x=>{const [w,top]=lerp(SKIN,x),[low]=lerp(cut,x),z0=Math.max(low,archBottom(x));return ring(x,w,z0,Math.max(top,z0+.055),Math.min(.12,w*.16))}),c);
 k.box(0,0,.17,3.5,1.10,.08,BLACK);
 for(const x of axles)for(const s of [-1,1]){
  // Large flush wheels: slim tyre, turbine disc and dark hub.
  k.cyl(x,s*.80,cz,r,.22,BLACK,{axis:'y',mid:1});
  k.cyl(x,s*.918,cz,.272,.022,PALE,{axis:'y',mid:1});
  k.cyl(x,s*.932,cz,.205,.012,BLACK,{axis:'y',mid:1});
  k.cyl(x,s*.940,cz,.168,.010,WHITE,{axis:'y',mid:1});
  k.cyl(x,s*.947,cz,.050,.010,BLACK,{axis:'y',mid:1});
 }
 // Glasshouse in a single arc, from the windscreen base to the tail.
 const ROOF=[[-1.92,.60,.60,.925],[-1.62,.66,.585,1.035],[-1.25,.70,.575,1.165],[-.85,.725,.575,1.280],[-.42,.735,.580,1.352],[.02,.735,.580,1.378],[.40,.725,.575,1.345],[.76,.705,.575,1.215],[1.08,.680,.585,1.030],[1.36,.640,.600,.868]];
 loft(k,ROOF.map(([x,b,t,z])=>[[x,-b,.80],[x,b,.80],[x,t,z],[x,-t,z]]),GLASS);
 // Panoramic roof panel and body-coloured cant rails that draw the profile.
 loft(k,ROOF.slice(3,7).map(([x,,t,z])=>ring(x,t-.075,z-.02,z+.022,.03)),BLACK);
 for(const s of [-1,1]){
  for(let i=1;i<ROOF.length;i++){const [a,b]=[ROOF[i-1],ROOF[i]];k.bar([a[0],s*(a[2]-.012),a[3]-.004],[b[0],s*(b[2]-.012),b[3]-.004],.052,c)}
  k.bar([-.34,s*.742,.86],[-.30,s*.592,1.335],.05,BLACK);
  k.bar([-1.62,s*.905,.60],[1.72,s*.905,.50],.020,BLACK);
  // Slim mirrors and flush handles.
  k.box(.80,s*.86,.90,.07,.16,.035,BLACK);
  k.box(.77,s*.955,.915,.19,.13,.075,c);
  k.box(.22,s*.897,.765,.20,.014,.022,PALE);
  k.box(-.76,s*.905,.785,.20,.014,.022,PALE);
  // Thin angular lamps, visible from the facade and three-quarter view.
  fascia(k,2.236,[[s*.30,.525],[s*.585,.575],[s*.60,.612],[s*.30,.558]],WHITE,.030);
 }
 // Full-width rear light, lower intake, diffuser and plates.
 fascia(k,-2.248,[[-.62,.735],[.62,.735],[.63,.775],[-.63,.775]],C,.020);
 fascia(k,2.246,[[-.46,.375],[.46,.375],[.40,.475],[-.40,.475]],BLACK,.016);
 fascia(k,-2.246,[[-.50,.445],[.50,.445],[.44,.535],[-.44,.535]],BLACK,.016);
 fascia(k,-2.250,[[-.23,.60],[.23,.60],[.23,.69],[-.23,.69]],PALE,.014);
}
