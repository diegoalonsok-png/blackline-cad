(function(root){
'use strict';
function parse(buffer,limit=500000){
 const d=new DataView(buffer),n=d.byteLength;
 if(n<227||d.getUint32(0,false)!==0x4c415346)throw Error('Cabecera LAS inválida');
 const major=d.getUint8(24),minor=d.getUint8(25),header=d.getUint16(94,true),offset=d.getUint32(96,true),format=d.getUint8(104),stride=d.getUint16(105,true);
 if(major!==1||minor>4)throw Error('Versión LAS no admitida (1.0–1.4)');
 if(format&192)throw Error('LAZ comprimido: descomprima a LAS antes de importar');
 const minLengths=[20,28,26,34,57,63,30,36,38,59,67],maxFormats=[0,1,3,5,10];
 if(format>maxFormats[minor]||stride<minLengths[format])throw Error('Formato de registro LAS inválido');
 const minHeader=minor===4?375:minor===3?235:227;
 if(header<minHeader||offset<header||offset>n)throw Error('Cabecera LAS truncada');
 let count=d.getUint32(107,true);
 if(minor===4){const ext=d.getBigUint64(247,true);if(ext>BigInt(limit))throw Error('LAS supera el límite de puntos');if(ext>0n)count=Number(ext);}
 if(!count||count>limit||count>Math.floor((n-offset)/stride))throw Error('Cantidad de puntos LAS inválida, truncada o superior al límite');
 const scales=[131,139,147].map(i=>d.getFloat64(i,true)),offsets=[155,163,171].map(i=>d.getFloat64(i,true));
 if(scales.some(v=>!Number.isFinite(v)||v<=0)||offsets.some(v=>!Number.isFinite(v)))throw Error('Escala u origen LAS inválidos');
 const points=new Array(count),classes={};
 for(let i=0;i<count;i++){const p=offset+i*stride,q=scales.map((s,k)=>d.getInt32(p+k*4,true)*s+offsets[k]);if(!q.every(Number.isFinite))throw Error('Coordenada LAS no finita');points[i]=q;const cls=format<=5?d.getUint8(p+15)&31:d.getUint8(p+16);classes[cls]=(classes[cls]||0)+1;}
 return {points,metadata:{format:'LAS',version:major+'.'+minor,pointFormat:format,recordLength:stride,scales,offsets,sourceClassCounts:classes,crs:null,units:null,sourcePointCount:count}};
}
root.BlacklineRealityLAS={parse};
})(globalThis);