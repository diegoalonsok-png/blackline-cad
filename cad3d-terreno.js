/* CAD2D3D · El proyecto en su terreno (23 dic 2026).
   Busca una dirección y arma alrededor del modelo el relieve, las calles y los edificios vecinos con datos abiertos.
   El modelo no se mueve ni se modifica: el terreno se acomoda debajo de él. */
(function(global){
'use strict';
const RAD=Math.PI/180,MX=111320,MY=110574;
/* ---- cálculo puro, con pruebas propias ---- */
const local=(lat0,lon0)=>{const k=MX*Math.cos(lat0*RAD);return{xy:(lon,lat)=>[(lon-lon0)*k,(lat-lat0)*MY],ll:(x,y)=>[lon0+x/k,lat0+y/MY]}};
const tileAt=(lat,lon,z)=>{const n=2**z,s=Math.sin(lat*RAD);return[(lon+180)/360*n,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n]};
const metres=(r,g,b)=>r*256+g+b/256-32768;
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
/* Distancia a la huella del proyecto, que es un rectángulo girado. */
function away(x,y,f){const c=Math.cos(-f.rot),s=Math.sin(-f.rot),dx=x-f.x,dy=y-f.y,u=Math.abs(dx*c-dy*s)-f.w/2,v=Math.abs(dx*s+dy*c)-f.d/2;return Math.hypot(Math.max(u,0),Math.max(v,0))+Math.min(Math.max(u,v),0)}
/* Explanada: a nivel hasta un metro de la casa y talud suave hasta cinco. */
const graded=(ground,x,y,f,level)=>{const d=away(x,y,f);return d>=5?ground:level+(ground-level)*smooth((d-1)/4)};
function earth(at,f,level,step=.5){let cut=0,fill=0;const R=Math.hypot(f.w,f.d)/2+5;for(let x=-R;x<=R;x+=step)for(let y=-R;y<=R;y+=step){const g=at(f.x+x,f.y+y),d=graded(g,f.x+x,f.y+y,f,level)-g;if(d>0)fill+=d;else cut-=d}return{cut:cut*step*step,fill:fill*step*step}}
const inside=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c};
function overlaps(p,f){if(p.some(q=>away(q[0],q[1],f)<0))return true;const c=Math.cos(f.rot),s=Math.sin(f.rot);for(const a of [-.5,-.25,0,.25,.5])for(const b of [-.5,-.25,0,.25,.5]){const x=a*f.w,y=b*f.d;if(inside(f.x+x*c-y*s,f.y+x*s+y*c,p))return true}return false}
/* Rumbo para Google Earth: grados desde el norte, en sentido horario. */
const heading=rot=>((-rot/RAD)%360+360)%360;
const esc=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
const kml=(name,lon,lat,h,rise=0)=>`<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(name)}</name><Placemark><name>${esc(name)}</name><LookAt><longitude>${lon.toFixed(7)}</longitude><latitude>${lat.toFixed(7)}</latitude><altitude>0</altitude><heading>${h.toFixed(1)}</heading><tilt>60</tilt><range>90</range><altitudeMode>relativeToGround</altitudeMode></LookAt><Model><altitudeMode>relativeToGround</altitudeMode><Location><longitude>${lon.toFixed(7)}</longitude><latitude>${lat.toFixed(7)}</latitude><altitude>${rise.toFixed(2)}</altitude></Location><Orientation><heading>${h.toFixed(2)}</heading><tilt>0</tilt><roll>0</roll></Orientation><Scale><x>1</x><y>1</y><z>1</z></Scale><Link><href>models/project.dae</href></Link></Model></Placemark></Document></kml>`;
function zip(files){// sin compresión, suficiente para un KMZ
 const enc=new TextEncoder(),t=new Uint32Array(256).map((_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0}),crc=b=>{let c=~0;for(const v of b)c=t[(c^v)&255]^(c>>>8);return~c>>>0},fs=files.map(([n,d])=>({n:enc.encode(n),d:typeof d==='string'?enc.encode(d):d}));
 const size=fs.reduce((a,f)=>a+76+2*f.n.length+f.d.length,22),out=new Uint8Array(size),v=new DataView(out.buffer);let at=0;const dir=[];
 for(const f of fs){const c=crc(f.d);dir.push([f,c,at]);v.setUint32(at,0x04034b50,true);v.setUint16(at+4,20,true);v.setUint16(at+12,33,true);v.setUint32(at+14,c,true);v.setUint32(at+18,f.d.length,true);v.setUint32(at+22,f.d.length,true);v.setUint16(at+26,f.n.length,true);out.set(f.n,at+30);out.set(f.d,at+30+f.n.length);at+=30+f.n.length+f.d.length}
 const start=at;for(const [f,c,o] of dir){v.setUint32(at,0x02014b50,true);v.setUint16(at+4,20,true);v.setUint16(at+6,20,true);v.setUint16(at+14,33,true);v.setUint32(at+16,c,true);v.setUint32(at+20,f.d.length,true);v.setUint32(at+24,f.d.length,true);v.setUint16(at+28,f.n.length,true);v.setUint32(at+42,o,true);out.set(f.n,at+46);at+=46+f.n.length}
 v.setUint32(at,0x06054b50,true);v.setUint16(at+8,fs.length,true);v.setUint16(at+10,fs.length,true);v.setUint32(at+12,at-start,true);v.setUint32(at+16,start,true);return out}
function clean(s){// ubicación guardada dentro de un proyecto
 if(!s||typeof s!=='object')return null;const f=(k,a,b,d)=>{const v=Number(s[k]);return Number.isFinite(v)&&v>=a&&v<=b?v:d},lat=f('lat',-85,85,null),lon=f('lon',-180,180,null);if(lat===null||lon===null)return null;
 return{lat,lon,x:f('x',-400,400,0),y:f('y',-400,400,0),rot:f('rot',-360,360,0),rise:f('rise',-30,30,0),r:[100,200,400].includes(+s.r)?+s.r:200,name:String(s.name||'').slice(0,200)}}
/* Acepta «-34.6, -58.4» o un enlace de mapa pegado: el lugar marcado manda sobre el centro de la vista. */
const coords=q=>{q=String(q);let m=/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(q);if(!m&&/^https?:\/\//i.test(q.trim())){let u=q;try{u=decodeURIComponent(q)}catch(e){}m=/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(u)||/[?&](?:q|query|ll|center|destination)=(?:loc:)?(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/.exec(u)||/@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(u)||/[?&]mlat=(-?\d+\.\d+)&mlon=(-?\d+\.\d+)/.exec(u)||/#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/.exec(u)}return m&&Math.abs(m[1])<=85&&Math.abs(m[2])<=180?{lat:+m[1],lon:+m[2]}:null};
const shortLink=q=>/^https:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\/[\w-]+/.test(q.trim());
const Logic={local,tileAt,metres,away,graded,earth,inside,overlaps,heading,kml,zip,clean,coords,shortLink};
if(typeof module==='object'&&module.exports){module.exports=Logic;return;}

const EN=()=>{try{return global.BlacklineUILanguage?.getLanguage?.()!=='es'}catch(e){return true}},L=(es,en)=>EN()?en:es;
const API='/site/data',CREDIT='OpenFreeMap © OpenMapTiles · © OpenStreetMap contributors · Terrain Tiles: USGS, Copernicus, JAXA';
let C=null,box=null,busy='',error='',results=null,data=null,grid=null,P=null,group=null,parts={},opt={near:true,lines:false,names:true},timer=0,seq=0;
const V=()=>global.BlacklineCAD3DViews?.state||{};
const css=`#cad3dLab .v3dSite{position:absolute;right:12px;top:76px;bottom:26px;z-index:6;width:300px;max-width:calc(100% - 24px);overflow:auto;padding:14px;border-radius:14px;background:#0f161cf5;border:1px solid #45596880;box-shadow:0 12px 40px #0007;color:#dde6eb;font:400 12px/1.45 Inter,Arial,sans-serif;scrollbar-width:thin}
#cad3dLab .v3dSite[hidden]{display:none}#cad3dLab .v3dSite h3{margin:0;font:600 14px/1.3 Inter,Arial,sans-serif;color:#fff;letter-spacing:0;text-transform:none}
#cad3dLab .v3dSite header{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}#cad3dLab .v3dSite p{margin:0 0 10px;color:#b4c1c9}
#cad3dLab .v3dSite form{display:flex;gap:6px;margin:0 0 10px}#cad3dLab .v3dSite input[type=search]{all:unset;box-sizing:border-box;flex:1;min-width:0;padding:9px 11px;border-radius:9px;background:#080d11;border:1px solid #3a4c58;color:#fff;font-size:12.5px}
#cad3dLab .v3dSite button,#cad3dLab .v3dSite a.b,#cad3dLab .v3dSite select{all:unset;box-sizing:border-box;cursor:pointer;padding:8px 11px;border-radius:9px;background:#22303a;color:#eef4f7;font-size:12px;text-align:center}
#cad3dLab .v3dSite button:hover,#cad3dLab .v3dSite a.b:hover{background:#30434f}#cad3dLab .v3dSite button.main{background:#dbe9f0;color:#0d1a22;font-weight:600}#cad3dLab .v3dSite button:disabled{opacity:.5;cursor:default}
#cad3dLab .v3dSite :is(button,a,input,select,canvas):focus-visible{outline:2px solid #8fd3ea;outline-offset:1px}
#cad3dLab .v3dSite ol{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:4px}#cad3dLab .v3dSite ol button{display:block;width:100%;text-align:left;line-height:1.35}
#cad3dLab .v3dSite canvas{display:block;width:100%;aspect-ratio:1;border-radius:10px;cursor:grab;touch-action:none;margin-bottom:6px}#cad3dLab .v3dSite canvas:active{cursor:grabbing}
#cad3dLab .v3dSite label.r{display:grid;grid-template-columns:74px 1fr 58px;align-items:center;gap:8px;margin:8px 0;color:#dde6eb;font-size:12px}#cad3dLab .v3dSite label.r input{width:100%;margin:0;accent-color:#8fd3ea}#cad3dLab .v3dSite output{text-align:right;font-variant-numeric:tabular-nums}
#cad3dLab .v3dSite label.c{display:flex;gap:8px;align-items:center;margin:6px 0;color:#dde6eb;font-size:12px}#cad3dLab .v3dSite label.c input{accent-color:#8fd3ea;margin:0}
#cad3dLab .v3dSite dl{display:grid;grid-template-columns:1fr auto;gap:4px 10px;margin:10px 0;padding:10px 0;border-block:1px solid #2b3a45}#cad3dLab .v3dSite dt{color:#b4c1c9}#cad3dLab .v3dSite dd{margin:0;text-align:right;color:#fff;font-variant-numeric:tabular-nums}
#cad3dLab .v3dSite .acts{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0}#cad3dLab .v3dSite .wide{grid-column:1/-1}#cad3dLab .v3dSite small{display:block;color:#93a3ad;font-size:10.5px;line-height:1.45}#cad3dLab .v3dSite .err{color:#ffc9b8}
#cad3dLab .v3dCredit{position:absolute;right:12px;bottom:4px;z-index:3;color:#1b262d;background:#ffffffb8;border-radius:4px;padding:1px 6px;font:400 9.5px/1.5 Inter,Arial,sans-serif;pointer-events:none}
#cad3dLab.v3dSiteOn .v3d{right:12px}@media(max-width:760px){#cad3dLab .v3dSite{left:8px;right:8px;width:auto;max-width:none;top:auto;bottom:8px;max-height:62%}}`;
const num=(v,d=1)=>v.toFixed(d).replace('.',EN()?'.':',');

/* ---- datos ---- */
const get=async q=>{const r=await fetch(API+'?'+new URLSearchParams(q));if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||r.status);return r.json()};
async function search(q){
 let at=coords(q);
 if(!at&&shortLink(q)){busy=L('Abriendo el enlace…','Opening the link…');error='';results=null;draw();try{at=(await get({k:'link',u:q.trim()})).at}catch(e){}busy='';if(!at){error=L('Ese enlace corto no trae el punto. Abrilo, copiá la dirección larga del navegador y pegala acá.','That short link does not carry the point. Open it, copy the long address from the browser and paste it here.');return draw()}}
 if(at)return load({...at,name:at.lat.toFixed(5)+', '+at.lon.toFixed(5)});
 if(/^https?:/i.test(q)){error=L('Ese enlace no trae coordenadas. En Google Maps marcá el punto y copiá el enlace otra vez.','That link has no coordinates. In Google Maps, mark the point and copy the link again.');results=null;return draw()}
 busy=L('Buscando el lugar…','Finding the place…');error='';results=null;draw();
 try{const j=await get({k:'place',q,lang:EN()?'en':'es'});results=j.places;if(!results.length)error=L('No lo encontramos. Probá con calle, número y ciudad, o pegá las coordenadas: -34.6037, -58.3816','Not found. Try street, number and city, or paste coordinates: -34.6037, -58.3816')}
 catch(e){error=L('El buscador de direcciones no respondió. Podés pegar las coordenadas del lugar.','The address search did not answer. You can paste the coordinates instead.')}
 busy='';draw();
}
function tile(z,x,y){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);ok(g.getImageData(0,0,256,256).data)};i.onerror=()=>no(Error('terrain'));i.src=`${API}?k=tile&z=${z}&x=${x}&y=${y}`})}
async function relief(lat,lon,R){// alturas en una grilla propia de 5 m
 const z=15,m=local(lat,lon),half=R*1.05,[lo0,la1]=m.ll(-half,half),[lo1,la0]=m.ll(half,-half),a=tileAt(la1,lo0,z),b=tileAt(la0,lo1,z),tiles=new Map(),jobs=[];
 for(let x=Math.floor(a[0]);x<=Math.floor(b[0]);x++)for(let y=Math.floor(a[1]);y<=Math.floor(b[1]);y++)jobs.push(tile(z,x,y).then(d=>tiles.set(x+'/'+y,d)));await Promise.all(jobs);
 const px=(X,Y)=>{const t=tiles.get(Math.floor(X/256)+'/'+Math.floor(Y/256));if(!t)return null;const i=((Y%256)*256+X%256)*4;return metres(t[i],t[i+1],t[i+2])};
 const N=Math.ceil(half*2/5)+1,h=new Float32Array(N*N),st=half*2/(N-1);let last=0;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const [lo,la]=m.ll(-half+i*st,-half+j*st),t=tileAt(la,lo,z),X=t[0]*256-.5,Y=t[1]*256-.5,x0=Math.floor(X),y0=Math.floor(Y),u=X-x0,v=Y-y0,q=[px(x0,y0),px(x0+1,y0),px(x0,y0+1),px(x0+1,y0+1)].map(k=>k??last);last=h[j*N+i]=(q[0]*(1-u)+q[1]*u)*(1-v)+(q[2]*(1-u)+q[3]*u)*v}
 // Dos pasadas suaves: el dato de origen viene en escalones.
 for(let n=0;n<2;n++){const c=h.slice();for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const k=j*N+i;h[k]=(c[k]*4+(c[k-1]+c[k+1]+c[k-N]+c[k+N])*2+c[k-N-1]+c[k-N+1]+c[k+N-1]+c[k+N+1])/16}}
 const at=(x,y)=>{const u=Math.max(0,Math.min(N-1.001,(x+half)/st)),v=Math.max(0,Math.min(N-1.001,(y+half)/st)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*N+i;return(h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+N]*(1-a)+h[k+N+1]*a)*b};
 return{at,half};
}
async function load(place,keep){
 const my=++seq;busy=L('Trayendo el relieve, las calles y los edificios…','Fetching relief, streets and buildings…');error='';results=null;P={x:0,y:0,rot:0,rise:0,r:200,...(keep?P:{}),...place};draw();
 const m=local(P.lat,P.lon),[a,b]=await Promise.allSettled([get({k:'around',lat:P.lat,lon:P.lon,r:P.r}),relief(P.lat,P.lon,P.r)]);if(my!==seq)return;busy='';
 grid=b.status==='fulfilled'?b.value:{at:()=>0,half:P.r*1.05,flat:true};
 const j=a.status==='fulfilled'?a.value:{buildings:[],roads:[],areas:[],trees:[],streams:[]},g=p=>p.map(q=>m.xy(q[0],q[1]));
 data={buildings:j.buildings.map(o=>({...o,p:g(o.p)})),roads:j.roads.map(o=>({...o,p:g(o.p)})),areas:j.areas.map(o=>({...o,p:g(o.p)})),streams:j.streams.map(o=>({...o,p:g(o.p)})),trees:g(j.trees)};
 if(a.status!=='fulfilled')error=L('El mapa de calles y edificios no respondió: se muestra sólo el relieve. Probá de nuevo en un rato.','The street and building map did not answer: only the relief is shown. Try again shortly.');
 else if(grid.flat)error=L('No hay relieve disponible acá: el terreno se muestra plano.','No relief available here: the ground is shown flat.');
 build();draw();if(!keep)frame();
}

