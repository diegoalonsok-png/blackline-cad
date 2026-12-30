/* Optional U.S. residential sheet notes. No project fact or jurisdiction is assumed.
 * These are editable drafting prompts, not a building-code determination.
 * Local drainage design must be checked: https://media.iccsafe.org/news/eNews/2011v8n16/codebasics-irc-sect3739.pdf
 * Confirm the applicable state one-call procedure: https://primis.phmsa.dot.gov/stakeholder-comms/cbyd/
 */
export const NOTE_TEXT_MM=2.38125; // 25.4 mm/in × 3/32 in
export const NOTE_FIELDS=Object.freeze(['jurisdiction','codes','survey','datum','surveyor','surveyDate','ffe','heightLimit']);
export const NOTE_DEFAULTS=Object.freeze([
 'Comply with the locally adopted codes, ordinances, amendments and approved project documents. Confirm the required editions and applicability with the authority having jurisdiction.',
 'Verify dimensions, elevations, conditions and utilities at the site. Written dimensions govern; do not scale the drawings. Report discrepancies to the design professional before proceeding with affected work.',
 'Verify property limits, easements, existing grades and survey information against the actual survey and field conditions before layout. Use only the verified vertical datum and benchmark.',
 'Confirm finished-floor elevations and building height against the coordinated design, actual survey and applicable local requirements.',
 'Provide positive drainage away from the building to an approved discharge location in accordance with the site-specific design and locally adopted requirements. Coordinate grading and drainage with adjacent property and existing conditions.',
 'Before excavation, contact 811 or the applicable one-call center. Follow state-specific notification periods, utility locating and marking procedures; confirm utilities before disturbing the ground.',
 'Provide required erosion and sediment controls before ground disturbance, maintain them during construction, and repair affected surfaces and public right-of-way as required by the local authority.',
 'Coordinate construction with the applicable zoning requirements and project approvals; verify conflicts or outstanding information with the responsible design professional.'
]);
const clean=(v,n=160)=>typeof v==='string'?Array.from(v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'')).slice(0,n).join('').trim():'';
export function normalizeGeneralNotes(raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 return {enabled:raw.enabled===true,placement:['auto','G-001','C-101'].includes(raw.placement)?raw.placement:'auto',
  fields:Object.fromEntries(NOTE_FIELDS.map(k=>[k,clean(raw.fields?.[k])])),
  notes:typeof raw.notes==='string'?clean(raw.notes,7000):NOTE_DEFAULTS.join('\n\n')};
}
const LABELS={jurisdiction:'Jurisdiction / AHJ',codes:'Adopted codes / editions',survey:'Survey / reference',datum:'Vertical datum / benchmark',surveyor:'Surveyor',surveyDate:'Survey date',ffe:'Finished floor elevation',heightLimit:'Zoning height limit'};
const LABELS_ES={jurisdiction:'Jurisdicción / autoridad',codes:'Normativa adoptada / edición',survey:'Relevamiento / referencia',datum:'Datum vertical / referencia',surveyor:'Agrimensor',surveyDate:'Fecha del relevamiento',ffe:'Cota de piso terminado',heightLimit:'Altura máxima según zonificación'};
const REVIEW='PROJECT-SPECIFIC REVIEW REQUIRED BEFORE ISSUE OR USE.';
export function noteLines(raw){
 const q=normalizeGeneralNotes(raw);
 if(!q.enabled||!q.notes.trim())return [];
 return [...NOTE_FIELDS.map(k=>LABELS[k]+': '+(q.fields[k]||'TBD — verify')),'',...q.notes.split(/\n\s*\n/).map(p=>p.replace(/\s+/g,' ').trim()).filter(Boolean),'',REVIEW];
}
const round=n=>Math.round(n*1000)/1000, rectOk=r=>r&&['x','y','w','h'].every(k=>Number.isFinite(r[k]))&&r.w>0&&r.h>0,
 overlap=(a,b,gap=0)=>a.x<b.x+b.w+gap&&a.x+a.w+gap>b.x&&a.y<b.y+b.h+gap&&a.y+a.h+gap>b.y;
function wrapLine(s,max,measure){
 if(!s)return [''];const out=[];let row='';
 for(const token of s.split(/\s+/g)){
  if(!token)continue;const candidate=row?row+' '+token:token;
  if(measure(candidate)<=max){row=candidate;continue}
  if(row){out.push(row);row=''}
  for(const ch of Array.from(token)){if(row&&measure(row+ch)>max){out.push(row);row=''}row+=ch;}
 }
 if(row)out.push(row);return out;
}
const CONSERVATIVE=s=>Array.from(s).length*NOTE_TEXT_MM*1.15;
/** Measure and place an actual panel at fixed physical font size. A null panel
 * means no space: caller must ask for an explicit separate page. Never shrink,
 * overlap, silently add a blank page or silently omit enabled text. */
