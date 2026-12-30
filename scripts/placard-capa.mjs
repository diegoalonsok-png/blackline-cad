/* Los placares de las plantas de Plans pasan a su capa PLACARD (color y espesor de la norma, 0,13 mm)
 * y su bloque se redibuja: casco con fondo, hojas corredizas con tirador o batientes con su giro,
 * división central en los de más de 1,60 m y barral con perchas. El tamaño, el punto de inserción,
 * el nombre del bloque y la lectura de Axo no cambian. No borra ni agrega piezas.
 * Uso: node scripts/placard-capa.mjs [--write] [--only=T-1D-042a,…] [--dir=assets/arq-tipologias/v1] */
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';import {gunzipSync,gzipSync} from 'node:zlib';
const {norma}=await import('./capataz-dwg.mjs');
const RE=/^CAD2D3D_MOB_PLACARD/i;
const f3=v=>String(Math.round(v*1e4)/1e4);
/* Las líneas nuevas del bloque, en coordenadas del bloque: el frente en y=0, el fondo en y=D. */
export function strokes(W,D,bat){const L=[],r=(a,b,c,d)=>L.push([[a,b],[c,b],[c,d],[a,d],true]),l=(a,b,c,d)=>L.push([[a,b],[c,d]]);
 r(0,0,W,D);l(.018,D-.018,W-.018,D-.018);l(.018,.018,.018,D-.018);l(W-.018,.018,W-.018,D-.018);
 const n=W>=1.6?2:1,cw=W/n;
 if(n>1){r(W/2-.009,.14,W/2+.009,D-.018)}
 if(bat){const k=Math.max(1,Math.round(W/.45)),lw=W/k;for(let i=0;i<k;i++){const x=i*lw;r(x+.004,.0,x+lw-.004,.02);const tx=i%2?x+.05:x+lw-.05;l(tx,.02,tx,.06)}}
 else{for(let j=0;j<n;j++){const x0=j*cw,h=cw/2+.03;r(x0+.01,.03,x0+h,.055);r(x0+cw-h,.075,x0+cw-.01,.1);l(x0+h-.06,.055,x0+h-.06,.07);l(x0+cw-h+.06,.06,x0+cw-h+.06,.075)}}
 const ry=bat?.31:Math.max(.3,(.12+D)/2);
 for(let j=0;j<n;j++){const a=j*cw+.05,b=(j+1)*cw-.05;l(a,ry,b,ry);for(let x=a+.06;x<b-.03;x+=.075)l(x-.025,ry-.2,x+.025,ry+.2)}
 return L}
function ent(pts,h,own){const closed=pts.length&&pts[pts.length-1]===true,P=closed?pts.slice(0,-1):pts;
 return ['  0','LWPOLYLINE','  5',h,'330',own,'100','AcDbEntity','  8','0','100','AcDbPolyline',' 90',String(P.length),' 70',closed?'1':'0',...P.flatMap(([x,y])=>[' 10',f3(x),' 20',f3(y)])]}
