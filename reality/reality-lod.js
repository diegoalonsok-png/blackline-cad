(function(root){
'use strict';
function build(points,leafSize=256,maxDepth=20){
 if(!Number.isInteger(leafSize)||leafSize<8||!Number.isInteger(maxDepth)||maxDepth<1||maxDepth>24)throw Error('Invalid octree parameters');
 if(!points.length)return null;
 function node(ids,depth){
  const lo=points[ids[0]].slice(0,3),hi=lo.slice();
  for(const i of ids)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],points[i][k]);hi[k]=Math.max(hi[k],points[i][k]);}
  const mid=lo.map((v,k)=>v+(hi[k]-v)/2);let rep=ids[0],best=Infinity;
  for(const i of ids){const p=points[i],d=Math.hypot(p[0]-mid[0],p[1]-mid[1],p[2]-mid[2]);if(d<best){best=d;rep=i;}}
  const n={lo,hi,rep,count:ids.length,children:null,ids:null};
  if(ids.length<=leafSize||depth>=maxDepth||lo.every((v,k)=>v===hi[k])){n.ids=ids;return n;}
  const bins=Array.from({length:8},()=>[]);for(const i of ids){const p=points[i];bins[(p[0]>=mid[0]?1:0)|(p[1]>=mid[1]?2:0)|(p[2]>=mid[2]?4:0)].push(i);}
  if(bins.some(b=>b.length===ids.length)){n.ids=ids;return n;}
  n.children=bins.filter(b=>b.length).map(b=>node(b,depth+1));return n;
 }
 return node(Array.from({length:points.length},(_,i)=>i),0);
}
function screenBox(node,project){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i<8;i++){const p=node.lo.map((v,k)=>i&(1<<k)?node.hi[k]:v),q=project(p);x0=Math.min(x0,q[0]);y0=Math.min(y0,q[1]);x1=Math.max(x1,q[0]);y1=Math.max(y1,q[1]);}return {x0,y0,x1,y1,size:Math.max(x1-x0,y1-y0)};}
function select(tree,points,project,w,h,{budget=60000,pixelSize=4}={}){
 if(!tree)return [];
 if(!Number.isInteger(budget)||budget<1||!Number.isFinite(pixelSize)||pixelSize<0)throw Error('Invalid LOD parameters');
 const out=[],visible=n=>{const r=screenBox(n,project);return r.x1>=-3&&r.x0<=w+3&&r.y1>=-3&&r.y0<=h+3?r:null;};
 function visit(n,quota,r){if(quota<1||!r)return;if((pixelSize>0&&r.size<=pixelSize)||quota===1){out.push(points[n.rep]);return;}
  if(!n.children){const count=Math.min(quota,n.ids.length);for(let j=0;j<count;j++)out.push(points[n.ids[Math.floor(j*n.ids.length/count)]]);return;}
  const children=n.children.map(c=>({c,r:visible(c)})).filter(x=>x.r).sort((a,b)=>b.r.size-a.r.size||b.c.count-a.c.count);
  let remaining=quota,total=children.reduce((s,x)=>s+x.c.count,0);
  for(let j=0;j<children.length&&remaining>0;j++){const x=children[j],q=Math.min(x.c.count,remaining,Math.max(1,Math.floor(remaining*x.c.count/total)));const before=out.length;visit(x.c,q,x.r);remaining-=out.length-before;total-=x.c.count;}
 }
 visit(tree,budget,visible(tree));return out;
}
root.BlacklineRealityLOD={build,select,screenBox};
})(globalThis);