// Editable jurisdiction data, never an automated code-compliance check.
// Model quantities are descriptive only; statutory counting definitions are explicit user inputs.
export const ZONING_ROWS=[
 ['zone','Zoning district','Distrito / zonificación',''],
 ['apn','Parcel number / APN','Partida / identificación catastral',''],
 ['lot','Lot area','Superficie de parcela','area'],
 ['frontage','Lot frontage','Frente de parcela','length'],
 ['coverage','Building lot coverage','Ocupación del suelo','percent'],
 ['impervious','Impervious surface coverage','Superficie impermeable','percent'],
 ['far','Floor area ratio (FAR)','Relación superficie edificada / parcela','ratio'],
 ['height','Building height (zoning definition)','Altura (definición normativa)','length'],
 ['stories','Stories','Pisos','count'],
 ['front','Front setback','Retiro frente','length'],
 ['rear','Rear setback','Retiro fondo','length'],
 ['left','Left side setback','Retiro lateral izquierdo','length'],
 ['right','Right side setback','Retiro lateral derecho','length'],
 ['parking','Parking spaces','Estacionamientos','count'],
 ['living','Living area (declared)','Área habitable (declarada)','area'],
 ['garage','Garage area (declared)','Garaje (declarado)','area'],
 ['porch','Covered porch (declared)','Galería cubierta (declarada)','area']
];
const cleanText=(v,n=36)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):'';
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=1e12,nonnegative=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e12;
export function cleanZoning(raw){
 const q=raw&&typeof raw==='object'?raw:{},rows={};
 for(const [id] of ZONING_ROWS){const r=q.rows?.[id];if(r&&typeof r==='object')rows[id]={required:cleanText(r.required),existing:cleanText(r.existing),proposed:cleanText(r.proposed)}}
 return {on:q.on===true,page:Number.isInteger(q.page)&&q.page>=0&&q.page<100?q.page:0,rows,
 jurisdiction:cleanText(q.jurisdiction,96),source:cleanText(q.source,160),basis:cleanText(q.basis,120),notes:cleanText(q.notes,240),
 farLot:valid(q.farLot)?q.farLot:null,farCounted:nonnegative(q.farCounted)?q.farCounted:null,farUnits:q.farUnits==='ft2'?'ft2':'m2'};
}
export function declaredFAR(q){
 q=cleanZoning(q);return q.basis&&valid(q.farLot)&&nonnegative(q.farCounted)?q.farCounted/q.farLot:null;
}
const split=(s,n=56)=>{const out=[];let z=s;while(z.length>n){const i=z.lastIndexOf(' ',n),k=i>n/2?i:n;out.push(z.slice(0,k));z=z.slice(k).trimStart()}if(z)out.push(z);return out};
export function zoningTable(raw,D,F,t){
 const q=cleanZoning(raw),blank='TBD',u=k=>k==='area'?' ('+F.aUnit+')':k==='length'?' ('+F.lengthLabel+')':k==='percent'?' (%)':'',R=[[t('ITEM','CONCEPTO'),t('REQUIRED / ALLOWED','REQUERIDO / PERMITIDO'),t('EXISTING','EXISTENTE'),t('PROPOSED','PROPUESTO')]];
 for(const [id,en,es,kind] of ZONING_ROWS){const r=q.rows[id]||{},ratio=id==='far'?declaredFAR(q):null;
  R.push([t(en,es)+u(kind),r.required||blank,r.existing||blank,r.proposed||(ratio===null?blank:F.decimal(ratio,3)+' *')]);
 }
 R.push(['#'+t('MODELED FLOOR AREAS (not zoning area)','SUPERFICIES DEL MODELO (no normativas)'),'','','']);
 const levels=Array.isArray(D?.levels)?D.levels:[],known=levels.length>0&&levels.every(l=>valid(l.covered));
 for(const [i,l] of levels.entries())R.push([t('Modeled floor ','Piso modelado ')+(i+1),'–','–',valid(l.covered)?F.areaText(l.covered):blank]);
 R.push([t('Total modeled covered area','Total cubierto modelado'),'–','–',known?F.areaText(levels.reduce((a,l)=>a+l.covered,0)):blank]);
 R.push([t('Jurisdiction','Jurisdicción'),'–','–',q.jurisdiction||blank]);
 if(q.source)for(const [i,line] of split(q.source,36).entries())R.push([i?'':t('Source / ordinance','Fuente / normativa'),'–','–',line]);
 else R.push([t('Source / ordinance','Fuente / normativa'),'–','–',blank]);
 if(q.basis)for(const [i,line] of split(q.basis,36).entries())R.push([i?'':t('FAR counted-area basis','Base de cómputo FAR'),'–','–',line]);
 if(!q.rows.far?.proposed&&declaredFAR(q)!==null)R.push([t('* FAR from declared inputs only','* FAR según datos declarados'),'–','–',F.decimal(q.farCounted,2)+' / '+F.decimal(q.farLot,2)+' '+(q.farUnits==='ft2'?'ft²':'m²')]);
 if(q.notes)for(const [i,line] of split(q.notes,36).entries())R.push([i?'':t('Notes','Notas'),'–','–',line]);
 R.push([t('TBD = not verified; no code compliance check.','TBD = sin verificar; no certifica normativa.'),'','','']);
 const w=[0,1,2,3].map((j)=>Math.max(j===0?75:j===1?47:38,...R.map(r=>String(r[j]||'').length*1.2+4)));
 return {zoning:true,title:t('ZONING & SITE DATA · PRELIMINARY','DATOS URBANÍSTICOS Y DEL SITIO · PRELIMINAR'),rows:R,w,W:w.reduce((a,b)=>a+b,0),H:(R.length+1)*5};
}
export function zoningIdentity(spec,bounds){
 // A local document key; changing display region, zoom or sheet layout does not change it.
 const stable={type:spec?.type,p:spec?.p,design:spec?.design,planRaised:spec?.planRaised,source:spec?.source,extra:spec?.extra,bounds};
 let h=2166136261;for(const c of JSON.stringify(stable)){h=Math.imul(h^c.charCodeAt(0),16777619)}return 'blackline-zoning-site-v1-'+(h>>>0).toString(36);
}
export function readZoning(key){try{return cleanZoning(JSON.parse(localStorage.getItem(key)||'{}'))}catch{return cleanZoning()}}
export function saveZoning(key,q){try{localStorage.setItem(key,JSON.stringify(cleanZoning(q)))}catch{}}
export function openZoningEditor({raw,t,F,onSave}){
 const q=cleanZoning(raw),d=document.createElement('dialog');d.id='axo-zoning-site-editor';d.setAttribute('aria-label',t('Edit zoning and site data','Editar datos urbanísticos y del sitio'));
 const el=(n,props={},...kids)=>{const e=Object.assign(document.createElement(n),props);e.append(...kids);return e};
 Object.assign(d.style,{width:'min(880px,94vw)',maxHeight:'90vh',overflow:'auto',borderRadius:'14px',padding:'18px',lineHeight:'1.4',color:'#1f2937',background:'#f9fafb'});
 const inp=(value,max=36,placeholder='TBD')=>el('input',{value,maxLength:max,placeholder,autocomplete:'off',style:'box-sizing:border-box; width:100%; min-width:9em; padding:6px; color:#111827; background:#fff; border:1px solid #a1a1aa; border-radius:8px;'});
 const header=el('header',{style:'display:flex;justify-content:space-between;align-items:center'},el('strong',{textContent:t('Zoning & Site Data','Datos urbanísticos y del sitio')}),el('button',{type:'button',textContent:'×',ariaLabel:t('Close','Cerrar'),onclick:()=>d.close()}));
 const help=el('p',{textContent:t('Enter the values verified for your jurisdiction and site, including units where needed. Model area is descriptive, not a statutory count. Unknown values remain TBD.','Ingresá valores verificados para tu jurisdicción y sitio, con unidades cuando corresponda. El área del modelo es descriptiva, no normativa. Lo desconocido queda TBD.')});
 const rowFields={},table=el('table',{style:'border-collapse:collapse;width:100%;text-align:left;'},el('thead',{},el('tr',{},...['Item','Required / allowed','Existing','Proposed'].map((x,i)=>el('th',{textContent:[t('Item','Concepto'),t('Required / allowed','Requerido / permitido'),t('Existing','Existente'),t('Proposed','Propuesto')][i]}))))),body=el('tbody');
 for(const [id,en,es,k] of ZONING_ROWS){const r=q.rows[id]||{},fields=Object.fromEntries(['required','existing','proposed'].map(f=>[f,inp(r[f]||'',36,k==='area'?F.aUnit:k==='length'?F.lengthLabel:'TBD')]));rowFields[id]=fields;body.append(el('tr',{},el('th',{scope:'row',textContent:t(en,es),style:'min-width:12em;padding:5px;'},),...Object.entries(fields).map(([key,e])=>{e.setAttribute('aria-label',t(en,es)+' · '+key);return el('td',{style:'padding:3px;'},e)})))}
 table.append(body);const scroll=el('div',{style:'overflow-x:auto;'},table),other={};
 const labeled=(k,en,es,max)=>{const i=inp(q[k]||'',max);other[k]=i;i.dataset.zoningField=k;return el('label',{style:'display:block;margin:.45em 0;'},t(en,es),i)};
 const basis=labeled('basis','FAR counting definition (optional, required for calculation)','Definición de superficie computable FAR (opcional, necesaria para calcular)',120),jur=labeled('jurisdiction','Jurisdiction','Jurisdicción',96),source=labeled('source','Code citation / source','Cita normativa / fuente',160),notes=labeled('notes','Notes','Notas',240);
 const fnum=(v)=>el('input',{type:'number',min:'0',step:'any',value:v===null?'':String(v),placeholder:'TBD'}),fl=fnum(q.farLot),fc=fnum(q.farCounted),units=el('select',{},new Option('m²','m2',false,q.farUnits==='m2'),new Option('ft²','ft2',false,q.farUnits==='ft2'));
 fl.dataset.zoningCalculation='lot';fc.dataset.zoningCalculation='counted';units.dataset.zoningCalculation='units';if(q.farLot===null&&q.farCounted===null)units.value=F.imperial?'ft2':'m2';
 const math=el('fieldset',{},el('legend',{textContent:t('Optional FAR calculation — declared values only','Cálculo FAR opcional — solo datos declarados')}),basis,el('label',{},t('Declared lot basis area','Superficie base declarada de parcela'),fl),el('label',{},t('Declared counted floor area','Superficie edificada computable declarada'),fc),el('label',{},t('Common units','Unidades comunes'),units));
 const save=el('button',{type:'button',textContent:t('Save values','Guardar datos'),onclick(){const out={...q,...Object.fromEntries(Object.entries(other).map(([k,e])=>[k,e.value])),rows:Object.fromEntries(Object.entries(rowFields).map(([id,fields])=>[id,Object.fromEntries(Object.entries(fields).map(([k,e])=>[k,e.value]))])),farLot:fl.value?+fl.value:null,farCounted:fc.value?+fc.value:null,farUnits:units.value};onSave(cleanZoning(out));d.close()}});
 d.append(header,help,jur,source,scroll,math,notes,el('footer',{style:'display:flex;justify-content:flex-end;gap:8px;'},el('button',{type:'button',textContent:t('Cancel','Cancelar'),onclick:()=>d.close()}),save));d.addEventListener('close',()=>d.remove());d.addEventListener('keydown',e=>e.stopPropagation());document.body.append(d);d.showModal();return d;
}
