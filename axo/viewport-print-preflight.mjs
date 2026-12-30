/* Physical mm print preflight; no model mutation or automatic scale change. */
const finite=r=>r&&[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.w>=0&&r.h>=0;
const maxX=r=>r.x+r.w,maxY=r=>r.y+r.h;
export function unionRect(a,b){if(!finite(a))return finite(b)?{...b}:null;if(!finite(b))return {...a};const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return {x,y,w:Math.max(maxX(a),maxX(b))-x,h:Math.max(maxY(a),maxY(b))-y}}
const interval=(a,b,c,d,eps)=>Math.min(b,d)>=Math.max(a,c)-eps;
function edgeHits(a,b,eps){if(!finite(a)||!finite(b))return false;return [a.x,maxX(a)].some(x=>x>=b.x-eps&&x<=maxX(b)+eps&&interval(a.y,maxY(a),b.y,maxY(b),eps))||[a.y,maxY(a)].some(y=>y>=b.y-eps&&y<=maxY(b)+eps&&interval(a.x,maxX(a),b.x,maxX(b),eps))}
export function viewportPrintPreflight(items,{touch=.3,overlap=1.5}={}){
 const hidden=new Set(),collisions=[];for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const a=items[i],b=items[j];if(a.border&&edgeHits(a.frame,b.content||b.frame,touch))hidden.add(a.id);if(b.border&&edgeHits(b.frame,a.content||a.frame,touch))hidden.add(b.id);const u=a.content||a.frame,v=b.content||b.frame;if(!finite(u)||!finite(v))continue;const x=Math.min(maxX(u),maxX(v))-Math.max(u.x,v.x),y=Math.min(maxY(u),maxY(v))-Math.max(u.y,v.y);if(x>overlap&&y>overlap)collisions.push([a.id,b.id])}
 return {hidden:[...hidden],collisions};
}
export function suppressViewportBorders(svg,ids){const wanted=new Set(ids);if(!wanted.size)return svg;return svg.replace(/<rect\b[^>]*\bdata-vp-border="([^"]+)"[^>]*\/>/g,(tag,id)=>wanted.has(id)?'':tag)}
