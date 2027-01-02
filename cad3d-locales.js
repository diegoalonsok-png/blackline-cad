/* CAD2D3D · ambientes y etiquetas en el 3D (2 ene 2027).
   Las mismas órdenes del 2D (LOCAL, SPACEADD, SPACEAUTOGENERATE, ROOMTAG) funcionan en el 3D, más RM, RT, TAGADD y TG:
   - Ambientes: cada recinto cerrado por los muros de cada nivel es un local, con el nombre que le da lo que tiene adentro
     (la misma lectura que usan las láminas de Axo, /axo/rooms.mjs), su superficie y su contorno. Un clic en el rótulo lo renombra.
   - Los locales viajan al IFC (IfcSpace por nivel), al cómputo y al archivo .3DJSON.
   - Etiquetas: código de cada abertura (P1, V2…), agrupadas por tipo igual que en la planilla de carpinterías de Axo.
   Rótulos chicos, sobre el piso de cada ambiente: nunca se dibujan sobre puertas ni ventanas. */
(function(global){
'use strict';
const EN=()=>{try{return global.BlacklineUILanguage?.getLanguage?.()!=='es'}catch(e){return true}},L=(es,en)=>EN()?en:es;
const U=()=>global.BlacklineUnits,US=()=>!!U()?.us,sqm=v=>US()?U().area(v,undefined,!EN()):v.toFixed(2).replace('.',EN()?'.':',')+' m²';

/* ---- lógica pura (se prueba en Node) ---- */
/** Contorno de la unión de rectángulos que no se pisan [{x0,x1,y0,y1}]: el anillo exterior, antihorario y sin vértices colineales. */
function outline(rects){
 const R=(rects||[]).filter(r=>r.x1-r.x0>1e-6&&r.y1-r.y0>1e-6);if(!R.length)return [];
 const round=v=>Math.round(v*1e6)/1e6,X=[...new Set(R.flatMap(r=>[round(r.x0),round(r.x1)]))].sort((a,b)=>a-b),Y=[...new Set(R.flatMap(r=>[round(r.y0),round(r.y1)]))].sort((a,b)=>a-b);
 const nx=X.length-1,ny=Y.length-1;if(nx<1||ny<1||nx*ny>4e6)return [];
 const ix=new Map(X.map((v,i)=>[v,i])),iy=new Map(Y.map((v,i)=>[v,i])),G=new Uint8Array(nx*ny);
 for(const r of R){const a=ix.get(round(r.x0)),b=ix.get(round(r.x1)),c=iy.get(round(r.y0)),d=iy.get(round(r.y1));for(let j=c;j<d;j++)G.fill(1,j*nx+a,j*nx+b)}
 const on=(i,j)=>i>=0&&j>=0&&i<nx&&j<ny&&G[j*nx+i]===1,next=new Map(),key=(i,j)=>j*(nx+1)+i,edge=(a,b)=>{const k=key(...a);if(!next.has(k))next.set(k,[]);next.get(k).push(b)};
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!on(i,j))continue;
  if(!on(i,j-1))edge([i,j],[i+1,j]);if(!on(i+1,j))edge([i+1,j],[i+1,j+1]);if(!on(i,j+1))edge([i+1,j+1],[i,j+1]);if(!on(i-1,j))edge([i,j+1],[i,j])}
 const loops=[];for(const [k0,list] of next)while(list.length){const start=[k0%(nx+1),Math.floor(k0/(nx+1))],loop=[start];let p=list.shift(),guard=0;
  while(guard++<1e6&&!(p[0]===start[0]&&p[1]===start[1])){loop.push(p);const n=next.get(key(...p));if(!n||!n.length)break;p=n.shift()}loops.push(loop)}
 const pts=l=>l.map(([i,j])=>[X[i],Y[j]]),area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1]}return a/2};
 let best=null,ba=0;for(const l of loops){const p=pts(l),a=area(p);if(a>ba){ba=a;best=p}}if(!best)return [];
 const out=[];for(let i=0;i<best.length;i++){const a=best[(i-1+best.length)%best.length],b=best[i],c=best[(i+1)%best.length];if(Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>1e-9)out.push(b)}
 return out}
