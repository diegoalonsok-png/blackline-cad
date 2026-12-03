/* CAD2D3D: bounded 2D recovery from cached DXF proxy graphics. */
(function(root){
'use strict';
function decode(record){
 const start=record.findIndex(q=>q[0]===100&&q[1]==='AcDbProxyEntity');
 const i=record.findIndex((q,k)=>k>start&&(q[0]===92||q[0]===160));
 if(start<0||i<0)return [];
 const size=Number(record[i][1]);
 if(!Number.isSafeInteger(size)||size<8||size>16*1024*1024)return [];
 const data=new Uint8Array(size);let off=0;
 for(let k=i+1;k<record.length&&record[k][0]===310;k++){
  const hex=record[k][1];
  if(hex.length%2||!/^[0-9a-f]+$/i.test(hex)||off+hex.length/2>size)return [];
  for(let j=0;j<hex.length;j+=2)data[off++]=parseInt(hex.slice(j,j+2),16);
 }
 if(off!==size)return [];
 const v=new DataView(data.buffer),end=v.getUint32(0,true),out=[];
 if(end<8||end>size)return [];
 // Size-prefixed commands. Refuse transformed metafiles rather than inventing coordinates.
 const commands=[];let p=8;
 while(p<end){
  if(p+8>end||commands.length>=100000)return [];
  const len=v.getUint32(p,true),type=v.getUint32(p+4,true);
  if(len<8||p+len>end)return [];
  if([27,28,29,30,31].includes(type))return [];
  commands.push({type,at:p+8,end:p+len});p+=len;
 }
 if(p!==end)return [];
 for(const cmd of commands){
  if(cmd.type===2&&cmd.at+56<=cmd.end){
   const a=cmd.at,x=v.getFloat64(a,true),y=v.getFloat64(a+8,true),z=v.getFloat64(a+16,true),r=v.getFloat64(a+24,true),nx=v.getFloat64(a+32,true),ny=v.getFloat64(a+40,true),nz=v.getFloat64(a+48,true);
   if([x,y,z,r,nx,ny,nz].every(Number.isFinite)&&r>0&&Math.abs(nx)<1e-9&&Math.abs(ny)<1e-9&&Math.abs(Math.abs(nz)-1)<1e-9)out.push({type:'circle',c:{x,y},r});
   continue;
  }
  // Circular arc cache: WCS center, radius, normal, start direction, sweep in radians.
  // Only XY-plane arcs are recovered; no guessed projection of oblique geometry.
  if(cmd.type===4&&cmd.at+88<=cmd.end){
   const a=cmd.at,read=i=>v.getFloat64(a+i*8,true);
   const [x,y,z,r,nx,ny,nz,sx,sy,sz,sweep]=Array.from({length:11},(_,i)=>read(i));
   if([x,y,z,r,nx,ny,nz,sx,sy,sz,sweep].every(Number.isFinite)&&r>0&&Math.abs(nx)<1e-9&&Math.abs(ny)<1e-9&&Math.abs(Math.abs(nz)-1)<1e-9&&Math.abs(sz)<1e-9&&Math.hypot(sx,sy)>1e-12&&Math.abs(sweep)>1e-12&&Math.abs(sweep)<=Math.PI*2+1e-9){
    const a0=Math.atan2(sy,sx),delta=sweep*Math.sign(nz);
    if(Math.abs(Math.abs(delta)-Math.PI*2)<1e-9)out.push({type:'circle',c:{x,y},r});
    else out.push({type:'arc',c:{x,y},r,a0:delta>0?a0:a0+delta,a1:delta>0?a0+delta:a0});
   }
   continue;
  }
  if(cmd.type===5&&cmd.at+72<=cmd.end){
   // Three WCS points in order start, intermediate, end. Reject nonplanar/collinear data.
   const a=cmd.at,read=i=>v.getFloat64(a+i*8,true);
   const [x,y,z,bx,by,bz,cx,cy,cz]=Array.from({length:9},(_,i)=>read(i));
   if(![x,y,z,bx,by,bz,cx,cy,cz].every(Number.isFinite)||Math.abs(bz-z)>1e-9||Math.abs(cz-z)>1e-9)continue;
   const ux=bx-x,uy=by-y,vx=cx-x,vy=cy-y,s=Math.max(Math.hypot(ux,uy),Math.hypot(vx,vy));
   if(!Number.isFinite(s)||s<=1e-12)continue;
   const U=ux/s,V=uy/s,W=vx/s,Q=vy/s,det=2*(U*Q-V*W);
   if(Math.abs(det)<1e-12)continue;
   const d=U*U+V*V,e=W*W+Q*Q,ox=s*(d*Q-e*V)/det,oy=s*(U*e-W*d)/det;
   const center={x:x+ox,y:y+oy},r=Math.hypot(ox,oy);
   if(![center.x,center.y,r].every(Number.isFinite)||r<=0)continue;
   const start=Math.atan2(-oy,-ox),mid=Math.atan2(uy-oy,ux-ox),end=Math.atan2(vy-oy,vx-ox),tau=2*Math.PI,ccw=(a,b)=>((b-a)%tau+tau)%tau;
   if(ccw(start,mid)<=ccw(start,end))out.push({type:'arc',c:center,r,a0:start,a1:end});
   else out.push({type:'arc',c:center,r,a0:end,a1:start});
   continue;
  }
  if(cmd.type!==6&&cmd.type!==7&&cmd.type!==32)continue;
  if(cmd.at+4>cmd.end)continue;
  const n=v.getUint32(cmd.at,true);
  if(n<2||n>100000||cmd.at+4+n*24>cmd.end)continue;
  const pts=[];let valid=true;
  for(let j=0;j<n;j++){const a=cmd.at+4+j*24,x=v.getFloat64(a,true),y=v.getFloat64(a+8,true),z=v.getFloat64(a+16,true);if(![x,y,z].every(Number.isFinite)){valid=false;break}pts.push({x,y})}
  if(!valid)continue;
  const closed=cmd.type===7|| (n>2&&pts[0].x===pts[n-1].x&&pts[0].y===pts[n-1].y);
  if(closed&&pts[0].x===pts.at(-1).x&&pts[0].y===pts.at(-1).y)pts.pop();
  if(pts.length>=(closed?3:2))out.push({type:'polyline',pts,closed});
 }
 return out;
}
root.CAD2DProxy2D={decode};
})(globalThis);
