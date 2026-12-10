(function(root){
'use strict';
const LIMIT=500000;
// Keep geometry arrays strictly XYZ; optional color metadata must never enter distance/CRS calculations.
function color(q){return q.rgb||null;}
function withColor(q,rgb){if(rgb&&rgb.length===3&&rgb.every(v=>Number.isInteger(v)&&v>=0&&v<=255))Object.defineProperty(q,'rgb',{value:rgb.slice(),enumerable:false});return q;}
function rgb8(values){if(values.some(v=>v===undefined||String(v).trim()===''))return null;const rgb=values.map(Number);return rgb.every(v=>Number.isInteger(v)&&v>=0&&v<=255)?rgb:null;}
function numeric(s){if(s===undefined||s.trim()===''||!Number.isFinite(Number(s)))throw Error('Coordenada no válida');return Number(s);}
function parse(text,ext){
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/), points=[];
 function add(x,y,z,rgb){if(points.length>=LIMIT)throw Error('Límite de esta versión: 500.000 puntos; reduzca la nube externamente.');points.push(withColor([numeric(x),numeric(y),numeric(z)],rgb));}
 if(ext==='ply'){
  if(lines[0].trim()!=='ply')throw Error('Cabecera PLY inválida');
  let count=-1,props=[],element='',ascii=false,start=-1,previous=false;
  for(let i=1;i<lines.length;i++){const a=lines[i].trim().split(/\s+/);if(a[0]==='format')ascii=a[1]==='ascii'&&a[2]==='1.0';if(a[0]==='element'){if(a[1]==='vertex'){if(previous||count!==-1)throw Error('Se requiere vertex como primer elemento PLY');count=Number(a[2]);}else previous=true;element=a[1];}if(a[0]==='property'&&element==='vertex'){if(a[1]==='list')throw Error('Propiedad vertex list no admitida');props.push(a[2]);}if(a[0]==='end_header'){start=i+1;break;}}
  if(!ascii||start<0||!Number.isInteger(count)||count<1||count>LIMIT)throw Error('PLY ASCII 1.0, entre 1 y 500.000 vértices requerido');
  const idx=['x','y','z'].map(k=>props.indexOf(k));if(idx.includes(-1))throw Error('Faltan propiedades x/y/z');
  const rgbIdx=['red','green','blue'].map(k=>props.indexOf(k));
  for(let j=0;j<count;j++){const a=(lines[start+j]||'').trim().split(/\s+/);add(...idx.map(k=>a[k]),rgbIdx.includes(-1)?null:rgb8(rgbIdx.map(k=>a[k])));}
 }else if(['xyz','csv','txt'].includes(ext)){
  let first=true;
  for(const line of lines){const t=line.trim();if(!t||t.startsWith('#'))continue;const a=t.includes(',')?t.split(',').map(s=>s.trim()):t.includes(';')?t.split(';').map(s=>s.trim()):t.split(/\s+/);if(first&&a.slice(0,3).join(',').toLowerCase()==='x,y,z'){first=false;continue;}first=false;if(a.length<3)throw Error('Se requieren tres coordenadas por fila');add(...a.slice(0,3));}
 }else throw Error('Formato no admitido');
 if(!points.length)throw Error('Nube vacía');return points;
}
function bounds(p){if(!p.length)return null;const lo=p[0].slice(),hi=p[0].slice();for(const q of p)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k]);}return {lo,hi};}
function crop(p,min,max){if(!Number.isFinite(min)||!Number.isFinite(max)||min>max)throw Error('Rango Z no válido');return p.filter(q=>q[2]>=min&&q[2]<=max);}
function distance(a,b){return Math.hypot(...a.map((v,i)=>v-b[i]));}
function csv(p){return 'x,y,z\n'+p.map(q=>q.join(',')).join('\n')+'\n';}
function dxf(p,units){const code={mm:4,cm:5,m:6,ft:2,in:1}[units];if(!code)throw Error('Defina las unidades antes de exportar');const out=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70',String(code),'0','ENDSEC','0','SECTION','2','TABLES','0','TABLE','2','LAYER','70','1','0','LAYER','2','REALITY_POINTS','70','0','62','7','6','CONTINUOUS','0','ENDTAB','0','ENDSEC','0','SECTION','2','ENTITIES'];for(const q of p)out.push('0','POINT','8','REALITY_POINTS','10',String(q[0]),'20',String(q[1]),'30',String(q[2]));return out.concat('0','ENDSEC','0','EOF','').join('\n');}

function voxel(p,size,minCount=1){if(!Number.isFinite(size)||size<=0||!Number.isInteger(minCount)||minCount<1)throw Error('Paso de voxel o densidad inválidos');if(!p.length)return [];const origin=bounds(p).lo, cells=new Map();for(const q of p){const ijk=q.map((v,i)=>Math.floor((v-origin[i])/size));if(ijk.some(v=>!Number.isSafeInteger(v)))throw Error('Paso demasiado pequeño para la extensión de la nube');const key=ijk.join(',');let a=cells.get(key);if(!a){a={n:0,mean:[0,0,0],rgbN:0,rgb:[0,0,0]};cells.set(key,a);}a.n++;for(let i=0;i<3;i++)a.mean[i]+=(q[i]-a.mean[i])/a.n;const c=color(q);if(c){a.rgbN++;for(let i=0;i<3;i++)a.rgb[i]+=(c[i]-a.rgb[i])/a.rgbN;}}return Array.from(cells.values()).filter(a=>a.n>=minCount).map(a=>withColor(a.mean,a.rgbN?a.rgb.map(Math.round):null));}
function ply(p){const colored=p.length>0&&p.every(q=>color(q));return ['ply','format ascii 1.0','element vertex '+p.length,'property double x','property double y','property double z',...(colored?['property uchar red','property uchar green','property uchar blue']:[]),'end_header',...p.map(q=>colored?q.concat(color(q)).join(' '):q.join(' ')),''].join('\n');}
function quality(p,originalCount,units){const b=bounds(p);return {schema:'blackline-reality-quality-v1',points:p.length,originalCount,retainedFraction:originalCount?p.length/originalCount:null,units:units||null,bounds:b,extent:b?b.hi.map((v,i)=>v-b.lo[i]):null,metricAccuracyVerified:false,crs:null,note:'Descriptive geometry only; independent checkpoints required for accuracy.'};}

function scale(p,observed,known,origin=[0,0,0]){if(!Number.isFinite(observed)||!Number.isFinite(known)||observed<=0||known<=0||origin.length!==3||!origin.every(Number.isFinite))throw Error('Distancias de calibración inválidas');const factor=known/observed;if(!Number.isFinite(factor)||factor<=0)throw Error('Factor inválido');return p.map(q=>withColor(q.map((v,i)=>{const n=origin[i]+(v-origin[i])*factor;if(!Number.isFinite(n))throw Error('Desbordamiento de coordenadas');return n;}),color(q)));}
function terrain(p,step,mode='mean'){if(!p.length||!Number.isFinite(step)||step<=0||!['mean','min','max'].includes(mode))throw Error('Parámetros de superficie inválidos');const b=bounds(p),origin=b.lo.slice(0,2),nx=Math.floor((b.hi[0]-origin[0])/step)+1,ny=Math.floor((b.hi[1]-origin[1])/step)+1;if(!Number.isSafeInteger(nx*ny)||nx*ny>1000000)throw Error('Grilla superior a un millón de celdas');const cells=new Map();for(const q of p){const i=Math.floor((q[0]-origin[0])/step),j=Math.floor((q[1]-origin[1])/step),key=j*nx+i;let a=cells.get(key);if(!a){a={i,j,n:0,mean:0,min:q[2],max:q[2]};cells.set(key,a);}a.n++;a.mean+=(q[2]-a.mean)/a.n;a.min=Math.min(a.min,q[2]);a.max=Math.max(a.max,q[2]);}return {origin,nx,ny,step,mode,cells:[...cells.values()].sort((a,b)=>a.j-b.j||a.i-b.i).map(a=>({i:a.i,j:a.j,n:a.n,z:a[mode]}))};}
function terrainCsv(g){return 'x_center,y_center,z,count\n'+g.cells.map(c=>[g.origin[0]+(c.i+.5)*g.step,g.origin[1]+(c.j+.5)*g.step,c.z,c.n].join(',')).join('\n')+'\n';}
function volume(g,base){if(!Number.isFinite(base))throw Error('Cota base inválida');let above=0,below=0;const area=g.step*g.step;for(const c of g.cells){const v=(c.z-base)*area;if(v>=0)above+=v;else below-=v;}return {above,below,net:above-below,coveredArea:g.cells.length*area,occupiedCells:g.cells.length,totalCells:g.nx*g.ny,referenceZ:base,estimated:true};}

function parsePlyBuffer(buffer){
 const bytes=new Uint8Array(buffer),max=Math.min(bytes.length,65536);let start=-1;
 const marker=[101,110,100,95,104,101,97,100,101,114];
 for(let i=0;i+marker.length<max;i++){if(i!==0&&bytes[i-1]!==10)continue;if(marker.every((v,j)=>bytes[i+j]===v)){let j=i+marker.length;if(bytes[j]===13)j++;if(bytes[j]===10){start=j+1;break;}}}
 if(start<0)throw Error('Cabecera PLY inválida o superior a 64 KiB');
 const header=new TextDecoder().decode(bytes.subarray(0,start)),lines=header.trim().split(/\r?\n/);
 if(lines[0].trim()!=='ply')throw Error('Cabecera PLY inválida');
 const fmt=lines.find(s=>s.startsWith('format '))?.trim().split(/\s+/);
 if(fmt?.[1]==='ascii'&&fmt[2]==='1.0')return parse(new TextDecoder().decode(bytes),'ply');
 if(!fmt||fmt[2]!=='1.0'||!['binary_little_endian','binary_big_endian'].includes(fmt[1]))throw Error('Formato PLY no admitido');
 const little=fmt[1]==='binary_little_endian',types={char:[1,'getInt8'],int8:[1,'getInt8'],uchar:[1,'getUint8'],uint8:[1,'getUint8'],short:[2,'getInt16'],int16:[2,'getInt16'],ushort:[2,'getUint16'],uint16:[2,'getUint16'],int:[4,'getInt32'],int32:[4,'getInt32'],uint:[4,'getUint32'],uint32:[4,'getUint32'],float:[4,'getFloat32'],float32:[4,'getFloat32'],double:[8,'getFloat64'],float64:[8,'getFloat64']};
 let count=-1,element='',seen=false,stride=0,props=new Map();
 for(const line of lines){const a=line.trim().split(/\s+/);if(a[0]==='element'){if(a[1]==='vertex'){if(seen)throw Error('vertex debe ser el primer elemento PLY');count=Number(a[2]);}seen=true;element=a[1];}if(a[0]==='property'&&element==='vertex'){if(!Object.hasOwn(types,a[1])||!a[2]||props.has(a[2]))throw Error('Propiedad de vértice no admitida');const [size,get]=types[a[1]];props.set(a[2],{offset:stride,get});stride+=size;}}
 if(!Number.isInteger(count)||count<1||count>LIMIT||!['x','y','z'].every(k=>props.has(k))||start+count*stride>bytes.length)throw Error('Vértices PLY ausentes, excedidos o truncados');
 const xyz=['x','y','z'].map(k=>props.get(k)),rgb=['red','green','blue'].map(k=>props.get(k)),view=new DataView(buffer),points=new Array(count);
 for(let i=0;i<count;i++){const q=xyz.map(a=>view[a.get](start+i*stride+a.offset,little));if(!q.every(Number.isFinite))throw Error('Coordenada PLY no finita');points[i]=withColor(q,rgb.every(Boolean)?rgb8(rgb.map(a=>view[a.get](start+i*stride+a.offset,little))):null);}
 return points;
}
root.BlacklineRealityCore={color,withColor,parsePlyBuffer,scale,terrain,terrainCsv,volume,parse,bounds,crop,distance,csv,dxf,voxel,ply,quality,LIMIT};
})(typeof globalThis!=='undefined'?globalThis:this);