/* ---- dibujo del suelo ---- */
const INK={land:'#dcd8cb',green:'#bccf9f',wood:'#9dba87',field:'#dad6a4',water:'#a3cbd9',paved:'#cfccc4',sand:'#eadfb8',road:'#f7f5ef',edge:'#b9b3a4',path:'#e9e1cc'};
function paint(c,R,s,o={}){// dibuja la planta del lugar en metros, norte arriba
 const g=c.getContext('2d'),W=c.width;g.setTransform(1,0,0,1,0,0);g.fillStyle=INK.land;g.fillRect(0,0,W,W);g.setTransform(s,0,0,-s,W/2-(o.cx||0)*s,W/2+(o.cy||0)*s);g.lineJoin=g.lineCap='round';
 const line=(p,close)=>{g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));if(close)g.closePath()};
 for(const a of data.areas){line(a.p,true);g.fillStyle=INK[a.c];g.fill()}
 for(const a of data.streams){line(a.p);g.strokeStyle=INK.water;g.lineWidth=a.w;g.stroke()}
 if(opt.lines&&!grid.flat)contours(g,o.thin||.18);
 const small=r=>/^(?:footway|path|steps|cycleway|track)$/.test(r.c);
 for(const r of data.roads)if(r.c!=='name'&&small(r)){line(r.p);g.strokeStyle=INK.path;g.lineWidth=r.w;g.stroke()}
 for(const pass of [0,1])for(const r of data.roads)if(r.c!=='name'&&!small(r)){line(r.p);g.strokeStyle=pass?INK.road:INK.edge;g.lineWidth=r.w+(pass?0:.7);g.stroke()}
 for(const b of data.buildings){line(b.p,true);g.fillStyle=o.flat?'#b7b0a3':'#c9c3b6';g.fill()}
 if(opt.names){const seen=new Set(),spots=[];g.fillStyle='#5b5a54';g.textAlign='center';g.textBaseline='middle';
  for(const r of data.roads)if(r.n&&!seen.has(r.n)){let best=null;for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;if(Math.max(Math.abs(x),Math.abs(y))<R*.92&&!spots.some(q=>Math.hypot(q[0]-x,q[1]-y)<14)&&(!best||l>best.l))best={l,x,y,a:Math.atan2(b[1]-a[1],b[0]-a[0])}}
   const z=Math.max(o.text||0,Math.min(4,r.w*.55));if(!best||best.l<r.n.length*z*.45)continue;seen.add(r.n);spots.push([best.x,best.y]);let a=best.a;if(a>Math.PI/2)a-=Math.PI;if(a<-Math.PI/2)a+=Math.PI;g.save();g.translate(best.x,best.y);g.rotate(a);g.scale(1,-1);g.font=`500 ${z}px Inter,Arial,sans-serif`;g.fillText(r.n,0,0);g.restore()}}
 return g;
}
function contours(g,w){// curvas de nivel cada metro (cada 5 m la gruesa)
 const R=grid.half,st=4;let lo=Infinity,hi=-Infinity;for(let x=-R;x<=R;x+=20)for(let y=-R;y<=R;y+=20){const h=grid.at(x,y);lo=Math.min(lo,h);hi=Math.max(hi,h)}const eq=hi-lo>60?5:hi-lo>25?2:1;
 for(let k=Math.ceil(lo/eq)*eq;k<=hi;k+=eq){g.beginPath();for(let x=-R;x<R;x+=st)for(let y=-R;y<R;y+=st){const q=[[x,y],[x+st,y],[x+st,y+st],[x,y+st]],h=q.map(p=>grid.at(p[0],p[1])-k),e=[];for(let i=0;i<4;i++){const j=(i+1)%4;if((h[i]>0)!==(h[j]>0)){const t=h[i]/(h[i]-h[j]);e.push([q[i][0]+(q[j][0]-q[i][0])*t,q[i][1]+(q[j][1]-q[i][1])*t])}}for(let i=0;i+1<e.length;i+=2){g.moveTo(...e[i]);g.lineTo(...e[i+1])}}g.strokeStyle='#a48a63';g.lineWidth=k%(5*eq)===0?w*2:w;g.stroke()}
}