export function placard(text){const nl=text.includes('\r\n')?'\r\n':'\n',L=text.split(nl),T=i=>L[i].trim();let moved=0,blocks=0;
 const hs=L.findIndex(x=>x.trim()==='$HANDSEED');let seed=hs>=0?parseInt(T(hs+2),16):0x10000;const next=()=>(seed++).toString(16).toUpperCase();
 /* 1 · las inserciones de placard van a la capa PLACARD (en la planta y dentro de otros bloques) */
 for(let i=0;i+1<L.length;i+=2){if(T(i)!=='0'||T(i+1)!=='INSERT')continue;let j=i+2,name=null,lay=null;for(;j<L.length&&T(j)!=='0';j+=2){if(T(j)==='2')name=T(j+1);if(T(j)==='8')lay=j+1}
  if(name&&RE.test(name)&&lay!=null&&T(lay)!=='PLACARD'){L[lay]='PLACARD';moved++}}
 /* 2 · el bloque se redibuja con el mismo rectángulo */
 for(let i=0;i+1<L.length;i+=2){if(T(i)!=='0'||T(i+1)!=='BLOCK')continue;let j=i+2,name=null;for(;T(j)!=='0';j+=2)if(T(j)==='2')name=T(j+1);
  if(!name||!RE.test(name))continue;let e=j;while(!(T(e)==='0'&&T(e+1)==='ENDBLK'))e+=2;
  const body=L.slice(j,e),xs=[],ys=[];let own=null;for(let k=0;k<body.length;k+=2){const c=body[k].trim(),v=body[k+1]?.trim();if(c==='330'&&!own)own=v;if(c==='10')xs.push(+v);if(c==='20')ys.push(+v)}
  if(!xs.length)continue;const ys0=ys.filter(y=>y>=0),W=Math.max(...xs)-Math.min(...xs),D=Math.max(...ys0);if(!(W>.3&&D>.3&&Math.abs(Math.min(...xs))<1e-6))continue;
  const bat=/BAT/i.test(name)||ys.some(y=>y<-.05),keep=[];
  if(bat){/* los giros de las hojas se quedan como estaban */for(let k=0;k<body.length;){let m=k+2;while(m<body.length&&body[m].trim()!=='0')m+=2;const seg=body.slice(k,m),yy=[];for(let q=0;q<seg.length;q+=2)if(seg[q].trim()==='20')yy.push(+seg[q+1]);if(yy.some(y=>y<-.05))keep.push(...seg);k=m}}
  const neu=strokes(W,D,bat).flatMap(p=>ent(p,next(),own||'0'));L.splice(j,e-j,...keep,...neu);i=j+keep.length+neu.length-2;blocks++}
 /* 3 · la capa PLACARD en la tabla de capas, copiada de la de equipamiento */
 const t=L.findIndex((x,k)=>x.trim()==='LAYER'&&L[k-1]?.trim()==='2'&&L[k-2]?.trim()==='TABLE'),end=L.findIndex((x,k)=>k>t&&x.trim()==='ENDTAB'),recs=[];
 if(t>0)for(let k=t+1;k<end;k++){if(L[k].trim()!=='0'||L[k+1]?.trim()!=='LAYER')continue;let m=k+2,nm=null;while(m<end&&L[m].trim()!=='0'){if(L[m].trim()==='2')nm=L[m+1].trim();m+=2}recs.push([k,m,nm]);k=m-1}
 if(moved&&t>0&&!recs.some(r=>r[2]==='PLACARD')){const src=recs.find(r=>/EQUIPAM|MOBIL|MUEBLE/i.test(r[2]||''))||recs.find(r=>r[2]&&r[2]!=='0')||recs[0];
  if(src){const rec=L.slice(src[0],src[1]);for(let q=0;q<rec.length;q+=2){const c=rec[q].trim();if(c==='5')rec[q+1]=next();if(c==='2')rec[q+1]='PLACARD';if(c==='62')rec[q+1]='92'}
   L.splice(end-1,0,...rec);for(let q=t+1;q<recs[0][0];q+=1)if(L[q].trim()==='70'){L[q+1]=String(+L[q+1].trim()+1);break}}}
 if(hs>=0)L[hs+2]=seed.toString(16).toUpperCase();
 const out=norma(L.join(nl));return {text:out.text,moved,blocks}}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1],write=process.argv.includes('--write');
 const DIR=new URL('../'+(arg('dir')||'assets/arq-tipologias/v1')+'/',import.meta.url),only=arg('only')?.split(',');
 const wasm=await import('../dwg-wasm/pkg/blackline_dwg.js');await wasm.default({module_or_path:readFileSync(new URL('../dwg-wasm/pkg/blackline_dwg_bg.wasm',import.meta.url))});
 let files=0,moved=0,blocks=0,changed=0;const errors=[];
 for(const f of readdirSync(DIR).filter(f=>/\.dxf(\.gz)?$/.test(f)).sort()){const code=f.replace(/\.dxf(\.gz)?$/,'');if(only&&!only.includes(code))continue;files++;
  try{const gz=f.endsWith('.gz'),raw=readFileSync(new URL(f,DIR)),t=(gz?gunzipSync(raw):raw).toString('utf8'),r=placard(t);moved+=r.moved;blocks+=r.blocks;if(r.text===t)continue;changed++;
   const dwg=wasm.dxf_to_dwg(new TextEncoder().encode(r.text));if(!dwg?.length||!wasm.dwg_to_dxf(dwg)?.length)throw Error('DWG');
   if(write){writeFileSync(new URL(f,DIR),gz?gzipSync(Buffer.from(r.text),{level:9}):r.text);writeFileSync(new URL(code+'.dwg',DIR),dwg)}}catch(e){errors.push(code+': '+e.message)}}
 console.log(JSON.stringify({files,changed,moved,blocks,errors},null,1))}
