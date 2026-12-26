// Suma al índice visual de Search los ambientes propios que todavía no están, sin instalar nada:
// rasteriza en gris sus SVG (trazos, rellenos y círculos; sin textos) como lo haría build-visual-index.cjs.
// Uso: node scripts/ambientes-visual.cjs [prefijo para rehacer]
"use strict";
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
process.chdir(path.resolve(__dirname,".."));
const {describe,size}=require("../search/visual-match.js");
function grey(c){if(!c||c==='none')return null;c=c.replace('#','');if(c.length===3)c=c.split('').map(x=>x+x).join('');const n=parseInt(c,16);return .299*(n>>16&255)+.587*(n>>8&255)+.114*(n&255)}
function raster(svg,size){
 const vb=svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number),W=vb[2],H=vb[3],k=size/Math.max(W,H),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k)),S=4,WW=w*S,HH=h*S,K=k*S;
 const px=new Float32Array(WW*HH).fill(255);
 const g=svg.match(/<g ([^>]*)>/),gs=(a,d)=>(g&&g[1].match(new RegExp(a+'="([^"]+)"'))||[])[1]||d;
 const baseStroke=gs('stroke','#000');
 const fillPoly=(loops,v)=>{const ys=loops.flat().map(p=>p[1]);const y0=Math.max(0,Math.floor(Math.min(...ys))),y1=Math.min(HH-1,Math.ceil(Math.max(...ys)));for(let y=y0;y<=y1;y++){const yc=y+.5,xs=[];for(const L of loops)for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length];if((a[1]<=yc)!==(b[1]<=yc))xs.push(a[0]+(yc-a[1])*(b[0]-a[0])/(b[1]-a[1]))}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){const xa=Math.max(0,Math.round(xs[i])),xb=Math.min(WW,Math.round(xs[i+1]));for(let x=xa;x<xb;x++)px[y*WW+x]=v}}};
 const seg=(a,b,t,v)=>{const r=Math.max(.5,t/2),x0=Math.max(0,Math.floor(Math.min(a[0],b[0])-r)),x1=Math.min(WW-1,Math.ceil(Math.max(a[0],b[0])+r)),y0=Math.max(0,Math.floor(Math.min(a[1],b[1])-r)),y1=Math.min(HH-1,Math.ceil(Math.max(a[1],b[1])+r)),dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy||1e-9;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const qx=x+.5-a[0],qy=y+.5-a[1];let u=(qx*dx+qy*dy)/L2;u=Math.max(0,Math.min(1,u));const ex=qx-u*dx,ey=qy-u*dy;if(ex*ex+ey*ey<=r*r)px[y*WW+x]=v}};
 for(const m of svg.matchAll(/<(path|circle|rect)\b([^>]*?)\/>/g)){const [,tag,at]=m,A=n=>(at.match(new RegExp('\\s'+n+'="([^"]+)"'))||[])[1];
  if(tag==='rect')continue;
  const sw=+(A('stroke-width')||gs('stroke-width','1')),st=A('stroke')??baseStroke,fl=A('fill')??gs('fill','none');
  if(tag==='circle'){const cx=+A('cx')*K,cy=+A('cy')*K,r=+A('r')*K,P=[];for(let i=0;i<32;i++){const t=i/32*2*Math.PI;P.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}const fv=grey(fl);if(fv!=null)fillPoly([P],fv);const sv=grey(st);if(sv!=null)for(let i=0;i<32;i++)seg(P[i],P[(i+1)%32],sw*K,sv);continue}
  const d=A('d');const loops=[];let cur=null,closed=[];for(const t of d.matchAll(/([MLZ])([^MLZ]*)/g)){const n=t[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);if(t[1]==='M'){cur=[[n[0]*K,n[1]*K]];loops.push(cur);closed.push(false)}else if(t[1]==='L'){for(let i=0;i<n.length;i+=2)cur.push([n[i]*K,n[i+1]*K])}else closed[closed.length-1]=true}
  const fv=grey(fl);if(fv!=null)fillPoly(loops.filter((_,i)=>closed[i]),fv);const sv=grey(st);if(sv!=null)loops.forEach((L,i)=>{for(let j=0;j+1<L.length;j++)seg(L[j],L[j+1],sw*K,sv);if(closed[i]&&L.length>2)seg(L[L.length-1],L[0],sw*K,sv)})}
 const out=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let j=0;j<S;j++)for(let i=0;i<S;i++)s+=px[(y*S+j)*WW+x*S+i];out[y*w+x]=Math.round(s/(S*S))}
 return {data:out,w,h}};
const ctx={window:{}};vm.runInNewContext(fs.readFileSync("search/cad-data.js","utf8"),ctx);vm.runInNewContext(fs.readFileSync("search/visual-data.js","utf8"),ctx);
/* Con un prefijo (node scripts/ambientes-visual.cjs amb-bano-vista), también se rehacen los que ya están y empiezan así. */
const re=process.argv[2]||null;let src=fs.readFileSync("search/visual-data.js","utf8");
const have=ctx.window.BlacklineVisualData.plans;if(re)for(const k of Object.keys(have))if(k.startsWith(re)){src=src.replace(new RegExp('  "'+k+'": "[^"]+",?\n'),m=>m.endsWith(',\n')?'':'');delete have[k]}
const add=ctx.window.BlacklineCadData.plans.filter(x=>x.id.startsWith("amb-")&&x.image&&!have[x.id]);
for(const x of add){const {data,w,h}=raster(fs.readFileSync(x.image.slice(1),"utf8"),size),hash=describe(data,w,h);if(!hash)throw Error(x.id);
 /* va después del último ambiente de su clase ya indexado, o al final de plans */
 const kin=Object.keys(have).filter(k=>k.split("-").slice(0,2).join("-")===x.id.split("-").slice(0,2).join("-")),after=kin.at(-1);
 const line='  "'+x.id+'": "'+hash+'",\n';
 if(after){const i=src.indexOf('  "'+after+'": ');const j=src.indexOf("\n",i)+1;const prev=src.slice(i,j);src=src.slice(0,i)+(prev.endsWith(",\n")?prev:prev.replace(/\n$/,",\n"))+(prev.endsWith(",\n")?line:line.replace(/,\n$/,"\n"))+src.slice(j)}
 else throw Error("sin lugar para "+x.id);
 have[x.id]=hash;console.log(x.id,hash)}
fs.writeFileSync("search/visual-data.js",src);console.log(add.length,"sumados al índice visual");
