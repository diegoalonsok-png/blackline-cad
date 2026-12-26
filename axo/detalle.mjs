/* Blackline Axo · corte constructivo (26 dic 2026).
   Un corte copiado a 1:50 (o la escala que se elija) deja de ser rectángulos grises: según el tipo de detalle elegido de la lista,
   cada muro, losa, cubierta y fundación se arma con sus capas reales, sus rayados, las armaduras, las hiladas de ladrillo,
   el dintel, el alféizar y la carpintería de cada vano, y lleva sus referencias numeradas con la leyenda al costado.
   Todo se resuelve solo a partir del corte: no hace falta dibujar nada. Trazo fino, como en las láminas de detalle. */

/** Tipos de detalle: muro (sistema, terminación exterior e interior), entrepiso y fundación. */
export const TYPES=[
 ['hz',"Hollow brick wall · concrete slab · strip footing","Muro de ladrillo hueco · losa de hormigón · zapata corrida",{wall:'lhue',ext:'rev',int:'rev',slab:'losa',found:'zapata'}],
 ['cc',"Solid brick wall · concrete slab · footing with damp-proof box","Muro de ladrillo común · losa de hormigón · zapata con cajón hidrófugo",{wall:'lcom',ext:'rev',int:'rev',slab:'losa',found:'cajon'}],
 ['cv',"Exposed solid brick wall · concrete slab · footing with damp-proof box","Muro de ladrillo visto · losa de hormigón · zapata con cajón hidrófugo",{wall:'lcom',ext:'none',int:'rev',slab:'losa',found:'cajon'}],
 ['dv',"Cavity wall with facing brick · concrete slab · strip footing","Muro doble de ladrillo visto con cámara · losa de hormigón · zapata corrida",{wall:'doble',ext:'none',int:'rev',slab:'losa',found:'zapata'}],
 ['ep',"Brick wall with external insulation (EIFS) · slab · raft","Muro de ladrillo con aislación exterior (EIFS) · losa · platea",{wall:'lhue',ext:'eifs',int:'rev',slab:'losa',found:'platea'}],
 ['ei',"Brick wall with external insulation (EIFS) · slab · piles","Muro de ladrillo con aislación exterior (EIFS) · losa · pilotes",{wall:'lhue',ext:'eifs',int:'rev',slab:'losa',found:'pilote'}],
 ['hp',"Hollow brick wall · concrete slab · ground beam and piles","Muro de ladrillo hueco · losa de hormigón · viga de fundación y pilotes",{wall:'lhue',ext:'rev',int:'rev',slab:'losa',found:'pilote'}],
 ['ha',"Reinforced concrete wall · slab · raft","Muro de hormigón armado · losa · platea",{wall:'horm',ext:'none',int:'yeso',slab:'losa',found:'platea'}],
 ['hc',"Aerated concrete block wall · slab · piles","Muro de hormigón celular · losa · pilotes",{wall:'hcel',ext:'fino',int:'yeso',slab:'losa',found:'pilote'}],
 ['bh',"Concrete block wall · slab · strip footing","Muro de bloque de hormigón · losa · zapata corrida",{wall:'bloque',ext:'rev',int:'rev',slab:'losa',found:'zapata'}],
 ['sf',"Light steel frame with EIFS · dry floor · raft","Steel framing con EIFS · entrepiso seco · platea",{wall:'steel',ext:'eifs3',int:'placa',slab:'seco',found:'platea'}],
 ['wf',"Timber frame with brick slips · timber floor · raft","Entramado de madera con plaquetas · entrepiso de madera · platea",{wall:'wood',ext:'plaq',int:'placa',slab:'madera',found:'platea'}]];
export const ROOFS=[['trans','Walkable flat roof','Cubierta plana transitable'],['memb','Flat roof with exposed membrane','Cubierta plana con membrana expuesta'],['verde','Extensive green roof','Cubierta verde extensiva'],['grava','Inverted roof with gravel','Cubierta invertida con canto rodado']];
export const FLOORS=[['porc','Porcelain tile','Porcelanato'],['cer','Ceramic tile','Cerámico'],['mad','Timber floor','Piso de madera'],['alis','Polished screed','Alisado de cemento']];
/* Estilos: trazo casi sin espesor, en gris claro u oscuro, como en las láminas de detalle; o de línea, en color, o con la estructura en negro. */
export const STYLES=[['fino','Fine lines · light grey','Línea fina · gris claro'],['oscuro','Fine lines · dark grey','Línea fina · gris oscuro'],['linea','Black and white line','Línea en blanco y negro'],['color','Soft colour','Color suave'],['poche','Structure in black','Estructura en negro']];
export const typeOf=k=>TYPES.find(q=>q[0]===k)||null;

const F=v=>(Math.round(v*100)/100).toString();
const PAL={
 fino:{ink:'#5c6166',hatch:'#8d9298',horm:'#d6d9dc',mas:'#fbfbfb',rev:'#f3f3f3',ais:'#ffffff',mad:'#f4efe5',tierra:'#ffffff',tosca:'#f2f2f2',memb:'#3b3f43',steel:'#6d7378',pen:.07},
 oscuro:{ink:'#2b2f33',hatch:'#5d6267',horm:'#b4b9bd',mas:'#f1f2f3',rev:'#e6e8e9',ais:'#ffffff',mad:'#ece4d4',tierra:'#ffffff',tosca:'#e9eaeb',memb:'#1e2124',steel:'#3e4347',pen:.09},
 linea:{ink:'#111111',hatch:'#222222',horm:'#ffffff',mas:'#ffffff',rev:'#ffffff',ais:'#ffffff',mad:'#ffffff',tierra:'#ffffff',tosca:'#ffffff',memb:'#111111',steel:'#111111',pen:.09},
 color:{ink:'#3a3f44',hatch:'#7a7f84',horm:'#c9d3db',mas:'#efcdb4',rev:'#f4eee6',ais:'#fbefb6',mad:'#ead6ae',tierra:'#eadfcb',tosca:'#f1e8d8',memb:'#1e2124',steel:'#6f8594',pen:.08},
 poche:{ink:'#111111',hatch:'#444444',horm:'#2e3236',mas:'#8a9095',rev:'#ffffff',ais:'#ffffff',mad:'#ffffff',tierra:'#ffffff',tosca:'#ffffff',memb:'#111111',steel:'#111111',pen:.08}};

