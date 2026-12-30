import {intersectWindow,overlayInWindow} from './calibration.mjs?v=1';
import {validPalette,applyPaper} from './presentation.mjs?v=2';
import {notesSVG} from './notes.mjs?v=2';
/* Read-only 2D drawing viewer; model coordinates never get overwritten by a
 * paper scale or measurement overlay. All sheet coordinates are millimetres. */
export const UNITS=Object.freeze({1:['in',.0254],2:['ft',.3048],4:['mm',.001],5:['cm',.01],6:['m',1],7:['km',1000],10:['yd',.9144],14:['dm',.1]});
export const SCALES=[1,2,5,10,20,25,50,75,100,125,200,250,500,1000];
export const PAPERS=['A4','A3','A2','A1','A0'];
export const unitFactor=code=>UNITS[code]?.[1]||null;
export const effectiveFactor=(unitCode,calibratedFactor)=>Number.isFinite(calibratedFactor)&&calibratedFactor>0?calibratedFactor:unitFactor(unitCode);
export const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
export const xml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const F=v=>Number.isFinite(v)?+v.toFixed(4):0;
const mod=(x,n)=>((x%n)+n)%n,TAU=Math.PI*2;
const p=(x,y)=>({x,y});
const arcSweep=e=>mod(e.a1-e.a0,TAU)||TAU;
export function geometryPoints(e,{forText=false}={}){
 if(!e)return [];
 if(e.type==='line')return [e.a,e.b].filter(point);
 if(e.type==='point')return [e.p].filter(point);
 if(e.type==='polyline'||e.type==='hatch')return (e.pts||[]).filter(point);
 if(e.type==='circle'&&point(e.c)&&e.r>0)return [p(e.c.x-e.r,e.c.y-e.r),p(e.c.x+e.r,e.c.y+e.r)];
 if(e.type==='arc'&&point(e.c)&&e.r>0){const sw=arcSweep(e),a=[e.a0,e.a0+sw];for(let k=0;k<4;k++){const t=k*TAU/4;if(mod(t-e.a0,TAU)<=sw+1e-9)a.push(t)}return a.map(t=>p(e.c.x+e.r*Math.cos(t),e.c.y+e.r*Math.sin(t)))}
 if(e.type==='ellipse'&&point(e.c)&&e.rx>0&&e.ry>0){const a=e.rotation||0,dx=Math.hypot(e.rx*Math.cos(a),e.ry*Math.sin(a)),dy=Math.hypot(e.rx*Math.sin(a),e.ry*Math.cos(a));return [p(e.c.x-dx,e.c.y-dy),p(e.c.x+dx,e.c.y+dy)]}
 if(e.type==='text'&&forText&&point(e.p)){const h=e.h||.25,a=(e.rotation||0)*Math.PI/180,L=String(e.text||'').split('\n'),w=e.mtextWidth||Math.max(1,...L.map(v=>v.length))*h*.62,d=h*Math.max(1,L.length)*(e.lineSpacing||1.3);return [[0,-d+h],[w,-d+h],[0,h],[w,h]].map(([x,y])=>p(e.p.x+x*Math.cos(a)-y*Math.sin(a),e.p.y+x*Math.sin(a)+y*Math.cos(a)))}
 return [];
}
export function bounds(entities,{includeText=false}={}){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const e of entities)for(const q of geometryPoints(e,{forText:includeText})){x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)}if(!Number.isFinite(x0))return null;const w=x1-x0,h=y1-y0;return {x0,x1,y0,y1,w,h,cx:(x0+x1)/2,cy:(y0+y1)/2}}
const simplePoints=P=>{const Q=[];for(const q of P||[])if(point(q)&&(!Q.length||dist(q,Q.at(-1))>1e-10))Q.push(q);if(Q.length>2&&dist(Q[0],Q.at(-1))<1e-10)Q.pop();return Q};
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
export function polygonArea(P){const Q=simplePoints(P);if(Q.length<3||Q.length>2000)return null;const lo=bounds([{type:'polyline',pts:Q}]);if(!lo||lo.w<=0||lo.h<=0)return null;const eps=Math.max(lo.w,lo.h)**2*1e-12;
 // Reject crossing or touching nonadjacent sides; never report a self-intersecting area.
 const on=(a,b,c)=>Math.abs(cross(a,b,c))<=eps&&c.x>=Math.min(a.x,b.x)-1e-9&&c.x<=Math.max(a.x,b.x)+1e-9&&c.y>=Math.min(a.y,b.y)-1e-9&&c.y<=Math.max(a.y,b.y)+1e-9;
 const intersects=(a,b,c,d)=>{const x=cross(a,b,c),y=cross(a,b,d),u=cross(c,d,a),v=cross(c,d,b);return (x*y<0&&u*v<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)};
 for(let i=0;i<Q.length;i++)for(let j=i+2;j<Q.length;j++){if(i===0&&j===Q.length-1)continue;if(intersects(Q[i],Q[(i+1)%Q.length],Q[j],Q[(j+1)%Q.length]))return null}
 let a=0,cx=0,cy=0;for(let i=0;i<Q.length;i++){const q=Q[i],r=Q[(i+1)%Q.length],x=q.x-lo.cx,y=q.y-lo.cy,u=r.x-lo.cx,v=r.y-lo.cy,k=x*v-y*u;a+=k;cx+=(x+u)*k;cy+=(y+v)*k}if(Math.abs(a)<=eps)return null;
 return {area:Math.abs(a)/2,center:p(lo.cx+cx/(3*a),lo.cy+cy/(3*a)),points:Q};
}
export function areaOf(e){if(!e)return null;if(e.type==='polyline'&&e.closed)return polygonArea(e.pts);if(e.type==='hatch'){const a=polygonArea(e.pts);if(!a)return null;let holes=0;for(const q of e.holes||[]){const h=polygonArea(q);if(!h)return null;holes+=h.area}if(holes>=a.area)return null;return {...a,area:a.area-holes}}
 if(e.type==='circle'&&point(e.c)&&e.r>0)return {area:Math.PI*e.r**2,center:e.c};if(e.type==='ellipse'&&point(e.c)&&e.rx>0&&e.ry>0)return {area:Math.PI*e.rx*e.ry,center:e.c};return null}
