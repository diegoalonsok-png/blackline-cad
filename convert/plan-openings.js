/* Conservative swing-door candidates from aligned wall jambs and a connected leaf + 90° arc. */
(function(root){
'use strict';
const DOOR='A-DOOR-CANDIDATE';
function detect(mask,wall,w,h,k,rects){
 if(!(k>0&&k<=.02))return [];
 const groups=[new Map(),new Map()],out=[],claimed=new Uint8Array(w*h),visited=new Uint8Array(w*h);
 for(const r of rects)for(let a=0;a<2;a++){
  const cross=a?[r[0],r[2]]:[r[1],r[3]],span=a?[r[1],r[3]]:[r[0],r[2]];
  if(span[1]-span[0]<4*(cross[1]-cross[0]))continue;
  const key=cross.join(':');if(!groups[a].has(key))groups[a].set(key,{cross,spans:[]});groups[a].get(key).spans.push(span);
 }
 const pixel=(x,y)=>{const a=Math.floor(x),b=Math.floor(y);return a>=0&&a<w&&b>=0&&b<h?b*w+a:-1};
 const ink=i=>i>=0&&mask[i]&&!wall[i]&&!claimed[i],tol=2.3;
 function measure(c,r,u,v){
  const xy=(a,b)=>[c[0]+u[0]*a+v[0]*b,c[1]+u[1]*a+v[1]*b];
  const near=(x,y,connected=false)=>{for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const i=pixel(x+dx,y+dy);if(ink(i)&&(!connected||visited[i]))return true}return false};
  let foundArc=0,foundLeaf=0,total=0,seed=-1;
  for(let i=1;i<36;i++){const t=i/36*Math.PI/2;const [x,y]=xy(r*Math.cos(t),r*Math.sin(t));if(near(x,y))foundArc++;
   const [lx,ly]=xy(0,r*i/36);if(near(lx,ly)){foundLeaf++;if(seed<0)for(let dy=-2;dy<=2&&seed<0;dy++)for(let dx=-2;dx<=2&&seed<0;dx++){const p=pixel(lx+dx,ly+dy);if(ink(p))seed=p}}
   total++;
  }
  if(foundArc<total*.92||foundLeaf<total*.92||seed<0)return null;
  // Entire connected symbol must fit; never erase an attached ambiguous object.
  const q=[seed];visited[seed]=1;let bad=false;
  for(let n=0;n<q.length;n++){
   const p=q[n],x=p%w+.5-c[0],y=Math.floor(p/w)+.5-c[1],a=x*u[0]+y*u[1],b=x*v[0]+y*v[1];
   const onArc=a>=-tol&&b>=-tol&&Math.abs(Math.hypot(a,b)-r)<=tol;
   const onLeaf=Math.abs(a)<=tol&&b>=-tol&&b<=r+tol;
   if(!onArc&&!onLeaf){bad=true;break}
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dy)continue;const j=pixel(p%w+dx,Math.floor(p/w)+dy);
    if(ink(j)&&!visited[j]){visited[j]=1;q.push(j)}
   }
   if(q.length>Math.ceil(r*14)){bad=true;break}
  }
  if(!bad){
   let ar=0,lf=0;
   for(let i=1;i<36;i++){const t=i/36*Math.PI/2;ar+=near(...xy(r*Math.cos(t),r*Math.sin(t)),true);lf+=near(...xy(0,r*i/36),true)}
   bad=ar<33||lf<33;
  }
  for(const p of q)visited[p]=0;
  if(bad||q.length<r*1.6)return null;
  return {center:c,radius:r,closed:xy(r,0),open:xy(0,r),pixels:q};
 }
 for(let a=0;a<2;a++)for(const {cross,spans} of groups[a].values()){
  spans.sort((x,y)=>x[0]-y[0]);for(let i=1;i<spans.length;i++){
   const lo=spans[i-1][1],hi=spans[i][0],r=hi-lo;
   if(r<30||r*k<.55||r*k>1.25)continue;
   let blocked=false;
   for(let t=lo;t<hi&&!blocked;t++)for(let s=cross[0];s<cross[1];s++)if(wall[a?t*w+s:s*w+t]){blocked=true;break}
   if(blocked)continue;
   const candidates=[];
   for(const end of [lo,hi])for(const face of cross){
    const c=a?[face,end]:[end,face],u=a?[0,end===lo?1:-1]:[end===lo?1:-1,0],v=a?[face===cross[0]?-1:1,0]:[0,face===cross[0]?-1:1];
    const d=measure(c,r,u,v);if(d)candidates.push(d);
   }
   if(candidates.length!==1)continue;
   const {pixels,...d}=candidates[0];for(const p of pixels)claimed[p]=1;
   out.push({...d,pixels});if(out.length>500)throw Error('complex');
  }
 }
 return out;
}
root.BlacklinePlanOpenings={detect,DOOR};
if(typeof module!=='undefined')module.exports=root.BlacklinePlanOpenings;
})(globalThis);
