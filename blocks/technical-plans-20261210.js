/* Original Blackline CAD technical educational drawings. Nominal metric layout; not construction documents. Gas cards show coordination points only. */
(function technicalLibrary(root){
"use strict";
const layers={ARQ:[8,"#747b85"],ARTEFACTOS:[7,"#424a53"],AGUA_FRIA:[5,"#1761bf"],AGUA_CALIENTE:[1,"#d33c35"],CLOACAL:[3,"#19734b"],PLUVIAL:[4,"#087f91"],GAS_ESQUEMA:[2,"#a46900"],NOTAS:[7,"#30363c"],CORTE:[8,"#6b727a"]};
const rows=[];
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function drawing(id,name,en,cat,w,d,draw,tags){
 const E=[];
 const line=(l,x,y,X,Y)=>{if(!layers[l]||![x,y,X,Y].every(Number.isFinite)||Math.hypot(X-x,Y-y)<1e-8)throw Error("line "+id);E.push(["L",l,x,y,X,Y])};
 const poly=(l,p)=>{for(let i=1;i<p.length;i++)line(l,...p[i-1],...p[i])};
 const rect=(l,x,y,a,b)=>poly(l,[[x,y],[x+a,y],[x+a,y+b],[x,y+b],[x,y]]);
 const circle=(l,x,y,r)=>{if(!layers[l]||![x,y,r].every(Number.isFinite)||r<=0)throw Error("circle");E.push(["C",l,x,y,r])};
 const txt=(x,y,s,h=.19)=>E.push(["T","NOTAS",x,y,h,s]);
 const cross=(l,x,y,r=.09)=>{circle(l,x,y,r);line(l,x-r,y,x+r,y);line(l,x,y-r,x,y+r)};
 const api={line,poly,rect,circle,txt,cross};
 draw(api);
 txt(.15,d+.5,"BLACKLINE | "+name.normalize("NFD").replace(/[\u0300-\u036f]/g,""),.24);
 txt(.15,-.65,"ESQUEMA DIDACTICO - NO APTO PARA EJECUCION",.21);
 txt(.15,-1.02,"Verificar proyecto, normativa y profesional habilitado.",.19);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="700" viewBox="-0.65 -${d+1.05} ${w+1.3} ${d+2.5}"><rect x="-.65" y="-${d+1.05}" width="${w+1.3}" height="${d+2.5}" fill="#fff"/>`+E.map(([k,l,x,y,a,b])=>{const c=layers[l][1],sw=l==="ARQ"? .035:l==="ARTEFACTOS"?.025:.055;return k==="L"?`<line x1="${x}" y1="${-y}" x2="${a}" y2="${-b}" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/>`:k==="C"?`<circle cx="${x}" cy="${-y}" r="${a}" stroke="${c}" fill="none" stroke-width="${sw}"/>`:`<text x="${x}" y="${-y}" fill="${c}" font-size="${a}" font-family="Arial">${esc(b)}</text>`}).join("")+"</svg>";
 const dxf=()=>{
  const p=[0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1015",9,"$INSUNITS",70,6,0,"ENDSEC",0,"SECTION",2,"TABLES",0,"TABLE",2,"LTYPE",70,1,0,"LTYPE",2,"CONTINUOUS",70,0,3,"Solid line",72,65,73,0,40,0,0,"ENDTAB",0,"TABLE",2,"LAYER",70,Object.keys(layers).length+1,0,"LAYER",2,"0",70,0,62,7,6,"CONTINUOUS"];
  for(const [l,[c]] of Object.entries(layers))p.push(0,"LAYER",2,l,70,0,62,c,6,"CONTINUOUS");
  p.push(0,"ENDTAB",0,"ENDSEC",0,"SECTION",2,"ENTITIES");
  for(const [k,l,x,y,a,b] of E){if(k==="L")p.push(0,"LINE",8,l,10,x,20,y,30,0,11,a,21,b,31,0);else if(k==="C")p.push(0,"CIRCLE",8,l,10,x,20,y,30,0,40,a);else p.push(0,"TEXT",8,l,10,x,20,y,30,0,40,a,1,String(b).replace(/[^\x20-\x7e]/g,"?"),50,0)}
  return p.concat([0,"ENDSEC",0,"EOF",""]).join("\r\n");
 };
 rows.push({id:"bl-mep-"+id,name,en,cat,w,d,kind:"technical",dimension:"2D",formats:["DXF","SVG"],author:"Blackline CAD",tags,note:"Schematic only",preview:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg),svg,dxf,entities:E});
}
const layouts=[
 {id:"compact",es:"Vivienda compacta",en:"Compact house",w:8,d:9,k:[5.6,7.4],bath:[6.2,4.9],lau:[6.5,1.4],walls:[[4.8,0,4.8,9],[4.8,3.4,8,3.4],[4.8,6.4,8,6.4],[0,4.2,4.8,4.2]],roof:[[.4,.4],[7.6,8.6]]},
 {id:"linear",es:"Vivienda lineal",en:"Linear house",w:6,d:15,k:[4.4,12.8],bath:[4.3,8.1],lau:[4.4,3.2],walls:[[3,0,3,15],[3,5.8,6,5.8],[3,10.5,6,10.5],[0,7.8,3,7.8]],roof:[[.35,.4],[5.65,14.6]]},
 {id:"wide",es:"Vivienda con dos banos",en:"Two-bathroom house",w:12,d:10,k:[2.2,8.2],bath:[9.7,7.8],bath2:[9.7,4.3],lau:[2.2,2.1],walls:[[4,0,4,10],[8,0,8,10],[0,4.8,4,4.8],[8,6.2,12,6.2],[8,2.4,12,2.4]],roof:[[.4,.4],[11.6,9.6]]}
];
function base(a,L){const {rect,line,txt,circle}=a;rect("ARQ",0,0,L.w,L.d);rect("ARQ",.15,.15,L.w-.3,L.d-.3);for(const p of L.walls)line("ARQ",...p);for(const [p,label] of [[L.k,"COCINA"],[L.bath,"BANO"],[L.lau,"LAVADERO"],...(L.bath2?[[L.bath2,"BANO 2"]]:[])]){rect("ARTEFACTOS",p[0]-.38,p[1]-.27,.76,.54);circle("ARTEFACTOS",p[0],p[1],.12);txt(p[0]-.5,p[1]+.48,label,.18)}}
const service=(a,l,pts)=>{a.poly(l,pts);for(const [x,y] of pts)a.circle(l,x,y,.065)};
for(const L of layouts){
 const pts=[L.k,L.bath,L.lau,...(L.bath2?[L.bath2]:[])];
 drawing(L.id+"-water",L.es+" - agua fria y caliente",L.en+" - cold and hot water","water",L.w,L.d,a=>{base(a,L);const trunk=L.w/2+.45;for(const p of pts){service(a,"AGUA_FRIA",[[trunk,.55],[trunk,p[1]-.35],[p[0],p[1]-.35],[p[0],p[1]]]);service(a,"AGUA_CALIENTE",[[trunk-.24,1],[trunk-.24,p[1]+.17],[p[0]-.25,p[1]+.17],[p[0]-.25,p[1]]])}a.txt(.4,L.d-.55,"AF AZUL | AC ROJO",.21)},"agua fria caliente potable AF AC plumbing water");
 drawing(L.id+"-sewer",L.es+" - desagues cloacales",L.en+" - sanitary drainage","sewer",L.w,L.d,a=>{base(a,L);const x=L.w/2;for(const p of pts){service(a,"CLOACAL",[[p[0],p[1]],[p[0],p[1]-.42],[x,p[1]-.42],[x,.6]])}a.rect("CLOACAL",x-.25,.35,.5,.5);a.txt(x+.4,.55,"CI",.18);a.txt(.4,L.d-.55,"CLOACAL | TRAZADO CONCEPTUAL",.21)},"desague cloacal saneamiento sewer drainage");
 drawing(L.id+"-rain",L.es+" - planta pluvial de cubierta",L.en+" - roof rainwater plan","rainwater",L.w,L.d,a=>{a.rect("ARQ",0,0,L.w,L.d);a.rect("ARQ",.18,.18,L.w-.36,L.d-.36);const x=L.w/2,y=L.d/2;a.line("ARQ",x,.18,x,L.d-.18);for(const [X,Y] of [[.45,.45],[L.w-.45,.45],[.45,L.d-.45],[L.w-.45,L.d-.45]]){a.cross("PLUVIAL",X,Y,.14);a.poly("PLUVIAL",[[x,y],[X,y],[X,Y]])}a.txt(.4,L.d-.45,"PLUVIAL | ESQUEMA DE CAPTACION",.21);a.txt(.4,.8,"BP = PUNTO DE BAJADA",.18)},"pluvial cubierta terraza lluvia rainwater roof");
 drawing(L.id+"-gas",L.es+" - reserva de puntos de gas",L.en+" - gas service point coordination","gas",L.w,L.d,a=>{base(a,L);a.cross("GAS_ESQUEMA",L.k[0]+.55,L.k[1],.16);a.txt(L.k[0]-.7,L.k[1]-.62,"PUNTO A COORDINAR",.17);a.txt(.4,L.d-.55,"GAS | SOLO UBICACIONES PREVISTAS",.21);a.txt(.4,.6,"Sin trazado, diametros ni dimensionado.",.19)},"gas natural instalacion esquema reserva coordination");
}
drawing("water-riser","Montante de agua - esquema de niveles","Water riser - level diagram","water",7,5,a=>{for(const y of [.5,2.4,4.3]){a.line("CORTE",.4,y,6.6,y);a.txt(.5,y+.15,"NIVEL",.18);a.poly("AGUA_FRIA",[[2,y],[2,y+.65],[4.8,y+.65]]);a.poly("AGUA_CALIENTE",[[2.5,y],[2.5,y+.38],[4.8,y+.38]]);a.circle("ARTEFACTOS",5,y+.55,.18)}a.txt(3.3,4.85,"AF / AC",.2)},"montante agua esquema niveles riser");
drawing("inspection-section","Camara de inspeccion - esquema de corte","Inspection chamber - schematic section","sewer",6,4,a=>{a.line("CORTE",.3,3.3,5.7,3.3);a.rect("ARQ",1.6,.7,2.8,2.6);a.rect("ARQ",1.85,.95,2.3,2.15);a.rect("ARQ",1.8,3.1,2.4,.2);a.poly("CLOACAL",[[.5,1.3],[1.85,1.3],[3,1.05],[4.15,1.3],[5.5,1.3]]);a.txt(.5,3.55,"TAPA / REGISTRO",.22);a.txt(2,1.7,"CAMARA",.24)},"camara inspeccion corte cloacal sewer");
drawing("roof-drain","Cubierta plana - sumidero esquematico","Flat roof - schematic drain detail","rainwater",6,4,a=>{a.rect("CORTE",.4,1.5,5.2,.4);a.poly("ARQ",[[.4,2.2],[2.7,1.95],[3.3,1.95],[5.6,2.2]]);a.rect("PLUVIAL",2.7,1.7,.6,.35);a.poly("PLUVIAL",[[3,1.7],[3,.5],[4.8,.5]]);a.txt(.6,2.7,"CUBIERTA / CAPTACION",.24);a.txt(3.5,1.1,"BAJADA",.2)},"sumidero cubierta pluvial drain section");
drawing("wet-wall","Muro humedo - coordinacion de instalaciones","Wet wall - services coordination","water",6,4,a=>{a.rect("ARQ",2.5,.3,.9,3.35);a.rect("ARTEFACTOS",.6,1.2,1.65,.35);a.rect("ARTEFACTOS",3.65,1.2,1.65,.35);a.poly("AGUA_FRIA",[[2.68,.4],[2.68,2.5],[1.5,2.5]]);a.poly("AGUA_CALIENTE",[[3.1,.4],[3.1,2.8],[4.5,2.8]]);a.txt(.5,3.65,"COORDINACION | CORTE ESQUEMATICO",.22)},"muro humedo instalaciones corte wet wall");
root.BLACKLINE_TECHNICAL_PLANS=Object.freeze(rows);
})(typeof window==='undefined'?globalThis:window);
