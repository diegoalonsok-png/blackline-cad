/* Blackline · unidades de las cotas (24 dic 2026): metros, pies y pulgadas, pies o pulgadas. La misma elección vale para el CAD, el 3D BIM y Axo. */
(function(g){'use strict';
const KEY='blackline-dim-units',MODES=['m','ftin','ft','in'];let now=null;
const get=()=>{if(now)return now;try{const v=g.localStorage?.getItem(KEY);if(MODES.includes(v))now=v}catch(e){}return now||(now='m')};
const set=v=>{if(!MODES.includes(v))return get();now=v;try{g.localStorage?.setItem(KEY,v)}catch(e){}return v};
const cut=(n,d)=>{while(n&&n%2===0&&d>1){n/=2;d/=2}return n?n+'/'+d:''};
/** Metros a texto. Pies y pulgadas y pulgadas: al octavo; pies: con dos decimales. */
const STYLE={m:'m',ftin:'ft-in',ft:'ft',in:'in-frac'},NAMES=es=>es?{m:'Metros',ftin:'Pies y pulgadas',ft:'Pies',in:'Pulgadas'}:{m:'Meters',ftin:'Feet and inches',ft:'Feet',in:'Inches'};
function len(m,mode=get(),es=false){const s=m<-1e-9?'-':'',a=Math.abs(m);
 if(mode==='ft')return s+(a/.3048).toFixed(2).replace('.',es?',':'.')+' ft';
 if(mode==='m')return s+a.toFixed(2).replace('.',es?',':'.');
 let e=Math.round(a/.0254*8),f='';if(mode==='ftin'){f=Math.floor(e/96)+"'-";e%=96}const i=Math.floor(e/8),r=cut(e%8,8);return s+f+i+(r?' '+r:'')+'"'}
const area=(m2,mode=get(),es=false)=>mode==='m'?m2.toFixed(2).replace('.',es?',':'.')+' m²':(m2/.09290304).toFixed(m2<20?1:0).replace('.',es?',':'.')+(es?' pie²':' sq ft');
/* Escalas de Estados Unidos: pulgadas de papel por pie. */
const SCALES=[[12,'1"'],[16,'3/4"'],[24,'1/2"'],[32,'3/8"'],[48,'1/4"'],[64,'3/16"'],[96,'1/8"'],[128,'3/32"'],[192,'1/16"'],[384,'1/32"']];
const scale=k=>{const q=SCALES.find(q=>q[0]===+k);return q?q[1]+" = 1'-0\"":'1:'+k};
g.BlacklineUnits=Object.freeze({MODES,STYLE,NAMES,get,set,len,area,scale,SCALES,get us(){return get()!=='m'}});
if(typeof module!=='undefined'&&module.exports)module.exports=g.BlacklineUnits;
})(typeof window==='undefined'?globalThis:window);
