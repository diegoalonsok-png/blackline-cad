(function(root){
'use strict';
const LIMIT=200000;
function numeric(s){if(s===undefined||s.trim()===''||!Number.isFinite(Number(s)))throw Error('Coordenada no válida');return Number(s);}
function parse(text,ext){
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/), points=[];
 function add(x,y,z){if(points.length>=LIMIT)throw Error('Límite de esta versión: 200.000 puntos; reduzca la nube externamente.');points.push([numeric(x),numeric(y),numeric(z)]);}
 if(ext==='ply'){
  if(lines[0].trim()!=='ply')throw Error('Cabecera PLY inválida');
  let count=-1,props=[],element='',ascii=false,start=-1,previous=false;
  for(let i=1;i<lines.length;i++){const a=lines[i].trim().split(/\s+/);if(a[0]==='format')ascii=a[1]==='ascii'&&a[2]==='1.0';if(a[0]==='element'){if(a[1]==='vertex'){if(previous||count!==-1)throw Error('Se requiere vertex como primer elemento PLY');count=Number(a[2]);}else previous=true;element=a[1];}if(a[0]==='property'&&element==='vertex'){if(a[1]==='list')throw Error('Propiedad vertex list no admitida');props.push(a[2]);}if(a[0]==='end_header'){start=i+1;break;}}
  if(!ascii||start<0||!Number.isInteger(count)||count<1||count>LIMIT)throw Error('PLY ASCII 1.0, entre 1 y 200.000 vértices requerido');
  const idx=['x','y','z'].map(k=>props.indexOf(k));if(idx.includes(-1))throw Error('Faltan propiedades x/y/z');
  for(let j=0;j<count;j++){const a=(lines[start+j]||'').trim().split(/\s+/);add(...idx.map(k=>a[k]));}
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
root.BlacklineRealityCore={parse,bounds,crop,distance,csv,dxf,LIMIT};
})(typeof globalThis!=='undefined'?globalThis:this);