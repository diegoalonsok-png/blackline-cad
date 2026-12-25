// Piezas para armar casas de ejemplo en CAD3D BIM: muros, losas, aberturas, muebles y verde, todo editable. Dibujo propio.
export const GL=0x4d8297,grey=0x8d9392,linen=0xd9d2c5,oak=0xb48a5e,dark=0x2f3438,white=0xf1efe9,sage=0x8c9a83,terra=0xb0694b;
export function builder(level=()=>null){
const R=[];let id=1;const lv=level;const nid=()=>id++;
const mat=(m,s=2,rot=0)=>({id:m,scaleX:s,scaleY:s,rotation:rot,repeat:true,roughness:85});
const faces=(m,s,rot)=>Object.fromEntries(['top','bottom','front','back','left','right'].map(f=>[f,mat(m,s,rot)]));
const put=(o,level)=>{const l=level===undefined?lv(o.z):level;R.push({id:nid(),layerId:'0',rot:0,...o,...(l?{bimLevel:l}:{})});return R[R.length-1]};
const slab=(name,x0,x1,y0,y1,z,h,m,s,k={})=>put({name,type:'slab',x:(x0+x1)/2,y:(y0+y1)/2,z,w:x1-x0,d:y1-y0,h,slabKind:k.kind||'floor',pitch:0,openings:k.openings||[],ifcMaterial:m,faceMaterials:k.faces||faces(m,s,k.rot)},k.level);
const wall=(name,a,b,z,h,t,m,ops=[],k={})=>{const dx=b[0]-a[0],dy=b[1]-a[1];return put({name,type:'wall',x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,z,rot:Math.atan2(dy,dx)*180/Math.PI,w:Math.hypot(dx,dy),d:t,h,ifcMaterial:m,openings:ops.map(o=>({id:nid(),operation:'fixed',styleId:'bl-carp3-black-g1x1',...o})),faceMaterials:{...faces(m,k.s||2,k.rot||0),...(k.inside?{[k.inside]:mat('plaster',3)}:{})}},k.level)};
const win=(offset,w,sill,h,leaves=1,operation='fixed',k={})=>({kind:'window',offset,w,sill,h,leaves,operation,...k}),door=(offset,w,h,k={})=>({kind:'door',offset,w,sill:0,h,operation:'hinged',styleId:'bl-carp3-oak',...k});
/* Pieza de catálogo propia: hasta cien partes [x,y,z,ancho,fondo,alto,color,radio] medidas desde el centro de la base. */
function kit(name,x,y,z,rot,parts,level,cls){
 let a=.01,b=.01,h=.01;for(const p of parts){while(p.length<8)p.push(0);a=Math.max(a,Math.abs(p[0])+p[3]/2);b=Math.max(b,Math.abs(p[1])+p[4]/2);h=Math.max(h,p[2]+p[5])}
 for(let i=0;i<parts.length;i+=100){const w=+(2*a).toFixed(4),d=+(2*b).toFixed(4),e=+h.toFixed(4);put({name,type:'block3d',blockId:'chair',x,y,z,rot,w,d,h:e,detailSpec:{version:2,w,d,h:e,name,parts:parts.slice(i,i+100).map(p=>p.map(v=>+v.toFixed(4)))}},level)}
}
const plant=(blockId,x,y,w,h,z=0,level=null)=>put({type:'block3d',blockId,x,y,z,w,d:w,h,rot:(x*37+y*53)%90},level);
/* Auto: perfil propio suavizado */
function car(x,y,rot,color){
 const prof=[[-2.2,.34],[-2.24,.62],[-2.1,.80],[-1.2,.93],[-.42,1.36],[.35,1.46],[1.05,1.42],[1.85,1.05],[2.2,.98],[2.26,.62],[2.2,.34]],W=.92,tri=[],glass=[],q=(l,a,b,c,d)=>l.push(...a,...b,...c,...a,...c,...d),half=z=>z>.95?W-.05-(z-.95)*.42:z<.5?W-.04:W;
 const s=prof.map(([a,z])=>[a,half(z),z]);
 for(let i=0;i<s.length-1;i++){const a=s[i],b=s[i+1];q(tri,[a[0],-a[1],a[2]],[b[0],-b[1],b[2]],[b[0],b[1],b[2]],[a[0],a[1],a[2]])}
 for(const g of [-1,1])for(let i=0;i<s.length-1;i++){const a=s[i],b=s[i+1],A=[a[0],g*(W-.04),.34],B=[b[0],g*(W-.04),.34],m=z=>[g*half(Math.min(z,.93))];const a1=[a[0],m(a[2])[0],Math.min(a[2],.93)],b1=[b[0],m(b[2])[0],Math.min(b[2],.93)];q(tri,A,B,b1,a1);if(a[2]>.93||b[2]>.93)q(tri,a1,b1,[b[0],g*b[1],b[2]],[a[0],g*a[1],a[2]])}
 q(tri,[-2.2,-W+.04,.34],[-2.2,W-.04,.34],[2.2,W-.04,.34],[2.2,-W+.04,.34]);
 const lift=.012;for(const g of [-1,1]){const y=z=>g*(half(z)+lift);q(glass,[-1.0,y(.97),.97],[-.06,y(.97),.97],[-.06,y(1.36),1.36],[-.40,y(1.30),1.30]);q(glass,[.02,y(.97),.97],[1.55,y(1.0),1.0],[1.02,y(1.36),1.36],[.02,y(1.38),1.38])}
 const slant=(a,b,i)=>{const n=(p,k)=>[p[0]+(b[0]-a[0])*k,0,p[1]+(b[1]-a[1])*k],u=n(a,.08),v=n(a,.92),L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L*.014,nz=(b[0]-a[0])/L*.014;q(glass,[u[0]+nx,-half(u[2])+.09,u[2]+nz],[v[0]+nx,-half(v[2])+.09,v[2]+nz],[v[0]+nx,half(v[2])-.09,v[2]+nz],[u[0]+nx,half(u[2])-.09,u[2]+nz])};slant(prof[3],prof[4]);slant(prof[6],prof[7]);
 const wheels=[],rims=[],lights=[],cyl=(l,cx,cy,r,w,n=28)=>{for(let i=0;i<n;i++){const a=i/n*2*Math.PI,b=(i+1)/n*2*Math.PI,p=(t,yy)=>[cx+Math.cos(t)*r,cy+yy,.335+Math.sin(t)*r];q(l,p(a,-w/2),p(b,-w/2),p(b,w/2),p(a,w/2));for(const e of [-w/2,w/2])l.push(cx,cy+e,.335,...p(a,e),...p(b,e))}};
 for(const cx of [-1.38,1.42])for(const g of [-1,1]){cyl(wheels,cx,g*.83,.335,.22);cyl(rims,cx,g*.845,.215,.215,20)}
 for(const g of [-1,1]){q(lights,[-2.235,g*.45,.66],[-2.235,g*.80,.66],[-2.17,g*.80,.75],[-2.17,g*.45,.75]);}
 const mesh=(name,l,c)=>{const w=4.6,d=1.9,h=1.5,v=[];for(let i=0;i<l.length;i+=3)v.push(+(l[i]/w).toFixed(5),+(l[i+1]/d).toFixed(5),+(l[i+2]/h).toFixed(5));put({name,type:'imported3d',x,y,z:.10,rot,w,d,h,meshVertices:v,materialColor:c,ifcClass:'other'},null)};
 mesh('Auto',tri,color);mesh('Auto · vidrios',glass,'#1c2830');mesh('Auto · ruedas',wheels,'#1b1e20');mesh('Auto · llantas',rims,'#b9c0c4');mesh('Auto · luces',lights,'#f4f1e6');
}
return{R,nid,mat,faces,put,slab,wall,win,door,kit,plant,car,get id(){return id}};
}
export const sofa=(w,c,chaise)=>{const n=Math.round(w/.85),p=[[0,0,.12,w,.95,.24,c,.05],[0,.38,.30,w,.20,.48,c,.08],[-w/2+.1,0,.30,.2,.95,.34,c,.08],[w/2-.1,0,.30,.2,.95,.34,c,.08]],u=(w-.4)/n;for(let i=0;i<n;i++)p.push([-w/2+.2+u*(i+.5),-.08,.34,u-.02,.74,.18,c,.07],[-w/2+.2+u*(i+.5),.24,.50,u-.03,.18,.38,c,.08]);if(chaise)p.push([w/2-.2-u/2,-.85,.12,u,.85,.24,c,.05],[w/2-.2-u/2,-.86,.34,u-.02,.84,.18,c,.07]);p.push([-w/2+.5,.12,.56,.42,.16,.40,terra,.07],[w/2-.55,.12,.56,.42,.16,.40,linen,.07]);for(const x of [-1,1])for(const y of [-1,1])p.push([x*(w/2-.12),y*.38,0,.04,.04,.12,dark]);return p};
export const chair=c=>[[0,0,.43,.48,.48,.05,c,.02],[0,.22,.56,.46,.04,.30,c,.018],...[-1,1].flatMap(x=>[[x*.2,-.2,0,.03,.03,.43,oak],[x*.2,.22,0,.03,.03,.80,oak]])];
export const bed=(w,c)=>[[0,0,.10,w+.1,2.1,.20,oak,.02],[0,-.02,.30,w,2.0,.24,white,.08],[0,-.35,.40,w+.06,1.35,.18,c,.07],[0,1.03,.10,w+.5,.08,1.0,oak,.02],...[-1,1].flatMap(s=>[[s*w/4,.72,.52,w/2-.12,.40,.16,white,.07],[s*(w/2+.35),.80,.10,.45,.40,.36,oak,.015],[s*(w/2+.35),.80,.46,.16,.16,.28,linen,.06]])];
export const lounger=[[0,-.25,.22,.65,1.35,.07,linen,.03],[0,.62,.24,.65,.55,.07,linen,.03],[-.28,-.8,0,.05,.05,.22,oak],[.28,-.8,0,.05,.05,.22,oak],[-.28,.75,0,.05,.05,.22,oak],[.28,.75,0,.05,.05,.22,oak],[0,.75,.31,.45,.25,.09,terra,.04]];
/** Hacia dónde abre cada puerta: [muro, puerta, bisagra, giro]. Siempre hacia adentro del ambiente. */
export const turn=(b,l)=>{for(const [n,i,hinge,swing] of l)Object.assign(b.R.find(r=>r.type==='wall'&&r.name===n&&r.openings?.[i]).openings[i],{hinge,swing})};
export const finish=(name,b,lights=[])=>({format:'BLACKLINE-CAD3D-1',units:'m',name,records:b.R,serial:b.id,underlay:null,layers:[{id:'0',name:'0',color:'#c9d1d6',visible:true,locked:false}],currentLayer:'0',materials:{},lights});
