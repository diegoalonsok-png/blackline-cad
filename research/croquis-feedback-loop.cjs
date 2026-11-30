/* Offline experimental parameter search. No model changes, no network or production promotion.
 * Synthetic G-buffers: proxy metrics only, not a measure of artistic quality. */
'use strict';
const studio=require('../cad3d-croquis-studio.js');
function scene(w,h,variant){
 const n=w*h,g={w,h,id:new Uint16Array(n),depth:new Float32Array(n),normal:new Int8Array(n*3),light:new Uint8Array(n),lightFree:new Uint8Array(n),materials:[null,{rgb:[210,205,190]},{rgb:[188,176,161]},{rgb:[125,155,175],glass:true},{rgb:[145,115,80]}],segments:[]};
 const masks={lit:[],shadow:[],glass:[],door:[],paper:[],edge:[],edgeNeighbor:[]};
 const left=Math.round(w*.12),right=Math.round(w*.88),top=Math.round(h*.18),bottom=Math.round(h*.82),split=Math.round(w*(variant?.57:.52));
 const winX=Math.round(w*(variant?.25:.22)),winY=Math.round(h*.34),winW=Math.round(w*.14),winH=Math.round(h*.23);
 const doorX=Math.round(w*.64),doorY=Math.round(h*.42),doorW=Math.round(w*.11);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,inside=x>=left&&x<right&&y>=top&&y<bottom;
  if(!inside){if(y<top-3&&x>left+3&&x<right-3)masks.paper.push(i);continue;}
  const glass=x>=winX&&x<winX+winW&&y>=winY&&y<winY+winH,door=x>=doorX&&x<doorX+doorW&&y>=doorY;
  g.id[i]=glass?3:door?4:x<split?1:2;g.depth[i]=glass||door?10.35:10;
  g.normal[i*3+2]=127;g.light[i]=x<split?220:100;g.lightFree[i]=220;
  if(x===left&&y>top+3&&y<bottom-3){masks.edge.push(i);masks.edgeNeighbor.push(i+3);}
  if(glass&&x>winX+2&&x<winX+winW-2&&y>winY+2&&y<winY+winH-2)masks.glass.push(i);
  if(door&&x>doorX+2&&x<doorX+doorW-2&&y>doorY+2&&y<bottom-3)masks.door.push(i);
  if(!glass&&!door&&y>top+3&&y<bottom-3&&x>left+3&&x<right-3&&Math.abs(x-split)>3)masks[x<split?'lit':'shadow'].push(i);
 }
 return {g,masks};
}
function assess(scene,options){
 const px=studio.paint(scene.g,options),m=scene.masks;
 const values=ids=>ids.map(i=>(px[i*4]*.2126+px[i*4+1]*.7152+px[i*4+2]*.0722)/255);
 const mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(a.length,1);
 const lit=mean(values(m.lit)),shadow=mean(values(m.shadow)),glass=mean(values(m.glass)),door=mean(values(m.door)),paper=values(m.paper),p=mean(paper);
 const noise=Math.sqrt(mean(paper.map(v=>(v-p)**2)));
 const outline=mean(values(m.edgeNeighbor))-mean(values(m.edge));
 const range=lit-shadow,windowSeparation=Math.abs(lit-glass),doorSeparation=Math.abs(shadow-door);
 // Target bands avoid rewarding unlimited contrast or black outlines.
 const band=(v,target,tolerance)=>Math.max(0,1-Math.abs(v-target)/tolerance);
 const score=.30*band(range,.25,.25)+.25*band(outline,.18,.20)+.20*band(windowSeparation,.20,.25)+.10*band(doorSeparation,.12,.25)+.15*band(noise,.012,.04);
 return {score,range,outline,windowSeparation,doorSeparation,paperNoise:noise};
}
function search(style='estudio',rounds=2){
 const d=studio.DEFAULTS[style];if(!d)throw Error('unknown style');
 const train=scene(112,80,0),hold=scene(148,100,1);
 let best={style,color:d.color,density:d.density,shadow:d.shadow,grain:d.grain,lineWeight:1},history=[];
 const baseline={train:assess(train,best),holdout:assess(hold,best)};
 let top=baseline;
 for(let step=0;step<Math.min(3,Math.max(0,rounds|0));step++){
  let winner=null;const delta=step===0?12:6;
  for(const key of ['color','density','shadow','grain','lineWeight'])for(const sign of [-1,1]){
   const c={...best,[key]:Math.max(key==='lineWeight'?.4:0,Math.min(key==='lineWeight'?2.6:100,best[key]+sign*(key==='lineWeight'?delta/40:delta)))};
   const a=assess(train,c),b=assess(hold,c);
   // Strict improvement on both independent fixtures, with no promotion.
   if(a.score>top.train.score+1e-5&&b.score>top.holdout.score+1e-5&&(!winner||a.score+b.score>winner.train.score+winner.holdout.score))winner={candidate:c,train:a,holdout:b,key};
  }
  if(!winner)break;best=winner.candidate;top=winner;history.push(winner);
 }
 return {style,baseline,candidate:best,result:{train:top.train,holdout:top.holdout},history,warning:'Synthetic raster proxies; not aesthetic validation, not full render or neural training. No automatic deployment.'};
}
module.exports={scene,assess,search};
if(require.main===module)console.log(JSON.stringify(search(process.argv[2]||'estudio'),null,2));
