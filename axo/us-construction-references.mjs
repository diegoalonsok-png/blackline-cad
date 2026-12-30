/* Blackline original USA construction reference details.
 * All dimensions are metres in editable source, using illustrative nominal
 * inch-based assembly samples. They are NOT engineering or shop drawings.
 * Reference geometry never enters the BIM model; no project-specific code,
 * capacity, required reinforcement, fastening, or weather/energy approval.
 */
const I=.0254;
const STYLE={
 cut:{layer:'A-DETL-CUTS',w:.35,color:'#202b33'},wood:{layer:'A-DETL-WOOD',w:.25,color:'#61472d'},
 hatch:{layer:'A-DETL-PATT',w:.09,color:'#8c8273'},concrete:{layer:'S-DETL-CONC',w:.35,color:'#38424a'},
 membrane:{layer:'A-DETL-MEMB',w:.20,color:'#2a6387'},metal:{layer:'A-DETL-METL',w:.25,color:'#515b66'},
 soil:{layer:'C-DETL-GRDE',w:.18,color:'#6c675a'},glazing:{layer:'A-DETL-GLAZ',w:.15,color:'#357687'},
 guide:{layer:'A-DETL-ANNO',w:.15,color:'#252a32'},text:{layer:'A-DETL-TEXT',w:.18,color:'#17242c'},
 warning:{layer:'A-DETL-NOTE',w:.20,color:'#803c2d'}
};
const rounded=v=>Number(v.toFixed(8));
const xy=(x,y)=>[rounded(x),rounded(y)];
function drawing(title){
 const P=[];
 function line(a,b,k='cut'){a=a.map(rounded);b=b.map(rounded);if(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-9)return;P.push({t:'line',a,b,...STYLE[k]})}
 function poly(points,k='cut',closed=true){const A=points.map(p=>p.map(rounded));P.push({t:'polyline',points:A,closed,...STYLE[k]})}
 const rect=(x,y,w,h,k='cut')=>poly([xy(x,y),xy(x+w,y),xy(x+w,y+h),xy(x,y+h)],k);
 const circ=(x,y,r,k='metal')=>P.push({t:'circle',c:xy(x,y),r:rounded(r),...STYLE[k]});
 const text=(x,y,s,h=.021,k='text')=>P.push({t:'text',p:xy(x,y),s,h,rot:0,...STYLE[k]});
 function xcut(x,y,w,h){rect(x,y,w,h,'wood');line(xy(x,y),xy(x+w,y+h),'wood');line(xy(x+w,y),xy(x,y+h),'wood')}
 function hatch(polyline,spacing=.035,angle=45,k='hatch'){
  const a=angle*Math.PI/180,u=[Math.cos(a),Math.sin(a)],n=[-u[1],u[0]],dot=(p,q)=>p[0]*q[0]+p[1]*q[1];
  const N=polyline.map(p=>dot(p,n));for(let h=Math.ceil(Math.min(...N)/spacing)*spacing;h<Math.max(...N)+1e-9;h+=spacing){
   const hits=[];for(let i=0;i<polyline.length;i++){const a=polyline[i],b=polyline[(i+1)%polyline.length],da=dot(a,n)-h,db=dot(b,n)-h;if((da>0)===(db>0))continue;const t=da/(da-db);hits.push(dot([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],u))}
   hits.sort((a,b)=>a-b);for(let j=0;j+1<hits.length;j+=2)line([u[0]*hits[j]+n[0]*h,u[1]*hits[j]+n[1]*h],[u[0]*hits[j+1]+n[0]*h,u[1]*hits[j+1]+n[1]*h],k);
  }
 }
 function hatrect(x,y,w,h,spacing=.035,angle=45,k='hatch',outline='cut'){
  const pts=[xy(x,y),xy(x+w,y),xy(x+w,y+h),xy(x,y+h)];poly(pts,outline);hatch(pts,spacing,angle,k);
 }
 function batt(x,y,w,h){
  rect(x,y,w,h,'hatch');const rows=Math.max(2,Math.floor(h/.035));
  const V=[];for(let j=0;j<=rows*4;j++){const a=j/4,z=y+h*j/(rows*4);V.push(xy(x+w*.5+Math.sin(a*Math.PI*2)*w*.35,z))}poly(V,'hatch',false)
 }
 function membrane(points){poly(points,'membrane',false)}
 function arrow(a,b,k='guide'){line(a,b,k);const v=[a[0]-b[0],a[1]-b[1]],m=Math.hypot(...v);if(!m)return;const x=v[0]/m,y=v[1]/m,d=.018;line(b,[b[0]+d*(x-.4*y),b[1]+d*(y+.4*x)],k);line(b,[b[0]+d*(x+.4*y),b[1]+d*(y-.4*x)],k)}
 function dimH(x0,x1,y,label){line([x0,y],[x1,y],'guide');for(const x of [x0,x1])line([x-.012,y-.015],[x+.012,y+.015],'guide');text((x0+x1)/2-label.length*.0055,y+.017,label,.018)}
 function dimV(y0,y1,x,label){line([x,y0],[x,y1],'guide');for(const y of [y0,y1])line([x-.015,y-.012],[x+.015,y+.012],'guide');text(x+.023,(y0+y1)/2,label,.018)}
 function wrap(s,max=38){const out=[];let l='';for(const word of s.split(' ')){if(l&&l.length+1+word.length>max){out.push(l);l=word}else l+=(l?' ':'')+word}if(l)out.push(l);return out}
 function labels(items,x=1.10,y=1.0,gap=.066){
  let n=0;for(const {anchor,label} of items){const lines=wrap(label);const z=y-n*gap;const x0=x-.055,elbow=[x0,z+.006];line(anchor,elbow,'guide');line(elbow,[x-.009,z+.006],'guide');circ(anchor[0],anchor[1],.008,'guide');for(let k=0;k<lines.length;k++)text(x,z-k*.025,lines[k],.019);n+=Math.max(1,lines.length*.43+.66)}
 }
 function lapSiding(x,y,w,h){rect(x,y,w,h,'wood');for(let j=y+.04;j<y+h;j+=.05){line([x,j],[x+w,j-.012],'wood');line([x+w,j-.012],[x+w,j-.022],'wood')}}
 function wall(x,y,h,{outside=-1,plate=true}={}){
  // Concrete detail drawings use a representative 2x6 cavity, not a
  // specification. Layers are exact example thicknesses, outer side explicit.
  const core=5.5*I,gy=.5*I,osb=7/16*I,cl=.75*I;
  const ext=outside<0?x-osb:x+core,sid=outside<0?x-osb-cl:x+core+osb;
  batt(x,y,core,h);
  rect(outside<0?x+core:x-gy,y,gy,h,'cut');hatrect(ext,y,osb,h,.028,50,'hatch','cut');
  lapSiding(sid,y,cl,h);membrane([[outside<0?x-osb-.003:x+core+osb+.003,y],[outside<0?x-osb-.003:x+core+osb+.003,y+h]]);
  if(plate){xcut(x,y,core,1.5*I);xcut(x,y+h-1.5*I,core,1.5*I)}
 }
 const note=(x,y)=>{text(x,y,'ILLUSTRATIVE REFERENCE ONLY - NOT FOR CONSTRUCTION',.025,'warning');text(x,y-.035,'VERIFY MATERIALS, STRUCTURE, WATER / AIR CONTROL AND LOCAL REQUIREMENTS',.016,'warning')};
 return {P,title,line,poly,rect,circ,text,xcut,hatch,hatrect,batt,membrane,arrow,dimH,dimV,labels,lapSiding,wall,note};
}
function slab(){
 const d=drawing('MONOLITHIC SLAB-ON-GRADE / EDGE'),{line,poly,rect,circ,text,xcut,hatrect,hatch,membrane,arrow,dimV,labels,wall,note}=d;
 // Slab top z=0, 4in slab, thickened illustrative perimeter with no
 // mandated footing depth. Outside finished grade is separately graphic.
 const z=-4*I,soil=-.44;
 const slab=[[-.04,0],[.91,0],[.91,z],[.31,z],[.15,-.34],[-.065,-.34],[-.065,-.04]];
 poly(slab,'concrete');hatch(slab,.038,35);hatch(slab,.07,115);
 // representative reinforcement wire grid shown schematic, no diameter or location design.
 line([.09,-.052],[.89,-.052],'metal');for(let x=.12;x<.89;x+=.12)circ(x,-.052,.007,'metal');
 hatrect(.31,z-4*I,.60,4*I,.025,50,'hatch','soil');membrane([[.31,z-.003],[.91,z-.003]]);
 hatrect(-.11,-.34,2*I,.29,.026,135,'hatch','cut'); // continuous example rigid foam
 const ground=[[-.56,-.13],[-.12,-.05],[-.12,soil],[-.56,soil]];poly(ground,'soil');hatch(ground,.06,-30);
 for(let x=-.55;x<-.13;x+=.07)line([x,-.15+(x+.55)*.19],[x+.015,-.18+(x+.55)*.19],'soil');
 wall(0,0,.61,{plate:false});xcut(0,0,5.5*I,1.5*I);membrane([[-.005,-.006],[.145,-.006]]);
 // illustrative anchorage (not a size/spacing or embedment schedule).
 line([.068,.055],[.068,-.18],'metal');poly([[.065,-.18],[.065,-.20],[.128,-.20]],'metal',false);rect(.045,.035,.045,.007,'metal');circ(.068,.052,.008,'metal');
 membrane([[-.065,.002],[-.018,.016],[.143,.016]]);
 arrow([-.14,-.075],[-.42,-.125],'guide');text(-.55,-.03,'GRADE / DRAINAGE',.017);
 dimV(z,0,.95,'4 IN SLAB');dimV(z-4*I,z,.95,'4 IN FILL');
 text(-.58,.76,d.title,.030);labels([
 {anchor:[.07,.45],label:'2X6 STUD WALL - SAMPLE ASSEMBLY'},
 {anchor:[.09,.025],label:'PRESSURE-TREATED 2X6 SILL PLATE'},
 {anchor:[.068,-.13],label:'ANCHOR BOLT - SIZE / SPACING / EMBEDMENT PER STRUCTURAL DESIGN'},
 {anchor:[-.027,.01],label:'SILL SEALER / TERMITE SHIELD WHERE REQUIRED'},
 {anchor:[.72,-.052],label:'4 IN SLAB; 6X6 W1.4/W1.4 WWM EXAMPLE - REINFORCEMENT VERIFY'},
 {anchor:[.64,z-.003],label:'10 MIL POLYETHYLENE VAPOR BARRIER - RETAIN CONTINUITY'},
 {anchor:[.63,z-.05],label:'4 IN COMPACTED GRANULAR FILL - EXAMPLE'},
 {anchor:[-.084,-.21],label:'2 IN RIGID FOAM XPS - INSTALLATION PER DESIGN'},
 {anchor:[.06,-.30],label:'THICKENED EDGE / FOUNDATION - VERIFY GEOTECHNICAL & STRUCTURAL'}
 ],1.17,.70,.095);note(-.58,-.53);return d.P
}
function platform(){
 const d=drawing('PLATFORM FRAMING / WALL-FLOOR JUNCTION'),{line,rect,xcut,hatrect,membrane,batt,dimV,labels,wall,text,note}=d;
 const core=5.5*I,joist=9.25*I,sub=.75*I,pt=1.5*I,z=.32;
 // The lower plate is double, and joist orientation is cut here; no spanning claim.
 wall(0,-.47,.47,{plate:false});xcut(0,0,core,pt);xcut(0,pt,core,pt);
 const f=2*pt; xcut(0,f,pt,joist);
 rect(pt,f,.83,joist,'wood');batt(pt+.04,f+.025,.78,joist-.05);
 // actual cut ends of floor joists are illustrated, rim board and sheathing are separate.
 line([pt,f],[.86,f],'wood');line([pt,f+joist],[.86,f+joist],'wood');
 hatrect(0,f+joist,.86,sub,.035,50,'hatch','wood');line([.42,f+joist],[.42,f+joist+sub],'wood');
 const top=f+joist+sub;wall(0,top,.54,{plate:false});xcut(0,top,core,pt);
 // Continuous sheathing, WRB, and siding across band board.
 hatrect(-7/16*I,.0,7/16*I,top,.035,45,'hatch','wood');membrane([[-.015,-.45],[-.015,top+.5]]);
 d.lapSiding(-.03,0,.016,top);
 line([.15,f-.007],[.86,f-.007],'cut');line([.15,f-.02],[.86,f-.02],'cut');
 dimV(f,f+joist,.90,'9-1/4 IN ACTUAL');dimV(f+joist,top,.90,'3/4 IN');
 text(-.43,.91,d.title,.030);labels([
 {anchor:[.07,top+.38],label:'2X6 ABOVE - CHECK LOAD PATH AND CONNECTIONS'},
 {anchor:[-.02,top+.3],label:'FIBER CEMENT LAP SIDING / WRB'},
 {anchor:[-.007,top+.17],label:'7/16 IN OSB WALL SHEATHING'},
 {anchor:[.56,top-.009],label:'3/4 IN T&G SUBFLOOR - EXAMPLE'},
 {anchor:[.4,f+.11],label:'2X10 WOOD FLOOR JOISTS AT 16 IN O.C. - ILLUSTRATIVE ONLY'},
 {anchor:[.019,f+.13],label:'2X10 RIM JOIST / BAND BOARD - VERIFY'},
 {anchor:[.07,.027],label:'DOUBLE 2X6 TOP PLATE'},
 {anchor:[.07,-.23],label:'FIBERGLASS BATT - R-19/R-21 EXAMPLE; VERIFY CLIMATE AND DESIGN'}
 ],1.15,.83,.105);note(-.43,-.56);return d.P
}
function eave(){
 const d=drawing('ROOF EAVE / SOFFIT'),{line,poly,rect,xcut,hatch,membrane,arrow,batt,wall,text,labels,circ,note}=d;
 wall(0,-.72,.72,{plate:false});xcut(0,-1.5*I,5.5*I,1.5*I);xcut(0,0,5.5*I,1.5*I);
 const roof=x=>.17+.46*x,start=-.58,end=.93,depth=7.25*I,sh=.5*I;
 const r=[xy(start,roof(start)),xy(end,roof(end)),xy(end,roof(end)-depth),xy(start,roof(start)-depth)];
 poly(r,'wood');hatch(r,.07,30,'hatch');
 const sheet=[xy(start,roof(start)),xy(end,roof(end)),xy(end,roof(end)+sh),xy(start,roof(start)+sh)];poly(sheet,'wood');hatch(sheet,.055,100);
 membrane([[start,roof(start)+sh+.003],[end,roof(end)+sh+.003]]);
 for(let x=start;x<end;x+=.08){const z=roof(x)+sh+.007;line([x,z],[Math.min(x+.12,end),roof(Math.min(x+.12,end))+sh+.013],'cut');line([x,z],[x+.009,z+.009],'cut')}
 // fascia/gutter profile near eave. No structural connection assumed.
 rect(start-.038,roof(start)-.19,.038,.19,'wood');rect(start-.057,roof(start)-.20,.019,.22,'wood');
 poly([[start-.06,roof(start)-.012],[start-.13,roof(start)-.012],[start-.133,roof(start)-.092],[start-.09,roof(start)-.117],[start-.01,roof(start)-.118],[start+.01,roof(start)-.04]],'metal',false);
 line([start-.047,-.29],[0,-.29],'cut');line([start-.047,-.305],[0,-.305],'cut');for(let x=start+.03;x<-.08;x+=.075)line([x,-.295],[x+.03,-.295],'guide');
 // ceiling and air path/baffle; insulation visibly stops short of the eave.
 rect(.139,-.25,.70,.055,'cut');batt(.139,-.195,.65,.13);
 membrane([[.01,.057],[.27,.18],[.42,.255]]);
 arrow([-.22,-.25],[-.08,-.14],'membrane');arrow([-.08,-.14],[.18,.02],'membrane');
 poly([[.135,0],[.17,.06],[.23,.075]],'metal',false);circ(.15,.024,.009,'metal');
 text(-.75,.73,d.title,.030);labels([
 {anchor:[.72,roof(.72)+sh+.01],label:'ARCHITECTURAL ASPHALT SHINGLES - SAMPLE'},
 {anchor:[.49,roof(.49)+sh+.002],label:'SYNTHETIC UNDERLAYMENT / ICE-WATER SHIELD AS REQUIRED'},
 {anchor:[.68,roof(.68)+.006],label:'1/2 IN CDX PLYWOOD / OSB SHEATHING'},
 {anchor:[.46,roof(.46)-depth*.55],label:'2X8 RAFTER AT 24 IN O.C. EXAMPLE; VERIFY STRUCTURE / TRUSS'},
 {anchor:[.24,.17],label:'INSULATION BAFFLE / VENTILATION PATH'},
 {anchor:[.17,.06],label:'CONNECTOR / HURRICANE TIE PER STRUCTURAL DESIGN'},
 {anchor:[start-.055,roof(start)-.07],label:'2X6 SUB-FASCIA, 1X8 FASCIA, ALUMINUM GUTTER - EXAMPLE'},
 {anchor:[-.31,-.298],label:'VENTED SOFFIT WHERE REQUIRED BY DESIGN'},
 {anchor:[.5,-.14],label:'INSULATION - VERIFY CLIMATE / AIR BARRIER'}
 ],1.13,.68,.105);note(-.75,-.80);return d.P
}
function windowFlashing(){
 const d=drawing('WINDOW HEAD / JAMB / SILL FLASHING'),{line,poly,rect,xcut,hatrect,wall,membrane,arrow,text,labels,circ,note}=d;
 const core=5.5*I;
 function assembly(y,name){text(-.40,y+.16,name,.024);hatrect(0,y-.095,core,.13,.021,45,'hatch','wood');hatrect(-.011,y-.095,.011,.13,.013,45,'hatch','wood');rect(core,y-.095,.0127,.13,'cut');rect(-.032,y-.095,.017,.13,'cut');membrane([[-.013,y-.095],[-.013,y+.035]])}
 // Head cross-section: overhanging drip cap lapped under the WRB above.
 assembly(.62,'HEAD SECTION');
 rect(.029,.475,.083,.046,'metal');rect(.044,.426,.017,.050,'glazing');line([.049,.426],[.049,.476],'glazing');line([.056,.426],[.056,.476],'glazing');
 poly([[-.06,.521],[-.03,.515],[.02,.526],[.02,.577]],'metal',false);
 membrane([[-.014,.65],[-.014,.555],[.013,.555],[.013,.58]]);
 rect(.11,.50,.028,.026,'hatch');circ(-.001,.528,.007,'metal');
 // Jamb cross-section: glazing frame, flexible flashing tape and two-stage joint.
 assembly(.12,'JAMB SECTION');
 rect(.025,-.008,.088,.053,'metal');rect(.050,-.06,.022,.052,'glazing');line([.056,-.06],[.056,-.008],'glazing');line([.066,-.06],[.066,-.008],'glazing');
 membrane([[-.014,.15],[-.014,.05],[.029,.05],[.029,.024]]);
 circ(.015,.037,.008,'metal');line([.003,.037],[.012,.037],'metal');rect(.112,.022,.026,.018,'hatch');
 // Sill pan with upturn and uninterrupted drainage toward outside.
 assembly(-.42,'SILL SECTION');
 rect(.025,-.39,.088,.055,'metal');rect(.045,-.335,.022,.085,'glazing');
 membrane([[.14,-.32],[.14,-.406],[.025,-.406],[-.035,-.429],[-.066,-.429]]);
 arrow([.027,-.411],[-.06,-.437],'membrane');circ(.015,-.392,.009,'metal');rect(.112,-.390,.029,.019,'hatch');
 poly([[-.05,-.44],[-.075,-.438],[-.075,-.449]],'metal',false);
 text(-.43,.86,d.title,.030);labels([
 {anchor:[-.014,.615],label:'HEAD WRB LAPPED OVER FLASHING'},
 {anchor:[-.034,.516],label:'METAL DRIP CAP / HEAD FLASHING - END DAMS PER SYSTEM'},
 {anchor:[.123,.513],label:'LOW-EXPANSION WINDOW / DOOR FOAM - PER MANUFACTURER'},
 {anchor:[-.014,.058],label:'JAMB SELF-ADHERED FLASHING TAPE'},
 {anchor:[.012,.037],label:'BACKER ROD AND EXTERIOR-GRADE SEALANT'},
 {anchor:[.052,-.024],label:'FRAME / GLAZING - VERIFY PRODUCT'},
 {anchor:[.14,-.38],label:'SELF-ADHERED SILL PAN FLASHING WITH UPTURN'},
 {anchor:[-.035,-.43],label:'KEEP SILL DRAINAGE PATH OPEN TO EXTERIOR'},
 {anchor:[.123,-.38],label:'INTERIOR AIR SEAL / FRAME CLEARANCE PER MANUFACTURER'}
 ],.48,.77,.112);note(-.43,-.72);return d.P
}
export const US_DETAIL_DEFINITIONS=Object.freeze([
 ['ref-us-slab-on-grade','Monolithic slab-on-grade / edge','Losa monolítica sobre terreno',8,slab],
 ['ref-us-platform-framing','Platform framing wall / floor','Entramado de madera entrepiso / muro',8,platform],
 ['ref-us-roof-eave','Roof eave / ventilated soffit','Alero / sofito de cubierta',8,eave],
 ['ref-us-window-flashing','Window head / jamb / sill flashing','Babeta de ventana dintel / jamba / alféizar',4,windowFlashing]
]);
const ascii=s=>String(s).replace(/[^\x20-\x7e]/g,' ');
export function usDetailDXF(id){
 const q=US_DETAIL_DEFINITIONS.find(r=>r[0]===id);if(!q)throw Error('unknown reference');const P=q[4](),out=[],p=(...a)=>out.push(...a.map(String)),L=new Map([['0',{w:.25,color:'#ffffff'}],...P.map(e=>[e.layer,e])]),n=v=>Number(v.toFixed(8));
 p(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,6,9,'$MEASUREMENT',70,1,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'LTYPE',70,1,0,'LTYPE',2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB',0,'TABLE',2,'LAYER',70,L.size);
 for(const [name,s] of L)p(0,'LAYER',2,name,70,0,62,7,420,parseInt(s.color.slice(1),16),6,'CONTINUOUS',370,Math.round(s.w*100));p(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
 for(const e of P){
  const h=(type)=>p(0,type,8,e.layer,370,Math.round(e.w*100),420,parseInt(e.color.slice(1),16));
  if(e.t==='line'){h('LINE');p(10,n(e.a[0]),20,n(e.a[1]),30,0,11,n(e.b[0]),21,n(e.b[1]),31,0)}
  else if(e.t==='polyline'){h('LWPOLYLINE');p(90,e.points.length,70,e.closed?1:0);for(const a of e.points)p(10,n(a[0]),20,n(a[1]))}
  else if(e.t==='circle'){h('CIRCLE');p(10,n(e.c[0]),20,n(e.c[1]),30,0,40,n(e.r))}
  else if(e.t==='text'){h('TEXT');p(10,n(e.p[0]),20,n(e.p[1]),30,0,40,n(e.h),1,ascii(e.s),50,0)}
 }
 p(0,'ENDSEC',0,'EOF');return out.join('\r\n')+'\r\n';
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function usDetailSVG(P){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 const bounds=(p)=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])};
 for(const p of P){if(p.t==='line'){bounds(p.a);bounds(p.b)}else if(p.t==='polyline')p.points.forEach(bounds);else if(p.t==='circle'){bounds([p.c[0]-p.r,p.c[1]-p.r]);bounds([p.c[0]+p.r,p.c[1]+p.r])}else{bounds(p.p);bounds([p.p[0]+.65*p.s.length*p.h,p.p[1]+p.h])}}
 const m=.04,r=v=>Number(v.toFixed(6)),a=p=>r(p[0])+','+r(-p[1]),sh=P.map(p=>{
  const sty='stroke="'+p.color+'" stroke-width="'+(p.w*.008)+'" fill="none" vector-effect="none"';
  if(p.t==='line')return '<line x1="'+r(p.a[0])+'" y1="'+r(-p.a[1])+'" x2="'+r(p.b[0])+'" y2="'+r(-p.b[1])+'" '+sty+'/>';
  if(p.t==='polyline')return '<'+(p.closed?'polygon':'polyline')+' points="'+p.points.map(a).join(' ')+'" '+sty+'/>';
  if(p.t==='circle')return '<circle cx="'+r(p.c[0])+'" cy="'+r(-p.c[1])+'" r="'+p.r+'" '+sty+'/>';
  return '<text x="'+r(p.p[0])+'" y="'+r(-p.p[1])+'" font-family="Arial,sans-serif" font-size="'+p.h+'" fill="'+p.color+'">'+esc(p.s)+'</text>'
 }).join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[r(x0-m),r(-y1-m),r(x1-x0+2*m),r(y1-y0+2*m)].join(' ')+'"><rect x="'+r(x0-m)+'" y="'+r(-y1-m)+'" width="'+r(x1-x0+2*m)+'" height="'+r(y1-y0+2*m)+'" fill="white"/>'+sh+'</svg>';
}
export function usReferenceRows(){
 return US_DETAIL_DEFINITIONS.map(([id,en,es,scale,make])=>{const primitives=make();return{id,en,es,scale:'1:'+scale,tags:['USA','A-501','wood framing','details','imperial'],group:'us',status:'schematic-reference',file:'/assets/arq-details/v1/'+id+'.dxf',image:'/assets/arq-details/v1/'+id+'.svg',primitives,sourceEntityCount:primitives.length,hatchCount:0}})
}
