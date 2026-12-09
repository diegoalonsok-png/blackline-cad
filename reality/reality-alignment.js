(function(root){
'use strict';
function validate(report){
 if(!report||report.engine!=='COLMAP'||!['alignment','dense'].includes(report.mode))throw Error('Informe COLMAP REALITY no compatible.');
 if(!['running','completed','failed','failed_or_incomplete'].includes(report.status))throw Error('Estado de informe inválido.');
 const total=report.input_image_count;
 if(!Number.isSafeInteger(total)||total<2)throw Error('Cantidad de fotografías inválida.');
 const records=report.alignment_models??[];
 if(!Array.isArray(records)||records.length>10000)throw Error('Componentes inválidos.');
 const ids=new Set();
 const models=records.map(m=>{
  if(!m||typeof m.model!=='string'||!m.model||m.model.length>128||ids.has(m.model))throw Error('Identificador de componente inválido.');
  ids.add(m.model);
  const registered=m.registered_images??null, points=m.points??null, error=m.mean_reprojection_error_px??null;
  if(registered!==null&&(!Number.isSafeInteger(registered)||registered<0||registered>total))throw Error('Número de cámaras inválido.');
  if(points!==null&&(!Number.isSafeInteger(points)||points<0))throw Error('Número de puntos inválido.');
  if(error!==null&&(typeof error!=='number'||!Number.isFinite(error)||error<0))throw Error('Error de reproyección inválido.');
  const preview=typeof m.preview==='string'&&/^[A-Za-z0-9_.-]+\.ply$/i.test(m.preview)?m.preview:null;
  return {id:m.model,registered,points,error,preview,ratio:registered===null?null:registered/total};
 });
 return {status:report.status,mode:report.mode,total,models};
}
root.BlacklineRealityAlignment={validate};
if(typeof module!=='undefined'&&module.exports)module.exports={validate};
if(typeof document==='undefined')return;
const input=document.getElementById('alignmentReportInput'),output=document.getElementById('alignmentReportOutput'),button=document.getElementById('alignmentReportOpen');
if(!input||!output||!button)return;
button.addEventListener('click',()=>input.click());
let generation=0;
input.addEventListener('change',async()=>{
 const file=input.files[0],id=++generation;input.value='';
 if(!file)return;
 output.textContent='Leyendo informe local…';
 try{
  if(file.size>1024*1024)throw Error('Informe superior a 1 MiB.');
  const report=validate(JSON.parse(await file.text()));
  if(id!==generation)return;
  output.replaceChildren();
  const add=(text,tag='p')=>{const e=document.createElement(tag);e.textContent=text;output.append(e);};
  add('Estado declarado: '+report.status+' · '+report.total+' fotografías · '+report.models.length+' componentes');
  for(const m of report.models){
   add('Componente '+m.id,'strong');
   add('Cámaras: '+(m.registered===null?'sin datos':m.registered+'/'+report.total+' ('+(m.ratio*100).toFixed(1)+' %)')+' · puntos: '+(m.points??'sin datos')+' · reproyección: '+(m.error===null?'sin datos':m.error.toFixed(3)+' px'));
   if(m.preview)add('Vista previa: '+m.preview+' (abrir mediante RIMPORT)');
  }
  if(report.models.length>1)add('Componentes independientes: no sumar porcentajes ni fusionar sin registro.');
  add('Informe importado, no verificado; el error en píxeles no certifica escala, CRS ni precisión métrica.');
 }catch(e){if(id===generation)output.textContent='Informe rechazado: '+e.message;}
});
})(typeof globalThis!=='undefined'?globalThis:this);
