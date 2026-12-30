/* AXO paper-space marquee: geometry in physical millimetres. No model mutation. */
const limits=(a,b)=>({x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.abs(a[0]-b[0]),h:Math.abs(a[1]-b[1])});
const overlaps=(a,b,e=0)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>e&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>e;
const touches=(a,b)=>a.x<=b.x+b.w&&a.x+a.w>=b.x&&a.y<=b.y+b.h&&a.y+a.h>=b.y;
const inside=(a,b)=>a.x>=b.x-.01&&a.y>=b.y-.01&&a.x+a.w<=b.x+b.w+.01&&a.y+a.h<=b.y+b.h+.01;
export function marqueeSelection(items,start,end){
 const area=limits(start,end),cross=end[0]<start[0],selected=[],locked=[];
 for(const q of items){if(!(cross?touches(q.box,area):inside(q.box,area)))continue;(q.locked?locked:selected).push(q.id)}
 return {area,cross,selected,locked};
}
/** Reject the entire displacement rather than moving some objects or repacking. */
export function groupMoveAllowed(items,ids,delta,frame,block=null){
 if(!ids.length||!frame||!delta.every(Number.isFinite))return false;
 const selected=new Set(ids),moving=items.filter(q=>selected.has(q.id)),rest=items.filter(q=>!selected.has(q.id));
 if(moving.length!==selected.size||moving.some(q=>q.locked))return false;
 return moving.every(q=>{const b={...q.box,x:q.box.x+delta[0],y:q.box.y+delta[1]};return inside(b,frame)&&(!block||!overlaps(b,block,0))&&!rest.some(o=>overlaps(b,o.box,1.5))});
}
