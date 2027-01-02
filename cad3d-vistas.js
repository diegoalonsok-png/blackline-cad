/* CAD2D3D · Vistas de proyecto en CAD3D BIM (23 dic 2026).
   Modelo · Planta cortada · Niveles separados · Rayos X · Corte vivo · Recorrido. Sólo cambian cómo se ve: el modelo,
   sus medidas y el historial no se tocan. Las caras cortadas se rellenan como en un corte de arquitectura. */
(function(global){
'use strict';
const EYE=1.65,STEP=.62,BODY=.28;

/* ---- cálculo puro, con pruebas propias ---- */
/* Agrupa los elementos por nivel: primero el nivel BIM declarado; si no hay, la cota de apoyo de los muros. */
function levelsOf(records){
 const top=r=>(+r.z||0)+(+r.h||0),named=new Map();
 for(const r of records)if(r.bimLevel&&Number.isFinite(+r.bimLevel.elevation)){const k=+(+r.bimLevel.elevation).toFixed(2);if(!named.has(k))named.set(k,String(r.bimLevel.name||''));}
 const walls=records.filter(r=>r.type==='wall'),base=(walls.length?walls:records).filter(r=>r.type!=='slab'||!walls.length).map(r=>+(+r.z||0).toFixed(2)).sort((a,b)=>a-b);
 const elev=[...named.keys()];
 for(const z of base)if(!elev.some(e=>Math.abs(e-z)<1.5))elev.push(z);
 elev.sort((a,b)=>a-b);
 // Una losa por encima del último muro es la cubierta: forma su propio nivel.
 const last=walls.length?Math.max(...walls.map(top)):Infinity;
 if(records.some(r=>r.type==='slab'&&!r.bimLevel&&top(r)>last-.05)){const z=Math.min(...records.filter(r=>r.type==='slab'&&!r.bimLevel&&top(r)>last-.05).map(r=>+r.z||0));if(!elev.some(e=>Math.abs(e-z)<.6))elev.push(+z.toFixed(2));}
 elev.sort((a,b)=>a-b);if(!elev.length)elev.push(0);
 const list=elev.map(e=>({elevation:e,name:named.get(e)||'',ids:[],walls:0}));
 for(const r of records){
  let i;
  if(r.bimLevel&&Number.isFinite(+r.bimLevel.elevation))i=list.findIndex(l=>l.elevation===+(+r.bimLevel.elevation).toFixed(2));
  else{const z=r.type==='slab'?top(r):+r.z||0;i=0;for(let n=0;n<list.length;n++)if(list[n].elevation<=z+.35)i=n;}
  list[i].ids.push(r.id);if(r.type==='wall')list[i].walls++;
 }
 const out=list.filter(l=>l.ids.length);let n=0;
 out.forEach(l=>{l.roof=!l.walls&&out.indexOf(l)===out.length-1&&out.length>1;l.order=l.roof?-1:n++;});
 return out;
}
/* Punto de partida del recorrido: tres metros afuera de la puerta de entrada, mirando hacia ella. */
function entrance(records,centre){
 let best=null;
 for(const w of records)if(w.type==='wall')for(const o of w.openings||[])if(o.kind==='door'){
  const a=(+w.rot||0)*Math.PI/180,x=(+w.x||0)+Math.cos(a)*(+o.offset||0),y=(+w.y||0)+Math.sin(a)*(+o.offset||0);
  let nx=-Math.sin(a),ny=Math.cos(a);if(nx*(x-centre.x)+ny*(y-centre.y)<0){nx=-nx;ny=-ny;}
  const out=nx*(x-centre.x)+ny*(y-centre.y),z=+w.z||0,score=out-z*10;
  if(!best||score>best.score)best={score,x:x+nx*3,y:y+ny*3,az:Math.atan2(ny,nx),z};
 }
 return best;
}
/** Lugar para un corte vertical: por la mitad del ambiente más grande que quede cerca del centro, nunca pegado a un muro. spans: caras [desde,hasta] de los muros paralelos al corte. */
function middleOf(spans,mid){const M=[];for(const q of spans.slice().sort((a,b)=>a[0]-b[0])){const z=M.at(-1);if(z&&q[0]<=z[1]+.05)z[1]=Math.max(z[1],q[1]);else M.push(q.slice())}let best=mid,score=-1/0;for(let i=0;i+1<M.length;i++){const w=M[i+1][0]-M[i][1],c=(M[i+1][0]+M[i][1])/2,s=Math.min(w,5)-Math.abs(c-mid)*.45;if(w>.9&&s>score){score=s;best=c}}return best}
function clearOf(records,axis,mid){return middleOf(records.filter(r=>r.type==='wall'&&(+r.w||0)>.9&&Math.abs(axis==='x'?Math.cos((+r.rot||0)*Math.PI/180):Math.sin((+r.rot||0)*Math.PI/180))<.3).map(r=>[+r[axis]-(+r.d||0)/2,+r[axis]+(+r.d||0)/2]),mid)}
const Logic={levelsOf,entrance,clearOf};
if(typeof module==='object'&&module.exports){module.exports=Logic;return;}
global.BlacklineCAD3DViews=Logic;

const EN=()=>{try{return global.BlacklineUILanguage?.getLanguage?.()!=='es'}catch(e){return true}},L=(es,en)=>EN()?en:es;
const ICON={
 model:'<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
 plan:'<path d="M4 4h16v16H4zM4 12h7M11 9v6M15 4v5M15 20v-7h5"/>',
 levels:'<path d="m12 3 8 3-8 3-8-3zM4 12l8 3 8-3M4 18l8 3 8-3"/>',
 xray:'<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M8 9h8v7H8z" stroke-dasharray="2 2"/>',
 cut:'<path d="M12 2v20" stroke-dasharray="3 2"/><path d="M12 7 5 10v8l7-2"/><path d="m15 9 4 1.6V18l-4-1" opacity=".5"/>',
 walk:'<circle cx="13" cy="4.5" r="1.8"/><path d="m10 21 2-6-2.5-3 1-5L14 9l3 1M12 15l3 2 1 4M9 8 6.500 11"/>',
 plan3d:'<path d="M4 20V9l5-3v11zM9 6l11 3v11L9 17M14.5 5V1.500M12.500 3.500l2-2 2 2"/>',
 homes:'<path d="M3 11 12 4l9 7M5.500 9.500V20h13V9.500"/><path d="M10 20v-6h4v6"/>',
 foreman:'<path d="M2.500 18.500h19M4.500 18.500v-2.700a7.500 7.500 0 0 1 15 0v2.700M10 12V6.200c0-.7.500-1.200 1.200-1.200h1.600c.7 0 1.200.500 1.200 1.200V12"/>',
 site:'<path d="M12 21s6-5.500 6-10a6 6 0 1 0-12 0c0 4.500 6 10 6 10z"/><path d="M9.500 12v-2.200L12 8l2.500 1.800V12z"/>'};
const MODES=[['model','Modelo','Model'],['plan','Planta','Plan'],['levels','Niveles','Levels'],['xray','Rayos X','X-ray'],['cut','Corte','Section'],['walk','Recorrer','Walk']];
const PAPER_LIST=[['',''],...['A4','A3','A2','A1','A0'].map(v=>[v,'DIN/ISO '+v]),['LETTER','ANSI A'],...['B','C','D','E'].map(v=>['ANSI'+v,'ANSI '+v]),...['A','B','C','D'].map(v=>['ARCH'+v,'ARCH '+v]),['ARCHE1','ARCH E1'],['ARCH E','ARCH E']];
const S={paper:'',mode:'model',level:-1,gap:3,height:1.2,axis:'y',off:null,flip:false,shift:0,saved:null,keys:new Set(),frame:0,go:null,lang:null,fallen:0};
let C=null,bar=null,panel=null,labels=null,pad=null,caps=[],skins=[],guides=null,capMat=null;

const css=`#cad3dLab .v3d{position:absolute;top:12px;right:12px;z-index:6;display:flex;flex-direction:column;align-items:flex-end;gap:8px;max-width:calc(100% - 24px);font:500 11.5px/1.2 Inter,Arial,sans-serif;pointer-events:none}
#cad3dLab .v3d>*{pointer-events:auto}
#cad3dLab .v3dBar{display:flex;gap:2px;padding:4px;border-radius:12px;background:#0f161cf0;border:1px solid #45596880;box-shadow:0 8px 24px #0006;overflow-x:auto;max-width:100%;scrollbar-width:none}
#cad3dLab .v3dBar button{all:unset;box-sizing:border-box;cursor:pointer;display:grid;justify-items:center;gap:4px;min-width:52px;padding:6px 7px 5px;border-radius:8px;color:#c4d0d8;font-size:10.5px;white-space:nowrap}
#cad3dLab .v3dBar svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round}
#cad3dLab .v3dBar button:hover{background:#22303a;color:#fff}#cad3dLab .v3dBar button[aria-pressed=true]{background:#dbe9f0;color:#0d1a22}
#cad3dLab .v3d button:focus-visible,#cad3dLab .v3d input:focus-visible,#cad3dLab .v3d select:focus-visible{outline:2px solid #8fd3ea;outline-offset:1px}
#cad3dLab .v3dPanel{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px 12px;padding:8px 12px;border-radius:12px;background:#0f161cf0;border:1px solid #45596880;color:#dde6eb;max-width:min(560px,100%)}
#cad3dLab .v3dPanel[hidden]{display:none}#cad3dLab .v3dPanel label{display:flex;align-items:center;gap:8px;margin:0;color:#dde6eb;font-size:11.5px}
#cad3dLab .v3dPanel input[type=range]{width:150px;accent-color:#8fd3ea;margin:0}#cad3dLab .v3dPanel output{min-width:52px;text-align:right;font-variant-numeric:tabular-nums}
#cad3dLab .v3dPanel select,#cad3dLab .v3dPanel button{all:unset;box-sizing:border-box;cursor:pointer;padding:6px 9px;border-radius:7px;background:#22303a;color:#eef4f7;font-size:11.5px}
#cad3dLab .v3dPanel select option{color:#111;background:#fff}#cad3dLab .v3dPanel button:hover{background:#30434f}#cad3dLab .v3dPanel button[aria-pressed=true]{background:#dbe9f0;color:#0d1a22}
#cad3dLab .v3dPanel button.v3dMain{background:#f0b44c;color:#1a1206}#cad3dLab .v3dPanel button.v3dMain:hover{background:#ffc766}#cad3dLab .v3dSeg{display:flex;gap:2px;padding:2px;border-radius:9px;background:#080d11}#cad3dLab .v3dSeg button{background:none;padding:5px 9px}
#cad3dLab .v3dTags{position:absolute;inset:0;z-index:2;pointer-events:none;overflow:hidden}
#cad3dLab .v3dTags span{position:absolute;left:0;top:0;padding:4px 8px;border-radius:6px;background:#0f161ce0;color:#eef4f7;font:500 11px/1.2 Inter,Arial,sans-serif;white-space:nowrap}#cad3dLab .v3dTags i{font-style:normal;opacity:.7;margin-left:6px;font-variant-numeric:tabular-nums}
#cad3dLab .v3dPad{position:absolute;right:16px;bottom:16px;z-index:6;display:grid;grid-template-columns:repeat(3,42px);gap:5px}
#cad3dLab .v3dPad[hidden]{display:none}#cad3dLab .v3dPad button{all:unset;box-sizing:border-box;height:42px;display:grid;place-items:center;cursor:pointer;border-radius:10px;background:#0f161ce8;border:1px solid #45596880;color:#eef4f7;touch-action:none;user-select:none}
#cad3dLab .v3dPad button:active{background:#dbe9f0;color:#0d1a22}#cad3dLab .v3dPad svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.800;stroke-linecap:round;stroke-linejoin:round}
#cad3dLab .v3dPad [data-k=w]{grid-column:2}#cad3dLab .v3dPad [data-k=a]{grid-column:1}
#cad3dLab.v3dOther .cad3dGripLayer,#cad3dLab.v3dWalk .cad3dUcsAxes{display:none!important}
#cad3dLab .v3d.v3dLow .v3dBar svg{display:none}#cad3dLab .v3d.v3dLow .v3dBar button{min-width:0;padding:7px 9px;font-size:11.5px}#cad3dLab .v3d.v3dLow{gap:5px}#cad3dLab .v3d.v3dLow .v3dPanel{padding:5px 9px}
@media(max-width:760px){#cad3dLab .v3d{top:auto;bottom:52px;right:8px;left:8px;align-items:stretch;max-width:none}#cad3dLab .v3dBar button{min-width:46px;flex:1}#cad3dLab .v3dPad{bottom:176px}}`;

const $=q=>C.root.querySelector(q),num=(v,d=2)=>v.toFixed(d).replace('.',EN()?'.':',')+' m';
const COMMON={'planta baja':'Ground floor','planta alta':'Upper floor','cubierta':'Roof','azotea':'Roof terrace','subsuelo':'Basement','entrepiso':'Mezzanine'};
const levelName=l=>(EN()&&COMMON[l.name.trim().toLowerCase()])||l.name||(l.roof?L('Cubierta','Roof'):l.order===0?L('Planta baja','Ground floor'):L('Nivel ','Level ')+l.order);
/* Caja del edificio por sus muros: el jardín no debe alejar etiquetas ni encuadre. */
function body(){const b=C.bounds(true),w=C.records.filter(r=>r.type==='wall'&&C.visible(r));if(w.length<3)return b;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const r of w){const a=(+r.rot||0)*Math.PI/180,u=Math.abs(Math.cos(a))*r.w/2+Math.abs(Math.sin(a))*r.d/2,v=Math.abs(Math.sin(a))*r.w/2+Math.abs(Math.cos(a))*r.d/2;x0=Math.min(x0,r.x-u);x1=Math.max(x1,r.x+u);y0=Math.min(y0,r.y-v);y1=Math.max(y1,r.y+v)}return{...b,x:(x0+x1)/2,y:(y0+y1)/2,width:x1-x0,depth:y1-y0}}
const clear=(mid,len)=>clearOf(C.records.filter(C.visible),S.axis,mid);
const levels=()=>levelsOf(C.records.filter(C.visible));
function solid(o){// relleno del corte: sólo cuerpos opacos; el vidrio y los árboles recortados no se rellenan
 if(!o.isMesh||o.userData.v3dCap||o.userData.cadProfileFace||o.userData.cadCutout||o.userData.cadWallTexture)return false;
 const m=Array.isArray(o.material)?o.material[0]:o.material,k=m?.userData||{};
 return !!m&&(o.userData.cadOriginalMaterial?!o.userData.cadOriginalMaterial.transparent:!m.transparent)&&!k.glass&&o.visible;
}
function clearCaps(){for(const c of caps)c.parent?.remove(c);caps=[];for(const m of skins)m.side=C.T.DoubleSide;skins=[];if(guides){C.scene?.remove(guides);guides.geometry.dispose();guides.material.dispose();guides=null;}}
function addCaps(){
 const T=C.T;if(!C.modelRoot||!T)return;
 capMat=capMat||new T.MeshBasicMaterial({color:0x24272a,side:T.BackSide,toneMapped:false,fog:false,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-1});
 // Las texturas de muros y losas van pegadas por fuera: vistas desde adentro taparían el relleno.
 const list=[];C.modelRoot.traverse(o=>{if(solid(o))list.push(o);else if(o.isMesh&&o.userData.cadWallTexture&&o.material.side===T.DoubleSide){o.material.side=T.FrontSide;skins.push(o.material)}});
 for(const o of list){const c=new T.Mesh(o.geometry,capMat);c.userData={v3dCap:true};c.raycast=()=>{};c.renderOrder=(o.renderOrder||0)+5;c.castShadow=c.receiveShadow=false;o.add(c);caps.push(c);}
}
/* Tapa maciza: polígonos reales sobre el plano de corte. Los muros y las losas se ven llenos, en gris oscuro, sin huecos. */
let lid=null,lidAsk=0;
function dropLid(){if(!lid)return;lid.parent?.remove(lid);lid.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});lid=null}
function drawLid(){
 lidAsk=0;dropLid();const s=C?.section,T=C?.T;if(!s?.enabled||!T||!C.modelRoot||!C.cutCaps||S.mode==='levels')return;let K;try{K=C.cutCaps()}catch(e){console.warn('CAP',e);return}
 const at=(q,lift)=>[0,1,2].map(i=>K.right[i]*q[0]+K.up[i]*q[1]+K.normal[i]*(K.at-lift)),sets=[[],[]],edge=[];
 for(const l of K.loops){const V=q=>new T.Vector2(q[0],q[1]),shape=l.pts.map(V),holes=l.holes.map(h=>h.map(V));if(T.ShapeUtils.isClockWise(shape))shape.reverse();for(const h of holes)if(!T.ShapeUtils.isClockWise(h))h.reverse();
  let F;try{F=T.ShapeUtils.triangulateShape(shape,holes)}catch(e){continue}const all=shape.concat(...holes),out=sets[l.solid?0:1],lift=l.solid?.004:.002;for(const f of F)for(const i of f)out.push(...at([all[i].x,all[i].y],lift));
  for(const ring of [shape,...holes])ring.forEach((q,i)=>{const n=ring[(i+1)%ring.length];edge.push(...at([q.x,q.y],.005),...at([n.x,n.y],.005))})}
 lid=new T.Group();lid.userData.v3dLid=true;sets.forEach((v,i)=>{if(!v.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));const m=new T.Mesh(g,new T.MeshBasicMaterial({color:i?0x565b60:0x24272a,side:T.DoubleSide,toneMapped:false,fog:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4}));m.raycast=()=>{};m.renderOrder=20;lid.add(m)});
 if(edge.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(edge,3));const e=new T.LineSegments(g,new T.LineBasicMaterial({color:0x08090a,toneMapped:false}));e.raycast=()=>{};e.renderOrder=21;lid.add(e)}
 C.scene.add(lid)}