/** Muros que cruzan una altura y equipamiento de ese nivel, en el formato de rooms.mjs. */
function at(records,visible,z){const V=records.filter(visible);return {
 walls:V.filter(r=>r.type==='wall'&&(+r.z||0)<=z&&(+r.z||0)+(+r.h||0)>=z&&+r.w>0&&+r.d>0).map(r=>({id:r.id,x:+r.x,y:+r.y,r:+r.rot||0,w:+r.w,t:+r.d,rec:r})),
 things:V.filter(r=>!/^(wall|slab)$/.test(r.type)&&!/^ent-/.test(r.blockId||'')&&(+r.z||0)>z-1.6&&(+r.z||0)<z+1.4).map(r=>({x:+r.x,y:+r.y,n:[r.name,r.type==='stair'?'stair':'',r.libraryId].join(' ')}))}}
/** Locales de un nivel: nombre, número, superficie, contorno y punto del rótulo. names: nombres puestos a mano [{z,x,y,name}]. Número de local por nivel: 101, 102… en el primero, 201… en el segundo. */
function levelSpaces(M,records,visible,lv,names,es,index=0){
 const z=lv.z,q=at(records,visible,z+1.2);if(q.walls.length<3)return [];
 const list=M.roomsOf(q.walls,q.things,{finishRects:true}),level=q.walls.find(w=>w.rec.bimLevel)?.rec.bimLevel||null,top=Math.min(...q.walls.map(w=>(+w.rec.z||0)+(+w.rec.h||0)));
 const h=Math.max(2.2,Math.min(6,(Number.isFinite(top)?top:z+2.7)-z)),out=[];let n=(index+1)*100;
 for(const r of list){const outer=outline(list.finishRects?.(r.id)||[]);if(outer.length<3)continue;
  const own=(names||[]).find(s=>Math.abs(s.z-z)<.3&&list.at(s.x,s.y)===r);
  out.push({id:'sp-'+z.toFixed(2)+'-'+r.id,kind:r.kinds?.[0]||'space',name:own?own.name:(es?r.name.es:r.name.en),auto:!own,number:String(++n),area:r.area,outer,x:r.x,y:r.y,z,h,level,levelName:lv.name})}
 return out}
