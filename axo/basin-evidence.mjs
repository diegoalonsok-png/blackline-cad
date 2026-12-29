/* Count observed washbasin bowls, never derive a second bowl just from cabinet width.
 * DXF nested outlines at nearly the same centre are one bowl. */
export function observedBowls(segs=[],{name='',length=0,rotation=0}={}){
 if(length<.9)return 1;
 if(/\b(?:doble|double|twin|dual|2\s*(?:bachas?|bowls?|basins?)|two\s+basins?)\b/i.test(String(name)))return 2;
 const nodes=new Map(),edges=[],key=(x,y)=>Math.round(x/.003)+','+Math.round(y/.003);
 for(const s of segs){if(!s||!s.slice(0,4).every(Number.isFinite))continue;const a=key(s[0],s[1]),b=key(s[2],s[3]);if(a===b)continue;const n=edges.length;edges.push([a,b]);for(const [k,x,y] of [[a,s[0],s[1]],[b,s[2],s[3]]]){if(!nodes.has(k))nodes.set(k,{x,y,e:[]});nodes.get(k).e.push(n)}}
 const seen=new Set(),out=[],a=rotation*Math.PI/180,c=Math.cos(a),q=Math.sin(a);
 for(const start of nodes.keys()){
  if(seen.has(start))continue;const stack=[start],group=[];seen.add(start);while(stack.length){const k=stack.pop(),n=nodes.get(k);group.push(n);for(const e of n.e)for(const v of edges[e])if(!seen.has(v)){seen.add(v);stack.push(v)}}
  if(group.length<8||group.some(n=>n.e.length!==2))continue;
  const x=group.map(p=>p.x*c+p.y*q),y=group.map(p=>-p.x*q+p.y*c),x0=Math.min(...x),x1=Math.max(...x),y0=Math.min(...y),y1=Math.max(...y),w=x1-x0,d=y1-y0;
  if(Math.min(w,d)<.18||Math.max(w,d)>.75||Math.max(w,d)/Math.min(w,d)>2.4)continue;
  const at=[(x0+x1)/2,(y0+y1)/2];if(!out.some(p=>Math.hypot(p[0]-at[0],p[1]-at[1])<.13))out.push(at)
 }
 // Both bowls must be spaced in the direction of the measured cabinet,
 // not unrelated rings on different fixtures or nested outlines.
 return out.some((p,i)=>out.some((v,j)=>j<i&&Math.abs(p[0]-v[0])>=.28&&Math.abs(p[0]-v[0])<=length-.12&&Math.abs(p[1]-v[1])<=.18))?2:1;
}