const askLid=()=>{if(!lidAsk)lidAsk=requestAnimationFrame(drawLid)};
/** Relleno para cualquier corte activo: se arma una vez y se rehace si el modelo cambió. */
function capsFor(on){if(!C?.modelRoot)return;if(on)askLid();else dropLid();if(!on){if(S.mode==='model'&&caps.length)clearCaps();return}
 let n=0,own=0;C.modelRoot.traverse(o=>{if(o.userData.v3dCap)own++;else if(solid(o))n++});if(caps.length&&own===caps.length&&own===n)return;clearCaps();addCaps()}
function cutAt(axis,offset,reverse){const s=C.section;Object.assign(s,{enabled:true,axis,offset,reverse,showPlane:false});C.applySection();}
function leaveCut(){const s=C.section;if(S.saved?.section)Object.assign(s,S.saved.section);C.applySection();}

/* Coloca cada nivel: separación, y sólo el nivel elegido si hay uno. */
function place(){
 if(!C.modelRoot)return;const ls=levels(),of=new Map();ls.forEach((l,i)=>l.ids.forEach(id=>of.set(id,i)));
 if(S.level>=ls.length)S.level=-1;const by=new Map(C.records.map(r=>[r.id,r]));
 for(const g of C.modelRoot.children){
  const id=g.userData.owner,i=of.get(id)??0;
  if(g.userData.v3dZ===undefined)g.userData.v3dZ=g.position.z;
  g.position.z=g.userData.v3dZ+(S.mode==='levels'?S.shift*i:0);
  g.visible=!(S.level>=0&&by.has(id)&&S.mode!=='walk'&&(S.mode==='plan'?i>S.level:i!==S.level));
 }
 C.modelRoot.updateMatrixWorld(true);C.shadows();return ls;
}
function drawGuides(ls){// aristas verticales punteadas que atan cada nivel con el siguiente
 if(guides){C.scene.remove(guides);guides.geometry.dispose();guides.material.dispose();guides=null;}
 if(S.mode!=='levels'||S.shift<.3||S.level>=0||ls.length<2)return;
 const T=C.T,b=body(),x=b.width/2,y=b.depth/2,pts=[];
 for(let i=0;i<ls.length-1;i++){const z=ls[i+1].elevation;for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]])pts.push(new T.Vector3(b.x+sx*x,b.y+sy*y,z-.2+S.shift*i),new T.Vector3(b.x+sx*x,b.y+sy*y,z-.2+S.shift*(i+1)));}
 guides=new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),new T.LineDashedMaterial({color:0x35505f,dashSize:.18,gapSize:.14,toneMapped:false}));guides.computeLineDistances();C.scene.add(guides);
}
function frameLevels(ls){// encuadra el conjunto separado
 const b=body(),h=b.height+S.shift*(ls.length-1),fov=35*Math.PI/180,v=$('.view'),asp=v.clientWidth/Math.max(1,v.clientHeight);
 C.target.set(b.x,b.y,b.z+S.shift*(ls.length-1)/2);const span=Math.max(h*1.15,Math.hypot(b.width,b.depth)/Math.min(1.6,asp)*1.05);C.orbit.dist=Math.max(4,span*.7/Math.tan(fov/2));C.apply();
}
function tags(ls){
 const on=S.mode==='levels'&&S.level<0;labels.hidden=!on;if(!on){labels.replaceChildren();return}
 while(labels.children.length<ls.length)labels.append(document.createElement('span'));while(labels.children.length>ls.length)labels.lastChild.remove();
 const free=panel.hidden?0:panel.offsetTop+panel.offsetHeight+panel.parentNode.offsetTop+6,edge=panel.parentNode.offsetLeft;
 const b=body(),v=$('.view'),T=C.T,p=new T.Vector3(),w=v.clientWidth,h=v.clientHeight;
 // La etiqueta va en la esquina que queda más a la derecha en pantalla.
 ls.forEach((l,i)=>{let best=null;for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.set(b.x+sx*b.width/2,b.y+sy*b.depth/2,l.elevation+S.shift*i+.6).project(C.camera);if(!best||p.x>best.x)best={x:p.x,y:p.y}}
  const e=labels.children[i],t=levelName(l)+'|'+l.elevation;if(e.dataset.t!==t){e.dataset.t=t;e.textContent=levelName(l);const s=document.createElement('i');s.textContent=(l.elevation>=0?'+':'−')+num(Math.abs(l.elevation));e.append(s)}
  const x=Math.min(w-e.offsetWidth-8,(best.x+1)/2*w+14),y=(1-best.y)/2*h-10;e.style.transform=`translate(${x.toFixed(0)}px,${(x+e.offsetWidth>edge?Math.max(free,y):y).toFixed(0)}px)`});
}

