/* Wall-hosted, non-structural exterior trim. The outside is flood-reachable
   from the edge through actual free space, never just "not a room". */
import {MATS} from './colors.mjs';
const F=Number.isFinite,clamp=(v,a,b,d)=>F(+v)?Math.max(a,Math.min(b,+v)):d,validMat=v=>Object.hasOwn(MATS,v)&&!['glass','water','grass','gravel'].includes(v);
const def={base:{on:false,offset:0,h:.12,d:.025,profile:'flat',material:'plaster',color:''},band:{on:false,offset:2.2,h:.15,d:.035,profile:'stepped',material:'plaster',color:''}};
const trim=(v,kind)=>({on:v?.on===true,offset:clamp(v?.offset,0,20,def[kind].offset),h:clamp(v?.h,.025,.60,def[kind].h),d:clamp(v?.d,.005,.20,def[kind].d),profile:v?.profile==='stepped'?'stepped':'flat',material:validMat(v?.material)?v.material:def[kind].material,color:typeof v?.color==='string'&&/^#[0-9a-f]{6}$/i.test(v.color)?v.color.toLowerCase():''});
export function cleanExteriorMoldings(records){
 const unique=new Map();for(const q of (Array.isArray(records)?records:[]).slice(0,60)){if(!F(q?.z)||Math.abs(q.z)>500)continue;const z=Math.round(q.z*1000)/1000,base=trim(q.base,'base'),band=trim(q.band,'band');unique.set(z,{z,base,band})}return [...unique.values()].sort((a,b)=>a.z-b.z)}
const atLevel=(l,r)=>Math.abs(l.z-r.z)<.025;
/* One edit for all selected levels; unedited parameters are preserved. Turning off is not reset. */
export function patchExteriorMoldings(records,levels,changes,{remove=false}={}){
 const R=cleanExteriorMoldings(records),target=levels.filter(l=>F(l?.z)),kept=R.filter(q=>!target.some(l=>atLevel(l,q)));
 if(remove)return kept;
 if(!Object.values(changes||{}).some(q=>Object.keys(q||{}).length))return R;
 return cleanExteriorMoldings([...kept,...target.map(l=>{const q=R.find(r=>atLevel(l,r))||def;return {z:l.z,base:{...q.base,...changes?.base},band:{...q.band,...changes?.band}}})])
}
const wall=p=>{const r=(p.rot||0)+(p.along==='y'?90:0),a=r*Math.PI/180;return {...p,w:p.len,t0:p.th,r,u:[Math.cos(a),Math.sin(a)],n:[-Math.sin(a),Math.cos(a)]}};
const point=(w,u,off)=>[w.x+w.u[0]*u+w.n[0]*off,w.y+w.u[1]*u+w.n[1]*off];
const projection=(w,x,y)=>[(x-w.x)*w.u[0]+(y-w.y)*w.u[1],(x-w.x)*w.n[0]+(y-w.y)*w.n[1]];
function flood(W){
 if(W.length<3||W.length>900)return null;
 const E=W.flatMap(w=>[-1,1].flatMap(a=>[-1,1].map(b=>point(w,a*w.w/2,b*w.t0/2)))),xmin=Math.min(...E.map(p=>p[0]))-.6,ymin=Math.min(...E.map(p=>p[1]))-.6,dx=Math.max(...E.map(p=>p[0]))+.6-xmin,dy=Math.max(...E.map(p=>p[1]))+.6-ymin,s=Math.max(.025,Math.max(dx,dy)/720);
 if(!F(s)||s>.075||dx<=0||dy<=0)return null;
 const nx=Math.ceil(dx/s),ny=Math.ceil(dy/s),grid=new Uint8Array(nx*ny),queue=new Int32Array(grid.length);
 // A half-cell diagonal conservative expansion prevents numerical cracks
 // at exact wall joins, not an arbitrary closure of open porches/patios.
 const tol=s*.72;
 for(const w of W){const r=w.w/2+tol,d=w.t0/2+tol,bx=Math.abs(w.u[0])*r+Math.abs(w.n[0])*d,by=Math.abs(w.u[1])*r+Math.abs(w.n[1])*d;
  for(let j=Math.max(0,Math.floor((w.y-by-ymin)/s));j<=Math.min(ny-1,Math.ceil((w.y+by-ymin)/s));j++)for(let i=Math.max(0,Math.floor((w.x-bx-xmin)/s));i<=Math.min(nx-1,Math.ceil((w.x+bx-xmin)/s));i++){const [u,v]=projection(w,xmin+(i+.5)*s,ymin+(j+.5)*s);if(Math.abs(u)<=r&&Math.abs(v)<=d)grid[j*nx+i]=1}}
 let a=0,b=0;const seed=i=>{if(!grid[i]){grid[i]=2;queue[b++]=i}};
 for(let i=0;i<nx;i++){seed(i);seed((ny-1)*nx+i)}for(let j=0;j<ny;j++){seed(j*nx);seed(j*nx+nx-1)}
 while(a<b){const k=queue[a++],i=k%nx,j=(k-i)/nx;if(i)seed(k-1);if(i<nx-1)seed(k+1);if(j)seed(k-nx);if(j<ny-1)seed(k+nx)}
 return {s,at(x,y){const i=Math.floor((x-xmin)/s),j=Math.floor((y-ymin)/s);return i<0||j<0||i>=nx||j>=ny?2:grid[j*nx+i]}}
}
const subtract=(runs,a,b)=>runs.flatMap(([u,v])=>b<=u||a>=v?[[u,v]]:[[u,Math.min(a,v)],[Math.max(b,u),v]].filter(x=>x[1]-x[0]>.012));
// Conservative interval of a strip centerline intersecting another actual box;
// account for the strip half-width to avoid overlap at oblique corners.
function collide(w,off,d,box){
 const p=point(w,0,off),rel=[p[0]-box.x,p[1]-box.y];let lo=-w.w/2,hi=w.w/2;
 for(const [axis,r0] of [[box.u,box.w/2],[box.n,box.t0/2]]){const r=r0+Math.abs(w.n[0]*axis[0]+w.n[1]*axis[1])*d/2+.001,u=rel[0]*axis[0]+rel[1]*axis[1],v=w.u[0]*axis[0]+w.u[1]*axis[1];if(Math.abs(v)<1e-8){if(Math.abs(u)>=r)return null;continue}let a=(-r-u)/v,b=(r-u)/v;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(hi-lo<.001)return null}
 return [lo,hi]
}
export function exteriorMoldingGeometry(model,house,list){
 const parts=[],warnings=[],records=cleanExteriorMoldings(list).filter(q=>q.base.on||q.band.on);if(!records.length)return {parts,warnings};
 if(!house?.levels?.length)return {parts,warnings:[{reason:'no-closed-house'}]};
 const W=model.parts.filter(p=>p.t==='wall'&&[p.x,p.y,p.z,p.h,p.len,p.th].every(F)&&p.len>.15&&p.h>.1&&p.th>.01).map(wall);
 for(const l of house.levels){const R=records.find(q=>atLevel(l,q));if(!R)continue;const levelW=W.filter(w=>w.z<=l.z+1.2&&w.z+w.h>=l.z+1.2),G=flood(levelW);
  if(!G||!l.rooms.length){warnings.push({z:l.z,reason:'no-verified-enclosure'});continue}
  for(const kind of ['base','band']){const Q=R[kind];if(!Q.on)continue;const z=l.z+Q.offset,z1=z+Q.h,start=parts.length;let ambiguous=0;
   for(const w of levelW){if(z<w.z-.002||z1>w.z+w.h+.002)continue;const offset=w.t0/2+Math.max(.10,G.s*2.5),N=Math.ceil(w.w/Math.max(.035,G.s)),step=w.w/N;
    for(const side of [-1,1]){let runs=[],lo=null;const samples=[];for(let i=0;i<N;i++){const u=-w.w/2+(i+.5)*step,A=point(w,u,side*offset),B=point(w,u,-side*offset),a=G.at(...A),b=G.at(...B),room=l.plan.at(...B);samples.push(a===2&&b===0&&room?1:a===2&&b===1?2:0);if(a===2&&b!==1&&!room)ambiguous++}
     // A physical interior partition may meet the opposite wall face.
     // Bridge only short blocked samples between verified exterior runs
     // (or a real wall endpoint); never bridge open/unknown exterior gaps.
     for(let i=0;i<N;){if(samples[i]!==2){i++;continue}let j=i+1;while(j<N&&samples[j]===2)j++;if((j-i)*step<=.40&&(i===0||samples[i-1]===1)&&(j===N||samples[j]===1)&&(i>0||j<N))for(let k=i;k<j;k++)samples[k]=1;i=j}
     for(let i=0;i<N;i++){const hit=samples[i]===1;if(hit&&lo===null)lo=-w.w/2+i*step;if(!hit&&lo!==null){runs.push([lo,-w.w/2+i*step]);lo=null}}if(lo!==null)runs.push([lo,w.w/2]);if(!runs.length)continue;
     const off=side*(w.t0/2+Q.d/2);
     for(const other of levelW){if(other===w||other.z>=z1||other.z+other.h<=z)continue;const C=collide(w,off,Q.d,other);if(C)runs=subtract(runs,...C)}
     for(const op of w.openings||[]){const bottom=w.z+(op.sill||0),top=bottom+op.h;if([op.at,op.w,bottom,top].every(F)&&bottom<z1+.003&&top>z-.003)runs=subtract(runs,op.at-op.w/2-.005,op.at+op.w/2+.005)}
     for(const other of parts){if(other.z>=z1||other.z+other.h<=z)continue;const a=other.rot*Math.PI/180,box={...other,t0:other.d,u:[Math.cos(a),Math.sin(a)],n:[-Math.sin(a),Math.cos(a)]},C=collide(w,off,Q.d,box);if(C)runs=subtract(runs,...C)}
     for(const [a,b] of runs){if(b-a<.035)continue;const strip=(bottom,h,d)=>{const [x,y]=point(w,(a+b)/2,side*(w.t0/2+d/2));parts.push({t:'box',k:'exteriorMolding',l:'exterior-moldings',x,y,z:bottom,w:b-a,d,h,rot:w.r,c:0,m:Q.material,...(Q.color?{finishHex:Q.color}:{}),f:l.i,g:'exterior-molding-'+parts.length,hostWall:w.g,exteriorMolding:kind,hostSide:side})};if(Q.profile==='stepped'){strip(z,Q.h*.70,Q.d);strip(z+Q.h*.70,Q.h*.30,Q.d*.55)}else strip(z,Q.h,Q.d);
       if(parts.length>2500)return {parts:[],warnings:[{reason:'complexity-limit'}]}
     }
    }
   }
   if(parts.length===start)warnings.push({z:l.z,kind,reason:'no-verified-exterior-wall'});else if(ambiguous)warnings.push({z:l.z,kind,reason:'unverified-segments-omitted'});
  }
 }
 for(const r of records)if(!house.levels.some(l=>atLevel(l,r)))warnings.push({z:r.z,reason:'level-no-longer-exists'});
 return {parts,warnings}
}
export function openExteriorMoldings({house,spec,t,num,onApply}){
 if(!house?.levels?.length)return false;document.getElementById('exterior-moldings-dialog')?.remove();
 const e=(tag,txt)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;return x},d=e('dialog'),body=e('div'),note=e('p',t('Only verified outer wall faces. Open, ambiguous walls and enclosed courtyards are omitted. No structure or opening is modified.','Sólo caras exteriores verificadas. No se aplican a muros abiertos, ambiguos ni patios interiores. No modifica estructura ni aberturas.')),level=e('select');
 d.id='exterior-moldings-dialog';d.setAttribute('aria-label',t('Exterior moldings','Molduras exteriores'));d.style.cssText='width:min(480px,94vw);max-height:88vh;overflow:auto;padding:18px;box-sizing:border-box;border:1px solid #777;border-radius:8px;background:#212329;color:#f3f3f3';const css=e('style',`#exterior-moldings-dialog{font:14px/1.4 system-ui,sans-serif}#exterior-moldings-dialog h2,#exterior-moldings-dialog label,#exterior-moldings-dialog legend,#exterior-moldings-dialog p{color:#f3f3f3}#exterior-moldings-dialog fieldset{min-width:0;margin:12px 0;padding:10px;border:1px solid #777;border-radius:6px}#exterior-moldings-dialog input:not([type=checkbox]),#exterior-moldings-dialog select,#exterior-moldings-dialog button{color:#162027!important;background:#f5f5f5!important;border:1px solid #98a2a9;border-radius:4px;box-sizing:border-box;min-height:34px;max-width:100%;font:inherit}#exterior-moldings-dialog input:not([type=checkbox]),#exterior-moldings-dialog select{width:100%;padding:4px 7px}#exterior-moldings-dialog input[type=checkbox]{width:20px;height:20px;accent-color:#80b7d5}#exterior-moldings-dialog button{margin:4px;padding:6px 11px}#exterior-moldings-dialog .exterior-header,#exterior-moldings-dialog .exterior-footer{position:sticky;background:#212329;z-index:1;display:flex;gap:7px;align-items:center;flex-wrap:wrap}#exterior-moldings-dialog .exterior-header{top:-18px;padding:7px 0;border-bottom:1px solid #777;justify-content:space-between}#exterior-moldings-dialog .exterior-header h2{margin:0;font-size:17px}#exterior-moldings-dialog .exterior-footer{bottom:-18px;padding:7px 0;border-top:1px solid #777}#exterior-moldings-dialog::backdrop{background:#0008}`);d.append(css);level.dataset.exteriorLevel='';
 level.append(new Option(t('Whole dwelling','Vivienda entera'),'all',true,true));house.levels.forEach((l,i)=>level.append(new Option(t('Level ','Nivel ')+num(l.z,2)+' m',String(i))));
 let R=cleanExteriorMoldings(spec.exteriorMoldings),controls={},changes={};
 const field=(label,x)=>{const l=e('label',label+' ');l.style.cssText='display:grid;grid-template-columns:1fr;gap:3px;margin:7px 0;min-width:0';l.append(x);return l},N=(v,min,max,step)=>{const n=e('input');n.type='number';n.value=v;n.min=min;n.max=max;n.step=step;return n},S=(a,v)=>{const x=e('select');for(const [k,n] of a)x.append(new Option(n,k,false,v===k));return x},selected=()=>level.value==='all'?house.levels:[house.levels[+level.value||0]],valueFor=l=>R.find(q=>atLevel(l,q))||def;
 function draw(){body.replaceChildren();controls={};changes={};const levels=selected(),values=levels.map(valueFor);for(const [key,title] of [['base',t('Exterior baseboard / molding','Zócalo / moldura exterior')],['band',t('Exterior belt','Guarda exterior')]]){
   const box=e('fieldset'),q=values[0][key],on=e('input'),different=values.some(v=>JSON.stringify(v[key])!==JSON.stringify(q));on.type='checkbox';on.checked=values.every(v=>v[key].on);on.indeterminate=!on.checked&&values.some(v=>v[key].on);on.dataset.exteriorToggle=key;const snap=changes[key]={};
   const offset=N(q.offset,0,20,.01),h=N(q.h,.025,.60,.005),depth=N(q.d,.005,.20,.005),profile=S([['flat',t('Flat','Recto')],['stepped',t('Stepped','Escalonado')]],q.profile),material=S(Object.entries(MATS).filter(([k])=>validMat(k)).map(([k,m])=>[k,t(m[0],m[1])]),q.material),use=e('input'),color=e('input');use.type='checkbox';use.checked=!!q.color;color.type='color';color.value=q.color||MATS[q.material][3];on.onchange=()=>{snap.on=on.checked};offset.onchange=()=>{snap.offset=+offset.value};h.onchange=()=>{snap.h=+h.value};depth.onchange=()=>{snap.d=+depth.value};profile.onchange=()=>{snap.profile=profile.value};material.onchange=()=>{snap.material=material.value;if(!use.checked)color.value=MATS[material.value][3]};use.onchange=color.onchange=()=>{snap.color=use.checked?color.value:''};
   offset.dataset.exteriorOffset=key;h.dataset.exteriorHeight=key;depth.dataset.exteriorDepth=key;profile.dataset.exteriorProfile=key;controls[key]={on,offset,h,depth,profile,material,use,color};
   const more=e('details');more.append(e('summary',t('Dimensions and profile (optional)','Medidas y perfil (opcional)')),field(t('Bottom above level (m)','Base sobre nivel (m)'),offset),field(t('Height (m)','Altura (m)'),h),field(t('Projection (m)','Saliente (m)'),depth),field(t('Profile','Perfil'),profile),field(t('Material','Material'),material),field(t('Custom color','Color personalizado'),use),field(t('Color','Color'),color));
   box.append(e('legend',title),field(t('Enable','Activar'),on));if(different)box.append(e('p',t('Mixed level settings. Only changed fields will be applied; unchanged values are preserved.','Configuraciones distintas por nivel. Sólo se aplican los campos que cambies; los demás se conservan.')));box.append(more);body.append(box)
 }}
 const apply=e('button',t('Apply','Aplicar')),remove=e('button',t('Remove from selection','Eliminar de la selección')),close=e('button',t('Close','Cerrar'));apply.dataset.exteriorApply='';remove.dataset.exteriorRemove='';for(const b of [apply,remove,close])b.type='button';
 function save(remove=false){const next=patchExteriorMoldings(R,selected(),changes,{remove});if(JSON.stringify(next)===JSON.stringify(R)){note.textContent=t('No change.','Sin cambios.');return}R=next;const result=onApply(R);note.textContent=(result.warnings?.length?t('Saved. Unverified segments omitted; review openings and exterior enclosure. ','Guardado. Se omitieron caras sin verificar; revisá vanos y cerramientos exteriores. '):t('Saved. ','Guardado. '))+result.count+t(' physical pieces on model.',' piezas físicas en el modelo.');draw()}
 apply.onclick=()=>save();remove.onclick=()=>save(true);close.onclick=()=>d.close();level.onchange=draw;const scope=e('details');scope.append(e('summary',t('Whole dwelling · advanced selection by level','Vivienda entera · selección avanzada por nivel')),field(t('Scope','Alcance'),level));const header=e('header'),title=e('h2',t('Exterior moldings','Molduras exteriores')),dismiss=e('button','×'),footer=e('footer');header.className='exterior-header';footer.className='exterior-footer';dismiss.type='button';dismiss.dataset.exteriorClose='';dismiss.setAttribute('aria-label',t('Close without applying','Cerrar sin aplicar'));dismiss.title=t('Close without applying','Cerrar sin aplicar');dismiss.onclick=()=>d.close();header.append(title,dismiss);footer.append(apply,remove,close);d.append(header,note,scope,body,footer);d.addEventListener('keydown',q=>{q.stopPropagation();if(q.key==='Escape'){q.preventDefault();d.close()}});d.addEventListener('close',()=>d.remove());document.body.append(d);draw();d.showModal();return true;
}
