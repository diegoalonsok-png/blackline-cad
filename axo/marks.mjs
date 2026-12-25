/* Blackline · cómo abre cada puerta y ventana vista de frente (24 dic 2026). Sirve al CAD 3D y a Axo.
   Punteado fino: la base va en las bisagras y la punta en la manija. Flecha si corre; paño fijo, nada. */
const R=Math.PI/180;
/** walls: [{x,y,r,w,z,h,op:[{kind,offset,w,h,sill,operation,leaves,hinge}]}] · dir: hacia dónde se mira [dx,dy] · from: distancia del plano sobre dir (sin plano, una fachada).
 *  Devuelve [{t:'lever'|'pull'|'dash', p:[[x,y,z],…]}] en coordenadas del modelo. */
export function marks({walls,dir,from=null}){const out=[];
 const along=p=>p[0]*dir[0]+p[1]*dir[1];
 for(const w of walls){const c=Math.cos(w.r*R),n=Math.sin(w.r*R);if(Math.abs(c*dir[0]+n*dir[1])>.3)continue;
  for(const o of w.op||[]){if(o.kind!=='door'&&o.kind!=='window')continue;const at=u=>[w.x+c*u,w.y+n*u],m=at(o.offset),s=along(m);if(from!==null&&s-from<.02)continue;const z0=w.z+(o.sill||0),z1=z0+o.h,z=o.kind==='door'?z0+Math.min(1.05,o.h/2):(z0+z1)/2,A=from===null?[m[0]-dir[0]*500,m[1]-dir[1]*500]:[m[0]-dir[0]*(s-from),m[1]-dir[1]*(s-from)];
   if(walls.some(v=>{if(v===w||v.z>z||v.z+v.h<z)return false;const p=Math.cos(v.r*R),q=Math.sin(v.r*R),d=a=>-(a[0]-v.x)*q+(a[1]-v.y)*p,d0=d(A),d1=d(m);if(d0*d1>=0||Math.abs(d1)<.05)return false;const t=d0/(d0-d1),u=(A[0]+(m[0]-A[0])*t-v.x)*p+(A[1]+(m[1]-A[1])*t-v.y)*q;return Math.abs(u)<v.w/2&&!(v.op||[]).some(g=>g.kind!=='door'&&g.kind!=='window'&&Math.abs(u-g.offset)<g.w/2&&v.z+(g.sill||0)<z&&v.z+(g.sill||0)+g.h>z)}))continue;
   const P=(u,zz)=>[...at(o.offset+u),zz],W=o.w,k=o.operation||(o.kind==='door'?'hinged':'fixed'),L=Math.max(1,Math.min(6,o.leaves||1));
   if(o.kind==='door'){if(k==='fixed'||k==='sectional')continue;const flat=k==='sliding'||k==='pivot',put=(u,g)=>out.push(flat?{t:'pull',p:[P(u,z-.15),P(u,z+.15)]}:{t:'lever',p:[P(u,z),P(u+g*.13,z)]});if(L>1){put(-.08,-1);put(.08,1)}else{const g=o.hinge==='right'?-1:1;put(g*(W/2-.1),-g)}
    if(k!=='sliding'&&k!=='folding'){const S=(W-.1)/L;for(let i=0;i<L;i++){const a=-W/2+.05+S*i,b=a+S,left=L>1?i%2===0:o.hinge!=='right',hinge=left?a+(k==='pivot'?.12:0):b-(k==='pivot'?.12:0),grip=L>1?(left?b-.08:a+.08):left?b-.05:a+.05;out.push({t:'dash',p:[P(hinge,z0+.02),P(grip,z),P(hinge,z1-.05)]})}}continue}
   if(k==='fixed'||W<.25)continue;const f=.05,b0=z0+f,b1=z1-f,dash=(...p)=>out.push({t:'dash',p}),S=(W-2*f)/L,u0=i=>-W/2+f+S*i;
   for(let i=0;i<L;i++){const a=u0(i),b=a+S,mid=(b0+b1)/2;
    if(k==='sliding'){if(L===1||i===0||i===L-1){const g=i===0&&L>1?1:-1,x=(a+b)/2,l=Math.min(.35,S*.3),y=mid;dash(P(x-g*l,y),P(x+g*l,y));dash(P(x+g*(l-.09),y+.05),P(x+g*l,y),P(x+g*(l-.09),y-.05))}}
    else if(k==='awning')dash(P(a,b1),P((a+b)/2,b0),P(b,b1));else if(k==='hopper')dash(P(a,b0),P((a+b)/2,b1),P(b,b0));
    else if(k==='pivot-horizontal'){dash(P(a,mid),P(b,mid))}
    else{const left=L>1?i%2===0:o.hinge!=='right',tip=left?b:a,base=left?a:b;dash(P(base,b0),P(tip,mid),P(base,b1));if(k==='tilt-turn')dash(P(a,b0),P(mid2(a,b),b1),P(b,b0))}}}}
 return out}
const mid2=(a,b)=>(a+b)/2;
