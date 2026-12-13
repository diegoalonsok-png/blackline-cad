/* Blackline Convert · planos: DXF/DWG → SVG, PDF y PNG vectoriales fieles (bloques, textos, sombreados y cotas) y PDF → DXF. */
(function(root){'use strict';
const BC=root.BC=root.BC||{};
BC.fail=(es,en)=>Object.assign(Error(en),{user:[es,en]});
const loads=new Map();
BC.load=src=>{if(!loads.has(src))loads.set(src,new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{loads.delete(src);no(BC.fail('No se pudo cargar el motor de conversión. Revisá tu conexión.','Could not load the conversion engine. Check your connection.'))};document.head.append(s)}));return loads.get(src)};
const TAU=Math.PI*2,MM={1:25.4,2:304.8,4:1,5:10,6:1000,14:100};
const white=c=>{const m=/^#([0-9a-f]{6})$/i.exec(c||'');if(!m)return true;const n=parseInt(m[1],16),r=n>>16,g=n>>8&255,b=n&255;return Math.min(r,g,b)>185&&Math.max(r,g,b)-Math.min(r,g,b)<30};

function hatchLines(e,budget){
 const loops=[e.pts,...(e.holes||[])].map(l=>l.map(p=>[p.x,p.y])),out=[];
 const pat=e.dxfPattern,rel=pat?.spacing?e.hatchSpacing/pat.spacing:1,turn=pat?(e.hatchAngle||0)-(pat.angle||0):0;
 const D=Math.PI/180,fam=pat?.lines?.length?pat.lines.map(l=>({a:(l.a+turn)*D,bx:l.bx*rel,by:l.by*rel,ox:(l.ox*Math.cos(turn*D)-l.oy*Math.sin(turn*D))*rel,oy:(l.ox*Math.sin(turn*D)+l.oy*Math.cos(turn*D))*rel,d:l.d.map(x=>x*rel)})):[{a:((e.hatchAngle||0)+(/^(ansi31|steel)$/.test(e.hatchStyle)?45:0))*D,bx:0,by:0,ox:0,oy:0,sp:e.hatchSpacing,d:[]}];
 for(const f of fam){const c=Math.cos(f.a),s=Math.sin(f.a);let dv=f.sp||(-f.ox*s+f.oy*c),du=f.sp?0:f.ox*c+f.oy*s;if(!(Math.abs(dv)>1e-9))continue;
  const bu=f.bx*c+f.by*s,bv=-f.bx*s+f.by*c,R=loops.map(l=>l.map(([x,y])=>[x*c+y*s,-x*s+y*c]));
  let lo=Infinity,hi=-Infinity;for(const l of R)for(const p of l){lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1])}
  let n0=Math.ceil((lo-bv)/dv),n1=Math.floor((hi-bv)/dv);if(n0>n1)[n0,n1]=[n1,n0];if(!Number.isFinite(n0)||n1-n0>4000)return null;
  const period=f.d.reduce((a,x)=>a+Math.abs(x),0);
  for(let n=n0;n<=n1;n++){const v=bv+n*dv,xs=[];for(const l of R)for(let i=0;i<l.length;i++){const p=l[i],q=l[(i+1)%l.length];if((p[1]<=v)!==(q[1]<=v))xs.push(p[0]+(v-p[1])*(q[0]-p[0])/(q[1]-p[1]))}
   xs.sort((a,b)=>a-b);
   for(let i=0;i+1<xs.length;i+=2){const push=(a,b)=>{if(b>a)out.push([a*c-v*s,a*s+v*c,b*c-v*s,b*s+v*c])};
    if(period>1e-9){let u=bu+n*du;u+=Math.floor((xs[i]-u)/period)*period;if((xs[i+1]-u)/period>3000)return null;for(;u<xs[i+1];)for(const d of f.d){const len=Math.abs(d);if(d>=0)push(Math.max(u,xs[i]),Math.min(Math.max(u+len,u+period*.02),xs[i+1]));u+=len}}
    else push(xs[i],xs[i+1]);
    if(out.length>budget)return null}}}
 return out}

