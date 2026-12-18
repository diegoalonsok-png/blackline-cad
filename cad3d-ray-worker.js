/* CPU architectural renderer. All distances are metres, all lighting is linear RGB.
   A worker owns a BVH and traces independent image tiles, never the live document. */
'use strict';
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const mul=(a,b)=>[a[0]*b[0],a[1]*b[1],a[2]*b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=a=>scale(a,1/Math.sqrt(dot(a,a)||1));
const mix=(a,b,t)=>add(scale(a,1-t),scale(b,t));
const sat=x=>Math.min(1,Math.max(0,x));
const PI=Math.PI,EPS=0.00004,STRIDE=19;
let scene,tri,order,root,seed,surface,indirectRGB;
function rand(){
 seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
 return (seed>>>0)/4294967296;
}
function ball(){
 const z=rand()*2-1,r=Math.sqrt(1-z*z),a=2*PI*rand();
 return [Math.cos(a)*r,Math.sin(a)*r,z];
}
// Data layout: A, B-A, C-A, normal, material, three UV pairs.
function build(a,b){
 const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
 for(let j=a;j<b;j++){
  const i=order[j];
  for(let k=0;k<3;k++){
   const v=tri[i+k],u=v+tri[i+k+3],w=v+tri[i+k+6];
   low[k]=Math.min(low[k],v,u,w);high[k]=Math.max(high[k],v,u,w);
  }
 }
 const node={low,high,a,b,left:null,right:null};
 if(b-a<=6)return node;
 const span=sub(high,low),axis=span.indexOf(Math.max(...span));
 const mid=(a+b)>>>1;
 order.subarray(a,b).sort((i,j)=>{
  i+=axis;j+=axis;
  return 3*(tri[i]-tri[j])+tri[i+3]-tri[j+3]+tri[i+6]-tri[j+6];
 });
 node.left=build(a,mid);node.right=build(mid,b);
 return node;
}
function texel(m,i,u,v){
 const tex=scene.maps[m.map],a=i+13,w=1-u-v;
 let x=tri[a]*w+tri[a+2]*u+tri[a+4]*v,y=tri[a+1]*w+tri[a+3]*u+tri[a+5]*v;
 x=m.repeatX?x-Math.floor(x):sat(x);y=m.repeatY?y-Math.floor(y):sat(y);
 if(m.flipY)y=1-y;
 return 4*(Math.min(tex.h-1,Math.floor(y*tex.h))*tex.w+Math.min(tex.w-1,Math.floor(x*tex.w)));
}
const stack=[];
function hit(o,d,limit=1e12,shadow=false){
 let best=limit,idx=-1,px=-1;
 const ox=o[0],oy=o[1],oz=o[2],x=d[0],y=d[1],z=d[2];
 const ix=1/(x||1e-30),iy=1/(y||1e-30),iz=1/(z||1e-30);
 if(!shadow&&scene.ground&&z<-1e-9){
  const t=(scene.floor-oz)*iz;
  if(t>EPS&&t<best){idx=-2;best=t}
 }
 let depth=0;stack[depth++]=root;
 while(depth){
  const n=stack[--depth],l=n.low,h=n.high;
  const a=(l[0]-ox)*ix,b=(h[0]-ox)*ix,c=(l[1]-oy)*iy,f=(h[1]-oy)*iy,g=(l[2]-oz)*iz,k=(h[2]-oz)*iz;
  if(Math.max(EPS,Math.min(a,b),Math.min(c,f),Math.min(g,k))>Math.min(best,Math.max(a,b),Math.max(c,f),Math.max(g,k))+1e-7)continue;
  if(n.left){stack[depth++]=n.left;stack[depth++]=n.right;continue}
  for(let j=n.a;j<n.b;j++){
   const i=order[j],m=scene.mats[tri[i+12]];
   if(shadow&&(m.glass||m.overlay))continue;
   const ax=tri[i+3],ay=tri[i+4],az=tri[i+5],bx=tri[i+6],by=tri[i+7],bz=tri[i+8];
   const hx=y*bz-z*by,hy=z*bx-x*bz,hz=x*by-y*bx,det=ax*hx+ay*hy+az*hz;
   if(Math.abs(det)<1e-12)continue;
   const tx=ox-tri[i],ty=oy-tri[i+1],tz=oz-tri[i+2];
   const u=(tx*hx+ty*hy+tz*hz)/det;if(u<0||u>1)continue;
   const qx=ty*az-tz*ay,qy=tz*ax-tx*az,qz=tx*ay-ty*ax;
   const v=(x*qx+y*qy+z*qz)/det;if(v<0||u+v>1)continue;
   const t=(bx*qx+by*qy+bz*qz)/det;if(t<=EPS||t>=best)continue;
   const plane=scene.plane;
   if(plane&&dot(plane,o)+t*dot(plane,d)+plane[3]<-EPS)continue;
   const at=m.map>=0?texel(m,i,u,v):-1;
   if(at>=0&&scene.maps[m.map].data[at+3]<m.alpha)continue;
   if(shadow)return true;
   best=t;idx=i;px=at;
  }
 }
 if(idx===-1)return null;
 const p=add(o,scale(d,best));
 if(idx===-2)return {p,n:[0,0,1],m:scene.floorMat,color:scene.floorMat.color};
 const m=scene.mats[tri[idx+12]],n=[tri[idx+9],tri[idx+10],tri[idx+11]];
 let color=m.color;
 if(px>=0){
  const rgb=scene.maps[m.map].data;
  color=mul(color,[(rgb[px]/255)**2.2,(rgb[px+1]/255)**2.2,(rgb[px+2]/255)**2.2]);
 }
 return {p,n:dot(n,d)<0?n:scale(n,-1),m,color};
}
function sky(d){
 const s=scene.sun,alt=Math.sqrt(sat(d[2]));
 const horizon=mix([.93,1.04,1.13],[1.52,.68,.31],s.warm);
 const top=mix([.18,.46,.86],[.12,.24,.5],s.warm);
 const glow=Math.pow(Math.max(0,dot(d,s.dir)),64)*s.power*.36;
 return add(scale(mix(horizon,top,alt),scene.sky),scale(s.color,glow));
}
function direct(h,view,secondary){
 const {m,n,color}=h,o=add(h.p,scale(n,EPS*2));
 const result=[0,0,0];
 for(const l of scene.lights){
  let dir,power=l.power,max=1e10;
  if(l.type==='sun'||l.type==='distant'){
   dir=l.radius?unit(add(l.dir,scale(ball(),l.radius))):l.dir;
  }else{
   let pos=l.pos;
   if(l.type==='linear')pos=add(pos,scale(l.axis,(rand()-.5)*l.length));
   else if(l.type==='panel')pos=add(pos,[(rand()-.5)*l.length,(rand()-.5)*l.length,0]);
   else pos=add(pos,scale(ball(),.035));
   dir=sub(pos,o);max=Math.sqrt(dot(dir,dir));if(max>l.range||max<EPS)continue;
   dir=scale(dir,1/max);
   power*=sat(1-(max/l.range)**4)**2/Math.max(.025,max*max);
   if(l.cone!=null)power*=sat((-dot(dir,l.dir)-l.cone)/Math.max(.01,l.edge-l.cone));
  }
  const nl=dot(n,dir);if(nl<=0||power<=0)continue;
  const shade=l.type!=='sun'||(m===scene.floorMat?scene.shadeFloor:scene.shadeFaces);
  if(shade&&hit(o,dir,max-EPS,true))continue;
  let spec=0;
  if(!secondary&&m.rough<.95){
   const half=unit(add(view,dir)),nh=sat(dot(n,half)),a=Math.max(.012,m.rough**4);
   spec=Math.min(4,a/(4*(1+(a-1)*nh*nh)**2*Math.max(.18,dot(n,view))));
  }
  for(let i=0;i<3;i++){
   const kd=color[i]*(1-m.metal),f=.04*(1-m.metal)+color[i]*m.metal;
   result[i]+=power*nl*l.color[i]*(kd+f*spec)/PI;
  }
 }
 return result;
}
function trace(o,d,depth=0,through=0){
 const h=hit(o,d);
 if(!h){if(!depth)surface=-1;return sky(d)}
 const {n,p,color,m}=h,view=scale(d,-1);
 const mirror=sub(d,scale(n,2*dot(d,n)));
 if(m.glass&&through<8){
  // Thin pane Fresnel approximation: forward transmission plus one reflected path.
  const trans=trace(add(p,scale(d,2*EPS)),d,depth,through+1);
  const fresnel=.045+.955*Math.pow(1-sat(dot(n,view)),5);
  const reflected=depth||through?sky(mirror):trace(add(p,scale(n,2*EPS)),mirror,1,1);
  const tint=[.94,.97,.985];
  if(!depth)for(let k=0;k<3;k++)indirectRGB[k]*=tint[k]*(1-fresnel);
  return mix(mul(trans,tint),reflected,fresnel);
 }
 const light=direct(h,view,depth>0);
 if(depth)return add(light,scale(color,.09*scene.sky));
 // Cosine-weighted indirect path gathers sky or reflected energy from another surface.
 // Blend distant ground into the sky and limit the variance of grazing rays.
 const haze=m===scene.floorMat&&!scene.cam.ortho?Math.min(1,Math.max(0,(Math.hypot(p[0],p[1])/Math.max(1,Math.abs(scene.floor)/3)-42)/220)):0;
 if(haze===1){surface=-1;return sky(d)}
 const origin=add(p,scale(n,2*EPS)),bounce=unit(add(n,ball()));
 const indirect=trace(origin,bounce,1);
 const tag=(m.key<<12)|((Math.round(n[0]*7)+7)<<8)|((Math.round(n[1]*7)+7)<<4)|(Math.round(n[2]*7)+7);
 surface=surface&&surface!==tag?-1:tag;
 for(let i=0;i<3;i++){
  const q=color[i]*(1-m.metal)*Math.min(3,indirect[i]);
  light[i]+=q;indirectRGB[i]+=q*(1-haze);
 }
 if(m.rough<.55||m.metal>.18){
  const r=unit(add(mirror,scale(ball(),m.rough*m.rough)));
  if(dot(r,n)>0){
   const refl=trace(origin,r,1);
   for(let i=0;i<3;i++)light[i]+=refl[i]*(.04*(1-m.metal)+m.metal*color[i]);
  }
 }
 return haze?mix(light,sky(d),haze):light;
}
function tile(job){
 const {x,y,w,h,from,count}=job,{cam,width,height}=scene;
 const rgb=new Float32Array(w*h*3),bounce=new Float32Array(w*h*3),tags=new Int32Array(w*h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const index=(y+j)*width+x+i,k=(j*w+i)*3;
  indirectRGB=[0,0,0];surface=0;
  for(let sample=from;sample<from+count;sample++){
   seed=(Math.imul(index+1,1597334677)^Math.imul(sample+1,3812015801))||1;
   const u=((x+i+rand())/width-.5)*cam.w+cam.cx,v=(.5-(y+j+rand())/height)*cam.h+cam.cy;
   const delta=add(scale(cam.right,u),scale(cam.up,v));
   const color=cam.ortho?trace(add(cam.eye,delta),cam.forward):trace(cam.eye,unit(add(cam.forward,delta)));
   for(let c=0;c<3;c++)rgb[k+c]+=Math.min(32,color[c]);
  }
  bounce.set(indirectRGB,k);tags[j*w+i]=surface;
 }
 self.postMessage({x,y,w,h,from,count,rgb,bounce,tags},[rgb.buffer,bounce.buffer,tags.buffer]);
}
// Filter only the noisy bounce estimate. Keep direct lighting, texture detail,
// cutout edges, thin frames and projected shadows in the original sample buffer.
function denoise({linear,bounced,guide,width,height}){
 const out=linear.slice(),floorKey=scene.floorMat.key;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x,tag=guide[i],at=i*3;
  if(!tag)continue;
  let r=0,g=0,b=0,sum=0;
  const radius=(tag>>>12)===floorKey&&scene.sky<.1?8:3;
  for(let dy=-radius;dy<=radius;dy++){
   if(y+dy<0||y+dy>=height)continue;
   for(let dx=-radius;dx<=radius;dx++){
    if(x+dx<0||x+dx>=width)continue;
    const j=i+dy*width+dx;
    if(guide[j]!==tag)continue;
    const k=j*3,w=1/(1+1.35*(dx*dx+dy*dy)/(radius*radius));
    sum+=w;r+=bounced[k]*w;g+=bounced[k+1]*w;b+=bounced[k+2]*w;
   }
  }
  out[at]+=r/sum-bounced[at];out[at+1]+=g/sum-bounced[at+1];out[at+2]+=b/sum-bounced[at+2];
 }
 self.postMessage({filtered:out},[out.buffer]);
}
self.onmessage=({data})=>{
 if(data.linear)return denoise(data);
 if(data.tri){
  scene=data;tri=data.tri;
  order=new Uint32Array(tri.length/STRIDE);
  for(let i=0;i<order.length;i++)order[i]=i*STRIDE;
  root=build(0,order.length);self.postMessage({ready:true});
 }else tile(data);
};
