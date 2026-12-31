/* Original architectural passenger car. Long axis X, nose +X; same placement
   as the legacy block, so its plan orientation, ownership and scale stay intact.
   Each component is a closed native solid, not a screen-space decoration. */
import {WHITE,A,C,PALE,BLACK,GLASS} from './colors.mjs';

// Transverse sections in YZ, CCW viewed from +X: soft shoulders, firmer sill.
const N=24,sg=v=>v<0?-1:1,sq=(v,e)=>sg(v)*Math.abs(v)**(2/e);
const ring=(x,w,z0,z1,up=2.7)=>Array.from({length:N},(_,i)=>{const a=2*Math.PI*(i+.5)/N-Math.PI*.75,c=Math.cos(a),n=Math.sin(a);return [x,w*sq(c,n>0?up:5),(z0+z1)/2+(z1-z0)/2*sq(n,n>0?up:6)]});
/** Glasshouse section: curved side glass that leans in and rolls into the roof. */
const dome=(x,b,t,z)=>{const h=z-.80,R=[[b,.80],[b-(b-t)*.10,.80+h*.30],[b-(b-t)*.42,.80+h*.64],[t+.012,z-Math.min(.075,h*.16)],[t-.045,z-Math.min(.022,h*.05)],[t-.17,z]];return [...R.map(([y,v])=>[-y,v]).slice(0,1),...R.map(([y,v])=>[y,v]),...R.slice(1).reverse().map(([y,v])=>[-y,v])].map(([y,v])=>[x,y,v])};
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
 const archBottom=x=>Math.max(.17,...axles.map(a=>Math.abs(x-a)<arch?cz+Math.sqrt(arch*arch-(x-a)**2):.17));
 // Smooth interpolation through the stations: no creases between them.
 const lerp=(T,x)=>{let i=0;while(i<T.length-2&&x>T[i+1][0])i++;const [a,b]=[T[i],T[i+1]],o=T[i-1]||a,d=T[i+2]||b,u=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));return a.slice(1).map((v,j)=>{const w=b[j+1],m0=(w-(o[j+1]??v))/((b[0]-o[0])||1)*(b[0]-a[0]),m1=((d[j+1]??w)-v)/((d[0]-a[0])||1)*(b[0]-a[0]),h=u*u*(3-2*u),q=v+(w-v)*h+m0*(u*(1-u)*(1-u))-m1*(u*u*(1-u));return Math.max(Math.min(v,w)-.004,Math.min(Math.max(v,w)+.004,q))})};
 // Half width and shoulder height along the body, tail to nose.
 const SKIN=[[-2.25,.60,.78],[-2.18,.74,.885],[-2.02,.855,.935],[-1.70,.905,.945],[-1.00,.900,.915],[-.20,.885,.880],[.70,.890,.865],[1.42,.905,.850],[1.80,.885,.805],[2.05,.815,.745],[2.18,.715,.690],[2.25,.60,.630]];
 const cut=[[-2.25,.46],[-2.18,.34],[-2.02,.25],[1.95,.17],[2.18,.18],[2.25,.23]];
 const xs=new Set([...SKIN.map(q=>q[0]),-2.11,-1.88,-.6,.25,1.02,1.62,1.93,2.12,2.22]);for(const a of axles)for(const q of [-1,-.9,-.62,0,.62,.9,1])xs.add(+(a+q*arch).toFixed(4));
 loft(k,[...xs].sort((a,b)=>a-b).map(x=>{const [w,top]=lerp(SKIN,x),[low]=lerp(cut,x),z0=Math.max(low,archBottom(x));return ring(x,w,z0,Math.max(top,z0+.055))}),c);
 k.box(0,0,.17,3.5,1.10,.05,BLACK);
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
 loft(k,ROOF.map(q=>dome(...q)),GLASS);
 // Panoramic roof panel.
 loft(k,ROOF.slice(3,7).map(([x,,t,z])=>ring(x,t-.09,z-.02,z+.020,6)),BLACK);
 for(const s of [-1,1]){
  k.bar([-.34,s*.742,.86],[-.30,s*.592,1.335],.05,BLACK);
  k.bar([-1.62,s*.905,.60],[1.72,s*.905,.50],.020,BLACK);
  // Slim mirrors on a thin arm, flush handles.
  k.bar([.80,s*.80,.895],[.78,s*.92,.915],.026,BLACK);
  k.box(.77,s*.955,.90,.17,.12,.062,c);
  k.box(.22,s*.890,.775,.20,.014,.020,PALE);
  k.box(-.76,s*.900,.800,.20,.014,.020,PALE);
  // Slender lamps that rise to the wings, with a daylight line below.
  fascia(k,2.238,[[s*.33,.572],[s*.565,.600],[s*.585,.622],[s*.33,.590]],WHITE,.030);
  fascia(k,2.246,[[s*.50,.320],[s*.58,.375],[s*.575,.470],[s*.53,.450]],BLACK,.014);
 }
 // Fine light bar across the nose, low intake with a chin line, plate.
 fascia(k,2.247,[[-.31,.574],[.31,.574],[.31,.586],[-.31,.586]],PALE,.012);
 fascia(k,2.246,[[-.42,.265],[.42,.265],[.46,.385],[-.46,.385]],BLACK,.016);
 fascia(k,2.256,[[-.20,.455],[.20,.455],[.20,.525],[-.20,.525]],WHITE,.010);
 // Tail: one light line, diffuser and plate.
 fascia(k,-2.248,[[-.57,.700],[.57,.700],[.58,.735],[-.58,.735]],C,.020);
 fascia(k,-2.246,[[-.46,.470],[.46,.470],[.40,.545],[-.40,.545]],BLACK,.016);
 fascia(k,-2.250,[[-.20,.585],[.20,.585],[.20,.660],[-.20,.660]],PALE,.014);
}