/* ---- recorrido a pie ---- */
let ray=null,down=null;
const passable=o=>{for(let p=o;p&&p!==C.modelRoot;p=p.parent)if(p.userData?.openingId!=null){const r=C.records.find(q=>q.id===p.userData.owner),k=r?.openings?.find(q=>q.id===p.userData.openingId)?.kind;return k==='door'||k==='opening'}return false};
function hit(x,y,z,dx,dy,dz,far){
 const T=C.T;ray=ray||new T.Raycaster();ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz).normalize());ray.far=far;
 for(const h of ray.intersectObjects([C.modelRoot,S.solids].filter(Boolean),true))if(h.object.isMesh&&h.object.visible&&!h.object.userData.v3dCap&&!h.object.userData.cadCutout&&!passable(h.object))return h;
 return null;
}
const floorAt=(x,y,foot)=>{const h=hit(x,y,foot+STEP+.4,0,0,-1,80),g=S.terrain?S.terrain(x,y):0;return h&&h.point.z>g-.3?h.point.z:g};
const blocked=(x,y,foot,dx,dy)=>[.75,1.5].some(k=>hit(x,y,foot+k,dx,dy,0,BODY+Math.hypot(dx,dy)));
function tryMove(dx,dy){
 const t=C.target,foot=C.eye-EYE,go=(ax,ay)=>{if(!ax&&!ay||blocked(t.x,t.y,foot,ax,ay))return false;const f=floorAt(t.x+ax,t.y+ay,foot);if(f-foot>STEP)return false;t.x+=ax;t.y+=ay;S.floor=f;return true};
 return go(dx,dy)||go(dx,0)||go(0,dy);// si el muro frena, se desliza a lo largo
}
function walkFrame(now){
 S.frame=0;if(S.mode!=='walk'||!C.root||C.root.hidden)return;
 if(C.mode!=='walk'){set('model',true);return}
 const all=Math.min(.3,(now-(S.last||now))/1000);S.last=now;let moved=false;
 // En equipos lentos el paso se parte en tramos cortos: se avanza lo mismo sin atravesar muros.
 for(let n=Math.max(1,Math.ceil(all/.05)),i=0;i<n;i++)moved=walkStep(all/n)||moved;
 if(moved)C.apply();
 S.frame=requestAnimationFrame(walkFrame);
}
function walkStep(dt){
 let moved=false;
 const k=S.keys,f=(k.has('w')?1:0)-(k.has('s')?1:0),r=(k.has('d')?1:0)-(k.has('a')?1:0),turn=(k.has('q')?1:0)-(k.has('e')?1:0);
 if(turn){C.orbit.az+=turn*1.8*dt;moved=true}
 if(f||r){S.go=null;const v=(k.has('shift')?4.2:1.9)*dt/Math.hypot(f,r),a=C.orbit.az;moved=tryMove((-Math.cos(a)*f-Math.sin(a)*r)*v,(-Math.sin(a)*f+Math.cos(a)*r)*v)||moved}
 else if(S.go){const dx=S.go.x-C.target.x,dy=S.go.y-C.target.y,d=Math.hypot(dx,dy),v=Math.min(d,3.2*dt);if(d<.05||!tryMove(dx/d*v,dy/d*v))S.go=null;moved=true}
 const want=(S.floor??0)+EYE,dz=want-C.eye;if(Math.abs(dz)>.002){C.eye+=dz*Math.min(1,dt*(dz<0?7:10));moved=true}
 return moved;
}
const lens=f=>{const c=C.wide;if(c&&c.fov!==f){c.fov=f;c.updateProjectionMatrix()}};
function startWalk(){
 const b=C.bounds(true),at=entrance(C.records.filter(C.visible),b)||{x:b.x,y:b.y-b.depth/2-4,az:-Math.PI/2,z:0};
 C.target.x=at.x;C.target.y=at.y;C.orbit.az=at.az;C.orbit.el=0;S.keys.clear();S.go=null;S.last=0;S.floor=floorAt(at.x,at.y,at.z);C.eye=S.floor+EYE;lens(58);C.root.classList.add('v3dWalk');C.setMode('walk','walk');
 if(!S.frame)S.frame=requestAnimationFrame(walkFrame);
 C.renderer.domElement.focus({preventScroll:true});
}
function toLevel(i){const l=levels()[i];if(!l)return;const s=C.records.find(r=>l.ids.includes(r.id)&&r.type==='slab')||C.records.find(r=>l.ids.includes(r.id));let x=+s.x||0,y=+s.y||0;
 // Busca un lugar libre cerca del centro del nivel.
 for(let n=0;n<40;n++){const a=n*2.4,d=.35*Math.sqrt(n),px=(+s.x||0)+Math.cos(a)*d,py=(+s.y||0)+Math.sin(a)*d;if(![0,1,2,3].some(q=>hit(px,py,l.elevation+1.2,Math.cos(q*Math.PI/2),Math.sin(q*Math.PI/2),0,.6))){x=px;y=py;break}}
 C.target.x=x;C.target.y=y;S.floor=floorAt(x,y,l.elevation);C.eye=S.floor+EYE;C.apply();}

