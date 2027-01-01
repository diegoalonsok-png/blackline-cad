/* Blackline · «Mis plantas» (1 ene 2027): las plantas que la persona convirtió o guardó. Viven en este navegador y se ven en Plans y en ArqAssist.
   Sirve suelto en cualquier página: window.BL_MIS_PLANTAS. */
(function(g){
'use strict';
if(g.BL_MIS_PLANTAS)return;
const abrir=()=>new Promise((ok,no)=>{const r=indexedDB.open('blackline-mis-plantas',1);r.onupgradeneeded=()=>r.result.createObjectStore('plantas',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const con=async(modo,f)=>{const db=await abrir();try{return await new Promise((ok,no)=>{const t=db.transaction('plantas',modo),q=f(t.objectStore('plantas'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error||Error('db'))})}finally{db.close()}};
const aviso='BroadcastChannel' in g?new BroadcastChannel('blackline-mis-plantas'):null,cambio=()=>{aviso?.postMessage(1);g.dispatchEvent(new CustomEvent('mis-plantas'))};aviso&&(aviso.onmessage=()=>g.dispatchEvent(new CustomEvent('mis-plantas')));
const limpio=s=>String(s||'').replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
g.BL_MIS_PLANTAS={
 /** {name, dxf en metros, svg, w, d, area, detalle}. Con el mismo nombre se reemplaza la anterior si es la misma planta; si no, se numera. */
 async guardar(p){if(typeof p?.dxf!=='string'||!/SECTION/.test(p.dxf)||p.dxf.length>2e7)throw Error('dxf');const L=await this.listar(),base=limpio(p.name)||'Planta';let id='',n=base,i=2;for(;;){const v=L.find(x=>x.name===n);if(!v)break;if(Math.abs(v.w-p.w)<.05&&Math.abs(v.d-p.d)<.05){id=v.id;break}n=base+' '+i++}const r={id:id||'mia-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:n,dxf:p.dxf,svg:/^<svg /.test(p.svg||'')&&p.svg.length<3e6?p.svg:'',w:+p.w||0,d:+p.d||0,area:Number.isFinite(p.area)&&p.area>0?+p.area.toFixed(1):null,detalle:limpio(p.detalle),fecha:Date.now()};await con('readwrite',s=>s.put(r));cambio();return r},
 async listar(){try{return (await con('readonly',s=>s.getAll())||[]).sort((a,b)=>b.fecha-a.fecha)}catch(e){return []}},
 borrar:async id=>{await con('readwrite',s=>s.delete(id));cambio()},
 /** Como las muestra la galería de ArqAssist. */
 async galeria(T=(a,b)=>b){const L=await this.listar();return L.map(x=>({title:x.name,category:'house',area:x.area,floorPlan:true,drawingType:'floor-plan',thumb:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(x.svg||'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"/>'),cadUrl:URL.createObjectURL(new Blob([x.dxf],{type:'application/dxf'}))+'#planta.dxf',source:'/plans/#mis-plantas',license:T('My plans','Mis plantas'),roomCad:true,local:true,mia:x.id,searchText:x.name+' '+x.detalle+' mis plantas my plans casa house'}))}
};
})(window);
