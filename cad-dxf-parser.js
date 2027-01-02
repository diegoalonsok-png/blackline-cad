/* Shared DXF parser: runs identically in main thread and worker. */
(function(root){'use strict';
function parse(text,opts={},dimensionStyle={textHeight:.2,arrow:.12,precision:2}){
 const P=(x,y)=>({x,y}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 // Bounds protect the main thread against malformed arrays, cyclic block references
 // and unexpected expansion. Exceeding them aborts before replacing the open drawing.
 const importStart=performance.now(),MAX_PAIRS=3500000,MAX_WALK=2000000,MAX_ENTITIES=350000,MAX_VERTICES=2500000;
 const activeRecords=new Set(),insertTree=[];let insertNow=-1;let walkCount=0,entityCount=0,vertexCount=0;
 const abortImport=message=>{const err=Error('DXF: '+message+' · dibujo anterior conservado');err.cadImportFatal=true;throw err};
 const checkTime=()=>{if(performance.now()-importStart>20000)abortImport('procesamiento excedió el límite de 20 segundos')};
 const budgetEntity=e=>{entityCount++;vertexCount+=Array.isArray(e.pts)?e.pts.length:1;if(entityCount>MAX_ENTITIES||vertexCount>MAX_VERTICES)abortImport('expansión geométrica demasiado grande')};
 if(typeof text==='string'&&text.length>64*1024*1024)abortImport('DXF expandido superior a 64 MiB');
 text=String(text||'').replace(/\\U\+([0-9A-Fa-f]{4})/g,(m,h)=>String.fromCharCode(parseInt(h,16)));
 const raw=text.replace(/\r/g,'').split('\n'),pairs=[];
 if(raw.length>MAX_PAIRS*2+2)abortImport('demasiados registros DXF');
 for(let i=0;i<raw.length-1;i+=2){if((i&8191)===0)checkTime();const code=Number(raw[i].trim());if(Number.isFinite(code))pairs.push([code,raw[i+1].trim()])}
 let section='',table='',unitCode=0,unitCodePresent=false,acadVersion='',entities=[],layers=new Map(),unsupported=new Map(),blockCount=0,paperCount=0;
 // Presentaciones: registros de bloque, LAYOUT, capas por handle y objetos del espacio papel activo.
 const brNames=new Map(),layerByHandle=new Map(),layoutRecs=[],paperRecs=[];
 const ACI_HEX='000000ff0000ffff0000ff0000ffff0000ffff00ffffffff808080c0c0c0ff0000ff7f7fa50000a552527f00007f3f3f4c00004c2626260000261313ff3f00ff9f7fa52900a567527f1f007f4f3f4c13004c2f26260900261713ff7f00ffbf7fa55200a57c527f3f007f5f3f4c26004c3926261300261c13ffbf00ffdf7fa57c00a591527f5f007f6f3f4c39004c4226261c00262113ffff00ffff7fa5a500a5a5527f7f007f7f3f4c4c004c4c26262600262613bfff00dfff7f7ca50091a5525f7f006f7f3f394c00424c261c26002126137fff00bfff7f52a5007ca5523f7f005f7f3f264c00394c261326001c26133fff009fff7f29a50067a5521f7f004f7f3f134c002f4c2609260017261300ff007fff7f00a50052a552007f003f7f3f004c00264c2600260013261300ff3f7fff9f00a52952a567007f1f3f7f4f004c13264c2f00260913581700ff7f7fffbf00a55252a57c007f3f3f7f5f004c26264c3900261313581c00ffbf7fffdf00a57c52a591007f5f3f7f6f004c39264c4200261c13585800ffff7fffff00a5a552a5a5007f7f3f7f7f004c4c264c4c00262613585800bfff7fdfff007ca55291a5005f7f3f6f7f00394c26427e001c26135858007fff7fbfff0052a5527ca5003f7f3f5f7f00264c26397e001326131c58003fff7f9fff0029a55267a5001f7f3f4f7f00134c262f7e0009261317580000ff7f7fff0000a55252a500007f3f3f7f00004c26267e0000261313583f00ff9f7fff2900a56752a51f007f4f3f7f13004c2f267e0900261713587f00ffbf7fff5200a57c52a53f007f5f3f7f26004c39267e1300261c1358bf00ffdf7fff7c00a59152a55f007f6f3f7f39004c42264c1c0026581358ff00ffff7fffa500a5a552a57f007f7f3f7f4c004c4c264c260026581358ff00bfff7fdfa5007ca552917f005f7f3f6f4c00394c264226001c581358ff007fff7fbfa50052a5527c7f003f7f3f5f4c00264c263926001358131cff003fff7f9fa50029a552677f001f7f3f4f4c00134c262f260009581317000000656565666666999999ccccccffffff';
 const aciHex=n=>{n=Math.abs(Math.round(n));return n>=1&&n<=255?'#'+ACI_HEX.substr(n*6,6):'#c7cbd0'};
 const toHex=v=>Number.isFinite(v)?'#'+(v&0xffffff).toString(16).padStart(6,'0'):'';
 const fields=record=>({
  get:(code,def=0)=>{let v=record.find(q=>q[0]===code);return v?Number(v[1]):def},
  str:(code,def='')=>record.find(q=>q[0]===code)?.[1]??def
 });
 const getLayer=(name)=>{if(!layers.has(name))layers.set(name,{id:name,name,color:'#c6cbd1',visible:true,locked:false,width:.25,linetype:'CONTINUOUS'});return layers.get(name)};
 // --- Parse sections: tables, block definitions and model-space records ---
 const blocksDef=new Map(),modelRecs=[];let curBlock=null;
 const interoperability=new Map();const diagnosticEvents=new Map();
 // Counts are parser encounters, NOT a one-to-one census of source entities:
 // nested/matrix block geometry can be visited more than once.
 const diag=(kind,type,reason)=>{type=String(type||'').slice(0,80);reason=String(reason||'').slice(0,200);let k=JSON.stringify([kind,type,reason]);if(!diagnosticEvents.has(k)&&diagnosticEvents.size>=400)k=JSON.stringify([kind,'OTHER','diagnostic-limit']);diagnosticEvents.set(k,(diagnosticEvents.get(k)||0)+1)};
 const issue=(key)=>{interoperability.set(key,(interoperability.get(key)||0)+1);diag('limitation','DXF',key)};
 for(let i=0;i<pairs.length;){
  if((i&8191)===0)checkTime();const [code,val]=pairs[i];
  if(code===0&&val==='SECTION'){section=pairs[i+1]?.[0]===2?pairs[i+1][1]:'';table='';i+=2;continue}
  if(code===0&&val==='ENDSEC'){section='';table='';i++;continue}
  if(section==='HEADER'&&code===9&&val==='$INSUNITS'){unitCodePresent=true;unitCode=Number(pairs[i+1]?.[1]||0);i+=2;continue}
  if(section==='HEADER'&&code===9&&val==='$ACADVER'){acadVersion=String(pairs[i+1]?.[1]||'').slice(0,20);i+=2;continue}
  if(section==='TABLES'&&code===0&&val==='TABLE'){table=pairs[i+1]?.[0]===2?pairs[i+1][1]:'';i+=2;continue}
  if(section==='TABLES'&&code===0&&val==='ENDTAB'){table='';i++;continue}
  if(code!==0){i++;continue}
  let record=[],type=val;i++;
  while(i<pairs.length&&pairs[i][0]!==0)record.push(pairs[i++]);
  const {get,str}=fields(record);
  if(section==='TABLES'&&table==='LAYER'&&type==='LAYER'){
   let name=str(2,'0'),flags=get(70),colorIndex=get(62,7),trueColor=get(420,NaN),weight=get(370,-1);
   let layer=getLayer(name);{const h=str(5,'');if(h)layerByHandle.set(h.toUpperCase(),name)}
   Object.assign(layer,{color:Number.isFinite(trueColor)?toHex(trueColor):aciHex(colorIndex),visible:colorIndex>=0,frozen:Boolean(flags&1),locked:Boolean(flags&4),width:weight>=0?weight/100:.25,linetype:str(6,'CONTINUOUS'),...(get(290,1)===0?{plot:false}:{})});
   continue;
  }
  if(section==='TABLES'&&table==='BLOCK_RECORD'&&type==='BLOCK_RECORD'){const h=str(5,'');if(h)brNames.set(h.toUpperCase(),str(2,''));continue}
  if(section==='OBJECTS'&&type==='LAYOUT'){layoutRecs.push(record);continue}
  if(section==='OBJECTS'&&type==='ACAD_PROXY_OBJECT')issue('Objeto proxy auxiliar: propiedades originales no conservadas');
  if(section==='OBJECTS'&&/^(?:ACAD_EVALUATION_GRAPH|ACDB_EVALUATION_GRAPH|ACDBASSOC[A-Z0-9_]*|BLOCK[A-Z0-9_]*(?:PARAMETER|ACTION|GRIP|DEPENDENCY|REPRESENTATION|LOOKUP|VISIBILITY)[A-Z0-9_]*)$/i.test(type))issue('Bloque dinámico DWG/DXF: lógica paramétrica original no conservada · '+type);
  if(section==='OBJECTS'&&/^AEC(?:_|[A-Z])/i.test(type))issue('Registro AEC auxiliar no interpretado · '+type);
  if(section==='BLOCKS'){
   if(type==='BLOCK'){blockCount++;const flags=get(70,0),external=Boolean(flags&12);curBlock={name:str(2,''),base:P(get(10),get(20)),recs:[],external};if(external)issue('XREF externa: no se carga el archivo vinculado; solo geometría incluida en el DXF, si existe');blocksDef.set(curBlock.name,curBlock);continue}
   if(type==='ENDBLK'){curBlock=null;continue}
   if(curBlock)curBlock.recs.push([type,record]);
   continue;
  }
  if(section==='ENTITIES'){
   // Código 67=1: objeto del espacio papel (presentación). No pertenece al modelo 1:1.
   if(record.some(q=>q[0]===67&&Number(q[1])===1)){if(type!=='VIEWPORT')paperCount++;paperRecs.push([type,record]);continue}
   modelRecs.push([type,record]);
  }
 }
 const sourceLayerCount=layers.size,sourceBlockCount=blocksDef.size,sourceNamedBlockCount=[...blocksDef.keys()].filter(n=>n&&!n.startsWith('*')).length;
 const inventory=items=>{const m=new Map;for(const t of items){let k=String(t||'?').slice(0,80);if(!m.has(k)&&m.size>=256)k='OTHER';m.set(k,(m.get(k)||0)+1)}return [...m].map(([type,count])=>({type,count})).sort((a,b)=>b.count-a.count||a.type.localeCompare(b.type))};
 const modelInventory=inventory(modelRecs.map(([t])=>t).filter(t=>!['VERTEX','SEQEND'].includes(t)));
 // --- Geometry helpers (affine matrix [a,b,c,d,e,f]: x'=a x+c y+e, y'=b x+d y+f) ---
 const ID=[1,0,0,1,0,0];
 const mul2=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
 const tp=(m,p)=>P(m[0]*p.x+m[2]*p.y+m[4],m[1]*p.x+m[3]*p.y+m[5]);
 const tv=(m,x,y)=>P(m[0]*x+m[2]*y,m[1]*x+m[3]*y);
 const isId=m=>m.every((v,k)=>Math.abs(v-ID[k])<1e-12);
 const arcPts=(c,r,a0,sweep)=>{if(![c.x,c.y,r,a0,sweep].every(Number.isFinite)||Math.abs(sweep)>Math.PI*2+1e-6)throw Error('Arco DXF inválido');const n=Math.max(6,Math.ceil(Math.abs(sweep)/(Math.PI/24)));return Array.from({length:n+1},(_,k)=>P(c.x+r*Math.cos(a0+sweep*k/n),c.y+r*Math.sin(a0+sweep*k/n)))};
 const bulgePts=(p1,p2,b)=>{const d=Math.hypot(p2.x-p1.x,p2.y-p1.y);if(d<1e-12||Math.abs(b)<1e-10)return[p2];const th=4*Math.atan(b),r=d*(1+b*b)/(4*Math.abs(b)),ux=(p2.x-p1.x)/d,uy=(p2.y-p1.y)/d,h=d/2*(1-b*b)/(2*b),c=P((p1.x+p2.x)/2-uy*h,(p1.y+p2.y)/2+ux*h);return arcPts(c,r,Math.atan2(p1.y-c.y,p1.x-c.x),th).slice(1)};
 const vertsToPts=(verts,closed)=>{const out=[verts[0].p];for(let k=0;k<verts.length-(closed?0:1);k++){const a=verts[k],b=verts[(k+1)%verts.length];out.push(...bulgePts(a.p,b.p,a.b||0))}if(closed&&out.length>2&&Math.hypot(out.at(-1).x-out[0].x,out.at(-1).y-out[0].y)<1e-9)out.pop();return out};
 const cleanMText=s=>s.replace(/\\P/g,'\n').replace(/\\[A-Za-z][^;\\{}]*;/g,'').replace(/\\[LlOoKk]/g,'').replace(/[{}]/g,'').replace(/%%[cC]/g,'Ø').replace(/%%[dD]/g,'°').replace(/%%[pP]/g,'±').trim();
 const patMap={SOLID:'solid','AR-SAND':'sand',SAND:'sand',EARTH:'earth','AR-CONC':'concrete',GRAVEL:'sand',LINE:'single',ANGLE:'steel',NET:'grid',NET3:'net3',HONEY:'honey',BRICK:'masonry','AR-B816':'masonry','AR-BRSTD':'masonry',STEEL:'steel',CROSS:'cross',DASH:'single'};
 const patFor=n=>{n=String(n||'').toUpperCase().split(',')[0].replace(/_O$/,'');if(patMap[n])return patMap[n];const own=/^CAD2D_([A-Z0-9]+)$/.exec(n),HP=root.BlacklineHatchPatterns;if(own&&HP?.patterns?.[own[1].toLowerCase()])return own[1].toLowerCase();if(/^ANSI3[1-8]$/.test(n))return n.toLowerCase();return 'ansi31'};
 const silent=new Set(['VIEWPORT','SEQEND','VERTEX']);
 const note=(t,kind='omitted',source=t,reason='unsupported-record')=>{unsupported.set(t,(unsupported.get(t)||0)+1);diag(kind,source,reason)};
 // --- Read one record in block-local coordinates ---
 function readRecord(type,record,recs,idx){
  const {get,str}=fields(record);
  if(type==='ACAD_PROXY_ENTITY'||/^AEC(?:_|[A-Z])/i.test(type)){
   const recovered=root.CAD2DProxy2D?.decode(record)||[];
   note((type==='ACAD_PROXY_ENTITY'?'Objeto proxy de otra aplicación':type)+(recovered.length?' (representación gráfica parcial, sin propiedades AEC)':' (sin geometría recuperable)'),recovered.length?'simplified':'omitted',type,recovered.length?'proxy-geometry-only':'proxy-no-geometry');
   const handle=str(5,'').slice(0,32);
   return recovered.length?recovered.map(e=>({...e,sourceProxy:{class:type,handle,geometryOnly:true}})):null;
  }
  if(type==='LINE')return{type:'line',a:P(get(10),get(20)),b:P(get(11),get(21))};
  if(type==='POINT'){const x=get(10),y=get(20);return Number.isFinite(x)&&Number.isFinite(y)?{type:'point',p:P(x,y)}:null}
  if(type==='CIRCLE'&&get(40)>0)return{type:'circle',c:P(get(10),get(20)),r:get(40)};
  if(type==='ARC'&&get(40)>0)return{type:'arc',c:P(get(10),get(20)),r:get(40),a0:get(50)*Math.PI/180,a1:get(51)*Math.PI/180};
  if(type==='TEXT'||type==='MTEXT'||type==='ATTRIB'||type==='ATTDEF'){
   if(type==='ATTRIB'&&(get(70)&1))return null;
   const isDef=type==='ATTDEF',tagName=isDef?str(2,'').trim().toUpperCase():'';
   if(isDef&&!tagName)return null;
   const raw=isDef?str(1,''):record.filter(q=>q[0]===3).map(q=>q[1]).join('')+(str(1,''));
   const text=type==='MTEXT'?cleanMText(raw):raw.replace(/%%[cC]/g,'Ø').replace(/%%[dD]/g,'°').replace(/%%[pP]/g,'±').replace(/%%[uUoO]/g,'');
   if(!text&&!isDef)return null;
   let h=get(40,.25)||.25,p=P(get(10),get(20)),rot=get(50,0),mw=0,ls=0;
   if(type==='MTEXT'){const dx=get(11,NaN),dy=get(21,0);if(Number.isFinite(dx))rot=Math.atan2(dy,dx)*180/Math.PI;mw=get(41,0);ls=1.6667*(get(44,1)||1);const lines=text.split('\n'),n=lines.length,sp=h*ls,at=get(71,1),w=(mw>0?mw:Math.max(...lines.map(l=>l.length))*h*.62),cx=((at-1)%3)/2,cy=Math.floor((at-1)/3),r=rot*Math.PI/180;const ox=-w*cx,oy=cy===0?-h:cy===1?((n-1)*sp+h)/2-h:(n-1)*sp;p=P(p.x+ox*Math.cos(r)-oy*Math.sin(r),p.y+ox*Math.sin(r)+oy*Math.cos(r))}
   else{const hj=get(72,0),vj=get(73,0);if((hj||vj)&&hj!==5&&hj!==3){const q=P(get(11,p.x),get(21,p.y)),w=text.length*h*.62,f=hj===1||hj===4?.5:hj===2?1:0,r=rot*Math.PI/180,oy=vj===3?-h:vj===2?-h/2:0;p=P(q.x-w*f*Math.cos(r)-oy*Math.sin(r),q.y-w*f*Math.sin(r)+oy*Math.cos(r))}}
   const font=str(7,'').toUpperCase();
   return{type:'text',p,h,rotation:rot,fontFamily:font.includes('MONO')?'Courier New':font.includes('SERIF')?'Times New Roman':'Arial',text,...(mw>0?{mtextWidth:mw}:{}),...(ls>0?{lineSpacing:Math.round(ls*100)/100}:{}),...(isDef?{attdef:{tag:tagName,prompt:str(3,'').trim()||tagName,...(get(70,0)&1?{invisible:true}:{})}}:{})};
  }
  if(type==='LWPOLYLINE'){
   const verts=[];let lastX=null;
   for(const [c,v]of record){if(c===10)lastX=Number(v);else if(c===20&&lastX!==null){verts.push({p:P(lastX,Number(v)),b:0});lastX=null}else if(c===42&&verts.length)verts.at(-1).b=Number(v)}
   if(verts.length<2)return null;const closed=Boolean(get(70)&1),e={type:'polyline',pts:vertsToPts(verts,closed),closed};const pw=get(43,0);if(pw>0)e.pwidth=pw;return e;
  }
  if(type==='POLYLINE'){
   const verts=[];for(let k=idx+1;k<recs.length&&recs[k][0]==='VERTEX';k++){const f=fields(recs[k][1]);if(f.get(70)&16)continue;verts.push({p:P(f.get(10),f.get(20)),b:f.get(42,0)})}
   if(verts.length<2)return null;const closed=Boolean(get(70)&1);return{type:'polyline',pts:vertsToPts(verts,closed),closed};
  }
  if(type==='ELLIPSE'){const mx=get(11),my=get(21),rx=Math.hypot(mx,my);if(!(rx>0))return null;const s0=get(41,0),s1=get(42,Math.PI*2),c=P(get(10),get(20)),ry=rx*get(40,1),rot=Math.atan2(my,mx);
   if(Math.abs(s1-s0-Math.PI*2)<1e-6)return{type:'ellipse',c,rx,ry,rotation:rot};
   let sw=s1-s0;if(sw<=0)sw+=Math.PI*2;if(!Number.isFinite(sw)||sw<=0||sw>Math.PI*2+1e-6)throw Error('Elipse DXF inválida');const n=Math.max(8,Math.ceil(sw/(Math.PI/24)));return{type:'polyline',closed:false,pts:Array.from({length:n+1},(_,k)=>{const t=s0+sw*k/n,x=rx*Math.cos(t),y=ry*Math.sin(t);return P(c.x+x*Math.cos(rot)-y*Math.sin(rot),c.y+x*Math.sin(rot)+y*Math.cos(rot))})}}
  if(type==='SPLINE'){const fit=[],ctl=[],knots=[],weights=[];let lx=null,lc=0;for(const [c,v]of record){if(c===10||c===11){lx=Number(v);lc=c}else if((c===20&&lc===10)||(c===21&&lc===11)){(lc===11?fit:ctl).push(P(lx,Number(v)))}else if(c===40)knots.push(Number(v));else if(c===41)weights.push(Number(v))}
   // Curva NURBS evaluada (de Boor) cuando hay nudos válidos; si no, puntos de ajuste o de control como antes.
   const deg=Math.round(get(71,3)),n=ctl.length;let pts=null;
   if(n>deg&&deg>=1&&knots.length===n+deg+1&&knots.every(Number.isFinite)&&ctl.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y))){
    const w=weights.length===n&&weights.every(x=>Number.isFinite(x)&&x>0)?weights:ctl.map(()=>1);
    const a=knots[deg],b=knots[n],steps=Math.min(2000,Math.max(16,n*12));
    if(b>a){pts=[];for(let k=0;k<=steps;k++){const t=k===steps?b:a+(b-a)*k/steps;let s0=deg;while(s0<n-1&&t>=knots[s0+1])s0++;
     const d=[];for(let j=0;j<=deg;j++){const q=ctl[s0-deg+j],ww=w[s0-deg+j];d.push([q.x*ww,q.y*ww,ww])}
     for(let r=1;r<=deg;r++)for(let j=deg;j>=r;j--){const i=s0-deg+j,den=knots[i+deg-r+1]-knots[i],al=den?(t-knots[i])/den:0;for(let m=0;m<3;m++)d[j][m]=(1-al)*d[j-1][m]+al*d[j][m]}
     const h=d[deg];if(h[2])pts.push(P(h[0]/h[2],h[1]/h[2]))}}
   }
   if((!pts||pts.length<2)&&fit.length>=3&&fit.length<=4000){// Solo puntos de ajuste: curva suave que pasa por ellos (Catmull-Rom centrípeta).
    const F=fit,cl=Boolean(get(70)&1),q=[F[0]];const at=i=>cl?F[(i+F.length)%F.length]:F[Math.max(0,Math.min(F.length-1,i))];
    const segs=cl?F.length:F.length-1;for(let i=0;i<segs;i++){const p0=at(i-1),p1=at(i),p2=at(i+1),p3=at(i+2);
     const tj=(a,b)=>Math.pow(Math.hypot(b.x-a.x,b.y-a.y),.5)||1e-9;const t1=tj(p0,p1),t2=t1+tj(p1,p2),t3=t2+tj(p2,p3);
     for(let k=1;k<=10;k++){const t=t1+(t2-t1)*k/10;const L=(A,B,ta,tb)=>{const u=(t-ta)/(tb-ta||1e-9);return{x:A.x+(B.x-A.x)*u,y:A.y+(B.y-A.y)*u}};
      const A1=L(p0,p1,0,t1),A2=L(p1,p2,t1,t2),A3=L(p2,p3,t2,t3),B1=L(A1,A2,0,t2),B2=L(A2,A3,t1,t3),C=L(B1,B2,t1,t2);q.push(P(C.x,C.y))}}
    if(q.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)))pts=q}
   if(!pts||pts.length<2)pts=fit.length>=2?fit:ctl;return pts.length>=2?{type:'polyline',pts,closed:Boolean(get(70)&1)}:null}
  if(type==='SOLID'||type==='TRACE'){const q=[P(get(10),get(20)),P(get(11),get(21)),P(get(13,get(12)),get(23,get(22))),P(get(12),get(22))];return{type:'hatch',pts:q,hatchStyle:'solid',width:.05}}
  if(type==='HATCH')return readHatch(record);
  return undefined;
 }
 function readHatch(record){
  const {get,str}=fields(record),solid=get(70)===1;
  if(get(450,0)===1)issue('HATCH degradado: se conserva el contorno, no el degradado original');
  let k=record.findIndex(q=>q[0]===91);if(k<0)return null;const nPaths=Number(record[k][1]);k++;
  const paths=[],num=()=>{if(!Number.isInteger(k)||k<0||k>=record.length)throw Error('HATCH truncado');const n=Number(record[k++][1]);if(!Number.isFinite(n))throw Error('HATCH valor inválido');return n},peek=()=>record[k]?.[0];
  const count=()=>{const n=num();if(!Number.isSafeInteger(n)||n<0||n>record.length-k)throw Error('HATCH cantidad inválida');return n};
  for(let pi=0;pi<nPaths&&k<record.length;pi++){
   while(k<record.length&&peek()!==92)k++;const flags=num(),pts=[];
   if(flags&2){const hasB=num();num();const nv=num();const verts=[];
    for(let v=0;v<nv&&k<record.length;v++){while(k<record.length&&peek()!==10)k++;const x=num(),y=num();let b=0;if(hasB&&peek()===42)b=num();verts.push({p:P(x,y),b})}
    if(verts.length>=3)paths.push({pts:vertsToPts(verts,true),outer:Boolean(flags&1)});
   }else{
    const ne=num();
    for(let ei=0;ei<ne&&k<record.length;ei++){
     while(k<record.length&&peek()!==72)k++;const et=num();
     if(et===1){const x1=num(),y1=num(),x2=num(),y2=num();if(!pts.length)pts.push(P(x1,y1));pts.push(P(x2,y2))}
     else if(et===2){const cx=num(),cy=num(),r=num(),a0=num()*Math.PI/180,a1=num()*Math.PI/180,ccw=num();let sw=a1-a0;if(sw<=0)sw+=Math.PI*2;const arc=ccw?arcPts(P(cx,cy),r,a0,sw):arcPts(P(cx,cy),r,-a0,-sw);pts.push(...(pts.length?arc.slice(1):arc))}
     else if(et===3){const cx=num(),cy=num(),mx=num(),my=num(),ra=num(),s0=num()*Math.PI/180,s1=num()*Math.PI/180,ccw=num();const rx=Math.hypot(mx,my),ry=rx*ra,rot=Math.atan2(my,mx);let sw=s1-s0;if(sw<=0)sw+=Math.PI*2;const n=24;for(let j=pts.length?1:0;j<=n;j++){let t=s0+sw*j/n;if(!ccw)t=-t;const x=rx*Math.cos(t),y=ry*Math.sin(t);pts.push(P(cx+x*Math.cos(rot)-y*Math.sin(rot),cy+x*Math.sin(rot)+y*Math.cos(rot)))}}
     else if(et===4){issue('HATCH borde spline: aproximación mediante puntos de control');k++;k++;k++;const nk=count(),nc=count();k+=nk;for(let j=0;j<nc;j++){while(k<record.length&&peek()!==10)k++;const x=num(),y=num();if(peek()===42)k++;if(j||!pts.length)pts.push(P(x,y))}if(peek()===97){const nf=count();if(nf*2>record.length-k)throw Error('HATCH spline truncado');k+=nf*2;if(peek()===12)k+=4}}
    }
    if(pts.length>=3)paths.push({pts,outer:Boolean(flags&1)});
   }
   while(k<record.length&&peek()!==97)k++;if(peek()===97){const ns=count();k+=ns}
  }
  if(!paths.length)return null;
  const name=str(2,'SOLID'),style=solid?'solid':patFor(name);
  let angle=get(52,0),spacing=3.175*(get(41,1)||1);
  const li=record.findIndex(q=>q[0]===53);
  if(li>=0&&!solid){const la=Number(record[li][1])*Math.PI/180,o=record.slice(li),ox=Number(o.find(q=>q[0]===45)?.[1]||0),oy=Number(o.find(q=>q[0]===46)?.[1]||0),perp=Math.abs(-ox*Math.sin(la)+oy*Math.cos(la));if(perp>1e-9)spacing=perp;if(style==='single')angle=Number(record[li][1])
   // Patrón propio CAD2D: la primera familia puede tener separación relativa ≠ 1 → separación base.
   const HP=root.BlacklineHatchPatterns,k0=/^CAD2D_/i.test(name)&&HP?HP.passes(style,1,0)?.[0]?.spacing:0;if(k0>0)spacing/=k0}
  // Islas: los contornos no exteriores dentro de uno exterior son huecos de ese sombreado (no rellenos aparte).
  const box=pts=>pts.reduce((b,q)=>({x0:Math.min(b.x0,q.x),y0:Math.min(b.y0,q.y),x1:Math.max(b.x1,q.x),y1:Math.max(b.y1,q.y)}),{x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity});
  const outers=paths.filter(p=>p.outer);let groups=paths.map(p=>({pts:p.pts,holes:[]}));
  if(outers.length&&outers.length<paths.length){
   groups=outers.map(p=>({pts:p.pts,holes:[],b:box(p.pts)}));
   for(const p of paths){if(p.outer)continue;const b=box(p.pts),g=groups.find(g=>b.x0>=g.b.x0-1e-9&&b.y0>=g.b.y0-1e-9&&b.x1<=g.b.x1+1e-9&&b.y1<=g.b.y1+1e-9);if(g)g.holes.push(p.pts);else groups.push({pts:p.pts,holes:[],b})}
  }
  // Patrón original del archivo (nombre, escala, ángulo y líneas): se devuelve tal cual al exportar si no se cambió el estilo.
  let dxfPattern=null;
  if(!solid&&li>=0&&name&&name.toUpperCase()!=='SOLID'){
   const lines=[];let j=li,guard=0;const declaredLines=get(78,0);if(declaredLines>64)issue('HATCH patrón: más de 64 familias de líneas; patrón parcial');if(record.some(q=>q[0]===79&&Number(q[1])>32))issue('HATCH patrón: más de 32 trazos por familia; patrón parcial');
   while(j<record.length&&record[j][0]===53&&lines.length<64&&guard++<200){
    const L={a:Number(record[j][1]),bx:0,by:0,ox:0,oy:0,d:[]};j++;
    while(j<record.length&&record[j][0]!==53&&record[j][0]!==98&&record[j][0]!==47){const [c,v]=record[j];const n=Number(v);if(c===43)L.bx=n;else if(c===44)L.by=n;else if(c===45)L.ox=n;else if(c===46)L.oy=n;else if(c===49&&L.d.length<32)L.d.push(n);j++}
    if([L.a,L.bx,L.by,L.ox,L.oy,...L.d].every(Number.isFinite))lines.push(L);
   }
   if(lines.length)dxfPattern={name:String(name).slice(0,64),type:get(76,1),angle:get(52,0),scale:get(41,1),double:get(77,0),lines,style,spacing:+spacing.toPrecision(4)};
  }
  return groups.map(g=>({type:'hatch',pts:g.pts,...(g.holes.length?{holes:g.holes}:{}),hatchStyle:style,hatchSpacing:+spacing.toPrecision(4),hatchAngle:angle,width:.05,...(dxfPattern?{dxfPattern}:{})}));
 }
 // --- Transform one entity by matrix m ---
 function xform(e,m){
  if(isId(m))return e;
  const det=m[0]*m[3]-m[1]*m[2],sx=Math.hypot(m[0],m[1]),sy=Math.hypot(m[2],m[3]),uni=sx>0&&sy>0&&Math.abs(sx-sy)<1e-6*Math.max(sx,sy)&&Math.abs((m[0]/sx)*(m[2]/sy)+(m[1]/sx)*(m[3]/sy))<1e-6,s=Math.sqrt(Math.abs(det)),rotDeg=Math.atan2(m[1],m[0])*180/Math.PI;
  const out={...e};
  switch(e.type){
   case 'line':out.a=tp(m,e.a);out.b=tp(m,e.b);return out;
   case 'point':out.p=tp(m,e.p);return out;
   case 'polyline':case 'hatch':out.pts=e.pts.map(p=>tp(m,p));if(Array.isArray(e.holes))out.holes=e.holes.map(loop=>loop.map(p=>tp(m,p)));if(e.pwidth)out.pwidth=e.pwidth*s;if(e.hatchSpacing)out.hatchSpacing=+(e.hatchSpacing*s).toPrecision(4);if(e.type==='hatch'&&e.hatchStyle!=='solid')out.hatchAngle=(e.hatchAngle||0)+rotDeg;return out;
   case 'circle':if(uni){out.c=tp(m,e.c);out.r=e.r*s;return out}return{...e,type:'polyline',closed:true,pts:arcPts(e.c,e.r,0,Math.PI*2).slice(1).map(p=>tp(m,p))};
   case 'arc':{let sw=e.a1-e.a0;if(!Number.isFinite(sw))throw Error('Arco DXF inválido');sw=((sw%(Math.PI*2))+(Math.PI*2))%(Math.PI*2)||Math.PI*2;if(uni){const c=tp(m,e.c),d0=tv(m,Math.cos(e.a0),Math.sin(e.a0)),d1=tv(m,Math.cos(e.a1),Math.sin(e.a1));let a0=Math.atan2(d0.y,d0.x),a1=Math.atan2(d1.y,d1.x);if(det<0)[a0,a1]=[a1,a0];return{...e,c,r:e.r*s,a0,a1}}return{...e,type:'polyline',closed:false,pts:arcPts(e.c,e.r,e.a0,sw).map(p=>tp(m,p))}}
   case 'ellipse':{
    // Recover principal axes of the affine-transformed ellipse.
    const co=Math.cos(e.rotation||0),si=Math.sin(e.rotation||0);
    const u=tv(m,e.rx*co,e.rx*si),v=tv(m,-e.ry*si,e.ry*co);
    const k=Math.max(Math.abs(u.x),Math.abs(u.y),Math.abs(v.x),Math.abs(v.y));
    if(!Number.isFinite(k)||k<=0)throw Error('Elipse DXF degenerada');
    const ux=u.x/k,uy=u.y/k,vx=v.x/k,vy=v.y/k;
    const xx=ux*ux+vx*vx,yy=uy*uy+vy*vy,xy=ux*uy+vx*vy;
    const major=Math.sqrt((xx+yy+Math.hypot(xx-yy,2*xy))/2);
    const minor=Math.abs(ux*vy-uy*vx)/major;
    const rx=k*major,ry=k*minor;
    if(!Number.isFinite(rx)||!Number.isFinite(ry)||ry<=0)throw Error('Elipse DXF degenerada');
    return {...e,c:tp(m,e.c),rx,ry,rotation:Math.atan2(2*xy,xx-yy)/2};
   }
   case 'text':return{...e,p:tp(m,e.p),h:e.h*sy,rotation:(e.rotation||0)+rotDeg};
  }
  return out;
 }

 // INSERT de primer nivel → referencia de bloque CAD2D (se mantiene como bloque, no se explota).
 const importedBlocks=Object.create(null),defName=n=>n.startsWith('*')?'ANON_'+n.slice(1):n;
 const importedDimStyles={};
 function cadDxfBlockRef(def,o,lname,common,sub){
  if(o.cols>1||o.rows>1)return null;
  let A=[Math.cos(o.rot)*o.sx,Math.sin(o.rot)*o.sx,-Math.sin(o.rot)*o.sy,Math.cos(o.rot)*o.sy],ix=o.ix,iy=o.iy;
  if(o.ext<0){A=[-A[0],A[1],-A[2],A[3]];ix=-ix}
  let flip=false;if(A[0]*A[3]-A[1]*A[2]<0){A=[-A[0],-A[1],A[2],A[3]];flip=true}
  const sc=Math.hypot(A[0],A[1]);
  // Escala distinta en X e Y (sin extrusión invertida): se conserva como bloque con escalaX/escalaY.
  const nonUniform=sc>0&&(Math.abs(A[0]-A[3])>1e-6*sc||Math.abs(A[1]+A[2])>1e-6*sc);
  if(nonUniform&&(o.ext<0||!(Math.abs(o.sx)>0)||!(Math.abs(o.sy)>0)))return null;
  if(!(sc>0))return null;
  const name=defName(def.name);
  if(!importedBlocks[name]){const list=[];walk(def.recs,[1,0,0,1,-def.base.x,-def.base.y],{layer:'0',color:undefined,linetype:sub.linetype,width:sub.width,rooms:/^Ambiente\b/.test(name)},1,list);if(!list.length)return null;const studioOpening=/^(?:WINDOW|VENTANA|DOOR|PUERTA)_\d{3,5}(?: \(\d+\))?$/i.test(def.name);importedBlocks[name]={name,entities:list.map(e=>{const c={...e};delete c.id;return c}),source:'dxf',preserveLayers:true,...(studioOpening?{studioOpening:true}:{})}}
  if(nonUniform){const ref={type:'blockRef',blockName:name,p:P(o.ix,o.iy),scale:1,scaleX:+o.sx.toPrecision(10),scaleY:+o.sy.toPrecision(10),rotation:o.rot*180/Math.PI,layer:lname,lineweight:common.width};if(common.color)ref.color=common.color;return ref}
  const ref={type:'blockRef',blockName:name,p:P(ix,iy),scale:+sc.toPrecision(10),rotation:Math.atan2(A[1],A[0])*180/Math.PI,layer:lname,lineweight:common.width};
  if(flip)ref.flipBlockX=true;if(common.color)ref.color=common.color;
  return ref;
 }
 // --- Walk records, expanding INSERT and DIMENSION blocks ---
 let expanded=0;
 function walk(recs,m,ctx,depth,out){
  if(activeRecords.has(recs))abortImport('referencia circular de bloques');
  if(depth>24)abortImport('anidamiento de bloques excesivo');
  activeRecords.add(recs);try{
  for(let idx=0;idx<recs.length;idx++){
   if(++walkCount>MAX_WALK)abortImport('demasiadas referencias expandidas');if((walkCount&1023)===0)checkTime();
   const [type,record]=recs[idx];
   if(type==='VERTEX'||type==='SEQEND')continue;
   const {get,str}=fields(record);
   let lname=str(8,'0');if(lname==='0'&&ctx)lname=ctx.layer;
   const layer=getLayer(lname),objectWeight=get(370,-1),objectColor=get(420,NaN),indexColor=get(62,256);
   const common={layer:lname,width:objectWeight>=0?objectWeight/100:(ctx&&objectWeight===-2?ctx.width:layer.width),linetype:str(6,'BYLAYER')};
   if(common.linetype==='BYBLOCK')common.linetype=ctx?.linetype||'BYLAYER';
   if(Number.isFinite(objectColor))common.color=toHex(objectColor);
   else if(indexColor>0&&indexColor<256)common.color=aciHex(indexColor);
   else if(indexColor===0&&ctx?.color)common.color=ctx.color;
   if(get(60,0)&1){diag('excluded',type,'invisible-entity');continue}
   try{
    if(type==='INSERT'||type==='DIMENSION'){
     const def=blocksDef.get(str(2,''));if(!def){note(type,'omitted',type,'missing-block-definition');continue}
     if(depth>12)abortImport('anidamiento de bloques superior a 12 niveles');
     const sub={layer:lname,color:common.color||(indexColor===0?ctx?.color:undefined)||layer.color,linetype:common.linetype,width:common.width};
     if(type==='DIMENSION'){
      // Cota lineal o alineada de primer nivel → cota nativa de CAD2D (editable, asociable); las demás se dibujan con su bloque.
      const dt=get(70,0)&7;
      if(depth===0&&!out&&(dt===0||dt===1)&&!(opts&&opts.explodeInserts)){
       const a=tp(m,P(get(13),get(23))),b=tp(m,P(get(14),get(24))),p=tp(m,P(get(10),get(20)));
       if([a.x,a.y,b.x,b.y,p.x,p.y].every(Number.isFinite)&&dist(a,b)>1e-9){
        let mode='aligned';if(dt===0){const r=((get(50,0)%180)+180)%180;mode=Math.abs(r)<1e-3||Math.abs(r-180)<1e-3?'horizontal':Math.abs(r-90)<1e-3?'vertical':'aligned'}
        let th=0,solid=false,txt='';for(const [t2,r2] of def.recs){if((t2==='TEXT'||t2==='MTEXT')&&!th){const f=fields(r2);th=f.get(40,0);txt=f.str(1,'')}if(t2==='SOLID')solid=true}
        const base=dimensionStyle,h=th>0?th:base.textHeight,dec=(cleanMText(txt).match(/[.,](\d+)/)||[,''])[1].length;
        const style={...base,textHeight:h,arrow:h*.8,arrowType:solid?'arrow':'tick',precision:Math.min(4,dec),extOffset:h*.4,extBeyond:h*.5,color:common.color||layer.color||''};
        const ov=str(1,'');const dim={type:'dimension',a,b,p,mode,style,layer:lname,width:common.width,lineweight:common.width,id:entities.length+1};
        // Estilo de cota del archivo (DIMSTYLE, código 3) → modelo con nombre en la paleta, como en los CAD de escritorio.
        const dsn=str(3,'').trim().slice(0,70);if(dsn&&/^[\p{L}\p{N} _.()+-]+$/u.test(dsn)){importedDimStyles[dsn]=importedDimStyles[dsn]||style;dim.dimStyleName=dsn}
        if(ov&&ov!=='<>'&&!/<>/.test(ov))dim.label=cleanMText(ov).slice(0,120);
        if(common.color)dim.color=common.color;
        budgetEntity(dim);entities.push(dim);expanded++;continue;
       }
      }
      // Radio, diámetro, angular de 3 puntos y por coordenadas → cota nativa (el bloque *D sólo si no se puede).
      if(depth===0&&!out&&[3,4,5,6].includes(dt)&&!(opts&&opts.explodeInserts)&&isId(m)){
       const q=(cx,cy)=>P(get(cx),get(cy)),p10=q(10,20),p11=q(11,21),p13=q(13,23),p14=q(14,24),p15=q(15,25);let dim=null;
       if(dt===4)dim={mode:'radius',a:p10,b:p15,p:p11};
       else if(dt===3)dim={mode:'diameter',a:P((p10.x+p15.x)/2,(p10.y+p15.y)/2),b:p15,p:p11};
       else if(dt===5)dim={mode:'angular',a:p15,b:p13,p:p14};
       else dim={mode:(get(70,0)&64)?'ordinateX':'ordinateY',a:p13,b:p14,p:p14};
       if([dim.a,dim.b,dim.p].every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y))&&dist(dim.a,dim.b)>1e-9){
        let th=0;for(const [t2,r2] of def.recs){if((t2==='TEXT'||t2==='MTEXT')){th=fields(r2).get(40,0);break}}
        const h=th>0?th:dimensionStyle.textHeight;
        const ent={type:'dimension',...dim,style:{...dimensionStyle,textHeight:h,arrow:h*.8,extOffset:h*.4,extBeyond:h*.5,color:common.color||layer.color||''},layer:lname,width:common.width,lineweight:common.width,id:entities.length+1};
        const ov=str(1,'');if(ov&&ov!=='<>'&&!/<>/.test(ov))ent.label=cleanMText(ov).slice(0,120);if(common.color)ent.color=common.color;
        budgetEntity(ent);entities.push(ent);expanded++;continue;
       }
      }
      diag('simplified',type,'dimension-rendered-as-block-geometry');walk(def.recs,m,sub,depth+1,out);expanded++;continue}
     const ix=get(10),iy=get(20),sx=get(41,1)||1,sy=get(42,1)||1,rot=get(50,0)*Math.PI/180,ext=get(230,1);
     if(depth===0&&!out&&!(opts&&opts.explodeInserts)){const ref=cadDxfBlockRef(def,{ix,iy,sx,sy,rot,ext,cols:get(70,1),rows:get(71,1)},lname,common,sub);if(ref){
      // ATTRIB que siguen al INSERT: valores de los atributos de esta referencia.
      if(get(66,0)===1&&importedBlocks[ref.blockName]?.entities.some(c=>c.attdef)){const attrs={};let j=idx+1;for(;j<recs.length&&recs[j][0]==='ATTRIB';j++){const f=fields(recs[j][1]),t=f.str(2,'').trim().toUpperCase();if(t)attrs[t]=cleanMText(f.str(1,''))}if(Object.keys(attrs).length){ref.attrs=attrs;idx=j-1}}
      budgetEntity(ref);entities.push({...ref,id:entities.length+1});expanded++;continue}}
     /* Un ambiente guardado como bloque conserva adentro sus bloques con nombre: bañera, puerta, cama. */
     if(out&&ctx?.rooms&&Math.abs(m[0]-1)+Math.abs(m[1])+Math.abs(m[2])+Math.abs(m[3]-1)<1e-9){const ref=cadDxfBlockRef(def,{ix:ix+m[4],iy:iy+m[5],sx,sy,rot,ext,cols:get(70,1),rows:get(71,1)},lname,common,sub);if(ref){budgetEntity(ref);out.push(ref);expanded++;continue}}
     diag('simplified',type,depth?'nested-insert-expanded':'insert-expanded');
     const cols=Math.max(1,get(70,1)),rows=Math.max(1,get(71,1)),cs=get(44,0),rs=get(45,0);
     if(!Number.isSafeInteger(cols)||!Number.isSafeInteger(rows)||cols*rows>MAX_ENTITIES||cols*rows*Math.max(1,def.recs.length)>MAX_WALK-walkCount)abortImport('matriz INSERT excesiva');
     for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      if(((r*cols+c)&1023)===0)checkTime();
      const ox=c*cs,oy=r*rs,tx=ix+ox*Math.cos(rot)-oy*Math.sin(rot),ty=iy+ox*Math.sin(rot)+oy*Math.cos(rot);
      let L=[Math.cos(rot)*sx,Math.sin(rot)*sx,-Math.sin(rot)*sy,Math.cos(rot)*sy,tx,ty];
      L=mul2(L,[1,0,0,1,-def.base.x,-def.base.y]);
      if(ext<0)L=mul2([-1,0,0,1,0,0],L);
      // Con tagBlocks cada entidad recuerda de qué bloque salió: así Axo puede levantar muebles enteros.
      if(opts?.tagBlocks&&!out&&insertTree.length<20000){const M=mul2(m,L),was=insertNow;insertNow=insertTree.push({name:String(def.name??get(2,'')??''),layer:lname,parent:was,rot:Math.atan2(M[1],M[0])})-1;try{walk(def.recs,M,sub,depth+1,out)}finally{insertNow=was}}
      else walk(def.recs,mul2(m,L),sub,depth+1,out);
     }
     expanded++;continue;
    }
    let ent=readRecord(type,record,recs,idx);
    if(ent===undefined){if(!silent.has(type))note(type);else if(type==='VIEWPORT')diag('excluded',type,'model-viewport-not-imported');continue}
    if(!ent){if(type==='ATTRIB'&&(get(70)&1))diag('excluded',type,'invisible-attribute');else if(!(type==='ACAD_PROXY_ENTITY'||/^AEC(?:_|[A-Z])/i.test(type)))diag('omitted',type,'no-editable-geometry');continue}
    if(type==='SPLINE')diag('simplified',type,'spline-as-polyline');
    if(type==='MTEXT')diag('simplified',type,'mtext-formatting');
    if(['LINE','POINT','CIRCLE','ARC','TEXT','MTEXT','LWPOLYLINE','ELLIPSE','SPLINE','SOLID','TRACE','POLYLINE'].includes(type)){
     const z=record.some(([c,v])=>[30,31,32,33,38].includes(c)&&Math.abs(Number(v))>1e-9),ocs=Math.abs(get(210,0))>1e-9||Math.abs(get(220,0))>1e-9||Math.abs(get(230,1)-1)>1e-9;
     const is3D=type==='POLYLINE'&&((get(70)&(8|16|64))||(()=>{for(let j=idx+1;j<recs.length&&recs[j][0]==='VERTEX';j++)if(Math.abs(fields(recs[j][1]).get(30))>1e-9)return true;return false})());
     if(z||ocs||is3D)diag('simplified',type,'3d-or-ocs-not-preserved');
    }
    if(type==='ELLIPSE'&&ent.type==='polyline')diag('simplified',type,'ellipse-arc-as-polyline');
    if(type==='LWPOLYLINE'&&record.some(([c,v])=>c===42&&Number(v)!==0)||type==='POLYLINE'&&(()=>{for(let j=idx+1;j<recs.length&&recs[j][0]==='VERTEX';j++)if(recs[j][1].some(([c,v])=>c===42&&Number(v)!==0))return true;return false})())diag('simplified',type,'bulge-as-polyline');
    for(const one of[].concat(ent)){const w=xform({...common,...one},m);if(w.type!==one.type)diag('simplified',type,'affine-curve-as-polyline');budgetEntity(w);if(one.width&&one.type==='hatch')w.width=one.width;if(out){if(!w.color&&lname!==(ctx?.layer)&&layer.color)w.color=layer.color;out.push(w)}else entities.push(insertNow<0?{...w,id:entities.length+1}:{...w,id:entities.length+1,src:insertNow})}
   }catch(error){if(error.cadImportFatal)throw error;note(type,'omitted',type,'invalid-or-failed-record');if(unsupported.get(type)<=3)console.warn('Skipped DXF entity',type,error)}
  }
  }finally{activeRecords.delete(recs)}
 }
 walk(modelRecs,ID,null,0);
 // Preserve named definitions even when they have no INSERT in model space.
 if(!opts?.explodeInserts||opts?.collectDefinitions)for(const def of blocksDef.values()){
  if(!def.name||def.name.startsWith('*')||Object.prototype.hasOwnProperty.call(importedBlocks,defName(def.name)))continue;
  const list=[];walk(def.recs,[1,0,0,1,-def.base.x,-def.base.y],{layer:'0',color:undefined,linetype:'BYLAYER',width:.25},1,list);
  if(list.length)importedBlocks[defName(def.name)]={name:defName(def.name),entities:list.map(e=>{const c={...e};delete c.id;return c}),source:'dxf',preserveLayers:true};
 }
 blockCount=0;
 // Presentaciones (LAYOUT): hoja en mm y ventanas gráficas (centro y tamaño en papel, vista del modelo).
 const layouts=[];
 try{
  for(const rec of layoutRecs){
   const g=(c,d)=>{const q=rec.find(x=>x[0]===c);const n=q?Number(q[1]):NaN;return Number.isFinite(n)?n:d},sv=c=>{const q=rec.find(x=>x[0]===c);return q?String(q[1]).trim():''};
   // El nombre de la presentación es el último código 1 (el primero es la configuración de página).
   const ones=rec.filter(x=>x[0]===1),name=ones.length?String(ones[ones.length-1][1]).trim():'';if(!name||/^model$/i.test(name))continue;
   const brs=rec.filter(x=>x[0]===330).map(x=>String(x[1]).trim().toUpperCase()),blockName=brs.map(h=>brNames.get(h)).find(n=>/^\*paper_space/i.test(n||''))||'';
   const mm=g(72,1)===0?25.4:1;let W=(g(11,NaN)-g(10,0))*mm,H=(g(21,NaN)-g(20,0))*mm;
   if(!(W>20&&H>20)){W=g(44,NaN);H=g(45,NaN);if(g(73,0)%2===1)[W,H]=[H,W]}
   if(!(W>20&&H>20&&W<10000&&H<10000))continue;
   const lim={x:g(10,0)*mm,y:g(20,0)*mm};
   const recs=/^\*paper_space$/i.test(blockName)?paperRecs:(blocksDef.get(blockName)?.recs||[]);
   const viewports=[];let objects=0;
   for(const [t,r] of recs){
    if(t!=='VIEWPORT'){objects++;continue}
    const fv=fields(r),id=fv.get(69,0);if(id===1)continue;
    const w=fv.get(40,0)*mm,h=fv.get(41,0)*mm,vh=fv.get(45,0);if(!(w>1&&h>1&&vh>0))continue;
    const frozen=r.filter(x=>x[0]===341).map(x=>layerByHandle.get(String(x[1]).trim().toUpperCase())).filter(Boolean);
    // Centro de la vista en coordenadas del modelo: objetivo (17/27) + centro DCS (12/22) girado por el ángulo de giro.
    const tw=fv.get(51,0)*Math.PI/180,dx=fv.get(12,0),dy=fv.get(22,0),cx=fv.get(17,0)+dx*Math.cos(tw)-dy*Math.sin(tw),cy=fv.get(27,0)+dx*Math.sin(tw)+dy*Math.cos(tw);
    const dir=[fv.get(16,0),fv.get(26,0)],plan=Math.abs(dir[0])<1e-9&&Math.abs(dir[1])<1e-9;
    viewports.push({x:fv.get(10,0)*mm-w/2-lim.x,y:H-(fv.get(20,0)*mm+h/2-lim.y),w,h,cx,cy,viewHeight:vh,twist:fv.get(51,0),plan,frozen,off:fv.get(68,1)===0});
   }
   layouts.push({name:name.slice(0,30),order:g(71,layouts.length+1),w:+W.toFixed(3),h:+H.toFixed(3),viewports:viewports.filter(v=>!v.off).slice(0,24),paperObjects:objects});
  }
  layouts.sort((a,b)=>a.order-b.order);
 }catch(err){layouts.length=0}
 const diagnostics={version:1,acadVersion,unitCodePresent,source:{modelRecords:modelInventory.reduce((n,v)=>n+v.count,0),modelTypes:modelInventory,declaredLayers:sourceLayerCount,blockDefinitions:sourceBlockCount,namedBlockDefinitions:sourceNamedBlockCount,paperObjects:paperCount,layoutRecords:layoutRecs.length},
 output:{entities:entities.length,types:inventory(entities.map(e=>e.type)),layers:layers.size,blockDefinitions:Object.keys(importedBlocks).length,blockRefs:entities.filter(e=>e.type==='blockRef').length,blockMembers:Object.values(importedBlocks).reduce((n,b)=>n+b.entities.length,0),parsedLayouts:layouts.length},
 events:[...diagnosticEvents].map(([key,count])=>{const [kind,type,reason]=JSON.parse(key);return{kind,type,reason,count}})};
 return {entities,diagnostics,...(opts?.tagBlocks?{inserts:insertTree}:{}),layers:[...layers.values()],blocks:importedBlocks,unitCode,dimStyles:importedDimStyles,layouts,warnings:[...unsupported].filter(([key])=>key!=='ENDSEC').map(([key,n])=>key+' ('+n+')').concat([...interoperability].map(([key,n])=>key+' ('+n+')')).concat(paperCount?['Espacio papel / presentaciones: '+paperCount+' objeto(s) fuera del modelo (no se mezclan con el dibujo 1:1)']:[])};
}
root.CAD2DDxfParser={parse};
})(globalThis);