/* ---- modos ---- */
let anim=0;
function separate(to){cancelAnimationFrame(anim);const from=S.shift,t0=performance.now(),slow=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const step=t=>{const u=slow?Math.min(1,(t-t0)/420):1,e=1-(1-u)**3;S.shift=from+(to-from)*e;const ls=place();if(!ls)return;drawGuides(ls);if(S.level<0)frameLevels(ls);if(u<1)anim=requestAnimationFrame(step)};anim=requestAnimationFrame(step);}
function applyMode(){
 clearCaps();const ls=place();if(!ls)return;
 if(S.mode==='plan'){const i=S.level<0?0:S.level,l=ls[i];S.level=i;place();addCaps();cutAt('z',l.elevation+S.height,true);}
 else if(S.mode==='cut'){const b=C.bounds(true);if(S.off===null)S.off=S.axis==='x'?clear(b.x,b.width):S.axis==='y'?clear(b.y,b.depth):b.z;addCaps();cutAt(S.axis,S.off,S.axis==='z'?!S.flip:S.flip);}
 else if(S.mode==='levels')drawGuides(ls);
}
/* La cámara se para siempre del lado cortado: el corte se ve de frente. */
function face(){const o=C.orbit;if(S.axis==='z'){o.el=S.flip?-.75:.85}else{o.az=(S.axis==='y'?-1.15:-2.75)+(S.flip?Math.PI:0);o.el=.36}if(C.mode!=='perspective')C.setMode('perspective','perspective');else C.apply()}
function set(mode,quiet){
 C=global.BlacklineCAD3DCore;if(!C?.renderer||!C.modelRoot){C?.text(L('Las vistas de proyecto necesitan aceleración gráfica 3D','Project views need 3D graphics acceleration'));return false}
 if(mode!=='model'&&!C.records.some(C.visible)){C.text(L('Todavía no hay modelo: dibujá un muro o traé tu planta','There is no model yet: draw a wall or bring in your plan'));return false}
 const prev=S.mode;if(prev==='model'){S.saved={section:{...C.section},style:C.style,orbit:{...C.orbit},target:C.target.clone(),mode:C.mode}}
 const back=S.saved;cancelAnimationFrame(anim);
 if(prev==='xray'&&mode!=='xray'&&C.style==='xray')C.setStyle(back.style);
 if((prev==='plan'||prev==='cut')&&prev!==mode)leaveCut();
 if(prev==='walk'){S.keys.clear();C.eye=EYE;lens(35);C.root.classList.remove('v3dWalk')}
 S.mode=mode;if(mode!=='levels')S.shift=0;if(prev!==mode)S.level=mode==='plan'?0:-1;
 C.root.classList.toggle('v3dOther',mode!=='model');applyMode();
 if(prev!==mode||mode==='walk'){
  if(mode==='plan'){C.preset('top');}
  else if(mode==='walk')startWalk();
  else if(prev==='plan'||prev==='walk'||prev==='levels'){// vuelve a la cámara que tenía la persona
   Object.assign(C.orbit,back.orbit);C.target.copy(back.target);C.setMode(back.mode==='walk'?'perspective':back.mode,back.mode==='ortho'?'orbit':'perspective');}
  if(mode==='xray')C.setStyle('xray');
  if(mode==='cut'){S.off=null;S.axis='y';S.flip=false;applyMode();face();}
  if(mode==='levels'){if(C.mode!=='perspective')C.setMode('perspective','perspective');C.orbit.el=Math.min(.5,Math.max(.28,C.orbit.el));separate(S.gap);}
 }
 C.shadows();draw();
 if(!quiet)C.text({model:L('Modelo · edición completa','Model · full editing'),plan:L('Planta cortada a 1,20 m · elegí el nivel y la altura','Plan cut at 1.20 m · choose level and height'),levels:L('Niveles separados · mové la separación','Levels pulled apart · set the gap'),xray:L('Rayos X · se ve a través de todo el edificio','X-ray · see through the whole building'),cut:L('Corte vivo · mové el plano; lo cortado queda relleno','Live section · move the plane; cut faces are filled'),walk:L('Recorrido · W A S D o flechas, arrastrá para mirar, clic para ir, Mayús corre, Esc sale','Walk · W A S D or arrows, drag to look, click to go, Shift runs, Esc leaves')}[mode]);
 return true;
}