BC.cadModel=function(text){
 if(!root.CAD2DDxfParser)throw Error('DXF parser unavailable');if(!/\bSECTION\b/.test(text))throw Error('Invalid ASCII DXF');
 const d=root.CAD2DDxfParser.parse(text,{explodeInserts:true}),layers=new Map(d.layers.map(l=>[l.name,l])),prims=[];let budget=120000,simplified=0;
 const b={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity},grow=(x,y)=>{if(!Number.isFinite(x)||!Number.isFinite(y))return;b.x0=Math.min(b.x0,x);b.y0=Math.min(b.y0,y);b.x1=Math.max(b.x1,x);b.y1=Math.max(b.y1,y)};
 for(const e of d.entities){const l=layers.get(e.layer);if(l&&(l.visible===false||l.frozen)||/^defpoints$/i.test(e.layer||'')||e.attdef)continue;
  const own=e.color||l?.color,lt=String(!e.linetype||/^bylayer$/i.test(e.linetype)?l?.linetype||'':e.linetype);
  const base={layer:e.layer||'0',color:white(own)?'#000000':own,w:Math.min(2,Math.max(.09,e.width||.25)),dash:/CENT|EJE|PHANTOM|DASHDOT/i.test(lt)?2:/DASH|HIDDEN|TRAZO|OCULT|DOT/i.test(lt)?1:0};
  const ok=a=>a.every(Number.isFinite);
  if(e.type==='line'){if(!ok([e.a.x,e.a.y,e.b.x,e.b.y]))continue;prims.push({...base,k:'l',pts:[e.a,e.b]});grow(e.a.x,e.a.y);grow(e.b.x,e.b.y)}
  else if(e.type==='polyline'){const pts=e.pts.filter(p=>ok([p.x,p.y]));if(pts.length<2)continue;pts.forEach(p=>grow(p.x,p.y));prims.push({...base,k:'l',pts,closed:e.closed,pw:e.pwidth||0})}
  else if(['circle','arc','ellipse'].includes(e.type)){const rx=e.rx||e.r,ry=e.ry||e.r,rot=e.rotation||0;if(!ok([e.c.x,e.c.y,rx,ry]))continue;let a0=0,sw=TAU;if(e.type==='arc'){a0=e.a0;sw=(((e.a1-e.a0)%TAU)+TAU)%TAU||TAU}
   prims.push({...base,k:'a',c:e.c,rx,ry,rot,a0,sw});for(let i=0;i<=24;i++){const t=a0+sw*i/24,x=rx*Math.cos(t),y=ry*Math.sin(t);grow(e.c.x+x*Math.cos(rot)-y*Math.sin(rot),e.c.y+x*Math.sin(rot)+y*Math.cos(rot))}}
  else if(e.type==='text'){if(!ok([e.p.x,e.p.y,e.h])||!(e.h>0)||!e.text)continue;const lines=String(e.text).split('\n'),r=(e.rotation||0)*Math.PI/180;prims.push({...base,k:'t',p:e.p,h:e.h,rot:r,lines,ls:e.lineSpacing||1.667,font:e.fontFamily});const W=Math.max(...lines.map(x=>x.length))*e.h*.72,H=(lines.length-1)*e.h*(e.lineSpacing||1.667);for(const [u,v] of [[0,0],[W,0],[0,e.h],[W,e.h],[0,-H],[W,-H]])grow(e.p.x+u*Math.cos(r)-v*Math.sin(r),e.p.y+u*Math.sin(r)+v*Math.cos(r))}
  else if(e.type==='hatch'){const loops=[e.pts,...(e.holes||[])].map(q=>q.filter(p=>ok([p.x,p.y]))).filter(q=>q.length>2);if(!loops.length)continue;loops.flat().forEach(p=>grow(p.x,p.y));
   if(e.hatchStyle==='solid')prims.unshift({...base,k:'f',loops});else{const seg=e.hatchSpacing>0?hatchLines(e,Math.min(40000,budget)):null;if(seg){budget-=seg.length;prims.push({...base,k:'h',seg,w:Math.min(base.w,.13)})}else simplified++}}
  else if(e.type==='point'){if(!ok([e.p.x,e.p.y]))continue;grow(e.p.x,e.p.y);prims.push({...base,k:'p',p:e.p})}}
 if(!prims.length)throw Error('No supported geometry');
 if(!(b.x1>b.x0))b.x1=b.x0+1e-6;if(!(b.y1>b.y0))b.y1=b.y0+1e-6;
 const real=d.warnings.filter(w=>!/^(POINT|VIEWPORT)/.test(w)&&!/auxiliar|parametría|paramétrica|Espacio papel/.test(w));
 return{prims,b,w:b.x1-b.x0,h:b.y1-b.y0,unit:d.unitCode,warning:[...real,...(simplified?['HATCH x'+simplified]:[])].join('; ')}};

