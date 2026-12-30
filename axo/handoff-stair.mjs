import {faces} from './model.mjs';
import {loops} from './caps.mjs';
import {stairMeasure} from './construction-details.mjs';
const dot=(p,n)=>p.reduce((s,x,i)=>s+x*n[i],0);
const bounds=(P,f)=>{const v=P.map(f);return [Math.min(...v),Math.max(...v)]};
export function handoffStairCard(g,t,k=25){
 if(!g?.parts?.length||![25,50].includes(k))return null;
 const P=[];for(const p of g.parts)faces(p,v=>{if(v.every(q=>q.every(Number.isFinite)))P.push(v)});if(!P.length||P.length>1800)return null;
 const points=P.flat(),a=(g.source?.r??g.parts[0]?.rot??0)*Math.PI/180,U=[Math.cos(a),Math.sin(a),0],V=[-Math.sin(a),Math.cos(a),0],X=bounds(points,p=>dot(p,U)),Y=bounds(points,p=>dot(p,V)),H=bounds(points,p=>p[2]),dx=X[1]-X[0],dy=Y[1]-Y[0],dz=H[1]-H[0];if(dx<.4||dy<.4||dz<.4)return null;
 const u=g.source?.o==='ustair',normal=u?U:dx>=dy?V:U,tangent=normal===U?V:U,b=normal===U?X:Y,cuts=(u?[.25,.75]:[.5]).map(f=>g.parts.flatMap(p=>loops(p,normal,b[0]+f*(b[1]-b[0])))).filter(q=>q.length);if(cuts.length!==(u?2:1))return null;
 const plan=P.filter(p=>Math.max(...p.map(q=>q[2]))-Math.min(...p.map(q=>q[2]))<1e-5);if(!plan.length)return null;
 const prims=[],tx=(x,y,s,h=2.55,b=false)=>prims.push({p:[x,y],s,h,b}),line=(a,b)=>prims.push({t:'line',a,b,w:.22}),f=1000/k;
 let cursor=6,high=0;const panels=[[plan,p=>[dot(p,U),-dot(p,V)],t('Plan','Planta')],...cuts.map((q,i)=>[q,p=>[dot(p,tangent),-p[2]],t('Flight section ','Corte de tramo ')+(i+1)])];
 for(const [polys,proj,label] of panels){const q=polys.map(a=>a.map(proj)),all=q.flat(),X=bounds(all,p=>p[0]),Y=bounds(all,p=>p[1]),w=(X[1]-X[0])*f,h=(Y[1]-Y[0])*f;high=Math.max(high,h);tx(cursor,11,label+' 1:'+k,2.8,true);const map=p=>[cursor+(p[0]-X[0])*f,15+(p[1]-Y[0])*f],seen=new Set();for(const poly of q)for(let i=0;i<poly.length;i++){const A=map(poly[i]),B=map(poly[(i+1)%poly.length]),key=[A,B].map(p=>p.map(x=>x.toFixed(2)).join(',')).sort().join(';');if(!seen.has(key)&&Math.hypot(A[0]-B[0],A[1]-B[1])>.015){seen.add(key);line(A,B)}}cursor+=Math.max(w,42)+10}
 const fmt=v=>(+v.toFixed(3)).toString(),params=g.source?.p||{},n=u?Math.max(4,Math.ceil(params.h/params.r-1e-6)):null,levels=[...new Set(g.parts.filter(p=>p.t==='box').map(p=>Math.round((p.z+p.h)*1000)/1000))],rise=n?params.h/n:null,valid=Number.isFinite(rise)&&levels.filter(z=>Math.abs((z-H[0])/rise-Math.round((z-H[0])/rise))<.03).length>=n-1&&Math.abs(dz+rise-params.h)<.004;
 tx(6,high+20,t('Model extent · ','Dimensiones del modelo · ')+[dx,dy,dz].map(fmt).join(' × ')+' m');let bottom=high+26;
 const measured=stairMeasure(g,normal,tangent);if(measured){tx(6,bottom,t('Modeled tread/riser: ','Huella/contrahuella modelada: ')+fmt(measured.tread)+' / '+fmt(measured.riser)+' m · '+t('Modeled treads: ','Huellas modeladas: ')+measured.steps);bottom+=5}
 if(valid){tx(6,bottom,t('Risers / tread / flight · ','Contrahuellas / huella / tramo · ')+n+' × '+fmt(rise)+' m / '+fmt(params.d)+' m / '+fmt(params.w)+' m · '+t('Floor rise ','Altura entre niveles ')+fmt(params.h)+' m');bottom+=5}
 return {construction:'stair',title:t('Stair detail','Detalle de escalera')+' · 1:'+k,W:Math.max(cursor,185),H:bottom+4,note:t('Model geometry only; verify before construction. Not for construction.','Solo geometría del modelo: verificar antes de ejecutar; no apto para obra.'),prims,stairScale:k,metrics:{dx,dy,dz,n:valid?n:null,rise:valid?rise:null,section:true}};
}