/* Source-backed slope marks from the actual section polygons in paper mm.
 * Do not infer slope from a roof type or a label. The measured grade is the
 * projection along this section, not necessarily the full 3D drainage gradient. */
import {levelText} from './plan-elevations.mjs?v=2';
const eps=1e-7,F=n=>+n.toFixed(3),valid=p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function topAt(Q,x){let y=Infinity;for(let i=0;i<Q.length;i++){const a=Q[i],b=Q[(i+1)%Q.length],dx=b[0]-a[0];if(Math.abs(dx)<eps||x<Math.min(a[0],b[0])-eps||x>Math.max(a[0],b[0])+eps)continue;const q=a[1]+(x-a[0])/dx*(b[1]-a[1]);y=Math.min(y,q)}return y}
export function sectionSlopeEdges(parts,u){
 if(!Number.isFinite(u)||u<=0)return [];const found=[];
 for(const p of parts||[]){if(!['slab','roof'].includes(p.k)||!p.Q||p.Q.length<3||!p.Q.every(valid))continue;const Q=p.Q;for(let i=0;i<Q.length;i++){let a=Q[i],b=Q[(i+1)%Q.length];if(a[0]>b[0])[a,b]=[b,a];const run=b[0]-a[0],rise=b[1]-a[1];if(run<u*.5||Math.abs(rise)<u*.002)continue;const mid=(a[0]+b[0])/2;if(Math.abs(topAt(Q,mid)-(a[1]+b[1])/2)>u*1e-5)continue;const slope=Math.abs(rise/run)*100;if(!Number.isFinite(slope)||slope>200)continue;found.push({a:a.slice(0,2),b:b.slice(0,2),run,slope,down:rise>0?1:-1})}}
 const out=[];for(const q of found.sort((a,b)=>b.run-a.run)){if(out.some(p=>Math.abs(p.slope-q.slope)<.02&&p.down===q.down&&Math.min(p.b[0],q.b[0])-Math.max(p.a[0],q.a[0])>Math.min(p.run,q.run)*.65&&Math.abs((p.a[1]+p.b[1]-q.a[1]-q.b[1])/2)<u*.04))continue;out.push(q)}return out;
}
const num=(n,lang)=>new Intl.NumberFormat(lang==='es'?'es-AR':'en',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false}).format(n);
const level=(n,lang)=>(Math.abs(n)<.005?'±':n>0?'+':'−')+num(Math.abs(n)<.005?0:Math.abs(n),lang);
export function sectionSlopeSVG(edges,{u,zAt,datum=0,lang='es',region='AR',font=2.5,x0=-Infinity,x1=Infinity}){
 const out=[],put=[];for(const e of edges||[]){if(out.length>=3)break;const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],cx=(e.a[0]+e.b[0])/2,cy=Math.min(e.a[1],e.b[1])-4;
 const label=(lang==='es'?'Pendiente en corte ':'Slope in section ')+num(e.slope,lang)+'%',h=Math.max(zAt(e.a[1]),zAt(e.b[1]))-datum,l=Math.min(zAt(e.a[1]),zAt(e.b[1]))-datum,levels=region==='US'?levelText(h,lang,region)+' → '+levelText(l,lang,region):level(h,lang)+' → '+level(l,lang)+' m',w=Math.max(label.length,levels.length)*font*.56;
 if(cx-w/2<x0||cx+w/2>x1||put.some(q=>Math.abs(q.x-cx)<(q.w+w)/2+2&&Math.abs(q.y-cy)<font*3))continue;
 const t0=e.down===1?.18:.82,t1=e.down===1?.82:.18,a=[e.a[0]+dx*t0,e.a[1]+dy*t0-2],b=[e.a[0]+dx*t1,e.a[1]+dy*t1-2],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,v=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-v[1],v[0]],p=[b[0]-v[0]*2+n[0]*.8,b[1]-v[1]*2+n[1]*.8],q=[b[0]-v[0]*2-n[0]*.8,b[1]-v[1]*2-n[1]*.8];put.push({x:cx,y:cy,w});out.push(`<g data-section-slope="modelled" data-slope-percent="${F(e.slope)}" data-high-z="${F(h)}" data-low-z="${F(l)}"><path d="M${F(a[0])} ${F(a[1])}L${F(b[0])} ${F(b[1])}M${F(p[0])} ${F(p[1])}L${F(b[0])} ${F(b[1])}L${F(q[0])} ${F(q[1])}" fill="none" stroke="#111" stroke-width=".22"/><text x="${F(cx)}" y="${F(cy-font*1.2)}" text-anchor="middle" font-size="${F(font)}" fill="#111" stroke="#fff" stroke-width=".5" paint-order="stroke">${esc(label)}</text><text x="${F(cx)}" y="${F(cy)}" text-anchor="middle" font-size="${F(font*.83)}" fill="#111" stroke="#fff" stroke-width=".45" paint-order="stroke">${esc(levels)}</text></g>`)}
 return out.join('');
}
