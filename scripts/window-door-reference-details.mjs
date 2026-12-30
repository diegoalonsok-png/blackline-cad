/* Original schematic construction details, based on user-supplied reference
 * drawings. Model metres, y-up; only dimensions explicitly noted in the
 * reference are labelled as reference dimensions. Not fabrication drawings. */
const W={cut:.5,frame:.28,glass:.18,hidden:.13,hatch:.13,dim:.13,text:.18,note:.18};
const L={cut:'A-DET-CORTE',frame:'A-DET-MARCO',glass:'A-DET-VIDRIO',hidden:'A-DET-OCULTO',hatch:'A-DET-SOMBREADO',dim:'A-DET-COTAS',text:'A-DET-TEXTO',note:'A-DET-AVISO'};
const C={cut:'#263039',frame:'#4b5964',glass:'#408597',hidden:'#687887',hatch:'#9c8872',dim:'#6c7780',text:'#263039',note:'#a4502c'};
const rnd=x=>+x.toFixed(6),pt=p=>p.map(rnd);
function builder(spec){
 const P=[],add=(t,obj,k)=>P.push({t,...obj,layer:L[k],w:W[k],...(k==='hidden'?{dash:true}:{})});
 const line=(x,y,X,Y,k='frame')=>{if(Math.hypot(X-x,Y-y)>1e-8)add('line',{a:pt([x,y]),b:pt([X,Y])},k)};
 const poly=(p,closed=false,k='frame')=>add('polyline',{points:p.map(pt),closed},k);
 const box=(x,y,w,h,k='frame')=>poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],true,k);
 const circle=(x,y,r,k='frame')=>add('circle',{c:pt([x,y]),r:rnd(r)},k);
 const text=(x,y,s,h=.035,k='text',al=false,rot=0)=>add('text',{p:pt([x,y]),s,h:rnd(h),al,rot},k);
 const dimH=(x,X,y,off,s,h=.035)=>{const a=y+off,t=h*.34;line(x,y,x,a+Math.sign(off)*h*.5,'dim');line(X,y,X,a+Math.sign(off)*h*.5,'dim');line(x,a,X,a,'dim');for(const u of [x,X])line(u-t,a-t,u+t,a+t,'dim');text((x+X)/2,a+h*.45,s,h,'dim',true)};
 const dimV=(y,Y,x,off,s,h=.035)=>{const a=x+off,t=h*.34;line(x,y,a+Math.sign(off)*h*.5,y,'dim');line(x,Y,a+Math.sign(off)*h*.5,Y,'dim');line(a,y,a,Y,'dim');for(const v of [y,Y])line(a-t,v-t,a+t,v+t,'dim');text(a-h*.45,(y+Y)/2,s,h,'dim',true,90)};
 // Edit-ready hatch strokes clipped to the material rectangle, no proprietary patterns.
 const hatch=(x,y,w,h,step=.028)=>{for(let i=-h;i<w;i+=step){const a=Math.max(0,-i),b=Math.min(h,w-i);if(b-a>1e-7)line(x+i+a,y+a,x+i+b,y+b,'hatch')}};
 const material=(x,y,w,h,step=.025)=>{box(x,y,w,h,'cut');hatch(x,y,w,h,step)};
 const arrow=(x,y,X,Y,k='dim')=>{line(x,y,X,Y,k);const d=Math.hypot(X-x,Y-y),u=[(X-x)/d,(Y-y)/d],v=[-u[1],u[0]],a=Math.min(.045,d*.23);poly([[X,Y],[X-u[0]*a+v[0]*a*.42,Y-u[1]*a+v[1]*a*.42],[X-u[0]*a-v[0]*a*.42,Y-u[1]*a-v[1]*a*.42]],true,k)};
 const leader=(x,y,X,Y,s,h=.026)=>{line(x,y,X,Y,'dim');line(X,Y,X+h*1.2,Y,'dim');text(X+h*1.45,Y-h*.28,s,h)};
 const arc=(x,y,r,a,b,k='frame')=>poly(Array.from({length:25},(_,i)=>{const q=(a+(b-a)*i/24)*Math.PI/180;return [x+r*Math.cos(q),y+r*Math.sin(q)]}),false,k);
 const label=(x,y,s,h=.044)=>text(x,y,s,h,'text',true);
 const title=(x,y,s,h=.06)=>text(x,y,s,h,'text');
 const note=(x,y,s,h=.027)=>text(x,y,s,h,'note');
 const glazed=(x,y,w,h,n=2)=>{box(x,y,w,h,'cut');const f=.055;for(let i=0;i<n;i++){const a=x+i*w/n,b=w/n;box(a+f/2,y+f/2,b-f,h-f,'frame');box(a+f,y+f,b-2*f,h-2*f,'glass');line(a+b*.3,y+h*.35,a+b*.43,y+h*.48,'glass');line(a+b*.3,y+h*.5,a+b*.43,y+h*.63,'glass');}for(let i=1;i<n;i++)line(x+i*w/n,y,x+i*w/n,y+h,'cut')};
 const finish=()=>({...spec,category:'detail',drawingType:'technical-detail',reviewStatus:'schematic-reference',status:'schematic-reference',provenance:'Original Blackline CAD schematic, based on user-supplied reference image; no proprietary manufacturer profile; verify against project and relevant technical documentation.',primitives:P});
 return {P,line,poly,box,circle,text,dimH,dimV,hatch,material,arrow,leader,arc,label,title,note,glazed,finish};
}
function aluSlider(){
 const b=builder({id:'ref-alu-slide-1800',es:'Ventana aluminio corrediza 2 hojas - 1800 x 2200',en:'Two-leaf aluminium glazed slider - 1800 x 2200',scale:'1:20',tags:'detalle carpinteria aluminio ventana corrediza dos hojas vidrio elevacion planta corte sliding aluminium window door reference',referenceDimensions:{openingWidthM:1.8,openingHeightM:2.2,glassNote:'6 mm reference; composition not verified'}});
 const {line,box,glazed,dimH,dimV,arrow,label,title,note,material,leader}=b;
 title(0,3.15,'D04 | ALUMINIO CORREDIZO · 2 HOJAS');
 glazed(0,.8,1.8,2.2,2);arrow(.3,1.9,.73,1.9);arrow(1.5,1.9,1.07,1.9);box(.76,1.72,.035,.18);box(1.005,1.72,.035,.18);
 dimH(0,1.8,.8,-.16,'1800');dimV(.8,3,0,-.17,'2200');label(.9,.45,'ALZADO / ELEVATION');
 box(0,.12,1.8,.14,'cut');line(0,.18,1.8,.18,'glass');line(0,.23,1.8,.23,'glass');box(.05,.155,.87,.027);box(.88,.205,.87,.027);label(.9,-.055,'PLANTA / PLAN');
 const x=2.38;material(x,.8,.23,.17);material(x,2.83,.23,.17);box(x+.1,.97,.055,1.86,'cut');line(x+.126,1.01,x+.126,2.79,'glass');box(x+.075,.97,.105,.06);box(x+.075,2.77,.105,.06);
 leader(x+.13,2.1,x+.32,2.28,'Vidrio ref. 6 mm');leader(x+.18,1.0,x+.32,1.22,'Guía esquemática');label(x+.15,.45,'CORTE / SECTION');
 note(0,-.25,'Ref. 1800 x 2200 mm; vidrio 6 mm según nota, composición a verificar.',.033);note(0,-.32,'ESQUEMA ORIGINAL · perfiles, sellos y fijaciones a verificar · NO APTO PARA OBRA',.027);
 return b.finish();
}
function aluVertical(){
 const b=builder({id:'ref-alu-vertical-section',es:'Corte vertical ventana aluminio - dintel y antepecho',en:'Aluminium window vertical head and sill section',scale:'1:10',tags:'detalle ventana aluminio corte vertical dintel antepecho vierteaguas premarco madera tapajunta flashing head sill reveal aluminium',referenceDimensions:{scale:'not stated; schematic extents'}});
 const {line,box,material,poly,leader,label,title,note,arrow}=b;
 title(0,1.16,'VENTANA ALUMINIO | DINTEL + ANTEPECHO',.041);
 material(0,.77,.38,.22,.024);box(.38,.77,.055,.17,'cut');box(.39,.69,.11,.08,'cut');line(.443,.69,.443,.35,'glass');
 poly([[.11,.77],[.11,.72],[.39,.72],[.41,.69]],false,'cut');box(.435,.74,.035,.06);box(.36,.69,.02,.09);
 leader(.18,.72,.57,.92,'Babeta / flashing');leader(.39,.79,.57,.82,'Premarco / reveal');leader(.443,.62,.57,.68,'Vidrio / glass');
 material(0,.05,.38,.22,.024);box(.38,.27,.12,.08,'cut');box(.405,.35,.075,.075,'frame');line(.443,.35,.443,.52,'glass');
 poly([[.02,.30],[.16,.30],[.40,.27],[.53,.245],[.53,.22]],false,'cut');arrow(.27,.31,.16,.28);
 box(.38,.16,.035,.12);leader(.14,.30,.57,.43,'Vierteaguas / sill');leader(.42,.32,.57,.32,'Marco / frame');leader(.397,.18,.57,.21,'Tapajunta / trim');
 label(.2,.635,'DINTEL',.027);label(.2,.015,'ANTEPECHO',.027);
 note(0,-.10,'Geometría esquemática; referencia sin escala completa.',.026);note(0,-.15,'Verificar sellado, anclaje, estanqueidad y dimensiones. NO APTO PARA OBRA.',.023);
 return b.finish();
}
function timberTilt(){
 const b=builder({id:'ref-timber-tilt-turn',es:'Ventana oscilobatiente angosta - revestimiento madera',en:'Narrow tilt-turn window - timber cladding reveal',scale:'1:20',tags:'detalle ventana oscilobatiente madera revestimiento aislacion jamb tilt turn casement narrow timber insulated',referenceDimensions:{openingWidthM:.83,heightNote:'approximately 1.75–1.79 m; drawn at 1.75 m nominal, verify'}});
 const {line,box,glazed,material,poly,dimH,dimV,label,title,note,leader}=b;
 title(0,2.47,'VENTANA ANGOSTA | OSCILOBATIENTE',.050);
 glazed(0,.55,.83,1.75,1);poly([[.065,.615],[.765,1.425],[.065,2.235]],false,'hidden');poly([[.065,.615],[.415,2.235],[.765,.615]],false,'hidden');
 dimH(0,.83,.55,-.125,'830');dimV(.55,2.30,0,-.13,'~1750-1790');label(.415,.30,'ALZADO',.04);
 const X=1.25;material(X,.64,.22,1.48,.045);for(let y=.68;y<2.1;y+=.14)box(X-.045,y,.037,.125,'frame');box(X+.235,.65,.07,1.46,'cut');
 box(X+.305,.72,.075,1.31,'frame');line(X+.349,.76,X+.349,1.99,'glass');
 leader(X-.020,1.85,X+.48,2.13,'Revestimiento madera',.034);leader(X+.12,1.50,X+.48,1.68,'Aislación',.034);leader(X+.265,.98,X+.48,1.15,'Marco esquemático',.034);label(X+.16,.3,'JAMBA / JAMB',.04);
 note(0,.075,'Ancho ref. 830 mm; altura aprox. 1750-1790 mm (lectura incierta).',.031);note(0,-.005,'Dibujado H nominal 1750 mm; verificar medidas y herrajes. NO APTO PARA OBRA.',.027);
 return b.finish();
}
function woodDoor(){
 const b=builder({id:'ref-wood-door-900',es:'Puerta madera moderna - 900 x 2100',en:'Modern timber door - 900 x 2100',scale:'1:20',tags:'detalle carpinteria puerta madera abatible hoja marco jamb plan elevation section timber swing door',referenceDimensions:{openingWidthM:.9,openingHeightM:2.1,leafThicknessM:.04,wallThicknessM:.20,frameDepthM:.10}});
 const {line,box,poly,dimH,dimV,arc,material,leader,label,title,note,circle}=b;
 title(0,2.98,'PUERTA MADERA | 900 x 2100',.054);
 box(0,.7,.9,2.1,'cut');box(.045,.7,.81,2.045,'frame');for(let x=.12;x<.8;x+=.14)line(x,.75,x,2.7,'hatch');circle(.78,1.72,.019);line(.78,1.72,.69,1.72);dimH(0,.9,.7,-.12,'900');dimV(.7,2.8,0,-.14,'2100');label(.45,.43,'ALZADO',.04);
 const planStart=b.P.length;material(0,-.16,.33,.2,.035);material(1.23,-.16,.30,.2,.035);box(.33,-.11,.055,.10,'cut');box(1.175,-.11,.055,.10,'cut');box(.385,-.11,.79,.04,'frame');box(.385,-.11,.04,.79,'frame');arc(.385,-.11,.79,0,90,'hidden');label(.8,-.32,'PLANTA',.04);
 dimH(.33,1.23,-.16,-.08,'900',.028);dimV(-.16,.04,0,-.105,'200',.027);leader(.405,.54,1.02,.55,'Hoja ref. 40 mm',.032);
 // Separate stacked plan from elevation: this is a drawing layout translation only.
 const dy=-.55,shift=p=>{p[1]=rnd(p[1]+dy)};for(const q of b.P.slice(planStart)){if(q.t==='line'){shift(q.a);shift(q.b)}else if(q.t==='polyline')q.points.forEach(shift);else if(q.t==='circle')shift(q.c);else if(q.t==='text')shift(q.p)}
 const X=1.69;material(X,.70,.20,2.10,.065);box(X+.045,.70,.10,2.10,'cut');box(X+.075,.70,.04,2.045,'frame');dimH(X+.045,X+.145,2.8,.15,'100',.032);dimH(X+.075,X+.115,.7,-.15,'40',.026);label(X+.11,.43,'CORTE',.038);
 note(0,-1.04,'Ref. marco 100 mm, muro 200 mm, hoja 40 mm. Ajustar encuentro y herrajes.',.033);note(0,-1.11,'Esquema orientativo · verificar proyecto y fabricante · NO APTO PARA OBRA',.028);
 return b.finish();
}
function steelSlider(){
 const b=builder({id:'ref-steel-slide-3000',es:'Corrediza acero vidriada - 4 paños 3000 x 2400',en:'Four-panel steel glazed slider - 3000 x 2400',scale:'1:20',tags:'detalle puerta ventana acero hierro corrediza cuatro paños central riel rueda steel slider four panels glazing track',referenceDimensions:{openingWidthM:3,openingHeightM:2.4,panelWidthM:.75,profileNote:'50 x 50 indicative; bottom 80 x 50; glazing 6/16/6 reference only'}});
 const {line,box,glazed,dimH,dimV,arrow,label,title,note,material,poly,circle,leader}=b;
 title(0,3.5,'CORREDIZA ACERO | 4 PAÑOS',.065);
 glazed(0,.85,3,2.4,4);arrow(1.26,1.96,.86,1.96);arrow(1.74,1.96,2.14,1.96);for(let i=0;i<4;i++)dimH(i*.75,(i+1)*.75,.85,-.12,'750',.04);dimH(0,3,.85,-.28,'3000',.045);dimV(.85,3.25,0,-.18,'2400',.045);label(1.5,.40,'ALZADO · CENTRALES CORREDIZAS',.043);
 box(0,.1,3,.17,'cut');for(let i=0;i<4;i++){const x=i*.75,y=.13+(i%2)*.07;box(x+.02,y,.71,.04);line(x+.04,y+.02,x+.71,y+.02,'glass')}label(1.5,-.02,'PLANTA / GUÍAS',.038);
 const X=3.45;material(X,.85,.38,.12,.025);box(X+.08,.97,.22,.045,'cut');box(X+.16,1.015,.08,.05,'cut');box(X+.175,1.065,.05,.05,'cut');circle(X+.2,1.014,.022);line(X+.2,1.115,X+.2,1.55,'glass');leader(X+.2,1.015,X+.42,1.12,'Rueda / roller',.034);leader(X+.23,.985,X+.42,.84,'Riel enrasado',.034);leader(X+.20,1.115,X+.42,1.42,'Perfil ref. 50x50',.034);label(X+.24,.55,'CORTE RIEL',.04);
 note(0,-.22,'Ref. perfil 50x50; inferior 80x50 mm; acristalamiento 6/16/6 (verificar).',.036);note(0,-.30,'No es perfil de fabricación. Verificar cargas, ruedas, drenaje y sellos. NO APTO PARA OBRA.',.028);
 return b.finish();
}
function ventTimber(){
 const b=builder({id:'ref-ventilated-timber-window',es:'Ventana con fachada ventilada madera - dintel, alféizar, jamba',en:'Window in ventilated timber cladding - head, sill, jamb',scale:'1:10',tags:'detalle constructivo ventana fachada ventilada revestimiento madera alfeizar dintel jamba timber ventilated cladding sill jamb head',referenceDimensions:{frameM:[.027,.044],ventilationGapNote:'5–10 mm reference; verify'}});
 const {line,box,material,poly,leader,arrow,dimH,dimV,label,title,note}=b;
 title(0,.88,'FACHADA MADERA VENTILADA | 3 ENCUENTROS',.043);
 for(let i=0;i<3;i++){const x=i*.78;material(x,.16,.18,.54,.025);box(x+.195,.16,.028,.54,'cut');for(let y=.16;y<.69;y+=.075)box(x+.235,y,.024,.061,'frame');line(x+.226,.18,x+.226,.68,'hidden');}
 const X=.0;box(X+.18,.51,.044,.027,'cut');box(X+.185,.245,.045,.266,'frame');line(X+.207,.245,X+.207,.49,'glass');poly([[X+.15,.57],[X+.20,.57],[X+.27,.54],[X+.29,.50]],false,'cut');arrow(X+.23,.64,X+.23,.56);leader(.29,.50,.33,.70,'Babeta',.022);// The tiny frame dimensions are shown in a clear same-scale reference inset, linked to the real frame rectangle.
 line(.224,.524,.43,.405,'dim');box(.45,.38,.044,.027,'cut');dimH(.45,.494,.407,.06,'44',.024);dimV(.38,.407,.45,-.045,'27',.022);label(.475,.30,'LISTÓN REF.',.022);label(.19,.10,'DINTEL',.031);
 const Y=.78;box(Y+.18,.30,.044,.027,'cut');box(Y+.18,.327,.045,.26,'frame');line(Y+.207,.33,Y+.207,.57,'glass');poly([[Y+.15,.30],[Y+.20,.30],[Y+.28,.26],[Y+.32,.25],[Y+.32,.22]],false,'cut');arrow(Y+.24,.22,Y+.24,.29);leader(Y+.30,.25,Y+.34,.43,'Goterón',.022);label(Y+.19,.10,'ALFÉIZAR',.031);
 const Z=1.56;box(Z+.18,.34,.044,.027,'cut');box(Z+.18,.367,.05,.24,'frame');line(Z+.207,.38,Z+.207,.58,'glass');poly([[Z+.16,.36],[Z+.25,.36],[Z+.28,.33]],false,'cut');leader(Z+.227,.49,Z+.33,.67,'Vent. 5-10 mm ref.',.021);label(Z+.19,.10,'JAMBA',.031);
 note(0,-.035,'Listón 27 x 44 mm y ventilación 5-10 mm: datos de referencia.',.028);note(0,-.09,'Sin escala completa de encuentro. Verificar barreras, cámara, fijación y agua.',.026);note(0,-.14,'NO APTO PARA OBRA · detalle esquemático original.',.024);
 return b.finish();
}
function monorail(){
 const b=builder({id:'ref-monorail-sill',es:'Ventana corrediza monorriel - antepecho y guía',en:'Monorail sliding window - sill and guide detail',scale:'1:10',tags:'detalle ventana corrediza monorriel antepecho riel deflector felpa rodamiento junta goma sliding monorail window sill brush gasket roller',referenceDimensions:{openingWidthNote:'1000–1200 mm mentioned for two leaves; scope unverified',maxHeightNote:'1200 mm reference maximum; not certified'}});
 const {line,box,poly,material,circle,leader,arrow,label,title,note}=b;
 title(0,.93,'MONORRIEL | ANTEPECHO Y GUÍA',.042);
 material(0,0,.49,.23,.027);box(.05,.23,.38,.075,'cut');
 poly([[.06,.305],[.06,.34],[.10,.34],[.10,.305],[.16,.305],[.16,.39],[.20,.39],[.20,.305],[.28,.305],[.28,.35],[.32,.35],[.32,.305],[.42,.305]],false,'frame');
 box(.16,.365,.15,.12,'cut');line(.22,.485,.22,.75,'glass');line(.235,.485,.235,.75,'glass');circle(.22,.365,.035);circle(.22,.365,.011);
 poly([[.1,.39],[.14,.39],[.14,.44],[.17,.44]],false,'cut');for(let i=0;i<5;i++)line(.30+i*.006,.44,.325+i*.006,.465,'hatch');box(.31,.485,.018,.034,'frame');
 poly([[.02,.245],[.09,.245],[.09,.275],[.13,.275]],false,'cut');arrow(.08,.32,.03,.30);
 leader(.135,.425,.58,.70,'Deflector');leader(.32,.46,.58,.60,'Felpa / brush');leader(.32,.50,.58,.50,'Junta / gasket');leader(.22,.365,.58,.40,'Rueda / roller');leader(.13,.28,.58,.27,'Vierteaguas');
 label(.25,-.05,'CORTE ESQUEMÁTICO ANTEPECHO',.028);
 note(0,-.14,'Ref. 2 hojas; ancho 1000-1200 mm, H máxima 1200 mm (alcance a verificar).',.026);note(0,-.19,'Perfiles no reproducen sistema comercial. Verificar espesores, sello y drenaje.',.025);note(0,-.24,'NO APTO PARA OBRA · esquema original.',.023);
 return b.finish();
}
function doorTypologies(){
 const b=builder({id:'ref-door-operation-typologies',es:'Cinco tipologías de puertas - abatibles y corredizas',en:'Five door operation types - hinged and sliding',scale:'1:50',tags:'detalle puerta tipologia puerta abatible simple doble corrediza dos hojas embutida bolsillo exterior elevation section plan single double hinged slider pocket external sliding',referenceDimensions:{scale:'Reference has no legible dimensions; all model geometry nominal and schematic only',families:['single hinged','double hinged','two sliding leaves','pocket sliding','surface sliding']}});
 const {line,box,poly,material,arc,arrow,circle,title,label,note}=b;
 title(0,8.48,'TIPOLOGÍAS DE PUERTAS / DOOR OPERATION TYPES',.14);
 const types=[['01 · ABATIBLE SIMPLE','single'],['02 · ABATIBLE DOBLE','double'],['03 · CORREDIZA 2 HOJAS','two'],['04 · CORREDIZA EMBUTIDA','pocket'],['05 · CORREDIZA EXTERIOR','surface']];
 for(let i=0;i<types.length;i++){const [name,k]=types[i],x=(i%3)*3.25,y=4.14-Math.floor(i/3)*4.14,w=k==='double'||k==='two'?1.50:.84,h=1.95,a=x+.18,p=y+1.19,z=x+2.60,leaf=k==='double'||k==='two'?w/2:w;
  label(x+1.55,y+3.82,name,.11);label(a+w/2,y+3.45,'ALZADO',.095);label(z+.115,y+3.45,'CORTE',.095);
  box(a,p,w,h,'cut');box(a+.04,p+.04,w-.08,h-.08);if(k==='double'||k==='two')line(a+leaf,p+.04,a+leaf,p+h-.04,'cut');
  if(k==='single'||k==='double'){for(const u of k==='double'?[a+leaf-.10,a+leaf+.10]:[a+w-.10]){circle(u,p+.91,.018);line(u,p+.91,u+.045,p+.91)}poly([[a+.06,p+.06],[a+leaf-.06,p+h*.5],[a+.06,p+h-.06]],false,'hidden');if(k==='double')poly([[a+w-.06,p+.06],[a+leaf+.02,p+h*.5],[a+w-.06,p+h-.06]],false,'hidden')}
  else {box(a-.04,p+h+.02,w+.08,.045,'frame');if(k==='two'){arrow(a+leaf*.26,p+.99,a+leaf*.72,p+.99);arrow(a+w-leaf*.26,p+.99,a+w-leaf*.72,p+.99)}else{arrow(a+w*.22,p+.99,a+w*.74,p+.99);box(a+w+.055,p,w-.07,h,'hidden');if(k==='pocket'){material(a+w+.055,p,w-.07,.12,.075);material(a+w+.055,p+h-.10,w-.07,.10,.075)}else line(a,p+h+.09,a+2*w,p+h+.09,'frame')}}
  material(z,p+h,.24,.10,.045);material(z,p-.08,.24,.08,.045);box(z+.085,p,.051,h,'cut');if(k==='single'||k==='double')box(z+.055,p+h-.10,.115,.10);else{box(z+.035,p+h-.08,.15,.08);circle(z+.11,p+h-.10,.025);box(z+.055,p,.112,.05)}
  label(x+1.50,y+1.02,'PLANTA',.095);const bY=y+.12,xL=a-.12,xR=a+w,wY=.16;material(xL,bY,.12,wY,.05);material(xR,bY,.16,wY,.05);
  if(k==='single'||k==='double'){const r=leaf-.045;line(a,bY+.035,a,bY+.035+r,'frame');arc(a,bY+.035,r,0,90,'hidden');line(a,bY+.035,a+r,bY+.035,'hidden');if(k==='double'){line(a+w,bY+.035,a+w,bY+.035+r,'frame');arc(a+w,bY+.035,r,90,180,'hidden');line(a+w,bY+.035,a+w-r,bY+.035,'hidden')}}
  else if(k==='two'){box(a+.025,bY+.035,leaf-.02,.045);box(a+leaf-.006,bY+.10,leaf-.02,.045);arrow(a+.075,bY+.32,a+leaf-.10,bY+.32);arrow(a+w-.075,bY+.39,a+leaf+.10,bY+.39)}
  else {box(a+.02,bY+.035,w-.04,.047);const q=xR+.16;if(k==='pocket'){material(q,bY,w,.045,.06);material(q,bY+.115,w,.045,.06);box(q+.025,bY+.056,w-.05,.05,'hidden')}else{material(q,bY,w,.16,.07);box(q+.025,bY+.19,w-.05,.047,'hidden');line(a,bY+.25,q+w,bY+.25,'frame')}arrow(a+w*.3,bY+.35,a+w*.85,bY+.35)}
  if(i!==2&&i!==4)line(x+3.12,y,x+3.12,y+3.88,'dim');
 }
 note(0,-.20,'Sin cotas legibles en la referencia. Geometría nominal únicamente para comparar operaciones.',.10);
 note(0,-.36,'No define medidas, perfiles, herrajes, resistencias ni montaje. NO APTO PARA OBRA.',.10);
 return b.finish();
}
export function generatedDetails(){return [aluSlider(),aluVertical(),timberTilt(),woodDoor(),steelSlider(),ventTimber(),monorail(),doorTypologies()]}
export function bounds(d){const p=[];for(const q of d.primitives){if(q.t==='line')p.push(q.a,q.b);else if(q.t==='polyline')p.push(...q.points);else if(q.t==='circle')p.push([q.c[0]-q.r,q.c[1]-q.r],[q.c[0]+q.r,q.c[1]+q.r]);else if(q.t==='text'){const w=q.h*.58*q.s.length,a=q.al?-w/2:0;if(q.rot===90)p.push([q.p[0]-q.h,q.p[1]+a],[q.p[0]+q.h*.2,q.p[1]+a+w]);else p.push([q.p[0]+a,q.p[1]-q.h*.25],[q.p[0]+a+w,q.p[1]+q.h])}}return [Math.min(...p.map(x=>x[0])),Math.min(...p.map(x=>x[1])),Math.max(...p.map(x=>x[0])),Math.max(...p.map(x=>x[1]))]}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const layerKey=l=>Object.keys(L).find(k=>L[k]===l)||'frame';
export function previewSVG(d){const [x,y,X,Y]=bounds(d),pad=Math.max(X-x,Y-y)*.045,W0=X-x+2*pad,H0=Y-y+2*pad,f=Math.max(W0,H0)/550,sw=q=>Math.max(f*.35,q.w*f*1.7),xy=p=>p[0]+','+(-p[1]);let art='';for(const q of d.primitives){const k=layerKey(q.layer),col=C[k],sty=' stroke="'+col+'" stroke-width="'+rnd(sw(q))+'" fill="none" stroke-linecap="round" stroke-linejoin="round"'+(q.dash?' stroke-dasharray="'+rnd(f*2.5)+' '+rnd(f*1.8)+'"':'');if(q.t==='line')art+='<line x1="'+q.a[0]+'" y1="'+(-q.a[1])+'" x2="'+q.b[0]+'" y2="'+(-q.b[1])+'"'+sty+'/>';if(q.t==='polyline')art+='<'+(q.closed?'polygon':'polyline')+' points="'+q.points.map(xy).join(' ')+'"'+sty+'/>';if(q.t==='circle')art+='<circle cx="'+q.c[0]+'" cy="'+(-q.c[1])+'" r="'+q.r+'"'+sty+'/>';if(q.t==='text')art+='<text x="'+q.p[0]+'" y="'+(-q.p[1])+'" font-size="'+q.h+'" fill="'+col+'" font-family="Arial,sans-serif"'+(q.al?' text-anchor="middle"':'')+(q.rot?' transform="rotate('+(-q.rot)+' '+q.p[0]+' '+(-q.p[1])+')"':'')+'>'+esc(q.s)+'</text>'}
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[x-pad,-Y-pad,W0,H0].map(rnd).join(' ')+'" style="width:100%;height:142px;display:block;background:#fbf8f1" role="img" aria-label="'+esc(d.es)+'">'+art+'</svg>'}
const ascii=s=>s.replace(/[^\x20-\x7e]/g,c=>'\\U+'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0'));
export function detailDXF(d){const a=[],p=(...x)=>a.push(...x.map(String)),section=n=>p(0,'SECTION',2,n),end=()=>p(0,'ENDSEC'),f=rnd,block='BL_'+d.id.toUpperCase().replace(/[^A-Z0-9_]/g,'_'),[x,y,X,Y]=bounds(d);
 section('HEADER');p(9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,6,9,'$EXTMIN',10,x,20,y,30,0,9,'$EXTMAX',10,X,20,Y,30,0);end();
 section('TABLES');p(0,'TABLE',2,'LTYPE',70,2,0,'LTYPE',2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'LTYPE',2,'DASHED',70,0,3,'Dashed schematic',72,65,73,2,40,.06,49,.04,74,0,49,-.02,74,0,0,'ENDTAB');p(0,'TABLE',2,'LAYER',70,Object.keys(L).length+1,0,'LAYER',2,'0',70,0,62,7,6,'CONTINUOUS',370,25);for(const [k,l] of Object.entries(L))p(0,'LAYER',2,l,70,0,62,k==='glass'?4:k==='note'?1:k==='hatch'?8:7,6,k==='hidden'?'DASHED':'CONTINUOUS',370,Math.round(W[k]*100));p(0,'ENDTAB');end();
 section('BLOCKS');p(0,'BLOCK',8,'0',2,block,70,0,10,0,20,0,30,0,3,block,1,'');
 for(const q of d.primitives){const base=(type)=>p(0,type,8,q.layer,370,Math.round(q.w*100));if(q.t==='line'){base('LINE');p(10,f(q.a[0]),20,f(q.a[1]),30,0,11,f(q.b[0]),21,f(q.b[1]),31,0)}else if(q.t==='polyline'){base('LWPOLYLINE');p(90,q.points.length,70,q.closed?1:0);for(const v of q.points)p(10,f(v[0]),20,f(v[1]))}else if(q.t==='circle'){base('CIRCLE');p(10,f(q.c[0]),20,f(q.c[1]),30,0,40,f(q.r))}else if(q.t==='text'){base('TEXT');p(10,f(q.p[0]),20,f(q.p[1]),30,0,40,f(q.h),1,ascii(q.s),50,q.rot||0);if(q.al)p(72,1,73,0,11,f(q.p[0]),21,f(q.p[1]),31,0)}}
 p(0,'ENDBLK',8,'0');end();section('ENTITIES');p(0,'INSERT',8,'0',2,block,10,0,20,0,30,0,41,1,42,1,43,1,50,0);end();p(0,'EOF');return a.join('\n')+'\n'}
export function catalogueItem(d){const [x,y,X,Y]=bounds(d);const {primitives,...item}=d;return {...item,size:[rnd(X-x),rnd(Y-y)],preview:previewSVG(d)}}
