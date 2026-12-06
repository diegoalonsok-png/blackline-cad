/* BIM 5D — local preliminary estimate, loaded on demand. */
(function(root){
'use strict';
function key(r){return JSON.stringify([r.level,r.class,r.material,r.basis,r.unit,r.part]);}
function rate(v){if(v==null||String(v).trim()==='')return null;const n=Number(String(v).trim().replace(',','.'));return Number.isFinite(n)&&n>=0&&n<=1e15?n:null;}
function estimate(rows,rates={}){
 const lines=rows.map(r=>{const q=r.quantityOverflow!==true&&typeof r.quantity==='number'&&Number.isFinite(r.quantity)&&r.quantity>0?r.quantity:null,p=rate(rates[key(r)]),v=q!==null&&p!==null?q*p:null;
 return {...r,rate:p,subtotal:Number.isFinite(v)?v:null,status:r.quantityOverflow===true?'overflow':q===null?'unmeasured':p===null?'unpriced':!Number.isFinite(v)?'overflow':r.unmeasured>0?'partial-quantity':!r.material?'unspecified-material':'priced'};
 });
 const total=lines.reduce((n,r)=>n+(r.subtotal??0),0);
 const totalOverflow=!Number.isFinite(total);
 return {lines,subtotal:totalOverflow?null:total,priced:lines.filter(r=>r.subtotal!==null).length,incomplete:lines.filter(r=>r.status!=='priced').length,...(totalOverflow?{totalOverflow:true}:{})};
}
// Keep manually entered prices isolated by currency; changing currency never converts prices.
function rateBook(){
 const books=new Map();
 return Object.freeze({forCurrency(currency){
  if(!books.has(currency))books.set(currency,Object.create(null));
  return books.get(currency);
 }});
}
const currencies=['ARS','USD','EUR','BRL','CLP','MXN'];
function exportRates(book){
 const rates=Object.create(null);
 for(const currency of currencies){const values=Object.create(null);for(const [k,v] of Object.entries(book.forCurrency(currency))){const n=rate(v);if(n!==null)values[k]=n;}rates[currency]=values;}
 return {schema:'blackline-bim5d-rates-v1',rates};
}
function importRates(data,book){
 if(!data||data.schema!=='blackline-bim5d-rates-v1'||!data.rates||typeof data.rates!=='object'||Array.isArray(data.rates))throw Error('Invalid BIM 5D rate file');
 const staged=[];
 for(const [currency,values] of Object.entries(data.rates)){
  if(!currencies.includes(currency)||!values||typeof values!=='object'||Array.isArray(values))throw Error('Invalid currency rate table');
  for(const [k,v] of Object.entries(values)){
   let parts;try{parts=JSON.parse(k);}catch{throw Error('Invalid rate key');}
   if(!Array.isArray(parts)||parts.length!==6||parts.some(x=>x!==null&&typeof x!=='string')||k.length>4096||typeof v!=='number'||rate(v)===null)throw Error('Invalid unit rate');
   staged.push([currency,k,v]);if(staged.length>100000)throw Error('Too many unit rates');
  }
 }
 for(const [currency,k,v] of staged)book.forCurrency(currency)[k]=v;
 return staged.length;
}
function open(rows,project,csv){
 const d=document.createElement('dialog');d.style.cssText='width:min(1100px,95vw);max-height:85vh;overflow:auto;background:#f8f2e4;color:#26343d;border:1px solid #ad9e83;border-radius:8px;padding:18px;font:14px system-ui';
 d.innerHTML='<form method="dialog"><strong>BIM 5D · Presupuesto / Estimate</strong> <button aria-label="Close">×</button></form><p>Preliminary estimate of measured quantities only. Enter local unit rates; no taxes, labour, waste or extras unless included in your rate. / Cómputo preliminar: los muros son brutos; completar los rubros no medidos.</p><label>Currency / Moneda <select data-currency><option>ARS</option><option>USD</option><option>EUR</option><option>BRL</option><option>CLP</option><option>MXN</option></select></label> <button type="button" data-export>Export CSV</button> <button type="button" data-save-rates>Guardar precios / Save rates</button> <button type="button" data-load-rates>Cargar precios / Load rates</button><input type="file" data-rate-file accept=".json,application/json" hidden><p data-rate-status role="status"></p><p data-total role="status"></p><div style="overflow:auto;max-height:58vh"><table style="border-collapse:collapse;width:100%;text-align:left"><thead><tr><th>Level</th><th>Class</th><th>Material</th><th>Basis</th><th>Unit</th><th>Quantity</th><th>Missing</th><th>Unit rate</th><th>Subtotal</th><th>Status</th></tr></thead><tbody></tbody></table></div>';
 const body=d.querySelector('tbody'),currency=d.querySelector('[data-currency]'),total=d.querySelector('[data-total]'),book=rateBook(),cells=[];
 const fmt=v=>v==null?'—':Number(v.toFixed(3)).toLocaleString();
 for(const r of rows){
 const tr=document.createElement('tr');for(const v of [r.level,r.class,r.material||'—',r.basis,r.unit,fmt(r.quantity),r.unmeasured]){const td=document.createElement('td');td.textContent=String(v??'—');td.style.padding='5px';tr.append(td);}
 const td=document.createElement('td'),input=document.createElement('input');input.type='number';input.min='0';input.step='any';input.style.width='95px';input.setAttribute('aria-label','Unit rate '+r.class+' '+r.material+' '+r.level);td.append(input);tr.append(td);
 const cost=document.createElement('td'),status=document.createElement('td');tr.append(cost,status);body.append(tr);cells.push({cost,status,input,key:key(r)});input.addEventListener('input',()=>{const k=key(r);book.forCurrency(currency.value)[k]=input.value;for(const cell of cells)if(cell.key===k&&cell.input!==input)cell.input.value=input.value;refresh();});
 }
 function refresh(){const report=estimate(rows,book.forCurrency(currency.value));report.lines.forEach((r,i)=>{cells[i].cost.textContent=fmt(r.subtotal);cells[i].status.textContent=r.status;});total.textContent=(report.totalOverflow?'Total no representable / Estimate overflow':currency.value+' '+fmt(report.subtotal))+' · '+report.priced+'/'+rows.length+' priced · '+report.incomplete+' incomplete / revisar. Partial subtotal, not final construction cost.';return report;}
 currency.addEventListener('change',()=>{const rates=book.forCurrency(currency.value);for(const cell of cells)cell.input.value=rates[cell.key]??'';refresh();});d.querySelector('[data-export]').onclick=()=>{const report=refresh(),data=report.lines.map(r=>({...r,currency:currency.value,totalStatus:report.totalOverflow?'overflow':'partial-estimate'})),keys=['level','class','material','basis','unit','quantity','unmeasured','rate','subtotal','status','currency','totalStatus'];const url=URL.createObjectURL(new Blob(['\ufeff'+csv(data,keys)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=String(project||'project').replace(/[\\/:*?"<>|]/g,'_')+'-BIM5D.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const rateFile=d.querySelector('[data-rate-file]'),rateStatus=d.querySelector('[data-rate-status]');
 d.querySelector('[data-save-rates]').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(exportRates(book),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='BIM5D-unit-rates.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 d.querySelector('[data-load-rates]').onclick=()=>rateFile.click();
 rateFile.onchange=async()=>{try{const file=rateFile.files[0];if(!file)return;if(file.size>5000000)throw Error('Rate file too large');const n=importRates(JSON.parse(await file.text()),book);for(const cell of cells)cell.input.value=book.forCurrency(currency.value)[cell.key]??'';refresh();rateStatus.textContent=n+' precios importados / rates imported';}catch(e){rateStatus.textContent=e.message;}finally{rateFile.value='';}};
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();refresh();
}
const api={key,rate,estimate,rateBook,exportRates,importRates,open};if(typeof module!=='undefined'&&module.exports)module.exports=api;if(root)root.BlacklineBIM5D=Object.freeze(api);
})(typeof window!=='undefined'?window:null);
