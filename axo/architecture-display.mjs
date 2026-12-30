// Drawing presentation only. Native model coordinates and PDF millimetres remain unchanged.
export function drawingDefaults(region,lang='en',fallback='m'){
 return region==='US'?{mode:'ftin',lang:'en'}:region==='AR'?{mode:'m',lang:'es'}:region==='EU'?{mode:'m',lang}:{mode:fallback,lang};
}
const valid=n=>Number.isFinite(n);
const fraction=(n,d=8)=>{while(n&&n%2===0&&d>1){n/=2;d/=2}return n?n+'/'+d:''};
export function architecturalLength(m,mode='ftin',es=false){
 if(!valid(m))return '–';
 const sign=m<-1e-9?'-':'',a=Math.abs(m);
 if(mode==='ft')return sign+(a/.3048).toFixed(2).replace('.',es?',':'.')+' ft';
 if(mode==='m')return sign+a.toFixed(2).replace('.',es?',':'.');
 let eighths=Math.round(a/.0254*8),f='';
 if(mode==='ftin'&&eighths>=96){f=Math.floor(eighths/96)+"'-";eighths%=96}
 const i=Math.floor(eighths/8),r=fraction(eighths%8);
 return sign+f+i+(r?' '+r:'')+'"';
}
export function drawingQuantities(mode='m',es=false,decimal=(v,d=2)=>v.toFixed(d).replace('.',es?',':'.')){
 const imperial=mode!=='m',len=(v,d=2)=>!valid(v)?'–':imperial?architecturalLength(v,mode,es):decimal(v,d),
  area=v=>!valid(v)?'–':decimal(imperial?v/.09290304:v,2),
  volume=v=>!valid(v)?'–':decimal(imperial?v/.028316846592:v,2),
  linear=v=>!valid(v)?'–':decimal(imperial?v/.3048:v,2),
  aUnit=imperial?'ft²':'m²',vUnit=imperial?'ft³':'m³',lUnit=imperial?'ft':'m',
  lengthLabel=imperial?(mode==='in'?'in':mode==='ft'?'ft':'ft/in'):'m',
  withUnit=(s,u)=>s==='–'?s:s+' '+u;
 return {imperial,mode,es,len,area,volume,linear,aUnit,vUnit,lUnit,lengthLabel,decimal,
  lengthText:v=>imperial?len(v):withUnit(len(v),lUnit),areaText:v=>withUnit(area(v),aUnit),
  volumeText:v=>withUnit(volume(v),vUnit),linearText:v=>withUnit(linear(v),lUnit)};
}