export function segments(e){if(e?.type==='line'&&point(e.a)&&point(e.b)&&dist(e.a,e.b)>0)return [[e.a,e.b]];if(e?.type==='polyline'){const P=simplePoints(e.pts),n=e.closed?P.length:Math.max(0,P.length-1);return Array.from({length:n},(_,i)=>[P[i],P[(i+1)%P.length]]).filter(([a,b])=>dist(a,b)>1e-10)}return []}
export const segmentDistance=(q,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy||1)));return dist(q,p(a.x+t*dx,a.y+t*dy))};
export function nearestSegment(e,q){const A=segments(e);return A.length?A.reduce((a,b)=>segmentDistance(q,...a)<=segmentDistance(q,...b)?a:b):null}
export function nearestEntity(entities,q,tol){let best=null,d=tol;for(const e of entities){for(const [a,b] of segments(e)){const z=segmentDistance(q,a,b);if(z<=d){d=z;best=e}}if(e.type==='circle'&&point(e.c)){const z=Math.abs(dist(q,e.c)-e.r);if(z<=d){d=z;best=e}}}return best}
export function snapPoint(entities,q,tol){let best=q,d=tol;for(const e of entities){for(const [a,b] of segments(e))for(const v of [a,b]){const z=dist(q,v);if(z<=d){d=z;best=v}}if(e.type==='point'&&point(e.p)){const z=dist(q,e.p);if(z<=d){d=z;best=e.p}}}return best===q?{point:q,snapped:false}:{point:best,snapped:true}}
const labelM=(v,es)=>new Intl.NumberFormat(es?'es-AR':'en',{maximumFractionDigits:3,minimumFractionDigits:2}).format(v)+' m';
const labelA=(v,es)=>new Intl.NumberFormat(es?'es-AR':'en',{maximumFractionDigits:2,minimumFractionDigits:2}).format(v)+' m²';
export const measurementLabel=(o,f,es=true)=>o.type==='dimension'?labelM(dist(o.a,o.b)*f,es):o.type==='area'?labelA(o.area*f*f,es):'';
// Display-only contrast on the dark drafting canvas. The sheet/export keeps the source palette.
const rgbHex=v=>{const q=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v||'');if(!q)return null;const s=q[1].length===3?q[1].split('').map(c=>c+c).join(''):q[1];return [0,2,4].map(i=>parseInt(s.slice(i,i+2),16))};
const lightness=rgb=>rgb.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((v,c,i)=>v+c*[.2126,.7152,.0722][i],0);
export const DARK_CANVAS='#111315';
export function darkScreenInk(value){const rgb=rgbHex(value);if(!rgb)return value;const lum=lightness(rgb);if(Math.max(...rgb)-Math.min(...rgb)<=18&&lum<.40)return '#e3e6e9';const bg=lightness(rgbHex(DARK_CANVAS));if((lum+.05)/(bg+.05)>=4.5)return value;for(let t=.05;t<=1.01;t+=.05){const c=rgb.map(x=>Math.round(x+(255-x)*Math.min(1,t)));if((lightness(c)+.05)/(bg+.05)>=4.5)return '#'+c.map(x=>x.toString(16).padStart(2,'0')).join('')}return '#fff'}
const color=(v,mono,gray=false)=>{if(mono)return '#202326';const c=/^#[0-9a-f]{6}$/i.test(v||'')&&!['#ffffff','#fefefe','#fffffe','#c6cbd1'].includes(v.toLowerCase())?v:'#30343a';if(!gray)return c;const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),g=Math.min(200,Math.round(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)).toString(16).padStart(2,'0');return '#'+g.repeat(3)};
const poly=(P,T)=>P.map(q=>{const a=T(q);return F(a.x)+','+F(a.y)}).join(' ');
const line=(a,b,c='#333',w=.18,attr='')=>`<line x1="${F(a.x)}" y1="${F(a.y)}" x2="${F(b.x)}" y2="${F(b.y)}" stroke="${c}" stroke-width="${F(w)}" ${attr}/>`;
export function entitySVG(e,T,k,{layers,mono=false,gray=false,selected=null,presentation=null}={}){const c=presentation?.ink||color(e.color||layers?.get(e.layer)?.color,mono,gray),w=Math.max(.08,Math.min(1.2,(Number(e.lineweight??e.width)||.20)*(Number.isFinite(presentation?.lineScale)?Math.max(.7,Math.min(1.3,presentation.lineScale)):1))),attr=`fill="none" stroke="${c}" stroke-width="${F(w)}" stroke-linejoin="round"`,wrap=s=>`<g data-entity="${xml(e.id)}"${selected===e.id?' data-selected="true"':''}>${s}</g>`;let a,b;
 if(e.type==='line'&&point(e.a)&&point(e.b))return wrap(line(T(e.a),T(e.b),c,w,'data-source-segment="true"'));
 if(e.type==='polyline'&&e.pts?.length>=2)return wrap(`<${e.closed?'polygon':'polyline'} points="${poly(e.pts,T)}" ${attr}/>`);
 if(e.type==='circle'&&point(e.c)&&e.r>0){a=T(e.c);return wrap(`<circle cx="${F(a.x)}" cy="${F(a.y)}" r="${F(e.r*k)}" ${attr}/>`)}
 if(e.type==='ellipse'&&point(e.c)&&e.rx>0&&e.ry>0){a=T(e.c);return wrap(`<ellipse cx="${F(a.x)}" cy="${F(a.y)}" rx="${F(e.rx*k)}" ry="${F(e.ry*k)}" transform="rotate(${F(-(e.rotation||0)*180/Math.PI)} ${F(a.x)} ${F(a.y)})" ${attr}/>`)}
 if(e.type==='arc'&&point(e.c)&&e.r>0){const s=arcSweep(e),r=e.r*k;if(s>=TAU-1e-8)return entitySVG({...e,type:'circle'},T,k,{layers,mono,gray,selected,presentation});a=T(p(e.c.x+e.r*Math.cos(e.a0),e.c.y+e.r*Math.sin(e.a0)));b=T(p(e.c.x+e.r*Math.cos(e.a0+s),e.c.y+e.r*Math.sin(e.a0+s)));return wrap(`<path d="M${F(a.x)} ${F(a.y)}A${F(r)} ${F(r)} 0 ${s>Math.PI?1:0} 0 ${F(b.x)} ${F(b.y)}" ${attr}/>`)}
 if(e.type==='hatch'&&e.pts?.length>=3){const d=[e.pts,...(e.holes||[])].filter(P=>P?.length>=3).map(P=>'M'+poly(P,T).split(' ').join('L')+'Z').join('');return wrap(`<path d="${d}" fill="${presentation?.hatch||c}" fill-opacity="${e.hatchStyle==='solid'?(presentation?.solidAlpha??.38):(presentation?.patternAlpha??.08)}" stroke="${c}" stroke-width="${F(w)}" fill-rule="evenodd"/>`)}
 if(e.type==='point'&&point(e.p)){a=T(e.p);return wrap(line(p(a.x-.8,a.y),p(a.x+.8,a.y),c,w)+line(p(a.x,a.y-.8),p(a.x,a.y+.8),c,w))}
 if(e.type==='text'&&point(e.p)&&e.text){a=T(e.p);const h=Math.max(.01,(e.h||.25)*k),rot=-(e.rotation||0),ls=e.lineSpacing||1.3;return wrap(`<g transform="translate(${F(a.x)} ${F(a.y)}) rotate(${F(rot)})"><text x="0" y="0" font-size="${F(h)}" font-family="Arial,Helvetica,sans-serif" fill="${c}">${String(e.text).split('\n').map((v,i)=>`<tspan x="0" dy="${i?F(h*ls):0}">${xml(v)}</tspan>`).join('')}</text></g>`)}
 return '';
}
function dimensionSVG(o,T,f,es,presentation){const a=T(o.a),b=T(o.b),D=dist(a,b);if(D<1e-5)return '';const nx=-(b.y-a.y)/D,ny=(b.x-a.x)/D,off=(o.side||1)*7.5,A=p(a.x+nx*off,a.y+ny*off),B=p(b.x+nx*off,b.y+ny*off),c=presentation?.accent||'#295b80',textInk=presentation?.ink||c;let angle=Math.atan2(B.y-A.y,B.x-A.x)*180/Math.PI;if(angle>90||angle<-90)angle+=180;const x=(A.x+B.x)/2,y=(A.y+B.y)/2-1.5,txt=(o.prefix?o.prefix+' ':'')+labelM(dist(o.a,o.b)*f,es);return `<g data-overlay-id="${xml(o.id)}" data-overlay-kind="dimension">${line(a,p(A.x+nx*2*Math.sign(off),A.y+ny*2*Math.sign(off)),c,.16)}${line(b,p(B.x+nx*2*Math.sign(off),B.y+ny*2*Math.sign(off)),c,.16)}${line(A,B,c,.22)}${line(p(A.x-1,A.y+1),p(A.x+1,A.y-1),c,.26)}${line(p(B.x-1,B.y+1),p(B.x+1,B.y-1),c,.26)}<text x="${F(x)}" y="${F(y)}" transform="rotate(${F(angle)} ${F(x)} ${F(y)})" text-anchor="middle" font-size="3" fill="${textInk}" paint-order="stroke" stroke="${presentation?.paper||'#fff'}" stroke-width=".55">${xml(txt)}</text></g>`}
function overlaysSVG(overlays,T,f,geometry,es,visibleIds,presentation){const out=[];for(const o of overlays){if(o.entityId!=null&&!visibleIds.has(o.entityId))continue;if(o.type==='overall'&&geometry){const {x0,x1,y0,y1,w,h}=geometry;if(w>1e-9)out.push(dimensionSVG({...o,a:p(x0,y0),b:p(x1,y0),side:1},T,f,es,presentation));if(h>1e-9)out.push(dimensionSVG({...o,a:p(x0,y0),b:p(x0,y1),side:-1},T,f,es,presentation));continue}if(o.type==='dimension'){out.push(dimensionSVG(o,T,f,es,presentation));continue}if((o.type==='area'||o.type==='text')&&point(o.point)){const a=T(o.point),txt=o.type==='area'?(o.prefix?o.prefix+' · ':'')+labelA(o.area*f*f,es):o.text;if(o.type==='area'&&o.points?.length)out.push(`<polygon points="${poly(o.points,T)}" fill="${presentation?.area||'#4d9c73'}" fill-opacity="${presentation?'.32':'.09'}" stroke="${presentation?.ink||'#377c58'}" stroke-width=".2" stroke-dasharray="1.5 1.2"/>`);out.push(`<text data-overlay-id="${xml(o.id)}" data-overlay-kind="${o.type}" x="${F(a.x)}" y="${F(a.y-(o.type==='area'?2.0:0))}" text-anchor="middle" font-size="3.3" fill="${presentation?.ink||'#295b80'}" paint-order="stroke" stroke="${presentation?.paper||'#fff'}" stroke-width=".65">${xml(txt)}</text>`)}}
 return out.join('')}
// The source warning reserves actual printable space; no model geometry or title field is altered.
function printSpace(S,partial,window=false,calibrated=false){const reserve=(partial?7:0)+(window?7:0)+(calibrated?7:0);if(!reserve)return S;const room={...S.room,y:S.room.y+reserve,h:S.room.h-reserve};return {...S,room};}
const paperMargins=margin=>[10,15,20].includes(margin)?[margin,margin,margin,margin]:undefined;
const paperPad=overlays=>overlays.some(o=>o.type==='overall'||o.type==='dimension')?12:5;
const scaleCandidates=minimum=>{const scales=[minimum,...SCALES.filter(n=>n>minimum)];for(let p=1000;p<1e9;p*=10)for(const n of [2*p,5*p,10*p])if(n>minimum)scales.push(n);return scales};
export function fitOnPaper(drawing,{unitCode,calibratedFactor=null,printRegion=null,paper='A3',portrait=false,margin=null,overlays=[],partial=false,es=true},Sheets){
 const f=effectiveFactor(unitCode,calibratedFactor);if(!f||!drawing||!Number.isFinite(drawing.w)||!Number.isFinite(drawing.h))return null;
 const S=printSpace(Sheets.sheet({family:'iso',name:paper,portrait,margins:paperMargins(margin),lang:es?'es':'en'}),partial,!!printRegion,!!calibratedFactor),pad=paperPad(overlays),w=Math.max(drawing.w,1e-9),h=Math.max(drawing.h,1e-9);
 // Fixed paper/orientation: choose the largest real drawing scale that fits, not an arbitrary screen zoom.
 for(const scale of scaleCandidates(1)){const k=f*1000/scale;if(Sheets.spot(S,w*k+2*pad,h*k+2*pad))return {paper,portrait,scale};}return null;
}
export function fitSuggestion(drawing,{unitCode,calibratedFactor=null,printRegion=null,paper='A3',portrait=false,scale=50,margin=null,overlays=[],partial=false,es=true},Sheets){
 const f=effectiveFactor(unitCode,calibratedFactor);if(!f||!drawing||!Number.isFinite(drawing.w)||!Number.isFinite(drawing.h))return null;
 const pad=paperPad(overlays),w=Math.max(drawing.w,1e-9),h=Math.max(drawing.h,1e-9),scales=scaleCandidates(scale);
 for(const n of scales)for(const p of [paper,...PAPERS.filter(q=>q!==paper)])for(const tall of [portrait,!portrait]){const S=printSpace(Sheets.sheet({family:'iso',name:p,portrait:tall,margins:paperMargins(margin),lang:es?'es':'en'}),partial,!!printRegion,!!calibratedFactor),k=f*1000/n;if(Sheets.spot(S,w*k+2*pad,h*k+2*pad))return {paper:p,portrait:tall,scale:n};}return null;
}
export function makeSheet(parsed,{unitCode=0,calibratedFactor=null,calibrationReference=null,printRegion=null,paper='A3',portrait=false,scale=50,fields={},hidden=new Set(),overlays=[],mono=false,gray=false,selected=null,es=true,draft=[],presentation=null,notes=[],margin=null,partial=false}={},Sheets){
 presentation=!mono&&!gray&&validPalette(presentation)?presentation:null;
 const margins=paperMargins(margin);
 const esL=es?'es':'en',all=(parsed?.entities||[]).filter(e=>!hidden.has(e.layer)),visible=printRegion?all.filter(e=>intersectWindow(bounds([e],{includeText:true}),printRegion)):all,drawing=visible.length?(printRegion||bounds(visible,{includeText:true})):null,geometry=printRegion?intersectWindow(bounds(visible),printRegion):bounds(visible),f=effectiveFactor(unitCode,calibratedFactor),S0=printSpace(Sheets.sheet({family:'iso',name:paper,portrait,margins,fields:{...fields,scale:f?'1:'+scale:es?'Sin unidades':'Units unknown'},lang:esL}),partial,!!printRegion,!!calibratedFactor),blank={...S0,svg:Sheets.svg(S0),fit:false,reason:!drawing?'empty':'units',visible,geometry,drawing,k:0,toModel:null};if(!drawing)return blank;
 const pad=paperPad(overlays),w=Math.max(drawing.w,1e-9),h=Math.max(drawing.h,1e-9),trueK=f?f*1000/scale:0;
 let k=trueK,spot=k>0?Sheets.spot(S0,w*k+2*pad,h*k+2*pad):null,fit=!!(f&&spot),reason=fit?'ok':f?'overflow':'units';
 if(!fit){k=Math.min((S0.room.w-2*pad)/w,(S0.room.h-2*pad)/h);for(let i=0;i<40&&!spot;i++){spot=Sheets.spot(S0,w*k+2*pad,h*k+2*pad);if(!spot)k*=.90}if(!spot||!Number.isFinite(k)||k<=0)return blank;}
 const S=fit?S0:printSpace(Sheets.sheet({family:'iso',name:paper,portrait,margins,fields:{...fields,scale:es?'Vista sin escala':'Unscaled preview'},lang:esL}),partial,!!printRegion,!!calibratedFactor),T=q=>p(spot.x+(q.x-drawing.cx)*k,spot.y-(q.y-drawing.cy)*k),toModel=q=>p(drawing.cx+(q.x-spot.x)/k,drawing.cy-(q.y-spot.y)/k),layers=new Map((parsed?.layers||[]).map(l=>[l.id||l.name,l]));
 const ids=new Set(visible.map(e=>e.id)),windowOverlays=printRegion?overlays.filter(o=>overlayInWindow(o,printRegion)):overlays,model=visible.map(e=>entitySVG(e,T,k,{layers,mono,gray,selected,presentation})).join(''),anno=f?overlaysSVG(windowOverlays,T,f,geometry,es,ids,presentation):'',tmp=draft.length?`<polyline data-draft="true" points="${poly(draft,T)}" fill="none" stroke="#2b91ba" stroke-width=".4" stroke-dasharray="1.2 1.2"/>${draft.map(q=>{const v=T(q);return `<circle data-draft="true" cx="${F(v.x)}" cy="${F(v.y)}" r="1" fill="#fff" stroke="#2b91ba" stroke-width=".4"/>`}).join('')}`:'',clip=printRegion?(()=>{const a=T({x:printRegion.x0,y:printRegion.y1});return `<defs><clipPath id="viewer-print-window" clipPathUnits="userSpaceOnUse"><rect x="${F(a.x)}" y="${F(a.y)}" width="${F(printRegion.w*k)}" height="${F(printRegion.h*k)}"/></clipPath></defs>`})():'',art=`${clip}<g data-viewer-model="true"${printRegion?' clip-path="url(#viewer-print-window)"':''} font-family="Arial,Helvetica,sans-serif">${model}</g><g data-viewer-overlays="true" font-family="Arial,Helvetica,sans-serif">${anno}${tmp}</g>${notesSVG(notes,S)}${calibratedFactor?`<text data-reference-source="true" x="${F(S.room.x)}" y="${F(S.room.y-3-(partial?7:0)-(printRegion?7:0))}" font-family="Arial,Helvetica,sans-serif" font-size="2.8" fill="${presentation?.ink||'#295b80'}">${es?'ESCALA CALIBRADA POR REFERENCIA':'REFERENCE CALIBRATION'}${calibrationReference?` · ${Number(calibrationReference.metres.toPrecision(6))} m / ${Number(calibrationReference.distance.toPrecision(6))} CAD`:''}</text>`:''}${printRegion?`<text data-window-source="true" x="${F(S.room.x)}" y="${F(S.room.y-(partial?10:3))}" font-family="Arial,Helvetica,sans-serif" font-size="2.8" fill="${presentation?.ink||'#295b80'}">${es?'VENTANA DE IMPRESIÓN · VISTA PARCIAL':'PRINT WINDOW · PARTIAL VIEW'}</text>`:''}${partial?`<text data-partial-source="true" x="${F(S.room.x)}" y="${F(S.room.y-3)}" font-family="Arial,Helvetica,sans-serif" font-size="2.8" fill="#9c481c">${es?'GEOMETRÍA RECUPERADA · FUENTE INCOMPLETA':'RECOVERED GEOMETRY · SOURCE INCOMPLETE'}</text>`:''}`;
 return {...S,svg:applyPaper(Sheets.svg(S,art),presentation),fit,reason,visible,geometry,drawing,k,toModel,T,overlays:windowOverlays,printRegion,calibratedFactor};
}
export function suggestPaper(parsed,settings,Sheets){for(const paper of PAPERS)for(const portrait of [settings.portrait,!settings.portrait])if(makeSheet(parsed,{...settings,paper,portrait},Sheets).fit)return {paper,portrait};return null}