/* ---- escena ---- */
function footprint(){const b=C.bounds(true);return b.empty?{w:10,d:10,mx:0,my:0}:{w:b.width,d:b.depth,mx:b.x,my:b.y}}
const foot=()=>{const f=footprint();return{x:P.x,y:P.y,rot:P.rot*RAD,w:f.w,d:f.d}};
function base(f){let s=0,n=0;for(const a of [-.5,0,.5])for(const b of [-.5,0,.5]){const c=Math.cos(f.rot),q=Math.sin(f.rot),x=a*f.w,y=b*f.d;s+=grid.at(f.x+x*c-y*q,f.y+x*q+y*c);n++}return s/n}
function drop(){if(!group)return;C.scene.remove(group);group.traverse(o=>{o.geometry?.dispose();const m=o.material;if(m){m.map?.dispose();m.dispose()}});group=null;parts={};const S=V();S.terrain=null;S.site=null;S.solids=null}
function ground(){// sólo cambia de forma cerca de la casa: se recalcula al moverla
 const m=parts.ground,p=m.geometry.attributes.position,f=foot();P.level=base(f)+P.rise;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setZ(i,graded(grid.at(x,y),x,y,f,P.level)-P.level-.04)}
 p.needsUpdate=true;m.geometry.computeVertexNormals();m.geometry.computeBoundingSphere();
}
function solids(){
 const T=C.T,f=foot(),pos=[],edge=[];let hidden=0,est=0;if(parts.near){group.remove(parts.near,parts.edges);parts.near.geometry.dispose();parts.edges.geometry.dispose();parts.near.material.dispose();parts.edges.material.dispose()}
 if(opt.near)for(const b of data.buildings){if(b.p.some(q=>Math.max(Math.abs(q[0]),Math.abs(q[1]))>grid.half))continue;if(overlaps(b.p,f)){hidden++;continue}
  if(!b.k)est++;let lo=Infinity;for(const q of b.p)lo=Math.min(lo,grid.at(q[0],q[1]));const z0=lo-P.level+(b.b?b.b:-.6),z1=lo-P.level+b.h,pts=b.p.map(q=>new T.Vector2(q[0],q[1])),A=T.ShapeUtils.area(pts),r=A<0?b.p.slice().reverse():b.p,rv=A<0?pts.slice().reverse():pts;
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(rv,[]))for(const n of [i,j,k])pos.push(r[n][0],r[n][1],z1);
  for(let i=0;i<r.length;i++){const a=r[i],c=r[(i+1)%r.length];pos.push(a[0],a[1],z0,c[0],c[1],z0,c[0],c[1],z1,a[0],a[1],z0,c[0],c[1],z1,a[0],a[1],z1);edge.push(a[0],a[1],z1,c[0],c[1],z1,a[0],a[1],z0,a[0],a[1],z1)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();parts.near=new T.Mesh(g,new T.MeshStandardMaterial({color:0xe9e5db,roughness:.95,side:T.DoubleSide}));parts.near.castShadow=parts.near.receiveShadow=true;
 const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(edge,3));parts.edges=new T.LineSegments(e,new T.LineBasicMaterial({color:0x8d877a,transparent:true,opacity:.55}));
 group.add(parts.near,parts.edges);parts.hidden=hidden;parts.est=est;V().solids=parts.near;
}
function trees(){
 const T=C.T,list=data.trees.filter(q=>Math.max(Math.abs(q[0]),Math.abs(q[1]))<grid.half*.98);if(parts.trees){group.remove(parts.trees);parts.trees.geometry.dispose();parts.trees.material.dispose();parts.trees=null}if(!list.length)return;
 const f=foot(),m=parts.trees=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0x7f9b68,roughness:1,flatShading:true}),list.length),o=new T.Object3D();
 list.forEach((q,i)=>{const k=away(q[0],q[1],f)<1?0:1,s=1.5+((i*7919)%100)/100*1.100;o.position.set(q[0],q[1],grid.at(q[0],q[1])-P.level+s*1.7);o.scale.set(s*k,s*k,s*1.35*k);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.castShadow=true;group.add(m);
}
function seat(){// lleva el terreno debajo del modelo: giro inverso alrededor de la casa
 const f=footprint(),a=-P.rot*RAD,c=Math.cos(a),s=Math.sin(a);group.rotation.z=a;group.position.set(f.mx-(P.x*c-P.y*s),f.my-(P.x*s+P.y*c),0);group.updateMatrixWorld(true);
 const S=V();S.site=parts.ground;S.terrain=(x,y)=>{const dx=x-f.mx,dy=y-f.my,ca=Math.cos(P.rot*RAD),sa=Math.sin(P.rot*RAD),X=P.x+dx*ca-dy*sa,Y=P.y+dx*sa+dy*ca;return graded(grid.at(X,Y),X,Y,foot(),P.level)-P.level-.04};
}
function skin(){const c=document.createElement('canvas'),W=c.width=c.height=2048,R=grid.half;paint(c,R,W/(2*R));const g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.fillStyle='#5b5a54';g.textAlign='right';g.textBaseline='alphabetic';g.font='500 20px Inter,Arial,sans-serif';g.fillText(CREDIT,W-16,W-14);return c}
function build(){
 if(!C?.renderer||!data)return;drop();const T=C.T,R=grid.half,n=Math.min(260,Math.round(R*2/1.6)),geo=new T.PlaneGeometry(R*2,R*2,n,n);
 const tex=new T.CanvasTexture(skin());tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=C.renderer.capabilities.getMaxAnisotropy();
 group=new T.Group();parts.ground=new T.Mesh(geo,new T.MeshStandardMaterial({map:tex,roughness:1}));parts.ground.receiveShadow=true;group.add(parts.ground);C.scene.add(group);
 ground();solids();trees();seat();C.siteOn(true);C.shadows();save();
}
function moved(final){if(!group)return;seat();clearTimeout(timer);const go=()=>{if(!group)return;ground();solids();trees();seat();C.shadows();save();facts()};final?go():timer=setTimeout(go,120)}
function save(){C.hooks.site={...clean(P)}}
function frame(){const b=C.bounds(true);C.remember();C.target.set(b.x,b.y,Math.max(1,b.z));C.orbit.dist=Math.max(75,b.span*5);C.orbit.el=.82;C.setMode('perspective','perspective')}
function remove(){++seq;drop();C.siteOn(false);data=null;P=null;busy=error='';results=null;C.hooks.site=null;C.redraw();draw();C.text(L('Terreno quitado · el modelo quedó igual','Site removed · the model is unchanged'))}

/* ---- plano para ubicar la casa ---- */
function map(){
 const c=box.querySelector('canvas');if(!c||!data)return;const f=foot(),span=Math.max(34,Math.min(P.r*1.6,Math.hypot(f.w,f.d)*4.5)),W=c.width,s=W/span,g=paint(c,P.r,s,{cx:P.x,cy:P.y,flat:true,thin:.12,text:2.1});
 g.save();g.translate(P.x,P.y);g.rotate(f.rot);g.fillStyle='#c4532fdd';g.fillRect(-f.w/2,-f.d/2,f.w,f.d);g.strokeStyle='#7c2f17';g.lineWidth=1.500/s*1.6;g.strokeRect(-f.w/2,-f.d/2,f.w,f.d);g.beginPath();g.moveTo(-1.4,-f.d/2);g.lineTo(0,-f.d/2-2.2);g.lineTo(1.4,-f.d/2);g.fillStyle='#7c2f17';g.fill();g.restore();
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#1b262d';g.font='600 22px Inter,Arial,sans-serif';g.textAlign='center';g.fillText('N',W-26,30);g.beginPath();g.moveTo(W-26,36);g.lineTo(W-34,60);g.lineTo(W-26,54);g.lineTo(W-18,60);g.fill();c._s=W/span;
}
function facts(){
 const d=box?.querySelector('dl');if(!d||!data)return;const f=foot(),[lon,lat]=local(P.lat,P.lon).ll(P.x,P.y),row=(a,b)=>`<dt>${a}</dt><dd>${b}</dd>`,e=grid.flat?null:earth(grid.at,f,P.level??base(f)+P.rise);let lo=Infinity,hi=-Infinity;if(e)for(const a of [-.5,.5])for(const b of [-.5,.5]){const h=grid.at(P.x+a*f.w,P.y+b*f.d);lo=Math.min(lo,h);hi=Math.max(hi,h)}
 d.innerHTML=row(L('Coordenadas','Coordinates'),lat.toFixed(5)+', '+lon.toFixed(5))+(e?row(L('Cota del piso','Floor elevation'),num(P.level??base(f)+P.rise)+' m')+row(L('Desnivel bajo la casa','Slope under the house'),num(hi-lo)+' m')+row(L('Excavación estimada','Estimated cut'),num(e.cut,0)+' m³')+row(L('Relleno estimado','Estimated fill'),num(e.fill,0)+' m³'):'')+row(L('Edificios vecinos','Neighbouring buildings'),String(data.buildings.length))+(parts.hidden?row(L('Ocultos bajo la casa','Hidden under the house'),String(parts.hidden)):'');
 const a=box.querySelector('[data-gmap]');if(a)a.href=`https://www.google.com/maps/@?api=1&map_action=map&center=${lat.toFixed(6)}%2C${lon.toFixed(6)}&zoom=19&basemap=satellite`;
}
function draw(){
 if(!box)return;const on=!!data&&!!P;global.BlacklineTerrain.active=!!group;
 let h=`<header><h3>${L('El proyecto en su terreno','Your project on its site')}</h3><button type="button" data-x aria-label="${L('Cerrar','Close')}">✕</button></header>`;
 if(!on&&!busy)h+=`<p>${L('Escribí la dirección o pegá un enlace de Google Maps, y vas a trabajar con tu modelo sobre el relieve real, con las calles y los edificios de alrededor.','Type the address or paste a Google Maps link to work with your model on the real ground, with the surrounding streets and buildings.')}</p>`;
 h+=`<form><input type="search" name="q" maxlength="1200" autocomplete="off" aria-label="${L('Dirección o coordenadas','Address or coordinates')}" placeholder="${L('Dirección o enlace de Google Maps','Address or Google Maps link')}" value="${esc(P?.name||'')}"><button class="main"${busy?' disabled':''}>${L('Buscar','Find')}</button></form>`;
 if(busy)h+=`<p role="status">${busy}</p>`;if(error)h+=`<p class="err" role="alert">${error}</p>`;
 if(results?.length)h+=`<ol>${results.map((r,i)=>`<li><button type="button" data-pick="${i}">${esc(r.name)}</button></li>`).join('')}</ol>`;
 const saved=!on&&!busy&&!results&&C?.hooks.site;if(saved)h+=`<button type="button" class="main" data-saved>${L('Volver a cargar el terreno guardado','Reload the saved site')}</button>`;
 if(on&&!busy)h+=`<canvas width="540" height="540" tabindex="0" aria-label="${L('Plano del lugar. Arrastrá para mover la casa; con el teclado, usá las flechas','Site plan. Drag to move the house; with the keyboard, use the arrow keys')}"></canvas><small>${L('Arrastrá el plano para ubicar la casa.','Drag the plan to position the house.')}</small>
<label class="r">${L('Giro','Rotation')}<input type="range" data-k="rot" min="-180" max="180" step="1" value="${P.rot}"><output>${P.rot}°</output></label><label class="r">${L('Altura','Height')}<input type="range" data-k="rise" min="-3" max="6" step=".05" value="${P.rise}"><output>${num(P.rise,2)} m</output></label>
<label class="r">${L('Radio','Radius')}<select data-radius>${[100,200,400].map(r=>`<option value="${r}"${r===P.r?' selected':''}>${r} m</option>`).join('')}</select><span></span></label>
<label class="c"><input type="checkbox" data-o="near"${opt.near?' checked':''}>${L('Edificios vecinos','Neighbouring buildings')}</label><label class="c"><input type="checkbox" data-o="lines"${opt.lines?' checked':''}>${L('Curvas de nivel','Contour lines')}</label><label class="c"><input type="checkbox" data-o="names"${opt.names?' checked':''}>${L('Nombres de las calles','Street names')}</label>
<dl></dl><div class="acts"><button type="button" class="wide" data-sun>${L('Sol real de este lugar, ahora','Real sun here, right now')}</button><button type="button" data-kmz>${L('Bajar para Google Earth','Download for Google Earth')}</button><a class="b" data-gmap target="_blank" rel="noopener noreferrer">${L('Ver en Google Maps','View in Google Maps')}</a><button type="button" class="wide" data-off>${L('Quitar el terreno','Remove the site')}</button></div>
<small>${L('El relieve público tiene entre 5 y 30 m de detalle según la zona, y muchas alturas de edificios son estimadas. Sirve para implantar y presentar; para obra hace falta un relevamiento.','Public relief has 5 to 30 m of detail depending on the area, and many building heights are estimates. It is right for siting and presenting; construction needs a survey.')}</small><small style="margin-top:6px"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" style="color:inherit">${CREDIT}</a></small>`;
 box.innerHTML=h;map();facts();let k=C.root.querySelector('.v3dCredit');if(group&&!k){k=document.createElement('div');k.className='v3dCredit';k.textContent=CREDIT;C.root.querySelector('.view').append(k)}else if(!group)k?.remove();
 global.BlacklineCAD3DViews?.refresh?.();
}
async function sun(){// hora solar del lugar: el huso sale de la longitud y el giro de la casa corre el norte
 const [lon,lat]=local(P.lat,P.lon).ll(P.x,P.y),d=new Date();C.sun(lat,lon,d.getTime(),P.rot);
}
function kmz(){
 try{const dae=C.dae(),f=footprint(),[lon,lat]=local(P.lat,P.lon).ll(P.x,P.y);
  // El modelo se exporta con su propio origen: la ubicación del origen se corrige con el giro de la casa.
  const c=Math.cos(P.rot*RAD),s=Math.sin(P.rot*RAD),[lo,la]=local(P.lat,P.lon).ll(P.x-(f.mx*c-f.my*s),P.y-(f.mx*s+f.my*c)),name=P.name||'CAD2D3D BIM';
  const u=URL.createObjectURL(new Blob([zip([['doc.kml',kml(name,lo,la,heading(P.rot*RAD),Math.max(0,P.rise))],['models/project.dae',dae]])],{type:'application/vnd.google-earth.kmz'})),a=document.createElement('a');a.href=u;a.download='CAD2D3D-site.kmz';a.click();setTimeout(()=>URL.revokeObjectURL(u),4000);
  C.text(L('KMZ bajado · abrilo con Google Earth para escritorio','KMZ downloaded · open it with Google Earth for desktop'));
 }catch(e){C.text('KMZ: '+(e.message||e))}
}
function toggle(show){if(!mount())return;box.hidden=show===undefined?!box.hidden:!show;if(!box.hidden){draw();if(!data)box.querySelector('input[type=search]')?.focus()}}
function mount(){
 C=global.BlacklineCAD3DCore;if(!C?.renderer){C?.text(L('El terreno necesita aceleración gráfica 3D','The site needs 3D graphics acceleration'));return false}
 if(box)return true;const st=document.createElement('style');st.textContent=css;document.head.append(st);box=document.createElement('section');box.className='v3dSite';box.hidden=true;box.setAttribute('data-no-cad-translate','');box.setAttribute('aria-label',L('Terreno','Site'));C.root.querySelector('.view').append(box);
 for(const t of ['pointerdown','pointerup','click','dblclick','wheel','contextmenu','keydown'])box.addEventListener(t,e=>e.stopPropagation());
 box.addEventListener('submit',e=>{e.preventDefault();const q=e.target.q.value.trim();if(q.length>2)search(q)});
 box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if('x' in d)toggle(false);else if('pick' in d)load(results[+d.pick]);else if('saved' in d){P={...C.hooks.site};load(P,true)}else if('off' in d)remove();else if('sun' in d)sun();else if('kmz' in d)kmz()});
 box.addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;P[k]=+e.target.value;e.target.nextElementSibling.textContent=k==='rot'?P.rot+'°':num(P.rise,2)+' m';map();moved()});
 box.addEventListener('change',e=>{const d=e.target.dataset;if('radius' in d){P.r=+e.target.value;load({},true)}else if(d.o){opt[d.o]=e.target.checked;if(d.o==='near')moved(true);else{const o=parts.ground.material;o.map.image=skin();o.map.needsUpdate=true}map()}});
 let g=null;box.addEventListener('pointerdown',e=>{if(e.target.tagName!=='CANVAS')return;e.target.setPointerCapture(e.pointerId);g={x:e.clientX,y:e.clientY}});
 box.addEventListener('pointermove',e=>{if(!g||e.target.tagName!=='CANVAS')return;const c=e.target,k=c.width/c.clientWidth/c._s;shift(-(e.clientX-g.x)*k,(e.clientY-g.y)*k);g={x:e.clientX,y:e.clientY}});
 for(const t of ['pointerup','pointercancel'])box.addEventListener(t,()=>{if(g){g=null;moved(true)}});
 box.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(!d||e.target.tagName!=='CANVAS')return;e.preventDefault();const k=e.shiftKey?5:.5;shift(d[0]*k,d[1]*k)});
 return true;
}
function shift(dx,dy){const m=P.r*.9;P.x=Math.max(-m,Math.min(m,P.x+dx));P.y=Math.max(-m,Math.min(m,P.y+dy));map();moved()}
global.BlacklineTerrain=Object.assign({toggle,active:false,load:p=>{mount();return load(clean(p))}},Logic);
let tries=0;(function hook(){const c=global.BlacklineCAD3DCore,v=global.BlacklineCAD3DViews;if(!c||!v){if(tries++<600)setTimeout(hook,100);return}
 const before=c.hooks.redraw,cmd=c.hooks.command;c.hooks.redraw=()=>{before?.();if(group&&P){if(C.grid)C.grid.visible=false;const f=footprint(),k=[f.w,f.d,f.mx,f.my].map(n=>n.toFixed(2)).join();if(k!==parts.key){parts.key=k;moved()}}};
 c.hooks.command=raw=>{if(/^(?:SITE|TERRENO|TERRAIN|GEOSITE|IMPLANTACION)$/i.test(String(raw).trim())){toggle(true);return true}return cmd?.(raw)};
 c.hooks.siteLoaded=s=>{if(group){drop();C.siteOn(false);data=null;P=null}c.hooks.site=clean(s);if(box&&!box.hidden)draw()};v.refresh?.()})();
})(typeof window!=='undefined'?window:globalThis);