/* Textos de la leyenda. {t} es el espesor en cm. */
const TXT={
 horm:['Reinforced concrete slab {t} cm','Losa de hormigón armado {t} cm'],beam:['Reinforced concrete beam','Viga de hormigón armado'],col:['Reinforced concrete column','Columna de hormigón armado'],
 bars:['Steel bars and stirrups (ADN 420)','Armadura: barras y estribos de acero ADN 420'],
 lhue:['Hollow brick wall {t} cm','Muro de ladrillo hueco {t} cm'],lcom:['Solid brick wall {t} cm','Muro de ladrillo común {t} cm'],wh:['Reinforced concrete wall {t} cm','Muro de hormigón armado {t} cm'],hcel:['Aerated concrete block wall {t} cm','Muro de bloque de hormigón celular {t} cm'],bloque:['Concrete block wall {t} cm','Muro de bloque de hormigón {t} cm'],
 lvis:['Facing brick 12 cm','Ladrillo visto 12 cm, junta tomada'],cam:['Air cavity','Cámara de aire'],eps4:['Thermal insulation EPS 4 cm','Aislación térmica EPS 4 cm'],
 revx:['Exterior two-coat render, water-repellent','Revoque exterior grueso y fino, hidrófugo'],revi:['Interior lime plaster','Revoque interior a la cal'],fino:['Thin exterior render','Revoque fino exterior'],
 yesoi:['Gypsum plaster','Enlucido de yeso'],eifs:['External insulation EPS 5 cm with mesh base coat','Aislación exterior EPS 5 cm con revoque base y malla'],eifs3:['EIFS: EPS 3 cm with base coat','EIFS: EPS 3 cm con revoque base'],
 osb:['OSB board 11 mm','Placa OSB 11 mm'],studs:['Steel studs PGC 100 with glass wool','Montantes PGC 100 con lana de vidrio'],wstuds:['Timber studs 2" × 6" with mineral wool','Montantes de madera 2" × 6" con lana mineral'],placa:['Plasterboard 12.5 mm','Placa de yeso 12,5 mm'],
 plaq:['Brick slips on adhesive mortar','Plaquetas cerámicas sobre mortero adhesivo'],camv:['Ventilated cavity with battens','Cámara ventilada con listones'],
 cpiso:['Rubble screed {t} cm','Contrapiso de cascote {t} cm'],carp:['Levelling screed 2 cm','Carpeta niveladora 2 cm'],porc:['Porcelain tile on adhesive','Porcelanato sobre adhesivo'],cer:['Ceramic tile on adhesive','Piso cerámico sobre adhesivo'],mad:['Tongue-and-groove timber floor 20 mm','Piso de madera machihembrado 20 mm'],manta:['Foamed polyethylene underlay','Manta de polietileno espumado'],alis:['Polished cement screed with hardener','Alisado de cemento con endurecedor'],
 yeso:['Gypsum plaster ceiling','Cielorraso de yeso aplicado'],placac:['Plasterboard ceiling 12.5 mm','Cielorraso de placa de yeso 12,5 mm'],
 seco:['Dry floor: OSB 18 mm on steel joists PGC 200 with glass wool','Entrepiso seco: OSB 18 mm sobre vigas PGC 200 con lana de vidrio'],madera:['Timber floor: boards on 2" × 8" joists with mineral wool','Entrepiso de madera: entablonado sobre vigas 2" × 8" con lana mineral'],
 vap:['Vapour barrier, polyethylene 200 µm','Barrera de vapor: polietileno 200 µm'],eps:['Thermal insulation EPS 5 cm','Aislación térmica EPS 5 cm'],xps:['Extruded polystyrene XPS 6 cm','Poliestireno extruido XPS 6 cm'],aliv:['Lightweight screed laid to falls 1.5 %','Contrapiso alivianado con pendiente 1,5 %'],
 membr:['Asphalt membrane 4 mm','Membrana asfáltica 4 mm'],membf:['Asphalt membrane with aluminium foil','Membrana asfáltica con foil de aluminio'],membv:['Double membrane with root barrier','Membrana doble con lámina antirraíz'],asiento:['Mortar bed 2 cm','Mortero de asiento 2 cm'],baldosa:['Ceramic roof tile','Baldosa cerámica'],
 drain:['Drainage board','Placa de drenaje y retención'],geo:['Geotextile filter','Filtro geotextil'],sust:['Growing medium 12 cm with sedum','Sustrato 12 cm con vegetación de bajo mantenimiento'],grava:['River gravel 5 cm','Canto rodado 5 cm'],
 dpc:['Horizontal damp-proof course','Capa aisladora horizontal'],dpcv:['Vertical damp-proof course closing the box','Capa aisladora vertical: cierra el cajón hidrófugo'],cim:['Footing wall','Muro de cimiento'],zap:['Reinforced concrete strip footing','Zapata corrida de hormigón armado'],limp:['Blinding concrete 5 cm','Hormigón de limpieza 5 cm'],
 platea:['Reinforced concrete raft 20 cm with edge beam','Platea de hormigón armado 20 cm con viga de borde'],vf:['Reinforced concrete ground beam','Viga de fundación de hormigón armado'],pil:['Bored concrete pile Ø 40 cm','Pilote de hormigón armado Ø 40 cm'],
 cpt:['Lean concrete ground slab on fill','Contrapiso de hormigón pobre sobre terreno'],film:['Polyethylene sheet 200 µm','Film de polietileno 200 µm'],tosca:['Compacted fill','Relleno de tosca compactada'],tierra:['Natural ground','Terreno natural'],vereda:['Concrete pavement 8 cm, 2 % fall, ±0.00','Vereda de hormigón 8 cm con pendiente 2 %, ±0,00'],
 dintel:['Reinforced concrete lintel','Dintel de hormigón armado'],marco:['Aluminium frame with double glazing 4 + 12 + 4','Carpintería de aluminio con DVH 4 + 12 + 4'],alf:['Granite sill with fall and drip','Alféizar de granito con pendiente y goterón'],sell:['Perimeter sealant','Sellador perimetral']};

/** El corte constructivo. P: piezas cortadas ({k,Q} en mm de papel, y hacia abajo); u: mm de papel por metro; g: línea de terreno.
    Devuelve {svg, legend:[[n,texto]], need:{below,right}} */