export function layoutGeneralNotes(raw,{room,occupied=[],measure=CONSERVATIVE,separate=false}={}){
 const state=normalizeGeneralNotes(raw),source=noteLines(state);
 if(!source.length)return {state,box:null,reason:state.enabled?'empty':'off',separate:null};
 const separateCode=state.placement==='auto'?'G-001':state.placement;
 if(state.placement!=='auto'&&!separate)return {state,box:null,reason:'separate-requested',separate:separateCode};
 if(!rectOk(room))return {state,box:null,reason:'no-space',separate:separateCode};
 const gap=4,pad=4,lead=NOTE_TEXT_MM*1.5,head=4.2,obstacles=occupied.filter(rectOk),widths=[Math.min(room.w,190),Math.min(room.w,160),Math.min(room.w,125),Math.min(room.w,100)].filter((x,i,a)=>x>=85&&a.indexOf(x)===i);
 for(const w of widths){
  const lines=source.flatMap(s=>wrapLine(s,w-pad*2,measure)),h=pad+head+2+lines.length*lead+pad;
  if(h>room.h)continue;
  const xs=[room.x+room.w-w,room.x,...obstacles.flatMap(o=>[o.x-w-gap,o.x+o.w+gap])],
   ys=[room.y,room.y+room.h-h,...obstacles.flatMap(o=>[o.y+o.h+gap,o.y-h-gap])];
  for(const x of xs)for(const y of ys){const b={x:round(x),y:round(y),w:round(w),h:round(h)};
   if(b.x<room.x-1e-3||b.y<room.y-1e-3||b.x+b.w>room.x+room.w+1e-3||b.y+b.h>room.y+room.h+1e-3||obstacles.some(o=>overlap(b,o,gap)))continue;
   return {state,box:b,lines,lead,pad,header:head,reason:'fit',separate:separate?separateCode:null};
  }
 }
 return {state,box:null,reason:'no-space',separate:separateCode};
}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
export function generalNotesSVG(layout){
 if(!layout?.box||layout.reason!=='fit')return '';
 const {x,y,w,h}=layout.box,{pad,header,lead,lines}=layout,
  t=(line,dy,size,bold=false)=>'<text x="'+round(x+pad)+'" y="'+round(y+dy)+'" font-size="'+size+'"'+(bold?' font-weight="600"':'')+'>'+esc(line)+'</text>';
 return '<g data-us-general-notes="true" font-family="Arial, Helvetica, sans-serif" fill="#111"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#fff" stroke="#111" stroke-width=".25"/>'+t('GENERAL NOTES',pad+header,header,true)+lines.map((s,i)=>t(s,pad+header+2+lead*(i+1),NOTE_TEXT_MM)).join('')+'</g>';
}
/** Optional editor; the containing sheet controls project-specific save/restore
 * and layout. No global storage or page-number side effects. */
export function generalNotesEditor({doc=document,lang='en',value={},onChange=()=>{}}={}){
 const es=lang==='es',L=(e,s)=>es?s:e,make=(tag,attrs={},...children)=>{const e=doc.createElement(tag);for(const [k,v] of Object.entries(attrs))e[k]=v;e.append(...children);return e};
 let state=normalizeGeneralNotes(value);const box=make('fieldset',{className:'usGeneralNotes'}),status=make('p',{className:'vpTip'});
 box.append(make('legend',{textContent:L('U.S. General Notes (optional)','Notas generales EE. UU. (opcional)')}));
 const toggle=make('input',{type:'checkbox',checked:state.enabled}),placement=make('select',{}),text=make('textarea',{rows:12,value:state.notes,spellcheck:true,maxLength:7000});
 toggle.id='us-general-notes-enabled';placement.id='us-general-notes-placement';text.id='us-general-notes-body';
 for(const [v,l] of [['auto',L('Use free space beside title block','Usar espacio libre junto al rótulo')],['G-001','G-001 · General Notes'],['C-101','C-101 · General Notes']])placement.append(make('option',{value:v,textContent:l}));placement.value=state.placement;
 const fields=Object.fromEntries(NOTE_FIELDS.map(k=>[k,make('input',{id:'us-general-notes-'+k,type:'text',maxLength:160,value:state.fields[k],placeholder:'TBD'})])),
   label=(name,control)=>make('label',{},name,control),
   sync=()=>{const on=toggle.checked;placement.disabled=text.disabled=!on;for(const f of Object.values(fields))f.disabled=!on},
   emit=()=>{state=normalizeGeneralNotes({enabled:toggle.checked,placement:placement.value,fields:Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value])),notes:text.value});sync();onChange(state)};
 box.append(label(L('Show General Notes','Mostrar notas generales'),toggle),label(L('Placement','Ubicación'),placement),
  ...NOTE_FIELDS.map(k=>label((es?LABELS_ES:LABELS)[k],fields[k])),label(L('Editable project notes','Notas editables del proyecto'),text),
  make('p',{className:'vpTip',textContent:L('Body text is 3/32 in (2.38125 mm) on the printed sheet. Verify data and local requirements with the responsible professional before use.','Texto de 3/32 pulg (2,38125 mm) en la impresión. Verifique los datos y la normativa local con el profesional responsable antes de usar.')}),status);
 for(const e of [toggle,placement,text,...Object.values(fields)])e.addEventListener('change',emit);sync();
 return {box,get value(){return state},setStatus(result){status.textContent=result?.reason==='fit'?L('Notes fit without overlap.','Las notas entran sin superposición.'):result?.separate?L('No room reserved here. Use a separate sheet: ','No hay espacio reservado aquí. Use una lámina aparte: ')+result.separate:result?.reason==='empty'?L('No notes entered.','No hay notas escritas.'):''}};
}
