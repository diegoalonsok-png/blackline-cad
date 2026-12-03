'use strict';
/* Procedural architecture scenes for the example-based render AI.
   Each scene yields:
   - camera: a plain shaded RGB image, like the CAD's 3D viewport capture (the AI input);
   - gb: the G-buffer the Croquis Studio needs to paint the training target.
   Only original geometry: boxes for volumes, slabs, windows, doors, terraces. */
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=a=>{const l=Math.hypot(a[0],a[1],a[2]);return [a[0]/l,a[1]/l,a[2]/l];};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hit(o,d,box){
 let lo=-Infinity,hi=Infinity,k1=-1,s1=0;
 for(let k=0;k<3;k++){
  if(Math.abs(d[k])<1e-12){if(o[k]<box.a[k]||o[k]>box.b[k])return null;continue;}
  let t=(box.a[k]-o[k])/d[k],u=(box.b[k]-o[k])/d[k],sign=-1;
  if(t>u){const q=t;t=u;u=q;sign=1;}
  if(t>lo){lo=t;k1=k;s1=sign;}
  if(u<hi)hi=u;if(lo>hi)return null;
 }
 if(!(lo>1e-5))return null;
 const n=[0,0,0];n[k1]=s1;return {t:lo,n,id:box.id};
}
const PALETTE={
 plaster:[[232,226,212],[214,206,190],[238,236,228],[222,214,196],[205,196,178]],
 brick:[[178,106,80],[160,92,70],[190,124,92],[146,84,64]],
 wood:[[150,108,70],[128,90,58],[170,128,86]],
 concrete:[[176,174,168],[160,158,152],[190,186,178]],
 roof:[[96,92,88],[120,84,70],[80,82,86],[140,136,128]],
 accent:[[70,110,140],[150,70,60],[90,120,80],[200,160,70]],
 ground:[[150,162,112],[140,150,105],[170,166,140],[160,156,150]],
 glass:[[86,112,132],[70,96,118],[96,124,140]]
};
const pick=(r,a)=>a[Math.floor(r()*a.length)];
function compose(r){
 const mats=[null],objects=[];
 const mat=(rgb,extra)=>{mats.push(Object.assign({rgb:rgb.slice()},extra||{}));return mats.length-1;};
 const B=(a,b,id)=>objects.push({a,b,id});
 const wallA=mat(pick(r,r()<.7?PALETTE.plaster:PALETTE.concrete)),wallB=mat(pick(r,r()<.5?PALETTE.brick:r()<.5?PALETTE.wood:PALETTE.accent));
 const roof=mat(pick(r,PALETTE.roof)),glass=mat(pick(r,PALETTE.glass),{glass:true}),door=mat(pick(r,PALETTE.wood)),stone=mat(pick(r,PALETTE.concrete));
 const ground=mat(pick(r,PALETTE.ground),{ground:true});
 const vols=1+Math.floor(r()*3);let x0=-4;
 for(let v=0;v<vols;v++){
  const W=2.5+r()*4,D=3+r()*3,H=(v?2:2.6)+r()*(v?1.6:3.2),y0=-D/2+(r()-.5)*1.5,id=v===1?wallB:wallA;
  B([x0,y0,0],[x0+W,y0+D,H],id);
  const ov=.15+r()*.4;B([x0-ov,y0-ov,H],[x0+W+ov,y0+D+ov,H+.15+r()*.15],roof);
  const nw=Math.floor(W/1.6);
  for(let k=0;k<nw;k++){if(r()<.25)continue;const cx=x0+(k+.5)*W/nw,ww=.5+r()*.6,z0=r()<.3?0:.8+r()*.4,z1=Math.min(H-.3,z0+1+r()*1.2);
   B([cx-ww/2,y0-.04,z0],[cx+ww/2,y0+.01,z1],(z0===0&&r()<.5)?door:glass);}
  if(H>4.2){const zf=H/2;B([x0-.05,y0-.05,zf],[x0+W+.05,y0+D+.05,zf+.12],stone);}
  if(r()<.4)B([x0,y0-1.5-r()*1.5,0],[x0+W,y0,.15+r()*.1],stone);
  x0+=W-(r()<.5?.4:0);
 }
 if(r()<.35){const cx=-2+r()*3;B([cx-.9,-.6,2.6],[cx+.9,1,3.6+r()],wallA);}
 return {mats,objects,ground,extent:[-4,x0]};
}
/* Render a scene at w×h. view selects camera/sun; returns {camera:Uint8ClampedArray rgba, gb}. */
function scene(seed,w,h){
 const r=rng(seed),{mats,objects,ground,extent}=compose(r);
 const cxm=(extent[0]+extent[1])/2,span=extent[1]-extent[0];
 const az=(-.5+r())*1.6+(r()<.5?Math.PI:0)*0+(-Math.PI/2),el=.18+r()*.45;
 const back=unit([Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el)]);
 const right=unit(cross([0,0,1],back)),up=cross(back,right),target=[cxm,0,1.4+r()*.8];
 const tanY=.3+r()*.15,tanX=tanY*w/h,pos=add(target,back,(span*1.15+8)/(tanX*1.45));
 const sunAz=az+(r()-.5)*2.2,sunEl=.45+r()*.6,sun=unit([Math.cos(sunAz),Math.sin(sunAz),sunEl*1.4]);
 const n=w*h,gb={w,h,id:new Uint16Array(n),depth:new Float32Array(n),normal:new Int8Array(n*3),light:new Uint8Array(n),lightFree:new Uint8Array(n),
  materials:mats,up:[0,0,1],segments:[],camera:{pos,right,up,back,ortho:false,tanX,tanY}};
 const camera=new Uint8ClampedArray(n*4);
 const skyTop=[110+r()*40,150+r()*40,200+r()*40],skyLow=[190+r()*40,205+r()*35,225+r()*25];
 const ray=(fx,fy)=>{const nx=fx/w*2-1,ny=1-fy/h*2;return [right[0]*nx*tanX+up[0]*ny*tanY-back[0],right[1]*nx*tanX+up[1]*ny*tanY-back[1],right[2]*nx*tanX+up[2]*ny*tanY-back[2]];};
 function trace(o,d){let best=null;for(const b of objects){const q=hit(o,d,b);if(q&&(!best||q.t<best.t))best=q;}
  if(d[2]<0){const g=-o[2]/d[2];if(g>0&&(!best||g<best.t)){const p=add(o,d,g);if(Math.abs(p[0]-cxm)<span+14&&Math.abs(p[1])<16)best={t:g,n:[0,0,1],id:ground};}}return best;}
 const amb=.22+r()*.12,dif=.55+r()*.15;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,d=ray(x+.5,y+.5),q=trace(pos,d),k=i*4;
  if(!q){const t=y/h;for(let c=0;c<3;c++)camera[k+c]=skyTop[c]+(skyLow[c]-skyTop[c])*Math.min(1,t*1.6);camera[k+3]=255;continue;}
  const p=add(pos,d,q.t),sh=!!trace(add(p,q.n,.002),sun);
  gb.id[i]=q.id;gb.depth[i]=q.t;for(let c=0;c<3;c++)gb.normal[i*3+c]=Math.round(q.n[c]*127);
  const L=amb+dif*Math.max(0,dot(q.n,sun))+.12*(.5+.5*q.n[2]);
  gb.lightFree[i]=Math.min(255,Math.round(L*255));gb.light[i]=Math.min(255,Math.round(L*(sh?.5:1)*255));
  const m=mats[q.id],Ls=L*(sh?.5:1)*1.12,spec=m.glass?.25:0;
  for(let c=0;c<3;c++)camera[k+c]=m.rgb[c]*Ls+spec*skyLow[c]*.4;camera[k+3]=255;
 }
 // visible box edges for the hand-drawn strokes of the target
 let zmin=1e9,zmax=0;for(let i=0;i<n;i++)if(gb.id[i]&&gb.id[i]!==ground){if(gb.depth[i]<zmin)zmin=gb.depth[i];if(gb.depth[i]>zmax)zmax=gb.depth[i];}
 const proj=P=>{const v=[P[0]-pos[0],P[1]-pos[1],P[2]-pos[2]],zz=-dot(v,back);if(zz<=1e-3)return null;return [(dot(v,right)/zz/tanX+1)/2,(1-dot(v,up)/zz/tanY)/2,zz];};
 const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
 for(const b of objects){
  const c=[0,1,2,3,4,5,6,7].map(m=>[m&1?b.b[0]:b.a[0],m&2?b.b[1]:b.a[1],m&4?b.b[2]:b.a[2]]);
  for(const [ia,ib] of E){
   const A=proj(c[ia]),Bp=proj(c[ib]);if(!A||!Bp)continue;
   const runs=[];let start=null;const S=40;
   for(let s=0;s<=S;s++){
    const t=s/S,P=[0,1,2].map(k=>c[ia][k]+(c[ib][k]-c[ia][k])*t),q=proj(P);let vis=false;
    if(q){const px=Math.floor(q[0]*w),py=Math.floor(q[1]*h);
     for(let oy=-1;oy<=1&&!vis;oy++)for(let ox=-1;ox<=1&&!vis;ox++){const X=px+ox,Y=py+oy;if(X<0||Y<0||X>=w||Y>=h)continue;const j=Y*w+X;if(!gb.id[j]||gb.depth[j]>=q[2]*.985)vis=true;}}
    if(vis&&start===null)start=t;if(!vis&&start!==null){if(t-start>.03)runs.push([start,t]);start=null;}
   }
   if(start!==null&&1-start>.03)runs.push([start,1]);
   if(runs.length)gb.segments.push({a:[A[0],A[1]],b:[Bp[0],Bp[1]],runs,d:Math.max(0,Math.min(1,((A[2]+Bp[2])/2-zmin)/Math.max(1e-6,zmax-zmin))),profile:false});
  }
 }
 return {camera,gb,rand:r};
}
module.exports={scene,rng};