/* ---- interfaz ---- */
function draw(){
 if(!bar)return;S.lang=EN();
 bar.innerHTML=MODES.map(([k,es,en])=>`<button type="button" data-v="${k}" aria-pressed="${S.mode===k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${L(es,en)}</button>`).join('')+(global.BlacklineTerrain?`<button type="button" data-site aria-pressed="${!!global.BlacklineTerrain.active}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.site}</svg>${L('Terreno','Site')}</button>`:'')+(global.BlacklinePlan3D?`<button type="button" data-plan3d><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.plan3d}</svg>${L('Plano a 3D','Plan to 3D')}</button>`:'')+(global.BlacklineHouses?`<button type="button" data-homes><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.homes}</svg>${L('Casas','Houses')}</button>`:'')+(global.BlacklineCAD3DSheet?.foreman?`<button type="button" data-foreman title="${L('Revisar y corregir la casa','Check and correct the house')}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.foreman}</svg>${L('Capataz','Foreman')}</button>`:'');
 bar.setAttribute('aria-label',L('Vistas de proyecto','Project views'));
 const ls=C?.modelRoot?levels():[],opt=(all)=>(all?`<option value="-1">${L('Todos los niveles','All levels')}</option>`:'')+ls.map((l,i)=>`<option value="${i}"${i===S.level?' selected':''}>${levelName(l).replace(/[<&"]/g,'')}</option>`).join(''),lv=(all,t)=>`<label>${t||L('Nivel','Level')} <select data-level>${opt(all)}</select></label>`;
 const slide=(k,t,min,max,step,v)=>`<label>${t} <input type="range" data-r="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><output>${num(+v)}</output></label>`,to2=`<button type="button" data-to2d>${L('Pasar al plano 2D','Send to 2D drawing')}</button>`;
 let h='';
 if(S.mode==='plan')h=lv(false)+slide('height',L('Altura','Height'),.3,2.6,.05,S.height)+to2;
 if(S.mode==='levels')h=lv(true,L('Ver','Show'))+slide('gap',L('Separación','Gap'),0,8,.1,S.gap);
 if(S.mode==='xray')h=lv(true,L('Ver','Show'));
 if(S.mode==='cut'){const b=C.bounds(true),a={x:[b.x,b.width],y:[b.y,b.depth],z:[b.z,b.height]}[S.axis];h=`<div class="v3dSeg" role="group" aria-label="${L('Eje','Axis')}">${[['y',L('Largo','Long')],['x',L('Transversal','Cross')],['z',L('Horizontal','Horizontal')]].map(([k,t])=>`<button type="button" data-axis="${k}" aria-pressed="${S.axis===k}">${t}</button>`).join('')}</div>`+slide('off',L('Posición','Position'),(a[0]-a[1]/2-.1).toFixed(2),(a[0]+a[1]/2+.1).toFixed(2),.01,(S.off??a[0]).toFixed(2))+`<button type="button" data-flip aria-pressed="${S.flip}">${L('Mirar al otro lado','Look the other way')}</button>`+(S.axis!=='z'?`<button type="button" data-tags aria-pressed="${global.BlacklineCAD3DSheet?.labelsOn!==false}">${L('Niveles y ambientes','Levels and rooms')}</button>`:'')+to2+(global.BlacklineUnits?`<label class="v3dPick">${L('Unidades','Units')}<select data-units>${Object.entries(global.BlacklineUnits.NAMES(L('es','en')==='es')).map(([v,n])=>`<option value="${v}"${v===global.BlacklineUnits.get()?' selected':''}>${n}</option>`).join('')}</select></label>`:'')+`<label class="v3dPick">${L('Hoja','Sheet')}<select data-paper>${PAPER_LIST.map(([v,n])=>`<option value="${v}"${v===(S.paper||'')?' selected':''}>${n||L('La que entre','Best fit')}</option>`).join('')}</select></label>${[['room',L('Cotas de ambientes','Room dimensions')],['all',L('Cotas de ejes y totales','Axis and overall dimensions')],['grid',L('Ejes','Axes')],['tag',L('Etiquetas de aberturas','Door and window tags')]].map(([k,n])=>`<button type="button" data-dims="${k}" aria-pressed="${global.BlacklineCAD3DSheet?.dimsOn(k)!==false}">${n}</button>`).join('')}<button type="button" data-sheet class="v3dMain">${L('Lámina: corte y plantas','Sheet: section and plans')}</button><button type="button" data-sheets>${L('Juego de láminas con rótulo','Titled sheet set')}</button><button type="button" data-mind>${L('Preguntarle a Mind','Ask Mind about it')}</button>`;}
 if(S.mode==='walk')h=ls.length>1?lv(false,L('Ir a','Go to')).replace('<select data-level>',`<select data-level><option value="-1" selected>${L('Entrada','Entrance')}</option>`):`<button type="button" data-door>${L('Volver a la entrada','Back to the entrance')}</button>`;
 panel.innerHTML=h;panel.hidden=!h;pad.hidden=S.mode!=='walk';if(C?.modelRoot)tags(ls);
}
function mount(){
 C=global.BlacklineCAD3DCore;const view=C?.root?.querySelector('.view');if(!view||view.querySelector('.v3d'))return !!view;
 const st=document.createElement('style');st.textContent=css;document.head.append(st);
 const box=document.createElement('div');box.className='v3d';bar=document.createElement('div');bar.className='v3dBar';bar.setAttribute('role','group');panel=document.createElement('div');panel.className='v3dPanel';panel.hidden=true;box.append(bar,panel);
 labels=document.createElement('div');labels.className='v3dTags';labels.setAttribute('data-no-cad-translate','');box.setAttribute('data-no-cad-translate','');labels.hidden=true;pad=document.createElement('div');pad.className='v3dPad';pad.hidden=true;
 pad.innerHTML=[['w','M12 19V5M6 11l6-6 6 6','Adelante','Forward'],['a','M19 12H5M11 6l-6 6 6 6','Izquierda','Left'],['s','M12 5v14M6 13l6 6 6-6','Atrás','Back'],['d','M5 12h14M13 6l6 6-6 6','Derecha','Right']].map(([k,d,es,en])=>`<button type="button" data-k="${k}" aria-label="${L(es,en)}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg></button>`).join('');
 view.append(labels,box,pad);for(const e of [box,pad])for(const t of ['pointerdown','pointerup','click','dblclick','wheel','contextmenu','keydown'])e.addEventListener(t,ev=>ev.stopPropagation());
 bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if('site' in b.dataset){global.BlacklineHouses?.toggle(false);global.BlacklineTerrain.toggle()}else if('plan3d' in b.dataset)global.BlacklinePlan3D.toggle();else if('homes' in b.dataset)global.BlacklineHouses.toggle();else if('foreman' in b.dataset)global.BlacklineCAD3DSheet.foreman().catch(e=>{console.warn('FOREMAN',e);C.text(L('El capataz no pudo leer este modelo','The foreman could not read this model'))});else set(b.dataset.v===S.mode&&S.mode!=='model'?'model':b.dataset.v)});
 panel.addEventListener('input',e=>{const k=e.target.dataset.r;if(!k)return;S[k]=+e.target.value;e.target.nextElementSibling.textContent=num(S[k]);
  if(k==='gap'){cancelAnimationFrame(anim);S.shift=S.gap;const ls=place();drawGuides(ls);if(S.level<0)frameLevels(ls)}else if(k==='height'){const l=levels()[S.level];cutAt('z',l.elevation+S.height,true)}else cutAt(S.axis,S.off,S.axis==='z'?!S.flip:S.flip);C.shadows()});
 panel.addEventListener('change',e=>{if('units' in e.target.dataset){if(global.cadDimUnits)global.cadDimUnits(e.target.value,{sheet:false});else global.BlacklineUnits.set(e.target.value);S.paper='';e.target.closest('.v3dPanel').querySelectorAll('[data-paper]').forEach(n=>n.value='');return}if('paper' in e.target.dataset){S.paper=e.target.value;return}if(!('level' in e.target.dataset))return;const i=+e.target.value;if(S.mode==='walk'){i<0?startWalk():toLevel(i);C.renderer.domElement.focus({preventScroll:true});return}S.level=i;applyMode();if(S.mode==='levels'){if(i<0)separate(S.gap);else{C.fit();const l=levels()[i];C.target.z=l.elevation+1.4+S.shift*i;C.apply()}}draw()});
 panel.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.axis){S.axis=b.dataset.axis;S.off=null;applyMode();face();draw()}else if('flip' in b.dataset){S.flip=!S.flip;applyMode();face();draw()}else if('tags' in b.dataset){const on=!global.BlacklineCAD3DSheet.labelsOn;global.BlacklineCAD3DSheet.labels(on);b.setAttribute('aria-pressed',String(on))}else if(b.dataset.dims){const k=b.dataset.dims,on=!global.BlacklineCAD3DSheet.dimsOn(k);global.BlacklineCAD3DSheet.dims(k,on);b.setAttribute('aria-pressed',String(on))}else if('sheet' in b.dataset){b.disabled=true;global.BlacklineCAD3DSheet.sheet(S.paper||undefined).catch(e=>{console.warn('LAMINA',e);C.text(L('No se pudo armar la lámina','The sheet could not be built'))}).finally(()=>{b.disabled=false})}else if('sheets' in b.dataset)global.BlacklineCAD3DSheet.sheetSet();else if('mind' in b.dataset)global.BlacklineCAD3DSheet.mind().catch(e=>console.warn('MIND',e));else if('to2d' in b.dataset)C.to2D({section:{axis:C.section.axis,offset:C.section.offset,reverse:C.section.reverse}});else if('door' in b.dataset)startWalk()});
 for(const b of pad.children){const up=()=>S.keys.delete(b.dataset.k);b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);S.keys.add(b.dataset.k)});for(const t of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,up)}
 // Mirar arrastrando y caminar con un clic. En captura, antes de la selección del CAD.
 view.addEventListener('pointerdown',e=>{if(S.mode!=='walk'||e.button!==0||e.target!==C.renderer.domElement||C.placing)return;e.preventDefault();e.stopPropagation();const el=e.target;el.setPointerCapture(e.pointerId);el.focus({preventScroll:true});down={id:e.pointerId,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,m:false}},true);
 view.addEventListener('pointermove',e=>{if(!down||e.pointerId!==down.id)return;e.stopPropagation();if(Math.hypot(e.clientX-down.px,e.clientY-down.py)>4)down.m=true;C.orbit.az+=(e.clientX-down.x)*.0045;C.orbit.el=Math.max(-1.2,Math.min(1.2,C.orbit.el+(e.clientY-down.y)*.0035));down.x=e.clientX;down.y=e.clientY;C.apply()},true);
 const lift=e=>{if(!down||e.pointerId!==down.id)return;e.stopPropagation();const d=down;down=null;if(e.type!=='pointerup'||d.m)return;const T=C.T,b=C.renderer.domElement.getBoundingClientRect(),q=new T.Raycaster();q.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),C.camera);const list=q.intersectObjects([C.modelRoot,C.ground,S.site].filter(Boolean),true).filter(h=>h.object.visible&&!passable(h.object));const h=list[0];if(h)S.go={x:h.point.x,y:h.point.y}};
 view.addEventListener('pointerup',lift,true);view.addEventListener('pointercancel',lift,true);
 const run=()=>{if(C.root&&!C.root.hidden){if(S.mode==='levels')tags(levels());if(S.lang!==null&&S.lang!==EN())draw();const low=view.clientHeight<430;if(low!==S.low){S.low=low;box.classList.toggle('v3dLow',low)}}requestAnimationFrame(run)};requestAnimationFrame(run);
 // La paleta flotante de giro no debe quedar encima de las barras de herramientas: baja al visor.
 const settle=()=>{const q=C.root.querySelector('.cad3dGiroPalette');if(!q||q.hidden||q.classList.contains('cad3dGiroDocked'))return;const a=q.getBoundingClientRect(),v=view.getBoundingClientRect(),o=C.root.getBoundingClientRect();if(a.height&&v.height>260&&(a.top<v.top&&a.bottom>o.top+40||q.style.top===S.dock)){q.style.left=Math.round(v.left-o.left+12)+'px';q.style.top=S.dock=Math.round(v.bottom-o.top-54-a.height)+'px'}};
 new ResizeObserver(()=>setTimeout(settle,60)).observe(view);
 draw();return true;
}
const NAMES={PLANCUT:'plan',PLANTACORTADA:'plan',EXPLODELEVELS:'levels',LEVELSVIEW:'levels',NIVELES:'levels',LIVESECTION:'cut',CORTEVIVO:'cut',WALKTHROUGH:'walk',RECORRIDO:'walk',WALK:'walk','3DWALK':'walk',MODELVIEW:'model',VISTAMODELO:'model',XRAYVIEW:'xray',RAYOSX:'xray'};
const KEYS={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d',w:'w',a:'a',s:'s',d:'d',q:'q',e:'e',shift:'shift'};
addEventListener('keyup',e=>{const k=KEYS[e.key?.toLowerCase()];if(k)S.keys.delete(k)});addEventListener('blur',()=>S.keys.clear());
let tries=0;(function hook(){
 C=global.BlacklineCAD3DCore;if(!C){if(tries++<600)setTimeout(hook,100);return}
 const H=C.hooks;
 H.caps=capsFor;
 H.redraw=()=>{caps=[];skins=[];if(S.mode!=='model')applyMode();else if(C.modelRoot){place();if(C.section?.enabled)C.applySection()}if(bar&&S.mode!=='walk'&&!panel.contains(document.activeElement))draw()};
 H.walk=()=>set('walk');H.command=raw=>{const k=NAMES[String(raw).trim().toUpperCase()];if(!k)return false;mount();return set(k)};
 H.key=(e,downKey)=>{const k=KEYS[e.key.toLowerCase()];if(S.mode!=='walk'||!k||!downKey)return false;e.preventDefault();e.stopImmediatePropagation();S.keys.add(k);return true};
 H.escape=()=>S.mode!=='model'&&set('model');
 addEventListener('keydown',e=>{if(S.mode==='walk'&&e.key==='Shift')S.keys.add('shift')},true);
 (function wait(){if(!mount())setTimeout(wait,300)})();
})();
Object.assign(Logic,{set,get mode(){return S.mode},state:S,refresh:draw});
})(typeof window!=='undefined'?window:globalThis);