/** Código de cada abertura de los muros visibles, agrupadas por tipo (P1, V2…), con el punto 3D donde va la etiqueta. */
function openingTags(M,records,visible,cfg,es){
 const items=[];for(const w of records.filter(r=>visible(r)&&r.type==='wall')){const a=(+w.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  for(const o of w.openings||[]){if(!(o.kind==='door'||o.kind==='window')||!(+o.w>0&&+o.h>0))continue;const k=cfg?.(o)||{};
   items.push({o:{kind:o.kind,w:+o.w,h:+o.h,sill:+o.sill||0,op:k.operation,leaves:k.leaves||1},p:[+w.x+(+o.offset||0)*c,+w.y+(+o.offset||0)*s,(+w.z||0)+(+o.sill||0)+(+o.h)+.18]})}}
 if(!items.length)return [];const T=M.openingTypes(items.map(i=>i.o),es);return items.map(i=>({tag:T.of(i.o)?.id||'?',p:i.p}))}
const Logic={outline,at,levelSpaces,openingTags};
if(typeof module==='object'&&module.exports){module.exports=Logic;return}

/* ---- en la página ---- */
let M=null;const rooms=()=>M||(M=import('/axo/rooms.mjs?v=2'));
const state={on:false,tags:false,spaces:[],names:[],tagList:[],key:'',busy:false,ask:'',ver:0};
const NS='http://www.w3.org/2000/svg',node=(t,a,x)=>{const n=document.createElementNS(NS,t);for(const k in a)n.setAttribute(k,a[k]);if(x!==undefined)n.textContent=x;return n};
const core=()=>global.BlacklineCAD3DCore;
/* Lo que cambia los locales: muros, equipamiento y aberturas. */
function modelKey(C){const V=C.records.filter(C.visible);let k=V.length+'|'+EN();for(const r of V){if(r.type==='wall')k+=';w'+[r.x,r.y,r.z,r.rot,r.w,r.d,r.h].map(v=>(+v||0).toFixed(3)).join(',')+':'+(r.openings||[]).map(o=>[o.kind,o.offset,o.w,o.h,o.sill].join(',')).join('/');else k+=';'+r.type+(+r.x||0).toFixed(2)+','+(+r.y||0).toFixed(2)+','+(+r.z||0).toFixed(2)}return k}
async function compute(C){state.busy=true;try{const Mod=await rooms(),H=(global.BlacklineCAD3DSheet?.heights?.()||[]).filter(q=>q.l&&q.l.walls>2),es=!EN(),all=[];
  H.forEach((lv,i)=>all.push(...levelSpaces(Mod,C.records,C.visible,lv,state.names,es,i)));
  state.spaces=all;state.tagList=state.tags?openingTags(Mod,C.records,C.visible,C.opening,es):[];state.ver++;state.ask=''}
 catch(e){console.warn('LOCALES',e)}finally{state.busy=false}}
let svg=null,check=0;
function overlay(){
 requestAnimationFrame(overlay);const C=core(),view=C?.root?.querySelector('.view');if(!view)return;
 const show=(state.on||state.tags)&&!C.root.hidden&&(C.modelRoot||C.fallback)&&C.mode!=='walk';
 if(!show){if(svg)svg.style.display='none';return}
 if(!svg){svg=node('svg',{class:'cad3dRooms','aria-hidden':'true'});svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;font:600 11px/1 Inter,Arial,sans-serif';view.append(svg)
  svg.addEventListener('click',e=>{const t=e.target.closest?.('[data-space]');if(!t)return;e.stopPropagation();rename(t.getAttribute('data-space'))})}
 svg.style.display='';
 if(!state.busy&&performance.now()-check>700){check=performance.now();const k=modelKey(C);if(k!==state.key){state.key=k;compute(C)}}
 const T=C.T,cam=C.camera,W=view.clientWidth,H=view.clientHeight,s=C.section,cut=s?.enabled&&s.axis==='z'?s.offset:null,v=T&&cam?new T.Vector3():null;
 /* Con placa gráfica, la cámara; en el visor compatible, su propia proyección. */const P=C.screen?(x,y,z)=>C.screen(x,y,z):(x,y,z)=>{if(!v)return null;v.set(x,y,z).project(cam);return v.z>1||v.z<-1?null:[(v.x+1)/2*W,(1-v.y)/2*H]};
 const sig=state.ver+'|'+[P(0,0,0),P(1,2,3)].map(q=>q?q.map(n=>n.toFixed(2)).join(','):'-').join(';')+W+'x'+H+'|'+cut+'|'+state.on+state.tags;if(sig===state.ask)return;state.ask=sig;const out=[];
 const label=(p,t,o={})=>{const n=node('text',{x:p[0].toFixed(1),y:p[1].toFixed(1),fill:o.c||'#0f2740',stroke:'#ffffffe6','stroke-width':3,'paint-order':'stroke','stroke-linejoin':'round','text-anchor':'middle',...(o.s?{'font-size':o.s}:{}),...(o.w?{'font-weight':o.w}:{})},t);if(o.id){n.setAttribute('data-space',o.id);n.style.cssText='pointer-events:auto;cursor:pointer'}out.push(n)};
 const seen=sp=>cut===null||sp.z<=cut+.05&&sp.z+sp.h>=cut-.05;
 if(state.on)for(const sp of state.spaces){if(!seen(sp))continue;const z=sp.z+.02,ring=sp.outer.map(q=>P(q[0],q[1],z));
  if(ring.every(Boolean))out.push(node('path',{d:'M'+ring.map(q=>q[0].toFixed(1)+' '+q[1].toFixed(1)).join('L')+'Z',fill:'#4a9fd814',stroke:'#3d8fcf',"stroke-width":1,'stroke-dasharray':'6 3'}));
  const c=P(sp.x,sp.y,z);if(!c)continue;label([c[0],c[1]-2],sp.name.toUpperCase(),{id:sp.id,w:700});label([c[0],c[1]+11],sqm(sp.area),{s:10,w:500,c:'#24455f'})}
 if(state.tags)for(const t of state.tagList){if(cut!==null&&(t.p[2]<cut-3.4||t.p[2]>cut+2.9))continue;const c=P(...t.p);if(c){out.push(node('rect',{x:(c[0]-13).toFixed(1),y:(c[1]-8).toFixed(1),width:26,height:13,rx:6.5,fill:'#ffffff',stroke:'#7a4f12','stroke-width':1}));label([c[0],c[1]+2.5],t.tag,{s:9.5,c:'#5b3a0c',w:700})}}
 svg.replaceChildren(...out)}
function rename(id){const sp=state.spaces.find(s=>s.id===id);if(!sp)return;const n=global.prompt(L('Nombre del local','Room name')+' ('+sqm(sp.area)+')',sp.name);if(n===null)return;const name=n.trim().slice(0,40);
 state.names=state.names.filter(s=>!(Math.abs(s.z-sp.z)<.3&&Math.hypot(s.x-sp.x,s.y-sp.y)<.01));if(name)state.names.push({z:sp.z,x:sp.x,y:sp.y,name});sp.name=name||sp.name;sp.auto=!name;state.ver++;state.ask='';state.key=''}
async function place(C,on){state.on=on;if(on){await compute(C);state.key=modelKey(C);const n=state.spaces.length,m2=state.spaces.reduce((t,s)=>t+s.area,0);
  C.text(n?L('LOCAL · ','ROOM · ')+n+(n===1?L(' ambiente, ',' room, '):L(' ambientes, ',' rooms, '))+sqm(m2)+L(' útiles. Clic en un nombre para cambiarlo. Van al IFC y al cómputo.',' usable. Click a name to rename it. They go to the IFC and the take-off.'):L('LOCAL · no hay recintos cerrados: cerrá los muros de cada nivel','ROOM · no closed rooms: close the walls of each level'))}
 else C.text(L('LOCAL · rótulos ocultos','ROOM · labels hidden'))}
function command(raw){const m=String(raw||'').trim().match(/^(\S+)(?:\s+(\S+))?/);if(!m)return false;const c=m[1].toUpperCase(),o=(m[2]||'').toUpperCase(),C=core();if(!C)return false;
 const off=/^(OFF|NO|OCULTAR|HIDE)$/.test(o),force=/^(ON|SI|SÍ|MOSTRAR|SHOW)$/.test(o);
 if(/^(LOCAL|LOCALES|ROOM|RM|SPACEADD|SPACEAUTOGENERATE|SPACEAUTO|SPACE|AMBIENTES)$/.test(c)){place(C,!off);return true}
 if(/^(ROOMTAG|RT|ETIQUETALOCAL|SPACETAG)$/.test(c)){place(C,off?false:force?true:!state.on);return true}
 if(/^(TAGADD|TG|TAG|ETIQUETA|ETIQUETAS|DOORTAG|WINDOWTAG)$/.test(c)){state.tags=off?false:force?true:!state.tags;state.key='';state.ask='';if(state.tags)compute(C).then(()=>C.text(L('Etiquetas · ','Tags · ')+state.tagList.length+L(' aberturas con su código (P = puerta, V = ventana), como en la planilla de carpinterías',' openings with their code (D = door, W = window), as in the door and window schedule')));else C.text(L('Etiquetas ocultas','Tags hidden'));return true}
 return false}
/** Locales para el IFC y el cómputo: sólo si se pusieron con LOCAL o SPACEADD. */
function spaces(){return state.on?state.spaces.map(s=>({kind:s.kind,name:s.name,number:s.number,outer:s.outer.map(q=>q.slice()),z:s.z,h:s.h,level:s.level})):[]}
function saved(){return state.on||state.names.length||state.tags?{on:state.on,tags:state.tags,names:state.names}:null}
function load(d){state.on=!!d?.on;state.tags=!!d?.tags;state.names=Array.isArray(d?.names)?d.names.filter(s=>Number.isFinite(s?.z)&&Number.isFinite(s?.x)&&Number.isFinite(s?.y)&&typeof s.name==='string').slice(0,500).map(s=>({z:s.z,x:s.x,y:s.y,name:s.name.slice(0,40)})):[];state.spaces=[];state.tagList=[];state.key='';state.ask=''}
global.BlacklineCAD3DRooms=Object.freeze({command,spaces,saved,load,get list(){return state.spaces}});
let tries=0;(function hook(){const c=core();if(!c){if(tries++<600)setTimeout(hook,100);return}const cmd=c.hooks.command;c.hooks.command=raw=>command(raw)||!!cmd?.(raw)})();
requestAnimationFrame(overlay);
})(typeof window==='undefined'?globalThis:window);
