// Optional US project data/cover sheet. All physical lengths in paper mm.
// Source geometry and zoning data are read-only; user entries are declarations.
const FONT={title:4.7625,head:3.175,body:2.38125};
export const COVER_FIELDS={
 project:[['name','Project name'],['address','Street address'],['city','City'],['state','State'],['zip','ZIP'],['apn','Assessor parcel number (APN)'],['legal','Legal description'],['owner','Owner name / contact'],['architect','Architect / designer'],['license','License / state']],
 codes:[['jurisdiction','Authority having jurisdiction'],['adopted','Adopted code(s) / edition / amendments'],['occupancy','Occupancy classification'],['construction','Construction type'],['sprinklers','Sprinkler system'],['stories','Code stories'],['flood','FEMA flood zone'],['floodSource','FEMA map panel / effective date / source'],['wind','Design wind speed'],['exposure','Wind exposure'],['seismic','Seismic design category'],['source','Code / engineering source']],
 areas:[['garage','Garage (ft²)'],['coveredPorch','Covered porch (ft²)'],['total','Declared total building area (ft²)']]
};
const str=(v,n=500)=>typeof v==='string'?v.trim().slice(0,n):'';
const area=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(+v)&&+v>=0&&+v<=1e9?+v:null;
const record=(raw,fields)=>Object.fromEntries(fields.map(([k])=>[k,str(raw?.[k])]));
const mapData=v=>typeof v==='string'&&v.length<=1_500_000&&/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)?v:'';
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const f=v=>Number(v.toFixed(3));
export function cleanProjectCover(raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 return {on:raw.on===true,sheetCode:raw.sheetCode==='A-001'?'A-001':'G-001',project:record(raw.project,COVER_FIELDS.project),codes:record(raw.codes,COVER_FIELDS.codes),
  areas:{...Object.fromEntries(COVER_FIELDS.areas.map(([k])=>[k,area(raw.areas?.[k])])),floors:Array.isArray(raw.areas?.floors)?raw.areas.floors.slice(0,24).map(v=>({label:str(v?.label,80),conditioned:area(v?.conditioned),unconditioned:area(v?.unconditioned)})).filter(v=>v.label):[]},
  scope:str(raw.scope,3000),vicinity:{note:str(raw.vicinity?.note,500),map:mapData(raw.vicinity?.map)},symbols:str(raw.symbols,1800)};
}
const ft2=n=>Number.isFinite(n)&&n>=0?(n*10.76391041671).toLocaleString('en-US',{maximumFractionDigits:1}):'TBD';
const declared=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:1})+' ft²':'TBD';
function rows(raw,fields){return fields.map(([k,l])=>l+': '+(raw[k]||'TBD'));}
const actualLevels=model=>(Array.isArray(model?.levels)?model.levels:[]).map((v,i)=>({label:str(v.name||v.label,80)||'Model level '+(i+1),area:typeof v.covered==='number'&&Number.isFinite(v.covered)&&v.covered>=0?v.covered:null}));
// Do not infer heated/garage/occupancy from arbitrary room names or count
// unmodeled sheets. Index is the actual output page list supplied by AXO.
export function projectCoverBlocks(raw,model,actualSheets=[],legend=[]){
 const c=cleanProjectCover(raw),L=actualLevels(model),index=actualSheets.filter(s=>str(s?.code,40)&&str(s?.title,180)).map(s=>str(s.code,40)+'   '+str(s.title,180));
 const entries=c.areas.floors.map(v=>v.label+' — Conditioned: '+declared(v.conditioned)+' / Unconditioned: '+declared(v.unconditioned));
 const modeled=L.map(v=>v.label+' — Modeled covered area: '+(v.area===null?'TBD':ft2(v.area)+' ft²'));
 const legends=legend.filter(v=>typeof v==='string'&&v.trim()).map(v=>str(v,140));
 return [
  {id:'project',title:'PROJECT INFORMATION',lines:rows(c.project,COVER_FIELDS.project)},
  {id:'scope',title:'SCOPE OF WORK',lines:[c.scope||'TBD — describe proposed work.']},
  {id:'code',title:'CODE AND CONSTRUCTION DATA',lines:[...rows(c.codes,COVER_FIELDS.codes),...(L.length?[L.length+' modeled level(s) — not a verified code story count.']:[]),'Entered declarations; verify adopted local code, flood map and engineering design criteria.']},
  {id:'area',title:'AREA SUMMARY (ft²)',lines:[...(entries.length?entries:['Conditioned / unconditioned floor areas: TBD']),...COVER_FIELDS.areas.map(([k,l])=>l+': '+declared(c.areas[k])),...modeled,'Model covered areas are geometric estimates; not conditioned or zoning areas. No category or total is inferred.']},
  {id:'index',title:'SHEET INDEX',lines:index.length?index:['No drawing sheets supplied.']},
  {id:'vicinity',title:'VICINITY / LOCATION MAP · NTS',lines:[c.vicinity.note||'Location and map to be provided.'],map:c.vicinity.map},
  {id:'legend',title:'ABBREVIATIONS AND SYMBOLS',lines:[...legends,...(c.symbols?[c.symbols]:[]),...(!legends.length&&!c.symbols?['TBD — indicate symbols actually used.']:[])]}
 ];
}
// Conservative glyph-width bound prevents line-overflow even in substitute
// PDF font. Break a long uninterrupted APN/URL/token as needed.
function wrap(s,width,size=FONT.body){
 const max=Math.max(1,Math.floor(width/(size*1.1))),out=[];
 for(const paragraph of String(s).split('\n')){
 let line='';for(let token of paragraph.split(/\s+/).filter(Boolean)){
   if(line&&line.length+token.length+1>max){out.push(line);line=''}
   while(token.length>max){if(line){out.push(line);line=''}out.push(token.slice(0,max));token=token.slice(max)}
   if(token)line+=(line?' ':'')+token;
 }
 out.push(line);
 }return out;
}
const bodyLine=4.1,headArea=9,gap=5,margin=4;
function boxText(x,y,size,txt,bold=false){return '<text x="'+f(x)+'" y="'+f(y)+'" font-family="Arial,Helvetica,sans-serif" font-size="'+size+'" fill="#111"'+(bold?' font-weight="700"':'')+'>'+e(txt)+'</text>'}
function rect(x,y,w,h){return '<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" fill="#fff" stroke="#111" stroke-width=".20"/>'}
// Accept draw area only. Returns multiple physical leaves on overflow (never
// shrink lettering). Actual drawing pages keep their form/scale untouched.
export function projectCoverLayout(raw,model,actualSheets,legend,room){
 if(![room?.x,room?.y,room?.w,room?.h].every(Number.isFinite)||room.w<158||room.h<100)throw new RangeError('Cover needs a larger printable room.');
 const c=cleanProjectCover(raw),w=(room.w-gap-2*margin)/2,xs=[room.x+margin,room.x+margin+w+gap],titleAll=wrap(c.project.name||'PROJECT DATA SHEET',room.w-2*margin,FONT.title),titleLines=titleAll.slice(0,2);
 if(titleAll.length>2)titleLines[1]=titleLines[1].slice(0,-1)+'…';
 const headerExtra=(titleLines.length-1)*6.4,y0=room.y+22+headerExtra,yEnd=room.y+room.h-margin,mapH=Math.min(105,(yEnd-y0)*.55);
 const blocks=projectCoverBlocks(c,model,actualSheets,legend),pages=[];let col=0,page=0,y=y0,art='',positions=[];
 const begin=()=>{art='<g data-project-cover="'+e(c.sheetCode)+'" data-cover-continuation="'+(page+1)+'"><g data-cover-heading="true">'+titleLines.map((title,i)=>boxText(room.x+margin,room.y+7+i*6.4,FONT.title,title,true)).join('')+'</g>'+boxText(room.x+margin,room.y+13+headerExtra,(FONT.body),(c.project.name?'PROJECT DATA SHEET · ':'')+c.sheetCode+(page?' · CONTINUATION '+(page+1):'')+' · DRAFT / VERIFY PROJECT DATA')+'<path d="M'+f(room.x+margin)+' '+f(room.y+16+headerExtra)+'H'+f(room.x+room.w-margin)+'" stroke="#111" stroke-width=".35"/>';positions=[];col=0;y=y0;};
 const next=()=>{if(col===0){col=1;y=y0;return}pages.push({art:art+'</g>',positions});page++;begin()};
 const part=(b,lines,cont,includeMap)=>{const reserved=includeMap?mapH:0,h=headArea+lines.length*bodyLine+reserved+2;
  if(y+h>yEnd+.001)throw Error('Cover layout overflow');
  const x=xs[col];art+='<g data-cover-block="'+b.id+'"'+(cont?' data-cover-block-continuation="true"':'')+'>'+rect(x,y,w,h)+boxText(x+2,y+5,FONT.head,b.title+(cont?' · CONT.':''),true);
  lines.forEach((l,i)=>{art+=boxText(x+2,y+headArea+i*bodyLine,FONT.body,l)});
  if(includeMap){const my=y+headArea+lines.length*bodyLine+1,mw=w-4,mh=mapH-3;
   art+='<rect data-cover-map-frame="true" x="'+f(x+2)+'" y="'+f(my)+'" width="'+f(mw)+'" height="'+f(mh)+'" fill="#fff" stroke="#999" stroke-width=".18"/>';
   if(b.map)art+='<image x="'+f(x+3)+'" y="'+f(my+1)+'" width="'+f(mw-2)+'" height="'+f(mh-2)+'" href="'+e(b.map)+'" preserveAspectRatio="xMidYMid meet" data-cover-user-map="true"/>';
   else art+='<text data-cover-map-placeholder="true" x="'+f(x+w/2)+'" y="'+f(my+mh/2)+'" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="'+FONT.body+'" fill="#555">LOCATION MAP NOT PROVIDED · NTS</text>';
  }
  art+='</g>';positions.push({id:b.id,x,y,w,h});y+=h+gap;
 };
 begin();
 for(const b of blocks){if(b.id==='index'&&col===0&&y>y0)next();let lines=b.lines.flatMap(l=>wrap(l,w-5)),cont=false,mapPending=b.id==='vicinity';
  // Reserve an actual NTS map footprint even when the project has no map.
  // Long declarations flow across columns/leaves without shrinking text.
  while(lines.length||mapPending){
   const capacity=Math.floor((yEnd-y-headArea-2)/bodyLine);
   if(capacity<1){next();continue}
   const take=Math.min(lines.length,capacity),chunk=lines.splice(0,take);
   if(!lines.length&&mapPending&&y+headArea+chunk.length*bodyLine+mapH+2<=yEnd){part(b,chunk,cont,true);mapPending=false}
   else {if(!chunk.length&&mapPending){next();continue}part(b,chunk,cont,false)}
   if(lines.length||mapPending){cont=true;next()}
  }
 }
 pages.push({art:art+'</g>',positions});return pages;
}
export function openProjectCoverEditor({raw,onSave,model,actualSheets,legend}){
 const c=cleanProjectCover(raw),el=(tag,p={},...kids)=>{const n=Object.assign(document.createElement(tag),p);n.append(...kids);return n};
 const d=el('dialog',{id:'axo-project-cover-editor'});d.style.cssText='width:min(780px,94vw);max-height:92vh;padding:20px;border:1px solid #888;border-radius:12px;background:var(--panel,#fff);color:var(--ink,#111);overflow:auto';
 const field=(label,ctl)=>el('label',{style:'display:grid;gap:3px;margin:8px 0;min-width:0'},label,ctl),input=(v='')=>el('input',{type:'text',value:v,maxLength:500,style:'width:100%;box-sizing:border-box;padding:7px'}),areaField=v=>el('input',{type:'number',min:'0',max:'1000000000',step:'any',value:v??'',style:'width:100%;box-sizing:border-box;padding:7px'}),ta=(v,max)=>el('textarea',{value:v,maxLength:max,rows:3,style:'width:100%;box-sizing:border-box;padding:7px'});
 const section=(title,...kids)=>el('fieldset',{style:'padding:8px 12px;border:1px solid #aaa;border-radius:8px;margin:12px 0'},el('legend',{textContent:title}),...kids);
 const form=el('div'),entry={};for(const group of ['project','codes']){entry[group]={};form.append(section(group==='project'?'Project information':'Code and construction data',...COVER_FIELDS[group].map(([k,label])=>field(label,entry[group][k]=Object.assign(input(c[group][k]),{id:'cover-'+group+'-'+k})))))}
 const code=el('select',{},...['G-001','A-001'].map(value=>el('option',{value,textContent:value})));code.value=c.sheetCode;
 const areas={};const floors=el('div'),fl=[];function addFloor(v={}){const row=el('div',{style:'display:grid;grid-template-columns:1.2fr 1fr 1fr auto;gap:6px;align-items:end'},field('Floor / level',input(v.label||'')),field('Conditioned ft²',areaField(v.conditioned)),field('Unconditioned ft²',areaField(v.unconditioned)));const remove=el('button',{type:'button',textContent:'Remove',onclick(){row.remove();fl.splice(fl.findIndex(q=>q.row===row),1)}});row.append(remove);const [label,conditioned,unconditioned]=row.querySelectorAll('input');fl.push({row,label,conditioned,unconditioned});floors.append(row)}
 c.areas.floors.forEach(v=>addFloor(v));const add=el('button',{type:'button',textContent:'Add floor',onclick(){if(fl.length<24)addFloor()}});
 form.append(section('Area summary — declared ft² only',...COVER_FIELDS.areas.map(([k,l])=>field(l,areas[k]=Object.assign(areaField(c.areas[k]),{id:'cover-area-'+k}))),floors,add,el('p',{textContent:'Model covered area is shown separately; confirm conditioned, garage and zoning areas.'})));
 const scope=Object.assign(ta(c.scope,3000),{id:'cover-scope'}),vnote=Object.assign(ta(c.vicinity.note,500),{id:'cover-vicinity'}),symbols=Object.assign(ta(c.symbols,1800),{id:'cover-symbols'}),mapInput=el('input',{type:'file',accept:'image/png,image/jpeg'}),mapStatus=el('p',{textContent:c.vicinity.map?'User-supplied map attached.':'Optional PNG/JPEG map; nothing is generated automatically.'});let map=c.vicinity.map;
 mapInput.onchange=()=>{const file=mapInput.files?.[0];if(!file)return;if(!['image/png','image/jpeg'].includes(file.type)||file.size>1_100_000){mapStatus.textContent='Choose a PNG/JPEG below 1.1 MB.';return}const r=new FileReader();r.onload=()=>{const next=mapData(r.result);if(next){map=next;mapStatus.textContent='Map attached.'}};r.readAsDataURL(file)};
 form.append(section('Scope of work',scope),section('Vicinity map (NTS)',vnote,mapInput,mapStatus,el('button',{type:'button',textContent:'Remove map',onclick(){map='';mapInput.value='';mapStatus.textContent='No map attached.'}})),section('Additional abbreviations and symbols',symbols));
 const on=el('input',{id:'cover-include',type:'checkbox',checked:c.on}),save=el('button',{id:'cover-save',type:'button',textContent:'Save project cover',onclick(){const next=cleanProjectCover({on:on.checked,sheetCode:code.value,project:Object.fromEntries(Object.entries(entry.project).map(([k,v])=>[k,v.value])),codes:Object.fromEntries(Object.entries(entry.codes).map(([k,v])=>[k,v.value])),areas:{...Object.fromEntries(Object.entries(areas).map(([k,v])=>[k,v.value])),floors:fl.map(q=>({label:q.label.value,conditioned:q.conditioned.value,unconditioned:q.unconditioned.value}))},scope:scope.value,vicinity:{note:vnote.value,map},symbols:symbols.value});onSave(next);d.close()}});
 d.append(el('h2',{textContent:'US Project Data Sheet'}),el('p',{textContent:'Optional cover. No code, regulatory classification or location is inferred. Verify declarations with the project professional.'}),el('label',{},on,' Include cover in drawing set'),field('Cover number',code),form,el('footer',{style:'position:sticky;bottom:0;display:flex;gap:12px;background:inherit;padding:12px 0'},el('button',{type:'button',textContent:'Cancel',onclick:()=>d.close()}),save));
 d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
