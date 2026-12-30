import {BLACK,C,PALE,WHITE} from './colors.mjs';
// Visual equipment only: no gas connection, voltage, output or installation inference.
// All geometry relative to the source hob centre and the existing worktop elevation.
export function kitchenHob(k,{x,w,d,z=.9,type='ceramic'}){
 if(![x,w,d,z].every(Number.isFinite)||w<=0||d<=0)return;
 const W=Math.min(.58,w-.04,2*(w/2-Math.abs(x))-.01),D=Math.min(.5,d-.04);
 if(W<.07||D<.07)return;
 const s=Math.min(W/.58,D/.5),tag=(role)=>({hobVisual:role});
 const box=(a,b,h,u,v,t,c,role)=>k.box(x+a,b,z+h,u,v,t,c,tag(role));
 const disc=(a,b,h,r,t,c,role)=>k.cyl(x+a,b,z+h,r,t,c,tag(role));
 box(0,0,0,W,D,.01,BLACK,'deck');
 const gas=type==='gas';
 // An illustrative four-zone arrangement, proportionally compressed for narrow counters.
 for(const [i,u,v] of [[0,-1,-1],[1,1,-1],[2,-1,1],[3,1,1]]){
  const a=u*W*.245,b=(v*.22+.06)*D,r=(i===0?.081:i===3?.058:.069)*s;
  if(gas){
   disc(a,b,.01,r,.009,C,'burner-base');
   disc(a,b,.019,r*.80,.009,PALE,'burner-ring');
   disc(a,b,.028,r*.63,.008,BLACK,'burner-cap');
   // Separate grate fingers leave the central cap and ring legible in oblique views.
   for(const h of [-1,1]){
    box(a+h*r*.92,b,.029,r*.72,.011*s,.021,BLACK,'grate');
    box(a,b+h*r*.92,.029,.011*s,r*.72,.021,BLACK,'grate');
   }
  }else{
   disc(a,b,.010,r,.0010,C,'outer-mark');
   disc(a,b,.011,r*.91,.0010,BLACK,'zone');
   if(i===0||i===2){
    disc(a,b,.012,r*.61,.0010,PALE,'inner-mark');
    disc(a,b,.013,r*.54,.0010,BLACK,'zone');
   }
  }
 }
 for(let i=0;i<4;i++){
  const a=(i-1.5)*W*.12,b=-D*.39;
  if(gas){disc(a,b,.010,.015*s,.012,C,'knob');box(a,b,.022,.005*s,.018*s,.002,BLACK,'pointer')}
  else box(a,b,.010,.022*s,.004*s,.001,WHITE,'control-mark');
 }
}
