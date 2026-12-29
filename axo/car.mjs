/* Original architectural passenger car. Long axis X, nose +X; same placement
   as the legacy block, so its plan orientation, ownership and scale stay intact.
   Each component is a closed native solid, not a screen-space decoration. */
import {WHITE,A,B,C,PALE,BLACK,GLASS} from './colors.mjs';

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
 const axles=[-1.38,1.42],r=.33,cz=.33,arch=.385;
 // Raised underside follows both wheel arches. Narrow undertray below
 // connects the body without covering the visible sidewall of the tires.
 const archBottom=x=>Math.max(.24,...axles.map(a=>Math.abs(x-a)<arch?cz+Math.sqrt(arch*arch-(x-a)**2):.24));
 const stations=[[-2.24,.70,.38,.65],[-2.11,.82,.28,.78],[-1.82,.90,.24,.84]];
 for(const a of axles){
  for(const q of [-1,-.86,-.57,0,.57,.86,1]){
   const x=a+q*arch;stations.push([x,.90,archBottom(x),x<0?.89:.85]);
  }
 }
 stations.push([-.87,.89,.24,.90],[.65,.88,.24,.87],[1.92,.87,.25,.76],[2.13,.80,.31,.70],[2.24,.70,.39,.62]);
 stations.sort((a,b)=>a[0]-b[0]);
 loft(k,stations.map(([x,w,z0,z1])=>ring(x,w,z0,z1,Math.min(.13,w*.18))),c);
 k.box(0,0,.19,3.4,1.07,.09,BLACK);
 for(const x of axles)for(const s of [-1,1]){
  // Tires sit proud of the painted rocker; two-tone hubs and axle discs.
  k.cyl(x,s*.80,cz,r,.24,BLACK,{axis:'y',mid:1});
  k.cyl(x,s*.93,cz,.235,.026,PALE,{axis:'y',mid:1});
  k.cyl(x,s*.947,cz,.145,.015,B,{axis:'y',mid:1});
  k.cyl(x,s*.958,cz,.057,.012,WHITE,{axis:'y',mid:1});
 }
 // Sloped windshield, rear glass, body-coloured roof and visible pillars.
 const cabin=(x,b,t,z0,z1)=>[[x,-b,z0],[x,b,z0],[x,t,z1],[x,-t,z1]];
 loft(k,[cabin(-1.66,.68,.65,.855,.93),cabin(-.91,.73,.59,.855,1.385),
  cabin(.32,.72,.58,.855,1.405),cabin(1.06,.66,.62,.855,.91)],GLASS);
 loft(k,[ring(-.97,.58,1.365,1.415,.075),ring(-.80,.62,1.375,1.43,.07),
  ring(.22,.61,1.39,1.43,.07),ring(.39,.57,1.37,1.415,.07)],c);
 for(const s of [-1,1]){
  k.bar([-1.61,s*.68,.89],[-.92,s*.60,1.39],.058,c);
  k.bar([1.03,s*.66,.89],[.32,s*.585,1.40],.057,c);
  k.bar([-.26,s*.73,.89],[-.26,s*.59,1.40],.071,BLACK);
  k.box(.68,s*.83,.89,.09,.12,.056,BLACK);
  k.box(.64,s*.965,.92,.22,.15,.10,c);
  k.box(.30,s*.895,.795,.16,.023,.035,BLACK);
  k.box(-.70,s*.902,.805,.16,.023,.035,BLACK);
  // Angular light units are visible both from the facade and three-quarter view.
  fascia(k,2.245,[[s*.37,.58],[s*.66,.55],[s*.68,.615],[s*.37,.635]],WHITE,.022);
  fascia(k,-2.245,[[s*.38,.56],[s*.67,.54],[s*.69,.62],[s*.40,.64]],C,.022);
 }
 fascia(k,2.243,[[-.47,.425],[.47,.425],[.55,.51],[.39,.55],[-.39,.55],[-.55,.51]],BLACK,.025);
 fascia(k,2.259,[[-.225,.448],[.225,.448],[.225,.52],[-.225,.52]],PALE,.012);
 fascia(k,-2.245,[[-.23,.44],[.23,.44],[.23,.53],[-.23,.53]],PALE,.020);
}