const esc=s=>String(s).replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]));
BC.cadSVG=function(m,{mono=false,paper=false}={}){
 const S=Math.max(m.w,m.h),pad=S*.02,u=S/1600,dec=Math.max(0,Math.min(8,5-Math.floor(Math.log10(S)))),n=x=>String(+x.toFixed(dec)),X=x=>n(x-m.b.x0+pad),Y=y=>n(m.b.y1-y+pad),W=m.w+2*pad,H=m.h+2*pad;
 const groups=new Map();
 for(const p of m.prims){const col=mono?'#000000':p.color;let s='';const st='stroke="'+col+'" stroke-width="'+n(p.pw||u*p.w/.25)+'"'+(p.dash?' stroke-dasharray="'+(p.dash===2?[u*14,u*4,u*2,u*4]:[u*8,u*5]).map(n).join(' ')+'"':'');
  if(p.k==='l')s='<path '+st+' d="M'+p.pts.map(q=>X(q.x)+' '+Y(q.y)).join('L')+(p.closed?'Z':'')+'"/>';
  else if(p.k==='h')s='<path '+st+' d="'+p.seg.map(q=>'M'+X(q[0])+' '+Y(q[1])+'L'+X(q[2])+' '+Y(q[3])).join('')+'"/>';
  else if(p.k==='a'){const rx=n(p.rx),ry=n(p.ry),deg=n(-p.rot*180/Math.PI);if(p.sw>TAU-1e-6)s=p.rx===p.ry?'<circle '+st+' cx="'+X(p.c.x)+'" cy="'+Y(p.c.y)+'" r="'+rx+'"/>':'<ellipse '+st+' rx="'+rx+'" ry="'+ry+'" transform="translate('+X(p.c.x)+' '+Y(p.c.y)+') rotate('+deg+')"/>';
   else{const at=t=>X(p.c.x+p.rx*Math.cos(t))+' '+Y(p.c.y+p.ry*Math.sin(t));s='<path '+st+' d="M'+at(p.a0)+'A'+rx+' '+ry+' 0 '+(p.sw>Math.PI?1:0)+' 0 '+at(p.a0+p.sw)+'"/>'}}
  else if(p.k==='f')s='<path fill="'+col+'" fill-rule="evenodd" stroke="none" d="'+p.loops.map(l=>'M'+l.map(q=>X(q.x)+' '+Y(q.y)).join('L')+'Z').join('')+'"/>';
  else if(p.k==='t'){const fs=p.h/.716;s='<text fill="'+col+'" stroke="none" font-size="'+n(fs)+'" font-family="'+esc(p.font||'Arial')+', Arial, sans-serif" transform="translate('+X(p.p.x)+' '+Y(p.p.y)+') rotate('+n(-p.rot*180/Math.PI)+')">'+(p.lines.length===1?esc(p.lines[0]):p.lines.map((x,i)=>'<tspan x="0" y="'+n(i*p.h*p.ls)+'">'+esc(x)+'</tspan>').join(''))+'</text>'}
  else if(p.k==='p')s='<circle fill="'+col+'" stroke="none" cx="'+X(p.p.x)+'" cy="'+Y(p.p.y)+'" r="'+n(u)+'"/>';
  if(!groups.has(p.layer))groups.set(p.layer,[]);groups.get(p.layer).push(s)}
 const k=1600/Math.max(W,H);
 return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="'+Math.max(1,Math.round(W*k))+'" height="'+Math.max(1,Math.round(H*k))+'" viewBox="0 0 '+n(W)+' '+n(H)+'">'+(paper?'<rect width="100%" height="100%" fill="#fff"/>':'')+'<g fill="none" stroke-linecap="round" stroke-linejoin="round">'+[...groups].map(([l,a])=>'<g inkscape:groupmode="layer" inkscape:label="'+esc(l)+'">'+a.join('')+'</g>').join('\n')+'</g></svg>'};

BC.cadPNG=async function(m,size,type='image/png',mono){
 const svg=BC.cadSVG(m,{paper:true,mono}),W=m.w+Math.max(m.w,m.h)*.04,H=m.h+Math.max(m.w,m.h)*.04,k=size/Math.max(W,H),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
 const sized=svg.replace(/width="\d+" height="\d+"/,'width="'+w+'" height="'+h+'"'),u=URL.createObjectURL(new Blob([sized],{type:'image/svg+xml'})),im=new Image();
 try{im.src=u;await im.decode();const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(im,0,0,w,h);const b=await new Promise(ok=>c.toBlob(ok,type,.92));if(!b)throw Error('Encoder unavailable');return b}finally{URL.revokeObjectURL(u)}};

const A={A4:[210,297],A3:[297,420],A2:[420,594],A1:[594,841],A0:[841,1189]};
BC.pdfLib=async()=>{await BC.load('vendor/pdf-lib.min.js');return root.PDFLib};
BC.winAnsi=(font,s)=>{try{return font.encodeText(s)}catch{return font.encodeText([...s.normalize('NFKD')].map(c=>{try{font.encodeText(c);return c}catch{return /\p{M}/u.test(c)?'':'?'}}).join(''))}};
BC.cadPDF=async function(m,{paper='auto',scale='fit',unit='auto',mono=false}={}){
 const P=await BC.pdfLib(),doc=await P.PDFDocument.create(),margin=10;
 const S=Math.max(m.w,m.h),mm=({mm:1,cm:10,m:1000,in:25.4})[unit]||MM[m.unit]||(S<400?1000:S<4000?10:1),guessed=unit==='auto'&&!MM[m.unit];
 const land=m.w>=m.h,dim=k=>land?[A[k][1],A[k][0]]:A[k],room=k=>dim(k).map(x=>x-2*margin),W=m.w*mm,H=m.h*mm;let sc=scale==='fit'?null:1/Number(scale),key=paper,note='';
 const fits=(k,s)=>W*s<=room(k)[0]+.01&&H*s<=room(k)[1]+.01;
 if(key==='auto')key=sc?Object.keys(A).find(k=>fits(k,sc))||'A0':'A3';
 if(sc&&!fits(key,sc)){const need=Object.keys(A).find(k=>fits(k,sc));note='1:'+scale+' ✕ '+key+(need?' → '+need:'');sc=null}
 const fit=Math.min(room(key)[0]/W,room(key)[1]/H);let shown;
 if(!sc){const steps=[1,2,5,10,20,25,50,75,100,125,200,250,500,750,1000,1250,2000,2500,5000,10000];const pick=steps.find(x=>1/x<=fit);if(pick&&1/pick>fit*.72){sc=1/pick}else sc=fit}
 shown=Math.abs(1/sc-Math.round(1/sc))<1e-6?String(Math.round(1/sc)):(1/sc).toFixed(1);
 const pt=72/25.4,[pw,ph]=dim(key).map(x=>x*pt),k=sc*mm*pt,ox=(pw-m.w*k)/2,oy=(ph-m.h*k)/2,n=x=>String(+x.toFixed(3)),X=x=>n(ox+(x-m.b.x0)*k),Y=y=>n(oy+(y-m.b.y0)*k);
 const page=doc.addPage([pw,ph]),font=await doc.embedFont(P.StandardFonts.Helvetica),fn=page.node.newFontDictionary('F',font.ref).toString(),out=['1 J 1 j'];let last='';
 const color=c=>{const v=parseInt((mono?'#000000':c).slice(1),16);return [v>>16,v>>8&255,v&255].map(x=>n(x/255)).join(' ')};
 for(const p of m.prims){const c=color(p.color),st=c+' RG '+c+' rg '+n(Math.max(.1,p.pw?p.pw*k:p.w*pt))+' w '+(p.dash===2?'[12 3 2 3] 0 d':p.dash?'[6 3] 0 d':'[] 0 d');if(st!==last){out.push(st);last=st}
  if(p.k==='l')out.push(p.pts.map((q,i)=>X(q.x)+' '+Y(q.y)+(i?' l':' m')).join(' ')+(p.closed?' s':' S'));
  else if(p.k==='h')out.push(p.seg.map(q=>X(q[0])+' '+Y(q[1])+' m '+X(q[2])+' '+Y(q[3])+' l').join(' ')+' S');
  else if(p.k==='f')out.push(p.loops.map(l=>l.map((q,i)=>X(q.x)+' '+Y(q.y)+(i?' l':' m')).join(' ')+' h').join(' ')+' f*');
  else if(p.k==='a'){const N=Math.max(1,Math.ceil(p.sw/(Math.PI/2)-1e-9)),dt=p.sw/N,kk=4/3*Math.tan(dt/4),co=Math.cos(p.rot),si=Math.sin(p.rot),at=(x,y)=>{const a=p.rx*x,b=p.ry*y;return X(p.c.x+a*co-b*si)+' '+Y(p.c.y+a*si+b*co)};let s='';for(let i=0;i<N;i++){const t=p.a0+i*dt,e=t+dt,c0=Math.cos(t),s0=Math.sin(t),c1=Math.cos(e),s1=Math.sin(e);if(!i)s=at(c0,s0)+' m';s+=' '+at(c0-kk*s0,s0+kk*c0)+' '+at(c1+kk*s1,s1-kk*c1)+' '+at(c1,s1)+' c'}out.push(s+(p.sw>TAU-1e-6?' s':' S'))}
  else if(p.k==='t'){const fs=p.h*k/.718;p.lines.forEach((line,i)=>{if(!line)return;const dy=-i*p.h*p.ls,x=p.p.x-dy*Math.sin(p.rot),y=p.p.y+dy*Math.cos(p.rot),co=n5(Math.cos(p.rot)),si=n5(Math.sin(p.rot));out.push('BT '+fn+' '+n(fs)+' Tf '+co+' '+si+' '+n5(-Math.sin(p.rot))+' '+co+' '+X(x)+' '+Y(y)+' Tm '+BC.winAnsi(font,line).toString()+' Tj ET')})}
  else if(p.k==='p')out.push(X(p.p.x)+' '+Y(p.p.y)+' m '+X(p.p.x)+' '+Y(p.p.y)+' l S')}
 function n5(x){return String(+x.toFixed(5))}
 page.node.addContentStream(doc.context.register(doc.context.flateStream(out.join('\n'))));doc.setProducer('Blackline Convert');
 return{bytes:await doc.save(),scale:shown,paper:key,note,guessed,mm}};

/* PDF vectorial → DXF R12 (líneas, curvas aproximadas y textos en capas separadas). */
BC.pdfToDXF=async function(pdf,pageNo,factor,unit=4){
 if(!Number.isFinite(factor)||factor<=0||![4,5,6].includes(unit))throw Error('Invalid CAD scale or unit');
 const page=await pdf.getPage(pageNo),O=BC.pdfjs.OPS,ops=await page.getOperatorList(),k=25.4/72*factor*(page.userUnit||1),polys=[],mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
 const turn=((page.rotate%360)+360)%360,[vx0,vy0,vx1,vy1]=page.view;let m=turn===90?[0,-1,1,0,-vy0,vx1]:turn===180?[-1,0,0,-1,vx1,vy1]:turn===270?[0,1,-1,0,vy1,-vx0]:[1,0,0,1,-vx0,-vy0];const base=m,stack=[];let path=[],stroke='#000000',fill='#000000',count=0;
 const hex=a=>'#'+a.slice(0,3).map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0')).join('');
 const col=a=>typeof a[0]==='string'?a[0]:hex([...a]);
 const emit=(closed,kind)=>{const c=kind==='fill'?fill:stroke;if(kind==='fill'&&/^#f[a-f0-9]f[a-f0-9]f[a-f0-9]$/i.test(c))return;for(const s of path){if(s.pts.length>1){count+=s.pts.length;if(count>800000)throw Error('Geometry limit');polys.push({pts:s.pts,closed:closed||s.closed,layer:kind==='fill'?'RELLENOS':'LINEAS',c})}}};
 const at=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 ops.fnArray.forEach((fn,i)=>{const a=ops.argsArray[i];
  if(fn===O.save)stack.push([m,stroke,fill]);else if(fn===O.restore){if(stack.length)[m,stroke,fill]=stack.pop()}
  else if(fn===O.transform)m=mul(m,a);else if(fn===O.paintFormXObjectBegin){stack.push([m,stroke,fill]);if(a?.[0])m=mul(m,a[0])}else if(fn===O.paintFormXObjectEnd){if(stack.length)[m,stroke,fill]=stack.pop()}
  else if(fn===O.setStrokeRGBColor)stroke=col(a);else if(fn===O.setFillRGBColor)fill=col(a);
  else if(fn===O.constructPath){const [cmd,q]=a;let j=0,cx=0,cy=0,cur=null;const start=(x,y)=>{cur={pts:[at(x,y)],closed:false};path.push(cur);cx=x;cy=y},curve=(x1,y1,x2,y2,x3,y3)=>{if(!cur)start(cx,cy);const N=12;for(let t=1;t<=N;t++){const u=t/N,v=1-u;cur.pts.push(at(v*v*v*cx+3*v*v*u*x1+3*v*u*u*x2+u*u*u*x3,v*v*v*cy+3*v*v*u*y1+3*v*u*u*y2+u*u*u*y3))}cx=x3;cy=y3};
   for(const c of cmd){if(c===O.moveTo){start(q[j],q[j+1]);j+=2}else if(c===O.lineTo){if(!cur)start(q[j],q[j+1]);else cur.pts.push(at(q[j],q[j+1]));cx=q[j];cy=q[j+1];j+=2}else if(c===O.curveTo){curve(...q.slice(j,j+6));j+=6}else if(c===O.curveTo2){curve(cx,cy,q[j],q[j+1],q[j+2],q[j+3]);j+=4}else if(c===O.curveTo3){curve(q[j],q[j+1],q[j+2],q[j+3],q[j+2],q[j+3]);j+=4}else if(c===O.rectangle){const [x,y,w,h]=q.slice(j,j+4);j+=4;path.push({pts:[at(x,y),at(x+w,y),at(x+w,y+h),at(x,y+h)],closed:true});cx=x;cy=y;cur=null}else if(c===O.closePath){if(cur){cur.closed=true;cur=null}}}}
  else if(fn===O.stroke||fn===O.closeStroke){emit(fn===O.closeStroke,'stroke');path=[]}
  else if(fn===O.fill||fn===O.eoFill){emit(true,'fill');path=[]}
  else if([O.fillStroke,O.eoFillStroke,O.closeFillStroke,O.closeEOFillStroke].includes(fn)){emit(true,'stroke');path=[]}
  else if(fn===O.endPath)path=[]});
 const text=(await page.getTextContent()).items.filter(t=>t.str?.trim());
 if(!polys.length&&!text.length)throw BC.fail('Este PDF es una imagen escaneada: no tiene líneas vectoriales para convertir a DXF.','This PDF is a scanned image: it has no vector lines to convert to DXF.');
 const aci={'#ff0000':1,'#ffff00':2,'#00ff00':3,'#00ffff':4,'#0000ff':5,'#ff00ff':6,'#808080':8,'#c0c0c0':9},near=c=>{const v=parseInt(c.slice(1),16);let best=7,bd=((v>>16)**2+(v>>8&255)**2+(v&255)**2);for(const [h,i] of Object.entries(aci)){const w=parseInt(h.slice(1),16),d=((v>>16)-(w>>16))**2+((v>>8&255)-(w>>8&255))**2+((v&255)-(w&255))**2;if(d<bd){bd=d;best=i}}return best};
 const o=[],w=(...a)=>{for(const x of a)o.push(x)},f=x=>String(+x.toFixed(4)),layers=['LINEAS','RELLENOS','TEXTOS'];
 w(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$INSUNITS',70,unit,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'LTYPE',70,1,0,'LTYPE',2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB',0,'TABLE',2,'LAYER',70,4,0,'LAYER',2,'0',70,0,62,7,6,'CONTINUOUS');layers.forEach((l,i)=>w(0,'LAYER',2,l,70,0,62,[7,8,3][i],6,'CONTINUOUS'));w(0,'ENDTAB',0,'TABLE',2,'STYLE',70,1,0,'STYLE',2,'STANDARD',70,0,40,0,41,1,50,0,71,0,42,2.5,3,'arial.ttf',4,'',0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
 for(const p of polys){const c=near(p.c);if(p.pts.length===2){const [s,e]=p.pts;if(Math.hypot(s[0]-e[0],s[1]-e[1])<1e-6)continue;w(0,'LINE',8,p.layer,62,c,10,f(s[0]*k),20,f(s[1]*k),30,0,11,f(e[0]*k),21,f(e[1]*k),31,0)}
  else{w(0,'POLYLINE',8,p.layer,62,c,66,1,10,0,20,0,30,0,70,p.closed?1:0);for(const q of p.pts)w(0,'VERTEX',8,p.layer,10,f(q[0]*k),20,f(q[1]*k),30,0);w(0,'SEQEND',8,p.layer)}}
 m=base;for(const t of text){const q=mul(m,t.transform),h=Math.hypot(q[2],q[3])*.72,s=t.str.replace(/[\r\n]/g,' ').replace(/[^\x20-\x7e]/g,c=>'\\U+'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0'));if(h>0)w(0,'TEXT',8,'TEXTOS',10,f(q[4]*k),20,f(q[5]*k),30,0,40,f(h*k),1,s,50,f(Math.atan2(q[1],q[0])*180/Math.PI),7,'STANDARD')}
 w(0,'ENDSEC',0,'EOF');return o.join('\r\n')+'\r\n'};
})(globalThis);
