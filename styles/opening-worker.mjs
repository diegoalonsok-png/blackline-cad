/* Worker for Styles opening only. The same parser and recognition engine
 * run unchanged, and the complete data is returned before any export. */
import '../cad-dxf-parser.js?v=20261224-3';
import {read} from './engine.mjs?v=19';
const entries=[],MAX=2;
self.onmessage=({data:d})=>{
 const post=(type,extra={})=>self.postMessage({id:d.id,type,...extra});
 try{
  const at=entries.findIndex(e=>e.text===d.text&&e.whole===d.whole);
  if(at>=0){const e=entries.splice(at,1)[0];entries.unshift(e);post('result',{parsed:e.parsed,scene:e.scene,stats:{worker:true,hit:true,parseMs:0,readMs:0}});return}
  post('phase',{phase:'parse'});const start=performance.now(),parsed=globalThis.CAD2DDxfParser.parse(d.text,{explodeInserts:true,tagBlocks:true}),p=performance.now();
  post('phase',{phase:'recognize'});const scene=read(parsed,null,{fullDrawing:d.whole,rawDXF:d.text}),end=performance.now();
  // Keep at most two small recent plan recognitions; no persistent storage.
  // Limit retained source and complexity; large drawings work uncached.
  if(d.text.length<=600000&&parsed.entities.length<=12000&&scene.lines.length+scene.items.length<=12000){entries.unshift({text:d.text,whole:d.whole,parsed,scene});entries.splice(MAX)}
  try{post('result',{parsed,scene,stats:{worker:true,hit:false,parseMs:p-start,readMs:end-p}})}
  catch{entries.length=0;post('unavailable')}
 }catch(e){post('error',{message:String(e?.message||e)})}
};
