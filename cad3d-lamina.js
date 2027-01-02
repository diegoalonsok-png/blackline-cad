/* CAD2D3D · del corte a la lámina (24 dic 2026).
   1. Sobre el corte vivo: líneas de nivel con su cota, alturas entre pisos y nombre de los ambientes cortados.
   2. «Lámina de corte»: arma una hoja a escala con el corte, la planta de cada nivel con la marca del corte, ejes, cotas,
      ambientes con superficie, códigos de aberturas y su planilla. Todo queda como objetos comunes del dibujo 2D. */
(function(global){
'use strict';
const EN=()=>{try{return global.BlacklineUILanguage?.getLanguage?.()!=='es'}catch(e){return true}},L=(es,en)=>EN()?en:es;
const U=()=>global.BlacklineUnits,US=()=>!!U()?.us,fmt=(v,d=2)=>US()?U().len(v,undefined,!EN()):v.toFixed(d).replace('.',EN()?'.':','),unit=()=>US()?'':' m',sqm=v=>US()?U().area(v,undefined,!EN()):fmt(v)+' m²',lev=z=>(Math.abs(z)<.005?'±':z>0?'+':'−')+fmt(Math.abs(z));
let R=null;const rooms=()=>R||(R=import('/axo/rooms.mjs?v=2'));
const rot=r=>((+r.rot||0)*180/Math.PI);
/* Muros que cruzan una altura, y equipamiento de ese nivel, en el formato que entiende rooms.mjs. */
function at(C,z){const V=C.records.filter(C.visible);return {
 walls:V.filter(r=>r.type==='wall'&&(+r.z||0)<=z&&(+r.z||0)+(+r.h||0)>=z).map(r=>({id:r.id,x:+r.x,y:+r.y,r:+r.rot||0,w:+r.w,t:+r.d,rec:r})),
 things:V.filter(r=>!/^(wall|slab)$/.test(r.type)&&!/^ent-/.test(r.blockId||'')&&(+r.z||0)>z-1.6&&(+r.z||0)<z+1.4).map(r=>({x:+r.x,y:+r.y,n:[r.name,r.type==='stair'?'stair':'',r.libraryId].join(' ')}))}}
const COMMON={'planta baja':'Ground floor','planta alta':'Upper floor','cubierta':'Roof','azotea':'Roof terrace','subsuelo':'Basement','entrepiso':'Mezzanine'};
const plain_=n=>{const m=/^(?:level|nivel)\s*(-?\d+)$/i.exec(String(n).trim());return m?(+m[1]===0?L('Planta baja','Ground floor'):L('Nivel ','Level ')+m[1]):''};
const levelName=l=>plain_(l.name)||(EN()&&COMMON[String(l.name).trim().toLowerCase()])||l.name||(l.roof?L('Cubierta','Roof'):l.order===0?L('Planta baja','Ground floor'):L('Nivel ','Level ')+l.order);
/** Niveles del edificio, más el terreno y la altura máxima. */
function heights(C){const V=C.records.filter(C.visible),ls=global.BlacklineCAD3DViews.levelsOf(V).filter(l=>l.walls||l.roof||l.ids.length),out=ls.filter((l,i)=>l.walls||l.roof).map(l=>({z:l.elevation,name:levelName(l),l}));
 const body=V.filter(r=>r.type==='wall'||r.type==='slab'&&(+r.z||0)>1.5),top=body.length?Math.max(...body.map(r=>(+r.z||0)+(+r.h||0))):0;
 if(!out.some(q=>Math.abs(q.z)<.06))out.push({z:0,name:L('Terreno','Ground line')});if(out.length&&!out.some(q=>Math.abs(q.z-top)<.12))out.push({z:top,name:L('Altura máxima','Top of building')});
 return out.sort((a,b)=>a.z-b.z)}
function hull(C){const w=C.records.filter(r=>C.visible(r)&&r.type==='wall');if(!w.length)return null;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const r of w){const a=(+r.rot||0)*Math.PI/180,u=Math.abs(Math.cos(a))*r.w/2+Math.abs(Math.sin(a))*r.d/2,v=Math.abs(Math.sin(a))*r.w/2+Math.abs(Math.cos(a))*r.d/2;x0=Math.min(x0,r.x-u);x1=Math.max(x1,r.x+u);y0=Math.min(y0,r.y-v);y1=Math.max(y1,r.y+v)}return {x0,x1,y0,y1}}
/* El corte se acota por afuera de los aleros, no de los muros. */
function roofed(C,b){const o={...b};for(const r of C.records)if(C.visible(r)&&r.type==='slab'&&(+r.z||0)>1.5){const a=(+r.rot||0)*Math.PI/180,u=Math.abs(Math.cos(a))*r.w/2+Math.abs(Math.sin(a))*r.d/2,v=Math.abs(Math.sin(a))*r.w/2+Math.abs(Math.cos(a))*r.d/2;o.x0=Math.min(o.x0,r.x-u);o.x1=Math.max(o.x1,r.x+u);o.y0=Math.min(o.y0,r.y-v);o.y1=Math.max(o.y1,r.y+v)}return o}
/** Alturas que acota un corte: piso, filo inferior y superior de cada losa grande, y altura máxima. {inner: tramos finos, floors: piso a piso, edges: niveles de filo} */
function rises(C,H){const S=C.records.filter(r=>C.visible(r)&&r.type==='slab'&&(+r.z||0)>1.5&&(+r.w||0)*(+r.d||0)>6&&(+r.h||0)>.05).map(r=>[+r.z,+r.z+ +r.h]).sort((a,b)=>a[0]-b[0]),M=[];for(const q of S){const z=M.at(-1);if(z&&q[0]<=z[1]+.06)z[1]=Math.max(z[1],q[1]);else M.push(q.slice())}
 const fl=H.filter(q=>q.l&&q.l.walls).map(q=>q.z),top=H.at(-1).z,uniq=l=>l.sort((a,b)=>a-b).filter((v,i,a)=>!i||v-a[i-1]>.06),base=fl[0]??0;
 return {inner:uniq([...fl,...M.flat().filter(v=>v>base+1),top]),floors:uniq([base,...fl.slice(1),...(M.length?[M.at(-1)[1]]:[]),top]),edges:M.map(q=>q[0]).filter(v=>v>base+1&&!H.some(h=>Math.abs(h.z-v)<.06))}}
/* Horizontal del corte: coordenada que crece hacia la derecha de la vista (la misma cuenta que el motor de corte). */
function frame(s){const k=s.reverse?-1:1;return s.axis==='x'?{h:p=>-k*p.y,inv:(h,z)=>[s.offset,-k*h,z],span:b=>[-k*b.y0,-k*b.y1].sort((a,c)=>a-c),cross:r=>[r.x,r.y]}:{h:p=>k*p.x,inv:(h,z)=>[k*h,s.offset,z],span:b=>[k*b.x0,k*b.x1].sort((a,c)=>a-c),cross:r=>[r.x,r.y]}}
/** Ambientes que el plano atraviesa en un nivel: tramo libre entre muros cortados, con su nombre. */
async function crossed(C,s,l){const M=await rooms(),q=at(C,l.elevation+1.2),list=M.roomsOf(q.walls,q.things),F=frame(s),d=s.axis==='x'?'x':'y',o=s.axis==='x'?'y':'x',out=[];
 const stops=[];for(const w of q.walls){const a=w.r*Math.PI/180,c=Math.cos(a),n=Math.sin(a);// tramo del muro que pisa la línea de corte
  const u=s.axis==='x'?c:n,v=s.axis==='x'?-n:c,k=s.offset-(s.axis==='x'?w.x:w.y);let lo=-1e9,hi=1e9;// punto = w + t·dir; |local x|<=w/2, |local y|<=t/2
  const dx=s.axis==='x'?0:1,dy=s.axis==='x'?1:0,px=(s.axis==='x'?k:0),py=(s.axis==='x'?0:k);for(const [ax,ay,h] of [[c,n,w.w/2],[-n,c,w.t/2]]){const A=dx*ax+dy*ay,B=px*ax+py*ay;if(Math.abs(A)<1e-9){if(Math.abs(B)>h){lo=1;hi=0}}else{const p=(-h-B)/A,r=(h-B)/A;lo=Math.max(lo,Math.min(p,r));hi=Math.min(hi,Math.max(p,r))}}
  if(hi>lo){const b=s.axis==='x'?w.y:w.x;stops.push([b+lo,b+hi])}}
 stops.sort((a,b)=>a[0]-b[0]);for(let i=0;i+1<stops.length;i++){const a=stops[i][1],b=stops[i+1][0];if(b-a<.7)continue;const m=(a+b)/2,pt=s.axis==='x'?{x:s.offset,y:m}:{x:m,y:s.offset};const best=list.at?.(pt.x,pt.y);if(best)out.push({h:F.h(pt),name:best.name,w:b-a})}
 return out}
const Logic={frame,lev};if(typeof module==='object'&&module.exports){module.exports=Logic;return}

/* ---- 1. rótulos sobre el corte vivo ---- */
let svg=null,info=null,ask='',busy=false;
const NS='http://www.w3.org/2000/svg',node=(t,a,x)=>{const n=document.createElementNS(NS,t);for(const k in a)n.setAttribute(k,a[k]);if(x!==undefined)n.textContent=x;return n};
async function collect(C,s,key){busy=true;try{const H=heights(C),b=hull(C),names=[];for(const q of H)if(q.l&&q.l.walls)for(const r of await crossed(C,s,q.l))names.push({...r,z:q.z+1.25,floor:q.z});info={key,H,b,r:b&&roofed(C,b),names,s}}catch(e){console.warn('LAMINA',e);info={key,H:[],b:null,names:[],s}}busy=false}
function overlay(){
 requestAnimationFrame(overlay);const C=global.BlacklineCAD3DCore,s=C?.section,view=C?.root?.querySelector('.view');if(!view)return;
 const on=!C.root.hidden&&s?.enabled&&s.axis!=='z'&&C.modelRoot&&C.mode!=='walk'&&hidden!==true;
 if(!on){if(svg&&!svg.hidden)svg.style.display='none';return}
 if(!svg){svg=node('svg',{class:'secInfo','aria-hidden':'true'});svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;font:600 12px/1 Inter,Arial,sans-serif';view.append(svg)}svg.style.display='';
 const key=[s.axis,s.offset.toFixed(2),s.reverse,C.records.length,EN()].join();if((!info||info.key!==key)&&!busy)collect(C,{axis:s.axis,offset:s.offset,reverse:s.reverse},key);
 if(!info?.b)return;const T=C.T,v=new T.Vector3(),W=view.clientWidth,H=view.clientHeight,F=frame(info.s),cam=C.camera,sig=info.key+cam.matrixWorld.elements.map(q=>q.toFixed(3)).join()+(cam.zoom||1)+W+H;if(sig===ask)return;ask=sig;
 const P=(h,z)=>{v.set(...F.inv(h,z)).project(cam);return v.z>1?null:[(v.x+1)/2*W,(1-v.y)/2*H]},[a,b]=F.span(info.r),out=[],line=(p,q,c,w,d)=>{if(p&&q)out.push(node('line',{x1:p[0].toFixed(1),y1:p[1].toFixed(1),x2:q[0].toFixed(1),y2:q[1].toFixed(1),stroke:c,'stroke-width':w,...(d?{'stroke-dasharray':d}:{})}))},text=(x,y,t,o={})=>{const n=node('text',{x:x.toFixed(1),y:y.toFixed(1),fill:o.c||'#10161a',stroke:'#ffffffd9','stroke-width':3,'paint-order':'stroke','text-anchor':o.a||'start','stroke-linejoin':'round',...(o.s?{'font-size':o.s}:{}),...(o.w?{'font-weight':o.w}:{})},t);out.push(n)};
 // La cabeza del nivel va del lado que en pantalla queda a la derecha.
 const pa=P(a,0),pb=P(b,0),flip=pa&&pb&&pa[0]>pb[0],e0=flip?b:a,e1=flip?a:b,g=flip?-1:1;let last=1e9;
 const hs=info.H;for(let i=0;i<hs.length;i++){const q=hs[i],p=P(e0-g*.5,q.z),r=P(e1+g*1.5,q.z);if(!p||!r)continue;line(p,r,'#1266b8',1.3,'10 4 2 4');out.push(node('path',{d:`M${r[0].toFixed(1)} ${r[1].toFixed(1)}l-6 -9h12z`,fill:'#1266b8'}));const y=Math.min(r[1],last-26);last=y;text(r[0]+11,y-10,q.name,{c:'#0d3f73'});text(r[0]+11,y+4,lev(q.z),{c:'#0d3f73',s:13,w:700})}
 for(let i=0;i+1<hs.length;i++){const dz=hs[i+1].z-hs[i].z;if(dz<.9)continue;const x=e0-g*1,p=P(x,hs[i].z),r=P(x,hs[i+1].z);if(!p||!r)continue;line(p,r,'#b3261e',1.3);for(const t of [p,r])line([t[0]-4,t[1]+4],[t[0]+4,t[1]-4],'#b3261e',1.6);text((p[0]+r[0])/2-7,(p[1]+r[1])/2+4,fmt(dz),{c:'#8c1d18',a:'end',w:700})}
 for(const n of info.names){const p=P(n.h,n.z);if(p)text(p[0],p[1],L(n.name.es,n.name.en),{a:'middle'})}
 svg.replaceChildren(...out)}
let hidden=false;

/* ---- 2. la lámina ---- */
/** Trama de cada material cortado y, en el hormigón del corte, la armadura esquemática: barras a lo largo y sección de las cruzadas. */
const area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1]}return Math.abs(a/2)};
function materials(solids,mm,bars){const m=[],TR={concrete:['ansi31',.9],masonry:['ansi31',1.1],earth:['earth',2.2],steel:['steel',.7]};let steel=false;
 for(const l of solids){const t=TR[l.mat];// Hormigón cortado: fondo gris claro y rayado fino.
  if(l.mat==='concrete')m.push({t:'fill',on:'poche',style:'solid',tone:'#d2d5d9',p:l.pts,holes:l.holes});if(t)m.push({t:'fill',on:l.mat==='earth'?'earth':'poche',style:t[0],sp:mm(t[1]),p:l.pts,holes:l.holes});
  if(!bars||l.mat!=='concrete')continue;const X=l.pts.map(q=>q[0]),Y=l.pts.map(q=>q[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),w=x1-x0,h=y1-y0,flat=w>=h,T=flat?h:w,len=flat?w:h;if(T<.1||T>1.2||len<T*1.5||area(l.pts)<w*h*.9)continue;
  const c=Math.min(.035,T*.2),rr=Math.min(T*.13,Math.max(.006,mm(.32))),P=(u,v)=>flat?[x0+u,y0+v]:[x0+v,y0+u],step=Math.max(.2,mm(2.2)),n=Math.max(2,Math.floor((len-2*c)/step)+1);steel=true;
  for(const [v,s] of [[c,1],[T-c,-1]]){m.push({t:'poly',on:'steel',solid:1,p:[P(c,v+s*T*.45),P(c,v),P(len-c,v),P(len-c,v+s*T*.45)]});for(let i=0;i<n&&n<400;i++){const u=c+rr*1.6+(len-2*c-rr*3.2)*i/(n-1),q=P(u,v+s*rr*1.5);m.push({t:'fill',on:'steel',p:Array.from({length:8},(_,j)=>[q[0]+rr*Math.cos(j*Math.PI/4),q[1]+rr*Math.sin(j*Math.PI/4)])})}}}
 return {m,steel}}
/* Cotas de la lámina, prendidas o apagadas: 'room' las de los ambientes, 'all' las generales. Se recuerda entre láminas. */
const dimsOn=k=>{try{return localStorage.getItem('blackline-sheet-dims-'+k)!=='off'}catch(e){return true}};
function dims(k,on){try{localStorage.setItem('blackline-sheet-dims-'+k,on?'on':'off')}catch(e){}(global.opener&&!global.opener.closed&&global.opener.cadSheetDims||global.cadSheetDims)?.(k,on)}
/* El capataz: revisa cada nivel antes de dibujar y corrige lo que la persona acepta. */
/* Cada nivel como lo mira el capataz: muros con aberturas, ambientes, muebles y escaleras. */
function seenAt(C,M,q){const T=global.BlacklinePlanView;const N=at(C,q.z+1.2),rooms=M.roomsOf(N.walls,N.things),sets=new Map();for(const o of C.records){if(!C.visible(o)||/^(wall|slab|stair|railing)$/.test(o.type)||/^ent-/.test(o.blockId||'')||(+o.z||0)<q.z-.6||(+o.z||0)>q.z+1.15)continue;const k=o.setId?'s'+o.setId:o.id;if(!sets.has(k))sets.set(k,[]);sets.get(k).push(o)}
  const items=[...sets.entries()].map(([id,l])=>{const g=C.footprint?.(l);if(!g)return null;return {id,...g,name:l[0].name||l[0].blockId||''}}).filter(o=>o&&!T?.isColumn(o.name));
  const entries=C.records.filter(o=>C.visible(o)&&o.type==='stair'&&(+o.z||0)<=q.z+.3&&(+o.z||0)+(+o.h||0)>=q.z-.4).flatMap(o=>{const a=(+o.rot||0)*Math.PI/180;return [-.6,-.4,-.2,0,.2,.4,.6].flatMap(u=>[-.7,0,.7].map(v=>[o.x+Math.cos(a)*o.w*u-Math.sin(a)*o.d*v,o.y+Math.sin(a)*o.w*u+Math.cos(a)*o.d*v]))});
  const seen={walls:N.walls.map(w=>({...w,op:(w.rec.openings||[]).map(o=>({kind:o.kind,offset:+o.offset||0,w:+o.w,h:+o.h,sill:+o.sill||0,...(q=>({op:q.operation,hinge:q.hinge,swing:q.swing}))(C.opening?.(o)||{})}))})),rooms,items,entries};return {N,seen}}
function apply3(C,moves,doors){C.edit(recs=>{for(const m of moves){const l=recs.filter(o=>(o.setId?'s'+o.setId:o.id)===m.id),a=(m.to[2]-m.from[2])*Math.PI/180,c=Math.cos(a),s=Math.sin(a);for(const o of l){const dx=o.x-m.from[0],dy=o.y-m.from[1];o.x=m.to[0]+dx*c-dy*s;o.y=m.to[1]+dx*s+dy*c;o.rot=((+o.rot||0)+m.to[2]-m.from[2])%360}}for(const d of doors){const o=recs.find(q=>q.id===d.rec)?.openings?.[d.op];if(o){o.hinge=d.hinge;o.swing=d.swing}}});}
/** El capataz a pedido: la mesa con la planta de cada nivel. */
async function bench(){const C=global.BlacklineCAD3DCore,M=await rooms(),H=heights(C).filter(q=>q.l&&q.l.walls>2).slice(0,8);if(!H.length){C.text(L('El capataz necesita una casa: levantá una planta o dibujá al menos tres muros','The foreman needs a house: raise a plan or draw at least three walls'));return false}
 const Q=H.map(q=>({q,...seenAt(C,M,q)})),W=await import('/axo/obra-ui.mjs?v=4'),r=await W.open({levels:Q.map(z=>({name:z.q.name,L:z.seen})),es:!EN(),where:L('Aplicar al modelo','Apply to the model')});if(!r?.n)return false;
 apply3(C,r.levels.flatMap(l=>l.moves),r.levels.flatMap((l,i)=>l.doors.map(d=>({...d,rec:Q[i].N.walls[d.wall].rec.id}))));C.text(L('Capataz: corregido. Ctrl+Z lo deshace.','Foreman: fixed. Ctrl+Z undoes it.'));return true}
async function foreman(C,M,turn=0,known=new Set()){const F=await import('/axo/foreman.mjs'),H=heights(C).filter(q=>q.l&&q.l.walls).slice(0,4),all=[];
 for(const q of H){const {N,seen}=seenAt(C,M,q),rules=F.review(seen);let hints=[];if(!turn)try{hints=await (await import('/axo/eye.mjs')).hints(seen,rules)}catch(x){console.warn('FOREMAN NET',x)}
  for(const e of [...rules,...hints]){if(e.doors)e.doors=e.doors.map(d=>({...d,rec:N.walls[d.wall].rec.id}));all.push(H.length>1?Object.assign(e,{en:q.name+'. '+e.en,es:q.name+'. '+e.es}):e)}}
 if(!all.length){C.text(L('Capataz: casa aprobada, sin errores. Armando la lámina…','Foreman: house approved, no errors. Building the sheet…'));return true}
 // Después de corregir vuelve a revisar: sólo pregunta de nuevo si queda algo distinto que se pueda arreglar.
 if(turn){const more=all.filter(e=>!known.has(e.en)&&(e.moves||e.doors));if(!more.length){C.text(L('Capataz: corregido. Quedan '+all.length+' avisos para revisar a mano. Armando la lámina…','Foreman: fixed. '+all.length+' notes left to check by hand. Building the sheet…'));return true}}
 for(const e of all)known.add(e.en);const v=await F.report(all,!EN());if(v==='cancel'){C.text(L('Lámina cancelada','Sheet cancelled'));return false}
 if(v==='fix'){const moves=all.flatMap(e=>e.moves||[]);apply3(C,moves,all.flatMap(e=>e.doors||[]));if(moves.length||all.some(e=>e.doors))C.text(L('Capataz: corregido. Ctrl+Z lo deshace.','Foreman: fixed. Ctrl+Z undoes it.'))}
 if(v==='fix'&&turn<2){await new Promise(q=>setTimeout(q,60));return foreman(C,M,turn+1,known)}
 return true}
let last=null;
/* 90 días con todo abierto; después, la lámina automática es del plan Pro. Las láminas ya hechas se siguen abriendo, editando e imprimiendo. */
const allowed=()=>{const P=global.CAD2D_PLAN;if(!P?.can||P.can('auto-sheets'))return true;P.upsell?.(L('La lámina automática del modelo, con cortes y planillas,','The automatic sheet from the model, with sections and schedules,'));return false};
async function sheet(fixed){if(!allowed())return null;last=fixed;const PAPERS=fixed?[fixed]:US()?['ARCHB','ARCHC','ARCHD','ARCHE1','ARCH E']:['A3','A2','A1','A0'],SCALES=US()?[48,64,96,128,192,384]:[50,75,100,125,150,200,250,500,1000];
 const C=global.BlacklineCAD3DCore,B=global.BlacklineCAD3DBridge,M=await rooms(),s0=C.section;if(!B?.sheet)return C.text(L('Recargá la página para usar la lámina','Reload the page to use the sheet'));
 const s={axis:s0.axis==='z'?'y':s0.axis,offset:s0.axis==='z'?null:s0.offset,reverse:s0.axis==='z'?false:!!s0.reverse},b=hull(C);if(!b)return C.text(L('La lámina necesita muros en el modelo','The sheet needs walls in the model'));if(s.offset===null)s.offset=(b.y0+b.y1)/2+.01;
 if(!await foreman(C,M))return null;C.text(L('Armando la lámina…','Building the sheet…'));await new Promise(r=>setTimeout(r,30));
 const F=frame(s),H=heights(C),e=roofed(C,b),[h0,h1]=F.span(e),floors=H.filter(q=>q.l&&q.l.walls).slice(0,4),zTop=H.at(-1).z,W=e.x1-e.x0,D=e.y1-e.y0;
 const key='sheet:'+s.axis+':'+s.offset.toFixed(3)+':'+(s.reverse?1:0),known=B.sheets(),mark=String.fromCharCode(65+Math.max(0,known.includes(key)?known.indexOf(key):known.length)*2%26);
 // Planillas: aberturas con su código, superficie por ambiente y resumen. Se miden antes de elegir la hoja.
 const es=!EN(),asOp=o=>{const c=C.opening?.(o)||{};return {kind:o.kind,w:+o.w,h:+o.h,sill:+o.sill||0,op:c.operation,leaves:c.leaves||1}},seen=new Set(),every=[],plans=floors.map(q=>{const N=at(C,q.z+1.2),list=M.roomsOf(N.walls,N.things);for(const w of N.walls)for(const o of w.rec.openings||[])if(['door','window'].includes(o.kind)&&!seen.has(w.id+':'+(o.id??o.offset))){seen.add(w.id+':'+(o.id??o.offset));every.push(asOp(o))}return {N,list}}),types=M.openingTypes(every,es),tables=M.schedules(types,floors.map((q,i)=>({name:q.name,rooms:plans[i].list,covered:plans[i].list.covered||0})),es,v=>fmt(v),[[L('Altura máxima','Top of building'),fmt(zTop)+unit()]]);
 const secM=[46,52,14,31],planM=[33,30,28,18];// márgenes en mm: izquierda, derecha, arriba, abajo
 /* Segundo corte, perpendicular, por el medio del ambiente principal y lejos de los muros paralelos; y la fachada del frente. */
 const cross_={axis:s.axis==='x'?'y':'x',reverse:false},ways2=plans[0].list.filter(M.mainRoom).sort((p,q)=>q.area-p.area)[0],mid2=ways2?.spans?.[0]?(cross_.axis==='x'?(ways2.spans[0].x0+ways2.spans[0].x1)/2:(ways2.spans[0].y0+ways2.spans[0].y1)/2):cross_.axis==='x'?(b.x0+b.x1)/2:(b.y0+b.y1)/2;
 {const X=cross_.axis==='x',P=C.records.filter(o=>C.visible(o)&&o.type==='wall'&&Math.abs(X?Math.cos((+o.rot||0)*Math.PI/180):Math.sin((+o.rot||0)*Math.PI/180))<.3).map(o=>X?+o.x:+o.y),far=v=>Math.min(9,...P.map(p=>Math.abs(p-v)));let off=mid2;for(let d=0;d<=3;d+=.1){const g=[mid2+d,mid2-d].find(v=>far(v)>=.8);if(g!==undefined){off=g;break}}cross_.offset=off+.001}
 const front={axis:'y',reverse:false,face:true,offset:e.y0-.4},mark2=String.fromCharCode(mark.charCodeAt(0)+1),extras=[{s:cross_,mark:mark2,title:L('Corte ','Section ')+mark2+'–'+mark2},{s:front,mark:'',title:L('Fachada del frente','Front elevation')}].map(q=>({...q,span:(v=>v[1]-v[0])(frame(q.s).span(e))}));
 {const J=(await import('/axo/joinery.mjs')).joinery(types.rows,es,v=>fmt(v));if(J)tables.push({...J,W:J.W,H:J.H})}
 const boxes=k=>[...extras.map(q=>({view:q,W:q.span*k+secM[0]+secM[1],H:(zTop+1)*k+secM[2]+20+7})),...tables];
 const spots=(A,iw,ih,sw,sh,pw,ph,cols,rows)=>[[A.l+sw+4,A.t+4,iw-sw-8,sh-8],[A.l+cols*pw+4,A.t+sh+4,iw-cols*pw-8,ih-sh-A.TH-10],[A.l+4,A.t+sh+rows*ph+3,iw-A.TW-10,ih-sh-rows*ph-4]];
 // Cada planilla va al primer lugar libre en el que entra; en un mismo lugar se ponen una al lado de la otra o apiladas.
 const seat=(free,k)=>{const F=free.map(f=>({x:f[0],y:f[1],w:f[2],h:f[3],cx:0,cy:0,col:0})),out=[];for(const t of boxes(k)){let o=null;for(const f of F){const w=t.W+4,h=t.H+3;if(w>f.w||h>f.h)continue;if(f.cy&&f.cy+h<=f.h&&w<=f.w-f.cx+f.col){o={t,x:f.x+f.cx-f.col,y:f.y+f.cy};f.cy+=h+3;f.cx=Math.max(f.cx,f.cx-f.col+w+3);f.col=Math.max(f.col,w+3);break}if(f.cx+w<=f.w){o={t,x:f.x+f.cx,y:f.y};f.cx+=w+3;f.col=w+3;f.cy=h+3;break}}if(o)out.push(o)}return out};
 // Papel y escala: la hoja más chica en la que el corte y todas las plantas entran a una escala usual.
 // Hasta dónde bajan los objetos en la franja del título: nombre, escala, norte y regla van siempre por debajo.
 const things=C.records.filter(o=>C.visible(o)&&!/^(wall|slab|opening)$/.test(o.type)).map(o=>{const a=(+o.rot||0)*Math.PI/180,c=Math.abs(Math.cos(a)),n=Math.abs(Math.sin(a)),X=((+o.w||0)*c+(+o.d||0)*n)/2,Y=((+o.w||0)*n+(+o.d||0)*c)/2;return [o.x-X,o.y-Y,o.x+X,o.y+Y]}),foot=k=>{let y=e.y0;for(const b of things)if(b[0]<e.x0+150/k&&b[2]>e.x0-24/k&&b[3]>e.y0-17/k-3&&b[1]>e.y0-9)y=Math.min(y,b[1]);return Math.max(28,(e.y0-y)*k+2)};
 let best=null;
 for(const sc of SCALES){for(const paper of PAPERS){const A=B.sheetRoom(paper),k=1000/sc,iw=A.w-A.l-A.r,ih=A.h-A.t-A.b,sw=(h1-h0)*k+secM[0]+secM[1],sh=(zTop+1)*k+secM[2]+secM[3],pw=W*k+planM[0]+planM[1],ph=D*k+planM[2]+planM[3]+foot(k);
   for(let cols=floors.length;cols>=1;cols--){const rows=Math.ceil(floors.length/cols),gw=Math.max(sw,cols*pw),gh=sh+rows*ph;const clash=gw>iw-A.TW-4&&gh>ih-A.TH-4;if(gw<=iw&&gh<=ih&&!clash){const cost=PAPERS.indexOf(paper)*1.1+SCALES.indexOf(sc)+(tables.length+extras.length-seat(spots(A,iw,ih,sw,sh,pw,ph,cols,rows),k).length)*2.5;if(!best||cost<best.cost)best={cost,paper,A,sc,k,cols,sw,sh,pw,ph,iw,ih}}}}}
 if(!best){const paper=PAPERS.at(-1),A=B.sheetRoom(paper);best={paper,A,sc:1000,k:1,cols:floors.length,sw:200,sh:90,pw:200,ph:200,iw:A.w-A.l-A.r,ih:A.h-A.t-A.b}}
 const {A,sc,k}=best,mm=v=>v/k,t=mm(2.5),groups=[],num={x:0};
 const line=(on,a,b2,o)=>({t:'line',on,a,b:b2,...o}),txt=(on,p,v,h,o)=>({t:'text',on,p,s:v,h,...o}),dim=(a,b2,p,v)=>({t:'dim',a,b:b2,p,v,on:'dim'});
 const bubble=(m,c,label,on='grid')=>{m.push({t:'circle',on,c,r:mm(4)},txt(on,[c[0],c[1]-mm(1.25)],label,mm(2.5),{al:'c',b:1}))};
 // Ejes: números para los muros verticales de la planta y letras para los horizontales.
 const low=at(C,floors[0].z+1.2),ax=M.axesOf(low.walls),gx=ax.x.slice(0,14),gy=ax.y.slice(0,14);
 /* cortes y fachada: niveles, alturas a filo de losa y de piso a piso */
 const Z=rises(C,H);
 const upright=async(s,mark,name,at)=>{const F=frame(s),[h0,h1]=F.span(e),face=!mark,r0=C.to2D({section:{...s,plain:true},plain:true,quiet:true,gap:14,title:name});if(!r0?.count)return null;
 const zl=Math.min(0,Math.max(-2,r0.range?.minV??0)),m=[],xr=h1+mm(8),xl=h0-mm(9);let lastY=-1e9;
  for(const q of [...H,...(face?[]:Z.edges.map(z=>({z,name:L('Filo inferior de losa','Underside of slab')})))].sort((a,b)=>a.z-b.z)){m.push(line('level',[h0-mm(4),q.z],[xr+mm(3),q.z]),{t:'poly',on:'level',closed:true,solid:1,p:[[xr,q.z],[xr-mm(1.6),q.z+mm(2.6)],[xr+mm(1.6),q.z+mm(2.6)]]});const y=Math.max(q.z,lastY+mm(7.6));lastY=y;m.push(txt('level',[xr+mm(4),y+mm(3.4)],q.name,mm(2.2)),txt('level',[xr+mm(4),y+mm(.4)],lev(q.z),mm(2.5),{b:1}))}
  // Tramo fino (losa): el número va al costado para que no se encime con los vecinos.
  const run=(l,x)=>{for(let i=0;i+1<l.length;i++)m.push(dim([h0,l[i]],[h0,l[i+1]],[x,(l[i]+l[i+1])/2],1))};
  if(Z.inner.length>1){const thin=Z.inner.slice(1).some((v,i)=>(v-Z.inner[i])*k<8);run(Z.inner.filter((v,i,a)=>!i||i===a.length-1||(v-a[i-1])*k>=2.2),xl);if(Z.floors.length>2||thin)run(Z.floors,xl-mm(9));if(Z.floors.length>2)m.push(dim([h0,Z.floors[0]],[h0,Z.floors.at(-1)],[xl-mm(17.5),(Z.floors[0]+Z.floors.at(-1))/2],1))}
  m.push(line('ground',[h0-mm(26),0],[h1+mm(4),0],{solid:1}),{t:'fill',on:'earth',style:'earth',p:[[h0-mm(26),zl],[h1+mm(4),zl],[h1+mm(4),zl-mm(6)],[h0-mm(26),zl-mm(6)]]});
  if(!face)for(const q of floors)for(const r of await crossed(C,s,q.l)){m.push(txt('text',[r.h,q.z+1.35],L(r.name.es,r.name.en).toUpperCase(),mm(2.4),{al:'c'}));const up=C.records.filter(o=>C.visible(o)&&o.type==='slab'&&(+o.z||0)>q.z+1.6&&Math.abs(F.h(o)-r.h)<(s.axis==='x'?+o.d:+o.w)/2&&Math.abs((s.axis==='x'?+o.x:+o.y)-s.offset)<(s.axis==='x'?+o.w:+o.d)/2).map(o=>+o.z).sort((p,u)=>p-u)[0];if(up)m.push(txt('text',[r.h,q.z+1.35-mm(3.6)],'h = '+fmt(up-q.z)+unit(),mm(1.8),{al:'c'}))}
  const G=(s.axis==='x'?gy:gx),axis=s.axis==='x'?i=>String.fromCharCode(65+i):i=>String(i+1),top=zTop+mm(6);G.forEach((p,i)=>{const h=F.h({x:p,y:p});m.push(line('grid',[h,0],[h,top]));bubble(m,[h,top+mm(4)],axis(i))});
  // Antepecho, vano y dintel de las aberturas que corta el plano en los muros de los extremos.
  if(!face){const X=s.axis==='x';for(const q of floors){const cut=[];for(const w of C.records){if(!C.visible(w)||w.type!=='wall'||(+w.z||0)>q.z+.6||(+w.z||0)+(+w.h||0)<q.z+1)continue;const a=(+w.rot||0)*Math.PI/180,c=X?Math.cos(a):Math.sin(a);if(Math.abs(c)<.7)continue;const u=(s.offset-(X?+w.x:+w.y))/c;if(Math.abs(u)>w.w/2)continue;const o=(w.openings||[]).find(o=>Math.abs(u-(+o.offset||0))<o.w/2&&['door','window'].includes(o.kind)),pt=X?{x:s.offset,y:+w.y+Math.sin(a)*u}:{x:+w.x+Math.cos(a)*u,y:s.offset};cut.push({h:F.h(pt),t:+w.d||.2,o,z:+w.z||0})}
    cut.sort((p,r)=>p.h-r.h);const top=[...Z.inner,zTop].filter(v=>v>q.z+1.5).sort((p,r)=>p-r)[0];for(const [w,g] of cut.length>1?[[cut[0],1],[cut.at(-1),-1]]:[]){if(!w.o||!top)continue;const lo=w.z+(+w.o.sill||0),hi=lo+ +w.o.h,x=w.h+g*(w.t/2+mm(5.5)),L_=[q.z,lo,hi,top].filter((v,i,a)=>!i||v-a[i-1]>.04);for(let i=0;i+1<L_.length;i++)m.push(dim([w.h+g*w.t/2,L_[i]],[w.h+g*w.t/2,L_[i+1]],[x,(L_[i]+L_[i+1])/2],1))}}}
  // cómo abre cada puerta y ventana que se ve de frente
  {const Q=await import('/axo/marks.mjs'),n=s.reverse?-1:1,X=s.axis==='x',G2=Q.marks({dir:X?[n,0]:[0,n],from:face?null:s.offset*n,walls:C.records.filter(r=>C.visible(r)&&r.type==='wall').map(r=>({x:+r.x,y:+r.y,r:+r.rot||0,w:+r.w,z:+r.z||0,h:+r.h,op:(r.openings||[]).map(o=>{const q=C.opening?.(o)||{};return {kind:o.kind,offset:+o.offset||0,w:+o.w,h:+o.h,sill:+o.sill||0,operation:q.operation,leaves:q.leaves,hinge:q.hinge}})}))}),H2=p=>[F.h({x:p[0],y:p[1]}),p[2]];
   for(const q of G2){const p=q.p.map(H2);if(q.t==='dash')for(let i=0;i+1<p.length;i++)m.push({t:'line',on:'win',a:p[i],b:p[i+1],dash:1});else if(q.t==='pull')m.push({t:'poly',on:'door',closed:true,solid:1,p:[[p[0][0]-.015,p[0][1]],[p[0][0]+.015,p[0][1]],[p[1][0]+.015,p[1][1]],[p[1][0]-.015,p[1][1]]]});else m.push({t:'circle',on:'door',c:p[0],r:.026},{t:'poly',on:'door',closed:true,solid:1,p:[[p[0][0],p[0][1]-.011],[p[1][0],p[0][1]-.011],[p[1][0],p[0][1]+.011],[p[0][0],p[0][1]+.011]]})}}
  // distancias entre ejes y total, debajo del terreno
  {const hs=G.map(p=>F.h({x:p,y:p})).sort((p,q)=>p-q),y=zl-mm(10);if(hs.length>1){for(let i=0;i+1<hs.length;i++)m.push(dim([hs[i],zl-mm(6)],[hs[i+1],zl-mm(6)],[(hs[i]+hs[i+1])/2,y],0));if(hs.length>2)m.push(dim([hs[0],zl-mm(6)],[hs.at(-1),zl-mm(6)],[(hs[0]+hs.at(-1))/2,y-mm(7)],0))}}
  const K=materials(r0.solids||[],mm,true);m.unshift(...K.m);
  // referencia de materiales, debajo del corte
  if(at.main){let x=h0-mm(4);const y=zl-mm(26),box=(style,sp,label,tone)=>{const p=[[x,y],[x+mm(7),y],[x+mm(7),y+mm(3.6)],[x,y+mm(3.6)]];m.push({t:'poly',on:'table',closed:true,solid:1,p},...(tone?[{t:'fill',on:'poche',style:'solid',tone,p}]:[]),{t:'fill',on:'poche',style,sp:mm(sp),p},txt('table',[x+mm(8.5),y+mm(.9)],label,mm(2)));x+=mm(12+label.length*1.25)};box('ansi31',.9,L('Hormigón armado','Reinforced concrete'),'#d2d5d9');box('ansi31',1.1,L('Mampostería','Masonry'));
   if(K.steel){m.push({t:'line',on:'steel',a:[x,y+mm(1.8)],b:[x+mm(7),y+mm(1.8)],solid:1},txt('table',[x+mm(8.5),y+mm(.9)],L('Acero: armadura esquemática, a definir por cálculo estructural','Steel: schematic reinforcement, to be defined by structural design'),mm(2)))}}
  const w=(h1-h0)*k+secM[0]+secM[1],hh=(zTop+1)*k+secM[2]+(at.main?secM[3]:20);groups.push({origin:r0.origin,marks:m,view:{x:at.x,y:at.y,w,h:hh,cx:h0-mm(secM[0])+mm(w)/2,cy:zTop+mm(secM[2])-mm(hh)/2,title:name,size:4.6}});return r0};
 const r0=await upright(s,mark,L('Corte ','Section ')+mark+'–'+mark,{x:A.l,y:A.t,main:1});if(!r0)return C.text(L('El plano no corta ningún muro ni losa: movelo sobre el edificio','The plane does not cut any wall or slab: move it over the building'));
 /* plantas */
 const s1=s,mark1=mark,placedB=()=>seat(spots(A,best.iw,best.ih,best.sw,best.sh,best.pw,best.ph,best.cols,Math.ceil(floors.length/best.cols)),k).some(q=>q.t.view===extras[0]);
 for(const [i,q] of floors.entries()){
  const p=C.to2D({section:{axis:'z',offset:q.z+1.2,reverse:true,below:true,zmin:q.z-.02,plain:true},plain:true,quiet:true,gap:14,title:q.name});if(!p?.count)continue;const {N,list}=plans[i],m=materials(p.solids||[],mm,false).m;
  const PV=global.BlacklinePlanView,busy=(p.boxes||[]).slice(),rd=M.roomDims(list,mm(6),busy);for(const q of rd)busy.push(q.v?[q.p[0]-mm(4),q.a[1],q.p[0]+mm(.6),q.b[1]]:[q.a[0],q.p[1]-mm(.6),q.b[0],q.p[1]+mm(4)]);
  /* Lugar de la etiqueta: del lado contrario al que abre la puerta; vertical en los muros verticales. */
  const tagAt=(w,o)=>{const a=w.r*Math.PI/180,c=C.opening?.(o)||{},sd=o.kind==='door'?(c.swing==='out'?1:-1):1,u=+o.offset||0,v=sd*(w.t/2+mm(2.3)),vert=Math.abs(Math.sin(a))>.7;return {x:w.x+Math.cos(a)*u-Math.sin(a)*v,y:w.y+Math.sin(a)*u+Math.cos(a)*v,v:vert}};
  for(const w of N.walls)for(const o of w.rec.openings||[]){const q=tagAt(w,o),l=mm(9.5),h=mm(1.8);busy.push(q.v?[q.x-h,q.y-l,q.x+h,q.y+l]:[q.x-l,q.y-h,q.x+l,q.y+h])}
  for(const r of list){const nm=L(r.name.es,r.name.en).toUpperCase(),hh=Math.max(mm(1.4),Math.min(mm(2.4),r.w*.9/(nm.length*.62)));if(r.spans?.[0]&&PV)[r.x,r.y]=PV.place(r.spans[0],nm.length*hh*.8,mm(7.5),busy);m.push(txt('text',[r.x,r.y+mm(.6)],nm,hh,{al:'c',b:1}),txt('text',[r.x,r.y-mm(2.8)],(r.no?r.no+' · ':'')+sqm(r.area),mm(2.2),{al:'c'}))}
  // cotas interiores de los espacios principales, y por afuera cadena por ejes y total
  for(const q of rd)m.push({...dim(q.a,q.b,q.p,q.v),on:'roomdim'});
  const cx=[b.x0,...M.axesOf(N.walls).x.filter(v=>v>b.x0+.4&&v<b.x1-.4),b.x1],cy=[b.y0,...M.axesOf(N.walls).y.filter(v=>v>b.y0+.4&&v<b.y1-.4),b.y1],yb=e.y0-mm(7),xb=e.x0-mm(7);
  if(cx.length>2)for(let j=0;j+1<cx.length;j++)m.push(dim([cx[j],b.y0],[cx[j+1],b.y0],[(cx[j]+cx[j+1])/2,yb],0));m.push(dim([b.x0,b.y0],[b.x1,b.y0],[(b.x0+b.x1)/2,cx.length>2?yb-mm(9):yb],0));
  if(cy.length>2)for(let j=0;j+1<cy.length;j++)m.push(dim([b.x0,cy[j]],[b.x0,cy[j+1]],[xb,(cy[j]+cy[j+1])/2],1));m.push(dim([b.x0,b.y0],[b.x0,b.y1],[cy.length>2?xb-mm(7):xb,(b.y0+b.y1)/2],1));
  gx.forEach((v,j)=>{m.push(line('grid',[v,e.y0-mm(3)],[v,e.y1+mm(5)]));bubble(m,[v,e.y1+mm(9)],String(j+1))});gy.forEach((v,j)=>{m.push(line('grid',[e.x0-mm(3),v],[e.x1+mm(5),v]));bubble(m,[e.x1+mm(9),v],String.fromCharCode(65+j))});
  // rótulo de la proyección: junto al tramo horizontal más largo que vuela por fuera de los muros
  {const tag=L('PROYECCIÓN DE TECHO','ROOF PROJECTION ABOVE'),h=mm(1.6),tw=tag.length*h*.6,O=global.BlacklineOverhead,W=N.walls.map(w=>{const q=O.rect(w.x,w.y,w.w,w.t,w.r),X=q.map(v=>v[0]),Y=q.map(v=>v[1]);return [Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)]}),free=(x,y)=>!W.some(w=>w[0]<x+tw+mm(1)&&w[2]>x-mm(1)&&w[1]<y+h+mm(1)&&w[3]>y-mm(1))&&!gx.some(v=>v>x-mm(.5)&&v<x+tw+mm(.5));let at_=null;
   for(const [u,v] of (p.overhead||[]).filter(([u,v])=>Math.abs(u[1]-v[1])<.02).sort((q1,q2)=>Math.abs(q2[1][0]-q2[0][0])-Math.abs(q1[1][0]-q1[0][0]))){const x0=Math.min(u[0],v[0])+mm(2),x1=Math.max(u[0],v[0])-mm(2)-tw;for(const y of [u[1]-mm(2.4),u[1]+mm(.8)]){for(let x=x0;x<=x1&&!at_;x+=mm(2))if(free(x,y))at_=[x,y];if(at_)break}if(at_)break}
   if(at_)m.push(txt('text',at_,tag,h))}
  // Árboles de los patios y del borde de la casa: sólo los que entran sin pisar muros ni cotas.
  if(PV)for(const o of C.records){if(!C.visible(o)||!/^ent-/.test(o.blockId||'')||!(+o.h>1.6)||/mujer|hombre|pareja|persona|ni[nñ]|perro|people|man|dog/i.test(o.blockId)||(+o.z||0)>q.z+1||(+o.z||0)<q.z-1.2)continue;let R=Math.min(+o.w||2,+o.d||2)/2;for(const w of N.walls){const a=w.r*Math.PI/180,dx=o.x-w.x,dy=o.y-w.y,u=Math.abs(dx*Math.cos(a)+dy*Math.sin(a))-w.w/2,v=Math.abs(-dx*Math.sin(a)+dy*Math.cos(a))-w.t/2;R=Math.min(R,Math.hypot(Math.max(0,u),Math.max(0,v))-.05)}R=Math.min(R,o.x-e.x0+mm(2),e.x1+mm(2)-o.x,o.y-e.y0+mm(2),e.y1+mm(2)-o.y);if(R<.45)continue;for(const t of PV.tree(+o.x,+o.y,R))m.push({t:'poly',on:'tree',p:t.pts,closed:!!t.closed,solid:1})}
  // Escala gráfica y norte (el norte del modelo es +Y).
  {const ft=US()?.3048:1,step=([.5,1,2,4,5,10,20,50].find(v=>v*ft*k>=9)||100)*ft,base=e.y0-mm(foot(best.k)),x=e.x0+mm(84),y=base-mm(9.5),h=mm(1.3);m.push(txt('mark',[e.x0-mm(20),base-mm(7)],q.name.toUpperCase(),mm(5),{b:1}),txt('mark',[e.x0-mm(20),base-mm(13.5)],L('Esc. ','Scale ')+(US()?U().scale(sc):'1:'+sc)+' · Total: '+sqm(list.covered||list.reduce((a,o)=>a+o.area,0)),mm(3.6)));for(let i=0;i<4;i++){const a=x+step*i,p=[[a,y],[a+step,y],[a+step,y+h],[a,y+h]];m.push({t:'poly',on:'table',closed:true,solid:1,p});if(!(i%2))m.push({t:'fill',on:'mark',p})}for(let i=0;i<=4;i++)m.push(txt('table',[x+step*i,y-mm(2.6)],(v=>i===4?v+(US()?' ft':' m'):String(v))(+(step*i/ft).toFixed(2)),mm(1.7),{al:'c'}));const n=[x-mm(9),y+mm(.6)],R=mm(3);m.push({t:'circle',on:'table',c:n,r:R},{t:'fill',on:'mark',p:[[n[0],n[1]+R*1.25],[n[0]-R*.45,n[1]-R*.6],[n[0],n[1]-R*.3]]},{t:'poly',on:'table',closed:true,solid:1,p:[[n[0],n[1]+R*1.25],[n[0]+R*.45,n[1]-R*.6],[n[0],n[1]-R*.3]]},txt('table',[n[0],n[1]+R*1.4],'N',mm(1.9),{al:'c',b:1}))}
  // marca del corte: letra mayúscula grande dentro del círculo, trazo grueso y flecha llena hacia donde mira
  for(const [s,mark] of [[s1,mark1],...(placedB()?[[cross_,mark2]]:[])]){const X=s.axis==='x',dir=s.reverse?-1:1,n=X?[dir,0]:[0,dir],R0=mm(4.8);for(const q0 of X?[e.y0-mm(23.5),e.y1+mm(19)]:[e.x0-mm(24),e.x1+mm(20)]){const c=X?[s.offset,q0]:[q0,s.offset],mid=X?(b.y0+b.y1)/2:(b.x0+b.x1)/2,g=q0<mid?1:-1,q1=X?[s.offset,q0+g*R0]:[q0+g*R0,s.offset],q2=X?[s.offset,q0+g*mm(q0<mid?6.4:9)]:[q0+g*mm(13),s.offset],sd=[-n[1],n[0]],P=(u,v)=>[c[0]+n[0]*u+sd[0]*v,c[1]+n[1]*u+sd[1]*v];
   m.push(line('mark',q1,q2,{solid:1}),{t:'fill',on:'mark',p:[P(R0*2.05,0),...Array.from({length:13},(_,i)=>{const h=(60-i*10)*Math.PI/180;return P(R0*1.03*Math.cos(h),R0*1.03*Math.sin(h))})]},{t:'circle',on:'mark',c,r:R0},txt('mark',[c[0],c[1]-mm(2)],mark,mm(4.4),{al:'c',b:1}))}}
  // etiqueta de cada abertura: código y ancho, a lo largo del muro
  for(const w of N.walls){const a=w.r*Math.PI/180;for(const o of w.rec.openings||[]){if(!['door','window'].includes(o.kind))continue;const T=types.of(asOp(o));if(!T)continue;const q=tagAt(w,o);m.push(txt('tag',[q.x,q.y-(q.v?0:mm(.8))],M.openingTag(T,v=>fmt(v)),mm(2.1),{al:'c',b:1,...(q.v?{rot:90}:{})}))}}
  m.push(txt('text',[b.x0+mm(2),b.y1+mm(1.6)],L('Nivel de piso ','Floor level ')+lev(q.z),mm(2)));
  const col=i%best.cols,row=Math.floor(i/best.cols);groups.push({origin:p.origin,marks:m,view:{x:A.l+col*best.pw,y:A.t+best.sh+row*best.ph,w:best.pw,h:best.ph,cx:e.x0-mm(planM[0])+mm(best.pw)/2,cy:e.y1+mm(planM[2])-mm(best.ph)/2,title:q.name,label:false}})}
 const placed=seat(spots(A,best.iw,best.ih,best.sw,best.sh,best.pw,best.ph,best.cols,Math.ceil(floors.length/best.cols)),k);
 for(const {t:T,x,y} of placed){if(T.view){await upright(T.view.s,T.view.mark,T.view.title,{x,y});continue}
  const m=[],bx=h0,by=-mm(60)-2-mm(400)*groups.length,X=i=>bx+mm(T.w.slice(0,i).reduce((p,q)=>p+q,0)),Y=i=>by-mm(i*5);m.push(txt('table',[bx+mm(1),Y(1)+mm(1.4)],T.title,mm(2.3),{b:1}));
  if(T.prims){const J=(x,y)=>[bx+mm(x),by-mm(y)];m.length=0;m.push(txt('table',J(1,3.4),T.title,mm(2.3),{b:1}),txt('table',J(0,T.H-.6),T.note,mm(1.8)));for(const q of T.prims){if(q.t==='line')m.push({t:'line',on:q.w<.12?'fine':q.w>.22?'joint':'table',a:J(...q.a),b:J(...q.b),...(q.dash?{dash:1}:{solid:1})});else if(q.t==='circle')m.push({t:'circle',on:'table',c:J(...q.c),r:mm(q.r)});else m.push(txt('table',J(...q.p),q.s,mm(q.h),{...(q.al?{al:q.al}:{}),...(q.b?{b:1}:{}),...(q.rot?{rot:q.rot}:{})}))}groups.push({origin:r0.origin,marks:m,view:{x,y,w:T.W+4,h:T.H+3,cx:bx+mm(T.W/2),cy:by-mm(T.H/2),title:'',label:false}});continue}
  T.rows.forEach((c,i)=>c.forEach((v2,j)=>{const head=!i||c.some(q=>q[0]==='#');if(v2)m.push(txt('table',[X(j)+mm(1.4),Y(i+2)+mm(1.5)],String(v2).replace(/^#/,''),mm(2),head?{b:1}:{}))}));for(let i=0;i<=T.rows.length;i++)m.push(line('table',[bx,Y(i+1)],[bx+mm(T.W),Y(i+1)],{solid:1}));for(let j=0;j<=T.w.length;j++)m.push(line('table',[X(j),Y(1)],[X(j),Y(T.rows.length+1)],{solid:1}));
  groups.push({origin:r0.origin,marks:m,view:{x,y,w:T.W+4,h:T.H+3,cx:bx+mm(T.W/2),cy:by-mm(T.H/2),title:'',label:false}})}
 const title=L('Corte ','Section ')+mark+'–'+mark+L(', plantas y fachada',', plans and elevation'),r=B.sheet({key,groups,paper:best.paper,scale:sc,dims:{room:dimsOn('room'),all:dimsOn('all'),grid:dimsOn('grid'),tag:dimsOn('tag')},text:mm(US()?2.6:2.7),units:US()?U().get():'m',title,name:L('Corte ','Section ')+mark+'–'+mark,number:'A-'+(101+Math.max(0,known.length-(known.includes(key)?1:0)))});
 const missing=tables.length+extras.length-placed.length;
 C.text(L('Lámina lista: ','Sheet ready: ')+r.layout+' · '+best.paper+' · '+(US()?U().scale(sc):'1:'+sc)+L('. Está en el dibujo 2D, en la solapa de abajo.','. It is in the 2D drawing, in the tab below.')+(missing?L(' No entraron '+missing+' piezas (corte, fachada o planilla): elegí una hoja más grande.',' '+missing+' items (section, elevation or schedule) did not fit: choose a larger sheet.'):L(' El capataz la revisó.',' Checked by the foreman.')));
 const host=global.BlacklineCAD3DHost;if(host&&!host.closed)host.focus();else if(global.BlacklineCAD3D?.enabled&&!new URLSearchParams(location.search).get('stay'))global.BlacklineCAD3D.close();return r}
/** Juego de láminas con rótulo (2 ene 2027): el modelo del 3D, tal como está, pasa al sistema de láminas de Axo, el mismo de la suite:
    plantas, cortes, vistas, planillas, carpinterías e instalaciones, con formato ISO, IRAM o ANSI, rótulo, letra y escalas de cada país.
    Sin muros en el 3D pero con una planta en el 2D, viaja la planta. El archivo queda un momento en este navegador y Axo lo toma y lo borra. */
const PASO='blackline-paso';
function sheetSet(){const C=global.BlacklineCAD3DCore,V=C.records.filter(C.visible),T=global.BlacklineTransfer||global.opener?.BlacklineTransfer;
 if(!V.some(r=>r.type==='wall')){if(T?.ready?.()){C.text(L('Juego de láminas: se abre Axo con la planta del 2D.','Sheet set: opening Axo with the 2D plan.'));return !!T.axo()}C.text(L('Todavía no hay muros en el modelo: dibujá o levantá la planta primero.','There are no walls in the model yet: draw or raise the plan first.'));return false}
 const id=Date.now().toString(36)+Math.random().toString(36).slice(2,9),w=global.open('/axo/?sheet=handoff&lang='+(EN()?'en':'es')+'#plan='+id,'_blank');
 if(!w){C.text(L('El navegador bloqueó la pestaña nueva. Permitila y probá de nuevo.','The browser blocked the new tab. Allow it and try again.'));return false}
 (async()=>{try{const c=await caches.open(PASO),name=L('modelo 3D','3D model')+'.3djson';await c.put('/axo/paso/'+id,new Response(JSON.stringify({format:'BLACKLINE-CAD3D-1',units:'m',records:V}),{headers:{'Content-Type':'application/json','x-name':encodeURIComponent(name)}}));setTimeout(()=>caches.open(PASO).then(q=>q.delete('/axo/paso/'+id)).catch(()=>{}),6e5);C.text(L('Juego de láminas: Axo arma plantas, cortes, vistas y planillas del modelo, con su rótulo.','Sheet set: Axo is building plans, sections, views and schedules of the model, with title block.'))}catch(e){console.warn('LAMINAS',e);try{w.close()}catch(_){}C.text(L('No se pudo enviar el modelo. Exportalo en .3DJSON y abrilo en Axo.','The model could not be sent. Export it as .3DJSON and open it in Axo.'))}})();
 return true}
/** Los niveles del modelo 3D, medidos, para preguntarle a Mind. */
async function mind(){const C=global.BlacklineCAD3DCore,T=global.BlacklineTransfer||global.opener?.BlacklineTransfer,M=await import('/axo/rooms.mjs'),levels=[];for(const q of heights(C).filter(q=>q.l&&q.l.walls).slice(0,12)){const N=at(C,q.z+1.2),R=M.roomsOf(N.walls,N.things);levels.push({covered:R.covered||0,walls:N.walls.map(w=>({w:w.w,t:w.t,h:+w.rec.h||2.7,op:(w.rec.openings||[]).map(o=>({kind:o.kind,w:+o.w,h:+o.h}))})),rooms:R.map(r=>({name:r.name,area:r.area,spans:r.spans?.slice(0,1)}))})}
 if(!levels.length){C.text(L('Todavía no hay muros para medir en el modelo','There are no walls to measure in the model yet'));return false}return T?.study({name:L('Modelo del CAD 3D','3D CAD model'),levels})}
global.BlacklineCAD3DSheet=Object.freeze({sheet,sheetSet,mind,foreman:bench,get last(){return last},heights:()=>heights(global.BlacklineCAD3DCore),dims,dimsOn,labels:on=>{hidden=on===false;ask=''},get labelsOn(){return !hidden}});
requestAnimationFrame(overlay);
})(typeof window==='undefined'?globalThis:window);
