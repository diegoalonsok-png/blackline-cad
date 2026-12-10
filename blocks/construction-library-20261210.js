/* Blackline original construction geometry. CC0 1.0. Nominal metres; conceptual assemblies, not structural calculations. 2D orthographic wireframe drawings show all projected component edges, not hidden-line-resolved construction documents. */
(function constructionLibrary(root){
"use strict";
const rows=[];
const palette={concrete:"#b8b7b1",steel:"#586574",timber:"#a67c52",glass:"#a5c9d3",insulation:"#d6ba78",brick:"#ad765d"};
function assembly(id,es,en,cat,boxes,tags){
 const V=[],F=[],colors=[];
 for(const [x,y,z,w,d,h,c] of boxes){
  if(![x,y,z,w,d,h].every(Number.isFinite)||Math.min(w,d,h)<=0)throw Error(id+" invalid dimensions");
  const k=V.length;V.push([x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]);
  for(const t of [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]]){F.push(t.map(n=>n+k));colors.push(palette[c]||palette.concrete)}
 }
 const lo=[0,1,2].map(i=>Math.min(...V.map(p=>p[i]))),hi=[0,1,2].map(i=>Math.max(...V.map(p=>p[i]))),size=hi.map((n,i)=>+(n-lo[i]).toFixed(8)),v=V.map(p=>p.map((n,i)=>+(n-lo[i]).toFixed(8)));
 const base={cat,tags:tags+" arquitectura construction structural detalle",author:"Blackline",license:"CC0 1.0"};
 rows.push({...base,id:"bl-construction-"+id+"-3d",name:es+" · 3D",en:en+" · 3D",w:size[0],d:size[1],h:size[2],kind:"mesh",dimension:"3D",formats:["OBJ","STL","DXF","3DS"],build:()=>({v:v.map(p=>p.slice()),f:F.map(p=>p.slice()),colors:colors.slice()})});
 for(const [suffix,a,b,esView,enView] of [["plan",0,1,"planta","plan"],["front",0,2,"alzado frontal","front elevation"],["side",1,2,"alzado lateral","side elevation"]]){
  const edges=new Map();
  for(let k=0;k<v.length;k+=8){const pts=v.slice(k,k+8),x0=Math.min(...pts.map(p=>p[a])),x1=Math.max(...pts.map(p=>p[a])),y0=Math.min(...pts.map(p=>p[b])),y1=Math.max(...pts.map(p=>p[b]));
   for(const e of [[x0,y0,x1,y0],[x1,y0,x1,y1],[x0,y1,x1,y1],[x0,y0,x0,y1]])edges.set(e.join(","),e)
  }
  rows.push({...base,id:"bl-construction-"+id+"-"+suffix,name:es+" · "+esView,en:en+" · "+enView,w:size[a],d:size[b],kind:"native",dimension:"2D",formats:["DXF"],definition:{gen(builder){for(const e of edges.values())builder.line(...e)}}});
 }
}
const A=assembly;
A("isolated-footing","Zapata aislada con pedestal","Isolated footing with pedestal","details",[[0,0,0,1.6,1.6,.35,"concrete"],[.55,.55,.35,.5,.5,.45,"concrete"],[.65,.65,.8,.3,.3,.8,"concrete"]],"fundacion cimentacion footing pedestal");
A("combined-footing","Zapata combinada para dos columnas","Combined two-column footing","details",[[0,0,0,3.6,1.5,.45,"concrete"],[.35,.5,.45,.5,.5,.65,"concrete"],[2.75,.5,.45,.5,.5,.65,"concrete"]],"fundacion foundation");
A("strip-footing","Cimiento corrido con muro de arranque","Strip footing and foundation wall","details",[[0,0,0,3,.8,.3,"concrete"],[0,.25,.3,3,.3,.75,"concrete"],[0,.2,1.05,3,.4,.16,"concrete"]],"cimiento foundation masonry wall");
A("pile-cap-four","Cabezal de cuatro pilotes cuadrados","Four-pile cap with square piles","details",[[0,0,1.2,1.8,1.8,.5,"concrete"],[.2,.2,0,.3,.3,1.2,"concrete"],[1.3,.2,0,.3,.3,1.2,"concrete"],[.2,1.3,0,.3,.3,1.2,"concrete"],[1.3,1.3,0,.3,.3,1.2,"concrete"],[.65,.65,1.7,.5,.5,.6,"concrete"]],"pilote pile foundation");
A("steel-column-base","Columna perfil H con placa base","H-section column with base plate","details",[[0,0,0,.46,.46,.035,"steel"],[.08,.08,.035,.3,.035,3,"steel"],[.08,.345,.035,.3,.035,3,"steel"],[.214,.115,.035,.032,.23,3,"steel"],...[.045,.37].flatMap(x=>[.045,.37].map(y=>[x,y,.035,.045,.045,.045,"steel"]))],"perfil acero steel H column");
A("steel-i-beam","Viga metálica de sección I","Steel I-section beam","details",[[0,0,0,4,.24,.025,"steel"],[0,.105,.025,4,.03,.35,"steel"],[0,0,.375,4,.24,.025,"steel"]],"viga beam steel profile");
A("steel-portal","Pórtico metálico de dintel horizontal","Horizontal steel portal frame","details",[[0,0,0,.5,.5,.03,"steel"],[5.5,0,0,.5,.5,.03,"steel"],...[.1,5.6].flatMap(x=>[[x,.1,.03,.3,.035,3.2,"steel"],[x,.365,.03,.3,.035,3.2,"steel"],[x+.135,.135,.03,.03,.23,3.2,"steel"]]),[.1,.1,3.23,5.8,.3,.03,"steel"],[.1,.235,3.26,5.8,.03,.34,"steel"],[.1,.1,3.6,5.8,.3,.03,"steel"]],"portico frame structure");
A("timber-floor","Entrepiso de viguetas de madera","Timber joist floor assembly","details",[[0,0,0,3,.1,.22,"timber"],[0,2.3,0,3,.1,.22,"timber"],...Array.from({length:7},(_,i)=>[.06+i*.45,.1,0,.065,2.2,.22,"timber"]),[0,0,.22,3,2.4,.022,"timber"]],"entrepiso floor joist madera");
A("ventilated-facade","Módulo de fachada ventilada","Ventilated rainscreen facade module","details",[[0,0,0,1.2,.18,2.8,"concrete"],[0,.18,0,1.2,.08,2.8,"insulation"],...[.05,.575,1.1].map(x=>[x,.26,0,.05,.055,2.8,"steel"]),...Array.from({length:4},(_,i)=>[0,.315,i*.705,1.2,.025,.685,"brick"])],"fachada facade rainscreen revestimiento");
A("horizontal-louvers","Parasoles horizontales de fachada","Horizontal facade sunshade louvers","details",[[0,0,0,.065,.24,2.4,"steel"],[1.735,0,0,.065,.24,2.4,"steel"],...Array.from({length:9},(_,i)=>[.065,0,.12+i*.26,1.67,.24,.035,"timber"])],"brise soleil parasol louver fachada");
A("roof-parapet","Encuentro de cubierta plana con parapeto","Flat roof parapet assembly","details",[[0,0,0,2.4,1.2,.22,"concrete"],[0,.06,.22,2.4,1.14,.08,"insulation"],[0,0,.22,2.4,.18,.78,"concrete"],[0,0,1,2.4,.23,.04,"steel"],[0,.23,.30,2.4,.97,.035,"concrete"]],"cubierta roof parapet detalle");
A("raised-floor","Piso técnico elevado modular","Modular raised access floor","details",[[0,0,0,1.2,1.2,.12,"concrete"],...[.06,.6,1.14].flatMap(x=>[.06,.6,1.14].map(y=>[x-.025,y-.025,.12,.05,.05,.28,"steel"])),...[0,.6].flatMap(x=>[0,.6].map(y=>[x+.003,y+.003,.4,.594,.594,.035,"concrete"]))],"piso tecnico raised access floor");
root.BLACKLINE_CONSTRUCTION_BLOCKS=Object.freeze(rows);
})(typeof window==='undefined'?globalThis:window);