export function detail({P,u,g,T0=1,TXT:th=2,type,roof='trans',floor='porc',style='fino',uid='d',lang='es',x0,x1,gv,vx0,vx1}){
 const R=typeOf(type)?.[3];if(!R)return null;const S=PAL[style]||PAL.fino,es=lang==='es',L=(k,t)=>{const a=TXT[k]||[k,k];return (es?a[1]:a[0]).replace('{t}',t??'')},m=v=>v*u,pen=F(S.pen*(T0>1?1.1:1)),hp=F(S.pen*.8);
 const box=Q=>{const X=Q.map(q=>q[0]),Y=Q.map(q=>q[1]),b={x0:Math.min(...X),x1:Math.max(...X),y0:Math.min(...Y),y1:Math.max(...Y)};const a=Math.abs(Q.reduce((n,p,i)=>{const r=Q[(i+1)%Q.length];return n+p[0]*r[1]-r[0]*p[1]},0))/2;b.rect=a>(b.x1-b.x0)*(b.y1-b.y0)*.97;return b};
 const pcs=P.map(p=>({...p,...box(p.Q)})),walls=pcs.filter(p=>p.k==='wall'&&p.rect),flats=pcs.filter(p=>/^(slab|roof|beam|ground|footing)$/.test(p.k));
 if(!walls.length&&!flats.length)return null;
 const WX0=walls.length?Math.min(...walls.map(w=>w.x0)):(x0??0),WX1=walls.length?Math.max(...walls.map(w=>w.x1)):(x1??0),GV=gv??g,VX0=vx0??x0??-1e9,VX1=vx1??x1??1e9,ext=w=>w.x0-WX0<m(.6)?'L':WX1-w.x1<m(.6)?'R':'';
 let back='',body='',top='',lines='',gfill=-1e9,YT=1e9;const used=new Map(),tags=[];
 /* Una referencia por material: el número va en el lugar más grande donde aparece. */
 let gid=0;const G_={};const ref=(k,x,y,size,t,grp)=>{const o=used.get(k),v=x>=VX0&&x<=VX1;/* Mejor junto a un muro exterior: la guía sale corta hacia afuera. */size*=Math.min(Math.abs(x-WX0),Math.abs(x-WX1))<m(.6)?2:1;if(!o||(v&&!o.v)||(v===o.v&&size>o.size))used.set(k,{k,t,x,y,size,grp,v})};
 const id=n=>uid+n;
 const defs=`<defs><pattern id="${id('c')}" width="${F(m(.06))}" height="${F(m(.06))}" patternUnits="userSpaceOnUse"><g fill="${S.hatch}">${[[.12,.2,.03],[.5,.1,.02],[.82,.35,.035],[.3,.58,.025],[.66,.74,.03],[.9,.9,.02],[.07,.86,.025]].map(([a,b,r])=>`<circle cx="${F(a*m(.06))}" cy="${F(b*m(.06))}" r="${F(Math.max(.04,r*m(.06)))}"/>`).join('')}</g><g fill="none" stroke="${S.hatch}" stroke-width="${hp}">${[[.34,.3,.07],[.74,.55,.06],[.18,.72,.05]].map(([a,b,r])=>`<path d="M${F(a*m(.06))} ${F((b-r)*m(.06))}l${F(r*.95*m(.06))} ${F(r*1.6*m(.06))}h${F(-r*1.85*m(.06))}Z"/>`).join('')}</g></pattern>`+
  `<pattern id="${id('b')}" width="${F(Math.max(.5,m(.012)))}" height="${F(Math.max(.5,m(.012)))}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V${F(Math.max(.5,m(.012)))}" stroke="${S.hatch}" stroke-width="${hp}"/></pattern>`+
  `<pattern id="${id('s')}" width="${F(Math.max(.35,m(.011)))}" height="${F(Math.max(.35,m(.011)))}" patternUnits="userSpaceOnUse"><circle cx="${F(Math.max(.35,m(.011))*.3)}" cy="${F(Math.max(.35,m(.011))*.4)}" r="${F(Math.max(.025,m(.0012)))}" fill="${S.hatch}"/></pattern>`+
  `<pattern id="${id('e')}" width="${F(m(.08))}" height="${F(m(.08))}" patternUnits="userSpaceOnUse"><g stroke="${S.hatch}" stroke-width="${hp}"><path d="M${F(m(.008))} ${F(m(.032))}l${F(m(.026))} ${F(-m(.026))}M${F(m(.016))} ${F(m(.038))}l${F(m(.026))} ${F(-m(.026))}M${F(m(.024))} ${F(m(.044))}l${F(m(.026))} ${F(-m(.026))}M${F(m(.045))} ${F(m(.074))}h${F(m(.03))}M${F(m(.048))} ${F(m(.068))}h${F(m(.024))}"/></g></pattern>`+
  `<pattern id="${id('g')}" width="${F(m(.04))}" height="${F(m(.04))}" patternUnits="userSpaceOnUse"><g fill="none" stroke="${S.hatch}" stroke-width="${hp}"><ellipse cx="${F(m(.011))}" cy="${F(m(.011))}" rx="${F(m(.008))}" ry="${F(m(.006))}"/><ellipse cx="${F(m(.029))}" cy="${F(m(.026))}" rx="${F(m(.007))}" ry="${F(m(.0065))}"/></g></pattern>`+
  `<pattern id="${id('w')}" width="${F(m(.025))}" height="${F(m(.025))}" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)"><path d="M0 ${F(m(.012))}q${F(m(.006))} ${F(-m(.004))} ${F(m(.0125))} 0t${F(m(.0125))} 0" fill="none" stroke="${S.hatch}" stroke-width="${hp}"/></pattern></defs>`;
 const pat={horm:'c',lcom:'b',lhue:'b',lvis:'b',bloque:null,hcel:'s',rev:'s',yeso:null,cpiso:'c',aliv:'s',carp:'s',tierra:'e',tosca:'s',grava:'g',sust:'s',mad:'w',osb:'w',plaq:'b'};
 const fill={horm:S.horm,lcom:S.mas,lhue:S.mas,lvis:S.mas,bloque:S.mas,hcel:S.mas,rev:S.rev,yeso:'#fbfbfb',cpiso:style==='poche'?'#fff':S.horm,aliv:S.rev,carp:S.rev,eps:S.ais,xps:S.ais,lana:S.ais,memb:S.memb,tierra:S.tierra,tosca:S.tosca,grava:'#fff',sust:S.tosca,mad:S.mad,osb:S.mad,plaq:S.mas,steel:S.steel,air:'#fff',piso:'#fff',sell:S.memb,glass:'#eef4f7'};
 if(style==='poche')fill.horm=S.horm;
 /** Un rectángulo de material. */
 const rect=(k,a,b,c,d,to='body')=>{if(c-a<.02||d-b<.02)return;const r=`<rect x="${F(a)}" y="${F(b)}" width="${F(c-a)}" height="${F(d-b)}"`,p=pat[k]&&!(style==='poche'&&k==='horm');const s=r+` fill="${fill[k]||'#fff'}"/>`+(p?r+` fill="url(#${id(pat[k])})"/>`:'')+r+` fill="none" stroke="${S.ink}" stroke-width="${pen}"/>`;if(to==='back')back+=s;else if(to==='top')top+=s;else body+=s};
 const line=(d,w=pen,dash='')=>{lines+=`<path d="${d}" fill="none" stroke="${S.ink}" stroke-width="${w}"${dash?` stroke-dasharray="${dash}"`:''}/>`};
 /* Lana mineral: zigzag dentro de su contorno. */
 const batt=(a,b,c,d,v)=>{rect('lana',a,b,c,d);const w=c-a,h=d-b;if(w<.3||h<.3)return;let s='';if(!v){const n=Math.max(2,Math.round(w/(h*.6)));for(let i=0;i<=n;i++)s+=(i?'L':'M')+F(a+w*i/n)+' '+F(i%2?b:d)}else{const n=Math.max(2,Math.round(h/(w*.6)));for(let i=0;i<=n;i++)s+=(i?'L':'M')+F(i%2?a:c)+' '+F(b+h*i/n)}line(s,hp)};
 const eps=(a,b,c,d)=>{rect('eps',a,b,c,d);const r=Math.min(c-a,d-b)*.32;if(r<.12)return;let s='';const st=r*2.6;if(c-a>d-b)for(let x=a+st/2;x<c;x+=st)s+=`M${F(x+r)} ${F((b+d)/2)}a${F(r)} ${F(r)} 0 1 0 ${F(-2*r)} 0a${F(r)} ${F(r)} 0 1 0 ${F(2*r)} 0`;else for(let y=b+st/2;y<d;y+=st)s+=`M${F((a+c)/2+r)} ${F(y)}a${F(r)} ${F(r)} 0 1 0 ${F(-2*r)} 0a${F(r)} ${F(r)} 0 1 0 ${F(2*r)} 0`;line(s,hp)};
 const xps=(a,b,c,d)=>{rect('xps',a,b,c,d);let s='';if(c-a>d-b){for(let x=a+m(.03);x<c;x+=m(.03))s+=`M${F(x)} ${F(b)}V${F(d)}`}else for(let y=b+m(.03);y<d;y+=m(.03))s+=`M${F(a)} ${F(y)}H${F(c)}`;line(s,hp)};
 const film=(a,y,c)=>line(`M${F(a)} ${F(y)}H${F(c)}`,hp,`${F(m(.03))} ${F(m(.015))}`);
 const filmV=(x,a,c)=>line(`M${F(x)} ${F(a)}V${F(c)}`,hp,`${F(m(.03))} ${F(m(.015))}`);
 const memb=(a,b,c,d)=>{body+=`<rect x="${F(a)}" y="${F(b)}" width="${F(c-a)}" height="${F(Math.max(.12,d-b))}" fill="${S.memb}"/>`};
 /* Armaduras: barras como puntos, con su recubrimiento; estribo en las vigas. */
 const bars=(a,b,c,d,kind)=>{const cv=m(.025),r=Math.max(.06,m(.006)),dot=(x,y)=>`<circle cx="${F(x)}" cy="${F(y)}" r="${F(r)}" fill="${S.ink}"/>`;let s='';
  if(kind==='slab'){const n=Math.max(2,Math.floor((c-a-2*cv)/m(.15)));for(let i=0;i<=n;i++)s+=dot(a+cv+(c-a-2*cv)*i/n,d-cv-r);line(`M${F(a+cv)} ${F(d-cv-2.2*r)}H${F(c-cv)}`,hp)}
  else{s+=dot(a+cv+r,b+cv+r)+dot(c-cv-r,b+cv+r)+dot(a+cv+r,d-cv-r)+dot(c-cv-r,d-cv-r);if((c-a)>m(.25))s+=dot((a+c)/2,d-cv-r);lines+=`<rect x="${F(a+cv-r*.4)}" y="${F(b+cv-r*.4)}" width="${F(c-a-2*cv+r*.8)}" height="${F(d-b-2*cv+r*.8)}" rx="${F(r)}" fill="none" stroke="${S.ink}" stroke-width="${hp}"/>`}
  top+=s};
 /* Hiladas: juntas horizontales de la mampostería. */
 const courses=(k,a,b,c,d)=>{const h={lcom:.07,lvis:.07,lhue:.19,bloque:.20,hcel:.25}[k];if(!h||d-b<m(h)*1.5)return;let s='';for(let y=d-m(h);y>b+m(h)*.3;y-=m(h))s+=`M${F(a)} ${F(y)}H${F(c)}`;line(s,hp);if(k==='lhue'||k==='bloque'){/* Huecos del ladrillo o del bloque. */let q='';const n=k==='bloque'?2:3;for(let y=d-m(h);y>b;y-=m(h))for(let i=0;i<n;i++){const w=(c-a)/n,x=a+w*i+w*.18,top=y+m(h)*.18,ht=m(h)*.64;if(top<b||top+ht>d)continue;q+=`M${F(x)} ${F(top)}h${F(w*.64)}v${F(ht)}h${F(-w*.64)}Z`}line(q,hp)}};
 const T=v=>Math.round(v/u*100);
 // ── Muros: capas de afuera hacia adentro.
 const wallLayers=(w)=>{const side=ext(w),W=w.x1-w.x0;let E=[],I=[];const fin=k=>k==='rev'?[['rev',.02,'revi']]:k==='yeso'?[['yeso',.01,'yesoi']]:k==='placa'?[['yeso',.0125,'placa']]:[];
  I=fin(R.int);if(side){E={rev:[['rev',.025,'revx']],fino:[['rev',.01,'fino']],none:[],eifs:[['rev',.006,'eifs'],['eps',.05,'eifs']],eifs3:[['rev',.005,'eifs3'],['eps',.03,'eifs3'],['osb',.011,'osb']],plaq:[['plaq',.015,'plaq'],['air',.02,'camv'],['osb',.012,'osb']]}[R.ext]||[];if(R.wall==='doble')E=[['lvis',.12,'lvis'],['air',.02,'cam'],['eps',.04,'eps4']]}else E=fin(R.int);
  let a=E.reduce((n,q)=>n+q[1],0),b=I.reduce((n,q)=>n+q[1],0);const core=W/u-a-b;if(core<.05){const f=Math.max(.2,(W/u-.05)/(a+b));E=E.map(q=>[q[0],q[1]*f,q[2]]);I=I.map(q=>[q[0],q[1]*f,q[2]])}
  const L_=side==='R'?[...I,['core',0],...E.slice().reverse()]:[...E,['core',0],...I.slice().reverse()],tot=L_.reduce((n,q)=>n+(q[1]||0),0);return L_.map(q=>q[0]==='core'?[R.wall==='doble'?'lhue':R.wall==='horm'?'wh':R.wall,W/u-tot,R.wall==='doble'?'lhue':R.wall==='horm'?'wh':R.wall,1]:q)};
 const drawWall=(w)=>{let x=w.x0;for(const [k,t,lab,core] of wallLayers(w)){const c=x+m(t),cy=(w.y0+w.y1)/2;
   if(k==='steel'||k==='wood'){batt(x,w.y0,c,w.y1,true);line(`M${F(x+m(.002))} ${F(w.y0)}V${F(w.y1)}M${F(c-m(.002))} ${F(w.y0)}V${F(w.y1)}`,hp,`${F(m(.02))} ${F(m(.01))}`);ref(k==='steel'?'studs':'wstuds',(x+c)/2,cy,w.y1-w.y0)}
   else if(k==='eps')eps(x,w.y0,c,w.y1);else if(k==='air')rect('air',x,w.y0,c,w.y1);
   else{rect(k==='wh'?'horm':k,x,w.y0,c,w.y1);if(k==='wh')bars(x,w.y0,c,w.y1,'col');courses(k,x,w.y0,c,w.y1)}
   if(k!=='steel'&&k!=='wood')ref(lab||k,(x+c)/2,w.y0+(w.y1-w.y0)*.55,w.y1-w.y0,core?Math.round(W_(w)):undefined);x=c}};const W_=w=>(w.x1-w.x0)/u*100;
 // ── Vanos: dos tramos de muro, uno arriba del otro, con el hueco de la ventana o de la puerta en el medio.
 const gaps=[];for(const a of walls)for(const b of walls)if(a!==b&&Math.abs(a.x0-b.x0)<.6&&Math.abs(a.x1-b.x1)<.6&&b.y0>a.y1+m(.3)&&b.y0-a.y1<m(3.2)&&!walls.some(c=>c!==a&&c!==b&&Math.abs(c.x0-a.x0)<.6&&c.y0>=a.y1-.1&&c.y1<=b.y0+.1))gaps.push({w:a,low:b,y0:a.y1,y1:b.y0});
 // Muros
 for(const w of walls)drawWall(w);
 for(const q of gaps){const {w,low}=q,wd=w.x1-w.x0,side=ext(w)||'R',fx0=w.x0+wd*.36,fx1=w.x0+wd*.66,dh=Math.min(m(.2),w.y1-w.y0);
  // Dintel de hormigón en la parte baja del tramo de arriba, con su armadura.
  rect('horm',w.x0+(R.ext==='eifs'&&side==='L'?m(.056):0),w.y1-dh,w.x1-(R.ext==='eifs'&&side==='R'?m(.056):0),w.y1,'top');bars(w.x0+m(.02),w.y1-dh,w.x1-m(.02),w.y1,'beam');ref('dintel',(w.x0+w.x1)/2,w.y1-dh/2,wd);
  // Carpintería: marco arriba y abajo, hoja y DVH.
  const fy0=q.y0,fy1=q.y1-(low.y0-q.y1>0?0:0),gl=(fx0+fx1)/2;top+=`<rect x="${F(fx0)}" y="${F(fy0)}" width="${F(fx1-fx0)}" height="${F(m(.05))}" fill="${S.steel}" stroke="${S.ink}" stroke-width="${hp}"/><rect x="${F(fx0)}" y="${F(fy1-m(.05))}" width="${F(fx1-fx0)}" height="${F(m(.05))}" fill="${S.steel}" stroke="${S.ink}" stroke-width="${hp}"/>`;
  const g1=gl-m(.01),g2=gl+m(.006);top+=`<rect x="${F(g1)}" y="${F(fy0+m(.05))}" width="${F(m(.004))}" height="${F(fy1-fy0-m(.1))}" fill="${fill.glass}" stroke="${S.ink}" stroke-width="${hp}"/><rect x="${F(g2)}" y="${F(fy0+m(.05))}" width="${F(m(.004))}" height="${F(fy1-fy0-m(.1))}" fill="${fill.glass}" stroke="${S.ink}" stroke-width="${hp}"/>`;
  top+=`<rect x="${F(fx0-m(.01))}" y="${F(fy0)}" width="${F(m(.01))}" height="${F(m(.05))}" fill="${S.memb}"/><rect x="${F(fx1)}" y="${F(fy1-m(.05))}" width="${F(m(.01))}" height="${F(m(.05))}" fill="${S.memb}"/>`;ref('marco',gl,(fy0+fy1)/2,fy1-fy0);ref('sell',fx1+m(.005),fy1-m(.025),1);
  // Alféizar con pendiente hacia afuera y goterón, apoyado sobre el antepecho.
  if(low.y1-low.y0>m(.3)){const out=side==='R',xa=out?fx1:w.x0-m(.05),xb=out?w.x1+m(.05):fx0,yy=low.y0,hi=out?[yy,yy+m(.012)]:[yy+m(.012),yy];top+=`<path d="M${F(xa)} ${F(hi[0])}L${F(xb)} ${F(hi[1])}L${F(xb)} ${F(yy+m(.03))}L${F(xa)} ${F(yy+m(.03))}Z" fill="#e3e3e3" stroke="${S.ink}" stroke-width="${hp}"/>`;const gx=out?xb-m(.015):xa+m(.015);line(`M${F(gx)} ${F(yy+m(.03))}v${F(m(.008))}`,hp);ref('alf',(xa+xb)/2,yy+m(.015),xb-xa)}}
 // ── Losas, vigas, cubierta: hormigón con su armadura, y sus capas arriba y abajo.
 const free=(a,c,y,up)=>{/* Tramos de la cara de la losa que no tapa un muro. */let I=[[a,c]];for(const w of walls){const touch=up?Math.abs(w.y1-y)<m(.06):Math.abs(w.y0-y)<m(.06);if(!touch)continue;I=I.flatMap(([p,q])=>[[p,Math.min(q,w.x0)],[Math.max(p,w.x1),q]]).filter(z=>z[1]-z[0]>m(.08))}return I};
 const floors={porc:[['cpiso',.06,'cpiso'],['carp',.02,'carp'],['piso',.01,'porc']],cer:[['cpiso',.06,'cpiso'],['carp',.02,'carp'],['piso',.01,'cer']],mad:[['cpiso',.05,'cpiso'],['carp',.02,'carp'],['xps',.004,'manta'],['mad',.02,'mad']],alis:[['cpiso',.07,'cpiso'],['carp',.03,'alis']]},roofs={trans:[['film',0,'vap'],['eps',.05,'eps'],['aliv',.08,'aliv'],['carp',.02,'carp'],['memb',.004,'membr'],['carp',.02,'asiento'],['piso',.015,'baldosa']],memb:[['film',0,'vap'],['eps',.05,'eps'],['aliv',.08,'aliv'],['carp',.02,'carp'],['memb',.004,'membf']],verde:[['film',0,'vap'],['xps',.06,'xps'],['aliv',.07,'aliv'],['carp',.02,'carp'],['memb',.008,'membv'],['drain',.02,'drain'],['film',0,'geo'],['sust',.12,'sust']],grava:[['aliv',.07,'aliv'],['carp',.02,'carp'],['memb',.004,'membr'],['xps',.06,'xps'],['film',0,'geo'],['grava',.05,'grava']]};
 const stack=(L_,I,y,yb,up,roof)=>{for(const [a,c] of I){let yy=y;const G=++gid,ax=a+(c-a)*.3;G_[G]={yb:yb??y,up,roof,a,c};for(const [k,t,lab] of L_){const h=m(t),y2=yy-h;YT=Math.min(YT,y2);
   if(k==='film')film(a,yy-.05,c);else if(k==='memb')memb(a,y2,c,yy);else if(k==='eps')eps(a,y2,c,yy);else if(k==='xps')xps(a,y2,c,yy);
   else if(k==='drain'){rect('air',a,y2,c,yy);let s='';const st=m(.03);for(let x=a,i=0;x<c;x+=st/2,i++)s+=(i?'L':'M')+F(Math.min(c,x))+' '+F(i%2?y2:yy);line(s,hp)}
   else if(k==='piso'){rect('piso',a,y2,c,yy);let s='';for(let x=a+m(.6);x<c-m(.05);x+=m(.6))s+=`M${F(x)} ${F(y2)}V${F(yy)}`;line(s,hp)}
   else if(k==='mad'){rect('mad',a,y2,c,yy);let s='';for(let x=a+m(.12);x<c-m(.03);x+=m(.12))s+=`M${F(x)} ${F(y2)}V${F(yy)}`;line(s,hp)}
   else rect(k,a,y2,c,yy);
   if(k==='sust'){let s='';for(let x=a+m(.06);x<c-m(.03);x+=m(.09))for(const [dx,h_] of [[-.02,.07],[-.007,.1],[.006,.085],[.018,.06]])s+=`M${F(x)} ${F(y2)}l${F(m(dx))} ${F(-m(h_))}`;line(s,hp)}
   ref(lab,ax,(y2+yy)/2,(c-a)*(k==='film'?.5:1),k==='cpiso'?T(h):undefined,G);yy=y2}}};
 const slabFloor=(p)=>{if(R.slab==='losa'){rect('horm',p.x0,p.y0,p.x1,p.y1);bars(p.x0,p.y0,p.x1,p.y1,p.y1-p.y0>m(.22)?'beam':'slab');ref(p.k==='beam'?'beam':'horm',(p.x0+p.x1)*.5,(p.y0+p.y1)/2,p.x1-p.x0,T(p.y1-p.y0))}
  else{const t=m(.018);rect('osb',p.x0,p.y0,p.x1,p.y0+t);batt(p.x0,p.y0+t,p.x1,p.y1,false);let s='';for(let x=p.x0+m(.2);x<p.x1-m(.05);x+=m(.4))s+=`M${F(x)} ${F(p.y0+t)}V${F(p.y1)}`;line(s,hp,`${F(m(.02))} ${F(m(.01))}`);ref(R.slab,(p.x0+p.x1)/2,(p.y0+p.y1)/2,p.x1-p.x0)}};
 for(const p of flats){if(!p.rect){body+=`<path d="M${p.Q.map(q=>F(q[0])+' '+F(q[1])).join('L')}Z" fill="${S.horm}"/><path d="M${p.Q.map(q=>F(q[0])+' '+F(q[1])).join('L')}Z" fill="url(#${id('c')})" stroke="${S.ink}" stroke-width="${pen}"/>`;ref('horm',(p.x0+p.x1)/2,(p.y0+p.y1)/2,(p.x1-p.x0)*.5,T(Math.min(p.y1-p.y0,m(.15))));continue}
  if(p.k==='ground'){/* Contrapiso sobre terreno: film y tosca debajo; carpeta y piso arriba. */rect('cpiso',p.x0,p.y0,p.x1,p.y1);ref('cpt',(p.x0+p.x1)/2,(p.y0+p.y1)/2,p.x1-p.x0);film(p.x0,p.y1+.05,p.x1);ref('film',p.x0+(p.x1-p.x0)*.3,p.y1+.05,(p.x1-p.x0)*.5);rect('tosca',p.x0,p.y1+.1,p.x1,p.y1+.1+m(.15),'back');gfill=Math.max(gfill,p.y1+.1+m(.15));ref('tosca',p.x0+(p.x1-p.x0)*.7,p.y1+.1+m(.075),p.x1-p.x0);stack(floors[floor].filter(q=>q[0]!=='cpiso'),free(p.x0,p.x1,p.y0,true),p.y0,p.y0,true);continue}
  if(p.k==='footing'){rect('horm',p.x0,p.y0,p.x1,p.y1);bars(p.x0,p.y0,p.x1,p.y1,'slab');ref('zap',(p.x0+p.x1)/2,(p.y0+p.y1)/2,p.x1-p.x0);continue}
  slabFloor(p);if(p.k==='beam'||flats.some(o=>o!==p&&o.rect&&Math.abs(o.y1-p.y0)<m(.03)&&o.x0<p.x1&&o.x1>p.x0))continue;const roofTop=p.k==='roof'||!walls.some(w=>w.y1<=p.y0+m(.06)&&w.y1>=p.y0-m(.06)&&w.y1-w.y0>m(.6));
  stack(roofTop?roofs[roof]:floors[floor],free(p.x0,p.x1,p.y0,true),p.y0,p.y1+m(.02),false,roofTop);
  for(const [a,c] of free(p.x0,p.x1,p.y1,false)){if(R.slab==='losa'){rect('yeso',a,p.y1,c,p.y1+m(.015));ref('yeso',(a+c)/2,p.y1+m(.0075),c-a)}else{rect('yeso',a,p.y1,c,p.y1+m(.0125));ref('placac',(a+c)/2,p.y1+m(.006),c-a)}}}
 // ── Fundación bajo los muros que apoyan en el terreno.
 /* Cada muro cortado lleva su cimiento, también el interior y el que tiene un vano de piso a techo: se juntan los trozos de un mismo muro y baja al terreno el que no tiene una losa debajo. */const cl=[];for(const w of pcs.filter(p=>p.k==='wall').sort((a,b)=>a.x0-b.x0)){const c=cl.find(c=>w.x0<c.x1-m(.02)&&w.x1>c.x0+m(.02));if(c){c.x0=Math.min(c.x0,w.x0);c.x1=Math.max(c.x1,w.x1);c.y1=Math.max(c.y1,w.y1)}else cl.push({x0:w.x0,x1:w.x1,y0:w.y0,y1:w.y1})}
 const low=cl.filter(c=>c.y1>g-m(.35)||(c.y1>g-m(3.4)&&!flats.some(f=>f.k!=='ground'&&f.y0>c.y1-m(.02)&&f.y1<g-m(.05)&&f.x0<c.x1&&f.x1>c.x0))).map(c=>({...c,y1:g}));let deep=GV+m(.5);
 if(low.length){
  if(R.found==='platea'){const a=Math.min(...low.map(w=>w.x0))-m(.1),c=Math.max(...low.map(w=>w.x1))+m(.1),t=m(.2);rect('horm',a,g,c,g+t);bars(a,g,c,g+t,'slab');for(const w of low)if(w.x0-a<m(.7)||c-w.x1<m(.7)){const b0=w.x0-m(.1),b1=w.x1+m(.1);rect('horm',b0,g+t-.05,b1,g+m(.5));bars(b0,g+t,b1,g+m(.5),'beam')}film(a,g+t+.05,c);ref('platea',a+(c-a)*.5,g+t/2,c-a);deep=g+m(.6)}
  else for(const w of low){const cx=(w.x0+w.x1)/2,wd=w.x1-w.x0;
   if(R.found==='pilote'){const b0=w.x0-m(.05),b1=w.x1+m(.05);rect('horm',b0,g,b1,g+m(.4));bars(b0,g,b1,g+m(.4),'beam');ref('vf',cx,g+m(.2),wd);rect('horm',cx-m(.2),g+m(.4),cx+m(.2),g+m(2.2));let s='';for(const f of [-.13,.13])s+=`M${F(cx+m(f))} ${F(g+m(.45))}V${F(g+m(2.15))}`;line(s,hp);for(let y=g+m(.5);y<g+m(2.15);y+=m(.2))line(`M${F(cx-m(.13))} ${F(y)}H${F(cx+m(.13))}`,hp);ref('pil',cx,g+m(1.4),m(1.8));deep=Math.max(deep,g+m(2.3))}
   else{const z0=g+m(.7),z1=g+m(1.0);rect(R.wall==='doble'||R.wall==='steel'||R.wall==='wood'?'lcom':R.wall==='horm'?'horm':R.wall==='hcel'?'bloque':R.wall,w.x0,g,w.x1,z0);courses('lcom',w.x0,g,w.x1,z0);ref('cim',cx,(g+z0)/2,z0-g);rect('horm',w.x0-m(.2),z0,w.x1+m(.2),z1);bars(w.x0-m(.2),z0,w.x1+m(.2),z1,'slab');ref('zap',cx,(z0+z1)/2,wd+m(.4));rect('cpiso',w.x0-m(.25),z1,w.x1+m(.25),z1+m(.05));ref('limp',cx,z1+m(.025),wd);deep=Math.max(deep,z1+m(.15))}
   /* Capa aisladora: una arriba del piso; con cajón hidrófugo, otra abajo y las dos verticales que lo cierran. */
   if(R.found!=='platea'){const y=g-m(.07);memb(w.x0,y-m(.015),w.x1,y);ref('dpc',cx,y-m(.008),wd);if(R.found==='cajon'){const y2=g+m(.12);memb(w.x0,y2,w.x1,y2+m(.015));for(const x of [w.x0,w.x1-m(.012)])memb(x,y-m(.015),x+m(.012),y2+m(.015));ref('dpcv',w.x1-m(.006),(y+y2)/2,1)}}}
  // El terreno abajo de todo, con su rayado.
  const a=(x0??WX0)-m(.3),c=(x1??WX1)+m(.3),EA=Math.min(...low.map(w=>w.x0)),EB=Math.max(...low.map(w=>w.x1));rect('tierra',a,GV,c,deep,'back');ref('tierra',a+(c-a)*.08,(GV+deep)/2+m(.2),(c-a)*.1);
  /* ±0,00 es la vereda: el piso de la casa queda más alto para que no entre el agua. Vereda de hormigón contra cada muro exterior y la línea de terreno solo afuera. */
  if(GV-g>m(.03)){for(const [p0,p1] of [[Math.max(a,EA-m(1)),EA],[EB,Math.min(c,EB+m(1))]])if(p1-p0>m(.3)){rect('horm',p0,GV,p1,GV+m(.08),'top');ref('vereda',(p0+p1)/2,GV+m(.04),p1-p0)}
   line(`M${F(a)} ${F(GV)}H${F(EA)}M${F(EB)} ${F(GV)}H${F(c)}`,F(S.pen*5))}}
 // ── Referencias numeradas: círculo con su número junto al material, y la leyenda al costado.
 const list=[...used.values()].filter(q=>q.v).sort((p,q)=>p.y-q.y||p.x-q.x),r=Math.max(1.1,th*.62),put=[];let n=0,tg='';list.forEach(q=>q.n=++n);
 /* Los globos van siempre fuera de la casa: arriba de la cubierta, a los costados de los muros exteriores o bajo el relleno, nunca dentro de un ambiente. */
 const EW=low.length?low:walls,EA=EW.length?Math.min(...EW.map(w=>w.x0)):1e9,EB=EW.length?Math.max(...EW.map(w=>w.x1)):-1e9,TOP=Math.min(YT,...pcs.map(p=>p.y0)),BOT=Math.max(GV,gfill)+m(.05),
  out=(X,Y)=>X<EA-r*1.15||X>EB+r*1.15||Y<TOP-r*1.15||Y>BOT+r*1.15,inV=X=>X-r>VX0&&X+r<VX1,
  dot=q=>`<circle cx="${F(q.x)}" cy="${F(q.y)}" r="${F(Math.max(.18,r*.16))}" fill="${S.ink}"/>`,ball=(X,Y,k)=>{put.push([X,Y]);return `<circle cx="${F(X)}" cy="${F(Y)}" r="${F(r)}" fill="#fff" stroke="${S.ink}" stroke-width="${pen}"/><text x="${F(X)}" y="${F(Y+r*.42)}" font-size="${F(r*1.15)}" text-anchor="middle" fill="${S.ink}">${k}</text>`},
  lead=(q,X,Y)=>{const ux=X-q.x,uy=Y-q.y,l=Math.hypot(ux,uy)||1;return dot(q)+`<path d="M${F(q.x)} ${F(q.y)}L${F(X-ux/l*r)} ${F(Y-uy/l*r)}" fill="none" stroke="${S.ink}" stroke-width="${hp}"/>`+ball(X,Y,q.n)};
 /* Capas de la cubierta: una línea vertical que pasa por todas, con su punto en cada capa, y los números en fila sobre la cubierta. */
 const ladders=new Map(),rest=[];for(const q of list)if(q.grp&&G_[q.grp]?.roof){const l=ladders.get(q.grp)||[];l.push(q);ladders.set(q.grp,l)}else rest.push(q);
 for(const [G,l] of ladders){if(l.length<2){rest.push(l[0]);continue}const x=l[0].x,Y=TOP-r*2.4,dir=x+r*2.4*(l.length+.6)<VX1-r?1:-1,xe=x+dir*r*2.4*l.length;tg+=`<path d="M${F(x)} ${F(Math.max(...l.map(q=>q.y)))}V${F(Y)}H${F(xe)}" fill="none" stroke="${S.ink}" stroke-width="${hp}"/>`;l.forEach((q,i)=>{tg+=dot(q)+ball(x+dir*r*2.4*(i+1),Y,q.n)})}
 /* Capas de un piso: el punto va cerca del muro exterior más próximo, para que la guía salga corta hacia el costado. */
 const okL=EA-r*3.9>VX0,okR=EB+r*3.9<VX1,side=q=>okL&&(!okR||q.x-EA<EB-q.x)?-1:1;
 for(const q of rest)if(q.grp&&G_[q.grp]){const g_=G_[q.grp],sd=side(q);q.x=sd<0?Math.max(g_.a+m(.15),Math.min(g_.c-m(.15),EA+m(.45))):Math.min(g_.c-m(.15),Math.max(g_.a+m(.15),EB-m(.45)))}
 /* Una capa horizontal (contrapiso, film, tosca, cielorraso, losa) se marca cerca del muro exterior: la guía sale corta y no corre sobre la capa. */const SL=new Set(['cpt','film','tosca','yeso','placac','horm','platea']);for(const q of rest)if(!q.grp&&SL.has(q.k)&&!out(q.x,q.y)){const sd=side(q);q.x=sd<0?Math.min(q.x,EA+m(.5)):Math.max(q.x,EB-m(.5))}
 const near=[],col={'-1':[],'1':[]};for(const q of rest)(out(q.x,q.y)?near:col[side(q)]).push(q);
 for(const sd of [-1,1]){const X=sd<0?EA-r*2.8:EB+r*2.8;let last=-1e9;for(const q of col[sd].sort((a,b)=>a.y-b.y)){const Y=Math.max(q.y,last+r*2.6);last=Y;tg+=lead(q,X,Y)}}
 for(const q of near){let best=null;for(const [dx,dy] of [[1,-1],[1,1],[-1,-1],[-1,1],[1.6,0],[-1.6,0],[0,-1.6],[0,1.6],[2,-2],[-2,-2],[2,2],[-2,2],[3,0],[-3,0],[0,3]]){const X=q.x+dx*r*2.6,Y=q.y+dy*r*2.6;if(!out(X,Y)||!inV(X))continue;const hit=put.filter(p=>Math.hypot(p[0]-X,p[1]-Y)<r*2.3).length;if(!best||hit<best.h){best={X,Y,h:hit};if(!hit)break}}
  if(best)tg+=lead(q,best.X,best.Y);else{const sd=side(q),X=sd<0?EA-r*2.8:EB+r*2.8;let Y=q.y;while(put.some(p=>Math.hypot(p[0]-X,p[1]-Y)<r*2.3))Y+=r*2.6;tg+=lead(q,X,Y)}}
 const legend=list.map(q=>[q.n,L(q.k,q.t)]);
 return {svg:defs+`<g data-detail="${type}" stroke-linejoin="miter">${back}${body}${lines}${top}${tg}</g>`,legend,deep};
}
/** La leyenda: número y texto en una columna. */
export function legendSVG(L,x,y,th,ink='#111',title='Referencias'){const r=Math.max(1.1,th*.62),h=Math.max(r*2.5,th*1.8);let o=`<g data-detail-legend="1"><text x="${F(x)}" y="${F(y)}" font-size="${F(th*1.15)}" font-weight="600" fill="${ink}">${title}</text>`;L.forEach(([n,t],i)=>{const yy=y+h*(i+1.1);o+=`<circle cx="${F(x+r)}" cy="${F(yy)}" r="${F(r)}" fill="#fff" stroke="${ink}" stroke-width=".1"/><text x="${F(x+r)}" y="${F(yy+r*.42)}" font-size="${F(r*1.15)}" text-anchor="middle" fill="${ink}">${n}</text><text x="${F(x+r*2+th*.6)}" y="${F(yy+th*.36)}" font-size="${F(th)}" fill="${ink}">${String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;')}</text>`});return o+'</g>'}
export const legendSize=(n,th)=>{const r=Math.max(1.1,th*.62),h=Math.max(r*2.5,th*1.8);return {w:th*34,h:h*(n+1.4)}};
