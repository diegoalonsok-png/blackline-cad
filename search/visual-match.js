// Identical code for offline preview indexing and in-browser image matching.
// The descriptor is invariant to light/dark reversal and surrounding margins.
(function(root){
"use strict";
const alphabet="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
const size=256;
function describe(pixels,w,h){
 if(w<4||h<4||pixels.length!==w*h)return null;
 const edge=[];
 for(let x=0;x<w;x++)edge.push(pixels[x],pixels[(h-1)*w+x]);
 for(let y=0;y<h;y++)edge.push(pixels[y*w],pixels[y*w+w-1]);
 const bg=edge.sort((a,b)=>a-b)[edge.length>>1];
 const xs=new Float64Array(w),ys=new Float64Array(h),ink=new Float32Array(w*h);
 let sum=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x;
   const dx=x?Math.abs(pixels[i]-pixels[i-1]):0,dy=y?Math.abs(pixels[i]-pixels[i-w]):0;
   const v=Math.max(0,Math.abs(pixels[i]-bg)-8)+.65*(dx+dy);
   sum+=v;ink[i]=v;xs[x]+=v;ys[y]+=v;
 }
 if(sum<w*h*.45)return null;
 function bounds(proj){
   let a=0,b=proj.length-1,left=0,right=0;
   while(a<b&&(left+=proj[a])<sum*.008)a++;
   while(b>a&&(right+=proj[b])<sum*.008)b--;
   return [a,b];
 }
 const [l,r]=bounds(xs),[t,b]=bounds(ys),width=r-l+1,height=b-t+1;
 const cells=new Float64Array(96);
 for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){
   const i=y*w+x,u=Math.floor(8*(x-l)/width),v=Math.floor(8*(y-t)/height);
   cells[v*8+u]+=ink[i];
   const a=64+(v>>1)*4+(u>>1);
   if(x)cells[a]+=Math.abs(pixels[i]-pixels[i-1]);
   if(y)cells[a+16]+=Math.abs(pixels[i]-pixels[i-w]);
 }
 const hash=[Math.max(0,Math.min(63,Math.round(32+10*Math.log2(width/height))))];
 for(const group of [cells.subarray(0,64),cells.subarray(64)]){
   const mean=group.reduce((s,v)=>s+v,0)/group.length||1;
   const q=v=>Math.min(7,Math.round(3.5*Math.sqrt(v/mean)));
   for(let i=0;i<group.length;i+=2)hash.push(8*q(group[i])+q(group[i+1]));
 }
 return hash.map(n=>alphabet[n]).join("");
}
function unpack(hash){
 if(!/^[\w-]{49}$/.test(hash))return null;
 const vector=[alphabet.indexOf(hash[0])];
 for(const c of hash.slice(1)){const n=alphabet.indexOf(c);vector.push(n>>3,n&7)}
 return vector;
}
function distance(a,b){
 let d=(a[0]-b[0])**2*.42;
 for(let i=1;i<a.length;i++)d+=(a[i]-b[i])**2*(i<=64?1:.65);
 return d;
}
function rank(hash,data,index,scope="all",allowed=null){
 const query=unpack(hash),rows=[];
 if(!query||!data||!index)return rows;
 for(const type of ["plans","blocks"]){
   if(scope!==type&&scope!=="all"&&scope!=="images")continue;
   for(const item of data[type]){
     if(!item.image||allowed&&!allowed.has(type+"/"+item.id))continue;
     const vector=unpack(index[type]?.[item.id]);
     if(vector)rows.push({item,type,distance:distance(query,vector)});
   }
 }
 return rows.sort((a,b)=>a.distance-b.distance);
}
const api={describe,rank,size};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
else root.BlacklineVisual=api;
})(typeof window==="undefined"?{}:window);
