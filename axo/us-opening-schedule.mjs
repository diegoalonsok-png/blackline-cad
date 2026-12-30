/* US opening schedules: model grouping and tags share the exact openingTypes rows.
 * Specification fields are explicitly recorded, never inferred from graphic styles. */
import {architecturalLength} from './architecture-display.mjs?v=1';
export const US_FIELDS={
 thickness:'Leaf thickness (THK)',material:'Door / sash material',frame:'Frame material / type',roughOpening:'Manufacturer rough opening W × H',fireRating:'Documented fire rating',hardware:'Hardware set',glazing:'Glazing / safety glazing',uFactor:'U-factor (Btu/h·ft²·°F)',shgc:'SHGC (0–1)',egress:'Egress / clear opening documented',remarks:'Remarks / source'
};
const fields=Object.keys(US_FIELDS),text=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,96):'';
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
export const openingScheduleKey=r=>[r.kind,(+r.w).toFixed(2),(+r.h).toFixed(2),(+r.sill||0).toFixed(2),r.op,r.leaves||1].join('|');
export function cleanOpeningSchedule(records){
 const out=[],seen=new Set();for(const r of (Array.isArray(records)?records:[]).slice(0,500)){if(!r||typeof r.key!=='string'||r.key.length>100||!/^(door|window)\|\d+\.\d{2}\|\d+\.\d{2}\|\d+\.\d{2}\|[\w-]+\|\d+$/.test(r.key)||seen.has(r.key))continue;const values={};for(const k of fields){const v=text(r.values?.[k]);if(v)values[k]=v}if(Object.keys(values).length){seen.add(r.key);out.push({key:r.key,values})}}
 return out;
}
export function saveOpeningSpecification(records,row,next){const key=openingScheduleKey(row);return cleanOpeningSchedule([...cleanOpeningSchedule(records).filter(r=>r.key!==key),{key,values:next}])}
const fallback='TBD',length=v=>finite(v)?architecturalLength(v,'ftin'):fallback;
export function usOpeningRows(types,records,source=[]){
 const manual=new Map(cleanOpeningSchedule(records).map(r=>[r.key,r.values]));
 return (types?.rows||[]).map(r=>{const key=openingScheduleKey(r),instances=source.filter(o=>types.of(o)===r),consistent=k=>{const all=instances.map(o=>text(o[k]));return all.length&&all[0]&&all.every(v=>v===all[0])?all[0]:null},data=manual.get(key)||{},value=k=>data[k]||consistent(k)||fallback;return {...r,key,width:length(r.w),height:length(r.h),sill:r.kind==='door'?'—':Number.isFinite(r.sill)&&r.sill>=0?architecturalLength(r.sill,'ftin'):fallback,values:Object.fromEntries(fields.map(k=>[k,value(k)])),manual:data}})
}
const D=[['Mark',12,'id'],['Qty',10,'n'],['Type',30,'type'],['Model W',24,'width'],['Model H',24,'height'],['THK',20,'thickness'],['Material',25,'material'],['Frame',25,'frame'],['RO W × H',34,'roughOpening'],['Fire rating',23,'fireRating'],['Hardware',28,'hardware'],['Clear opening / egress',34,'egress'],['Remarks / source',40,'remarks']];
const W=[['Mark',12,'id'],['Qty',10,'n'],['Type',30,'type'],['Model W',24,'width'],['Model H',24,'height'],['Sill',23,'sill'],['RO W × H',31,'roughOpening'],['Frame',24,'frame'],['Glazing / safety',31,'glazing'],['U-factor',18,'uFactor'],['SHGC',16,'shgc'],['Clear opening / egress',35,'egress'],['Remarks / source',40,'remarks']];
const NOTES=['Model dimensions are not manufacturer rough openings or clear openings. TBD = not documented.','Manual specifications are unverified; confirm product data, safety glazing and local adopted IRC/IECC.','U-factor and SHGC depend on product/climate; verify local requirements. Review before construction.'];
const wrap=(s,w)=>{const lines=[];let line='';for(const word of String(s).split(/\s+/)){if(line&&(line+' '+word).length<=w){line+=' '+word;continue}if(line)lines.push(line);line='';for(const c of word){if(line.length>=w){lines.push(line);line=''}line+=c}}if(line)lines.push(line);return lines.length?lines:['']};
export function usScheduleCards(types,records,source=[]){
 const R=usOpeningRows(types,records,source),out=[];
 for(const [kind,cols] of [['door',D],['window',W]]){const list=R.filter(r=>r.kind===kind);if(!list.length)continue;const count=Math.ceil(list.length/12);for(let at=0;at<list.length;at+=12){const w=cols.map(c=>c[1]),title=(kind==='door'?'DOOR SCHEDULE':'WINDOW SCHEDULE')+(count>1?' · '+(at/12+1)+'/'+count:''),raw=[cols.map(c=>c[0]),...list.slice(at,at+12).map(r=>cols.map(c=>String(r[c[2]]??r.values[c[2]]??fallback)))],cells=raw.map(row=>row.map((s,i)=>wrap(s,Math.max(4,Math.floor((w[i]-3)/1.4))))),heights=cells.map(row=>Math.max(6,...row.map(c=>c.length*3+2))),width=w.reduce((n,v)=>n+v,0),height=6+heights.reduce((n,v)=>n+v,0)+NOTES.length*4+3;out.push({title,w,rows:raw,cells,heights,W:width,H:height,usOpening:kind,joineryList:true,marks:list.slice(at,at+12).map(r=>r.id),notes:NOTES})}}
 return out;
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),F=v=>+v.toFixed(3);
export function renderUSOpeningSchedule(T,x,y,z){
 const X=v=>F(x+v*z),Y=v=>F(y+v*z),out=['<g data-us-opening-schedule="'+T.usOpening+'" data-schedule="" fill="#111">'],line=(a,b,c,d)=>'<path d="M'+X(a)+' '+Y(b)+'L'+X(c)+' '+Y(d)+'" stroke="#111" stroke-width=".14" fill="none"/>',label=(s,a,b,size=2,bold=false,attr='')=>'<text x="'+X(a)+'" y="'+Y(b)+'" font-size="'+F(size*z)+'" font-weight="'+(bold?600:400)+'" '+attr+'>'+esc(s)+'</text>';
 out.push(label(T.title,1,4,2.7,true,'data-us-opening-title=""'));let top=6;
 for(const [i,row] of T.cells.entries()){let left=0;out.push(line(0,top,T.W,top));for(const [j,c] of row.entries()){out.push(line(left,top,left,top+T.heights[i]));for(const [n,s] of c.entries())out.push(label(s,left+1.3,top+3+n*3,2,i===0,i>0&&j===0?'data-us-opening-mark="'+esc(T.marks[i-1])+'"':i>0&&j===1?'data-us-opening-qty="'+esc(T.marks[i-1])+'"':''));left+=T.w[j]}out.push(line(left,top,left,top+T.heights[i]));top+=T.heights[i]}
 out.push(line(0,top,T.W,top));for(const [i,n] of T.notes.entries())out.push(label(n,1,top+4+i*4,2,false,'data-us-opening-note=""'));out.push('</g>');return out.join('')
}
export function openUSOpeningEditor({types,records,source,onApply}){
 const all=usOpeningRows(types,records,source);if(!all.length)return;document.getElementById('us-opening-editor')?.remove();
 const d=document.createElement('dialog');d.id='us-opening-editor';d.setAttribute('aria-label','US Door and Window Schedule specifications');d.style.cssText='box-sizing:border-box;width:min(620px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;border:1px solid var(--axo-ui-line,#778);border-radius:14px;background:var(--axo-ui-card,#fff);color:var(--axo-ui-fg,#111);padding:16px;font:14px system-ui';
 const node=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e},title=node('h2','US opening specifications'),mark=node('select'),info=node('p'),form=node('div'),notes=node('p','TBD indicates missing data. Values are manually specified, not compliance results. Use product documentation; confirm actual clear openings and local adopted codes.');mark.dataset.usOpeningSelect='';for(const r of all)mark.add(new Option(r.id+' · '+r.type+' · '+r.width+' × '+r.height,r.key));let stored=cleanOpeningSchedule(records);const fieldsUI=new Map();
 const refresh=()=>{const r=all.find(q=>q.key===mark.value);info.textContent=r.id+' · Qty '+r.n+' · '+r.width+' × '+r.height+(r.kind==='window'?' · Sill '+r.sill:'');const current=stored.find(q=>q.key===r.key)?.values||{};for(const [k,input] of fieldsUI){input.value=current[k]||'';input.placeholder=r.values[k]||'TBD'}};
 for(const [key,name] of Object.entries(US_FIELDS)){const l=node('label',name),input=node('input');input.type='text';input.maxLength=96;input.dataset.usOpeningField=key;l.style.cssText='display:grid;grid-template-columns:minmax(130px,1fr) minmax(120px,1fr);gap:8px;margin:7px 0;align-items:center';l.append(input);form.append(l);fieldsUI.set(key,input)}
 const save=node('button','Save this mark'),close=node('button','Close'),link=node('a','DOE: climate-dependent window and door performance');link.href='https://www.energy.gov/cmei/femp/purchasing-energy-efficient-residential-windows-doors-and-skylights';link.target='_blank';link.rel='noopener';save.dataset.usOpeningSave='';close.dataset.usOpeningClose='';close.style.marginLeft='8px';mark.onchange=refresh;save.onclick=()=>{const r=all.find(q=>q.key===mark.value),next=Object.fromEntries([...fieldsUI].map(([k,v])=>[k,v.value]));stored=saveOpeningSpecification(stored,r,next);onApply(stored);refresh()};close.onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});d.append(title,mark,info,form,notes,link,node('p'),save,close);document.body.append(d);refresh();d.showModal();
}
