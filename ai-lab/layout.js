/* Schematic candidate generation matching the trained 62-feature ranker.
   Exact conservative parcel checks and room program preservation precede ranking. */
(function(root,factory){const a=factory();if(typeof module==='object'&&module.exports)module.exports=a;else root.BlacklineNeuralLayouts=a;})(globalThis,function(){
'use strict';
const E=1e-8;
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const on=(a,b,p)=>Math.abs(cross(a,b,p))<=E&&p[0]>=Math.min(a[0],b[0])-E&&p[0]<=Math.max(a[0],b[0])+E&&p[1]>=Math.min(a[1],b[1])-E&&p[1]<=Math.max(a[1],b[1])+E;
function intersects(a,b,c,d){const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),z=cross(c,d,b);return (u>E&&v<-E||v>E&&u<-E)&&(w>E&&z<-E||z>E&&w<-E)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);}
function inside(p,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i];if(on(a,b,p))return true;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
function fits(r,p){const [x,y,w,h]=r,q=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];if(!q.every(z=>inside(z,p)))return false;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];if(a[0]>x&&a[0]<x+w&&a[1]>y&&a[1]<y+h)return false;for(let j=0;j<4;j++)if(intersects(a,b,q[j],q[(j+1)%4]))return false;}return true;}
function valid(c,site,program){const r=c.rooms,p=site.vertices;if(r.length!==program.length+1||r.filter(x=>x.kind==='corridor').length!==1)return false;
 for(const v of r)if(v.rect.length!==4||!v.rect.every(Number.isFinite)||v.rect[2]<=0||v.rect[3]<=0||!fits(v.rect,p))return false;
 const a=r.filter(x=>x.kind!=='corridor').map(v=>v.kind+':'+v.rect.slice(2).sort((x,y)=>x-y).join(',')).sort(),b=program.map(v=>v.kind+':'+[v.w,v.h].sort((x,y)=>x-y).join(',')).sort();if(a.join('|')!==b.join('|'))return false;
 for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const [x,y,w,h]=r[i].rect,[X,Y,W,H]=r[j].rect;if(Math.min(x+w,X+W)-Math.max(x,X)>E&&Math.min(y+h,Y+H)-Math.max(y,Y)>E)return false;}
 const [x,y,w,h]=r.find(v=>v.kind==='corridor').rect;for(const v of r.filter(x=>x.kind!=='corridor')){const [X,Y,W,H]=v.rect;let shared=0;if(Math.abs(x+w-X)<E||Math.abs(X+W-x)<E)shared=Math.max(shared,Math.min(y+h,Y+H)-Math.max(y,Y));if(Math.abs(y+h-Y)<E||Math.abs(Y+H-y)<E)shared=Math.max(shared,Math.min(x+w,X+W)-Math.max(x,X));if(shared<.7)return false;}return true;}
function generate(site,program,seed=291126,limit=96){
 if(!site||!Array.isArray(site.vertices)||!Array.isArray(site.bounds)||!Number.isFinite(site.area)||site.area<=0||!Array.isArray(program)||program.length<1||program.length>12||!Number.isInteger(limit)||limit<1||limit>256||!program.every(r=>typeof r.kind==='string'&&r.kind!=='corridor'&&[r.w,r.h].every(v=>Number.isFinite(v)&&v>=.7&&v<=30)))throw Error('Invalid schematic programme');
 let st=seed>>>0;const rand=()=>{st=(Math.imul(st,1664525)+1013904223)>>>0;return st/4294967296;};
 const [x0,y0,x1,y1]=site.bounds,W=x1-x0,H=y1-y0;if(W<=0||H<=0)throw Error('Invalid site bounds');
 const grid=[];for(let i=0;i<7;i++)for(let j=0;j<7;j++)grid.push(+inside([x0+W*(.06+i*.88/6),y0+H*(.06+j*.88/6)],site.vertices));
 const target=program.reduce((n,r)=>n+r.w*r.h,0)*1.2,out=[];
 for(let j=0;j<limit;j++){
  let order=program.map((_,i)=>i);for(let i=order.length-1;i>0;i--){const k=Math.floor(rand()*(i+1));[order[i],order[k]]=[order[k],order[i]];}
  const widths=[0,0],rooms=[];for(const i of order){const v=program[i];let a=v.w,b=v.h;if(rand()<.5)[a,b]=[b,a];const side=rand()<.85?+(widths[1]<widths[0]):+(rand()<.5);rooms.push({kind:v.kind,rect:[widths[side],side?-b:1.2,a,b]});widths[side]+=a;}
  const length=Math.max(...widths);rooms.push({kind:'corridor',rect:[0,0,length,1.2]});if(rand()<.5)for(const v of rooms){const [x,y,w,h]=v.rect;v.rect=[-y-h,x,h,w];}
  const l=Math.min(...rooms.map(v=>v.rect[0])),t=Math.min(...rooms.map(v=>v.rect[1])),r=Math.max(...rooms.map(v=>v.rect[0]+v.rect[2])),b=Math.max(...rooms.map(v=>v.rect[1]+v.rect[3])),bw=r-l,bh=b-t;
  const cx=x0+W*(j%6===0?.5:.2+.6*rand()),cy=y0+H*(j%6===0?.5:.2+.6*rand());for(const v of rooms){v.rect[0]+=cx-(l+r)/2;v.rect[1]+=cy-(t+b)/2;}
  const ins=rooms.map(({rect:[x,y,w,h]})=>{let n=0;for(const u of [.03,.5,.97])for(const v of [.03,.5,.97])n+=+inside([x+w*u,y+h*v],site.vertices);return n/9;});const avg=ins.reduce((n,v)=>n+v,0)/ins.length,min=Math.min(...ins),area=rooms.reduce((n,v)=>n+v.rect[2]*v.rect[3],0),compact=area/(bw*bh),err=Math.abs(area-target)/target;
  out.push({rooms,features:[avg,min,ins.filter(x=>x===1).length/ins.length,bw/W,bh/H,(cx-x0)/W,(cy-y0)/H,site.area/(W*H),area/site.area,err,compact,program.length/12,length/30,...grid],heuristic:avg+.3*min+.08*compact-.08*err});
 }
 return out;
}
return Object.freeze({generate,valid});
});
