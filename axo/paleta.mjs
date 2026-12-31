/* La paleta usa los mismos tipos que Insertar. Los selectores de recambio
   se abren encima de la mesa y conservan el tamaño del hueco existente. */
import {GROUPS,PIECES,fresh} from './pieces.mjs';
import {MATS} from './colors.mjs';
import {stylesOf} from './leaves.mjs';
import {FIN} from './catalogo-bim.mjs';
import {bimOf,DOOR_MODELS,WINDOW_MODELS} from './carpinteria.mjs';
import {elevation} from './openings.js?v=5';
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const el=(tag,opts={},...kids)=>{const a=Object.assign(document.createElement(tag),opts);a.append(...kids);return a};
const button=(s,fn)=>el('button',{type:'button',textContent:s,onclick:fn});
export function catalogue(){
 const list=[];
 for(const [o,{en,es,g}] of Object.entries(PIECES)){
  if(!g)continue;
  if(o==='door'||o==='window'){
   const door=o==='door';
   for(const [st,a,b,w=door?.9:1.5,h=door?2.1:1.2,sill=door?0:.9] of [...stylesOf(door)].sort((a,b)=>+!!bimOf({door,st:b[0]})?.mod-+!!bimOf({door,st:a[0]})?.mod)){
    const spec=bimOf({door,st});
    const tags=(spec?.mod?'moderna moderno modern minimalista manija handle ':'')+(/pocket/.test(spec?.op)?'corrediza embutida sliding pocket':/sliding/.test(spec?.op)?'corredera corrediza sliding':'');
    list.push({id:o+':'+st,o,g,en:en+' · '+a,es:es+' · '+b,p:{w,h,sill,st},tags,operation:spec?.mod?'modern':spec?.op||'standard',finish:spec?.tone});
   }
  }else if(o==='wall'){
   for(const [mt,t] of Object.entries({plaster:[.1,.15,.2],brick:[.12,.15,.18,.25,.3,.45],whitebrick:[.12,.18,.3],block:[.12,.15,.2],concrete:[.15,.18,.2,.25,.3],stone:[.3,.45],wood:[.12,.18],cladding:[.15],metal:[.1],glass:[.08]}).flatMap(([k,a])=>a.map(n=>[k,n]))){
    const [a,b]=MATS[mt],m=' · '+Math.round(t*100)+' cm';
    list.push({o,g,en:'Wall · '+a+m,es:'Muro · '+b+m,p:{t,h:t===.3?3:t===.2?2.8:2.7},mt,tags:/brick|block|stone/.test(mt)?'mampostería masonry':''});
   }
  }else if(g==='roofs'){
   const mats={flatroof:['concrete','gravel','grass','tile'],pergola:['wood','metal','concrete'],vault:['concrete','brick','metal'],shed:['metal','glass','rooftile','wood']}[o]||['rooftile','metal','terracotta','concrete'];
   for(const mt of mats){
    const [a,b]=MATS[mt],p=fresh(o).p;
    if(o==='flatroof'){p.v=mt==='grass';p.b=p.v?.32:mt==='concrete'?0:.2}
    list.push({o,g,en:en+' · '+a,es:es+' · '+b,p,mt,tags:'cubierta techo roof'});
   }
  }else if(o==='column'||o==='beam'){
   for(const [s,a,b] of PIECES[o].params.find(q=>q.key==='s').opts){
    const steel=['i','h','truss'].includes(s);
    for(const mt of steel?['metal']:['concrete','wood','metal']){
     list.push({o,g,en:en+' · '+a+' · '+MATS[mt][0],es:es+' · '+b+' · '+MATS[mt][1],p:{...fresh(o).p,s},mt});
    }
   }
  }else list.push({o,g,en,es,p:fresh(o).p,...(o==='railing'||o.startsWith('rail-')?{tags:'baranda pasamanos railing handrail'}:{})});
 }
 return list;
}
export function mountPalette(A,ed,blocks,detail){
 const {t}=A,rows=catalogue(),key='axo-bim-panel-1';
 const groups=[['','All styles','Todos los estilos'],['families','Parametric families','Familias paramétricas'],['wall','Walls','Muros'],['door','Doors','Puertas'],['window','Windows','Ventanas'],['handrails','Railings & handrails','Barandas y pasamanos'],...GROUPS];
 let floating;
 function panel({kind='',choose=null}={}){
  let page=0,cat=kind,per=12;
  const modal=!!choose,box=el(modal?'dialog':'section',{className:'bim-palette'});
  const title=t('BIM · Styles','BIM · Estilos');
  box.setAttribute('aria-label',title);
  const close=()=>{if(modal){box.close();box.remove()}else box.hidden=true};
  const hide=button('−',()=>{box.classList.toggle('compact');hide.textContent=box.classList.contains('compact')?'+':'−';clamp()});
  hide.title=t('Minimize','Minimizar');
  const x=button('×',close);x.title=t('Close','Cerrar');
  const head=el('div',{className:'bim-head'},el('strong',{textContent:title}),...(modal?[]:[hide]),x);
  const query=el('input',{type:'search',placeholder:t('Search models…','Buscar modelos…')});
  query.setAttribute('aria-label',query.placeholder);
  const select=el('select');select.setAttribute('aria-label',t('Category','Categoría'));
  const grid=el('div',{className:'bim-tiles'}),count=el('span',{'ariaLive':'polite'}),
   prev=button('‹',()=>{page--;draw()}),next=button('›',()=>{page++;draw()});
  prev.title=t('Previous','Anterior');next.title=t('Next','Siguiente');
  const nav=el('div',{className:'bim-pages'},prev,count,next);
  const op=el('select'),finish=el('select'),measure=(en,es)=>{const i=el('input',{type:'number',min:0,max:14,step:.05,placeholder:t(en,es)});i.setAttribute('aria-label',t(en,es));i.style.minWidth='0';i.style.width='100%';return i},width=measure('Width (m)','Ancho (m)'),height=measure('Height (m)','Alto (m)'),filters=el('div',{className:'bim-filters'},op,finish,width,height);
  const hint=el('small',{textContent:t('Closed parametric models. Dimensions are insertion presets; replacements retain the hosted opening size.','Modelos paramétricos cerrados. Medidas de inserción; los recambios conservan el tamaño del vano.')});hint.style.display='block';hint.style.marginTop='4px';
  const category=el('div',{className:'bim-category'},select,filters,hint);
  function options(){
   filters.hidden=!['door','window'].includes(cat);hint.hidden=filters.hidden;hint.style.display=filters.hidden?'none':'block';
   if(filters.hidden){op.value='';finish.value='';width.value='';height.value='';return}
   const fill=(field,rows,title)=>{
    const value=field.value;
    field.replaceChildren(new Option(title,''),...rows.map(([k,es,en])=>new Option(t(en,es),k)));
    field.setAttribute('aria-label',title);
    if(rows.some(([k])=>value===k))field.value=value;
   };
   fill(op,[['modern','Modernas','Modern'],['standard','Clásicas','Classic'],...(cat==='door'?DOOR_MODELS:WINDOW_MODELS)],t('Opening','Apertura'));
   fill(finish,FIN,t('Finish','Acabado'));
  }
  function kinds(){
   const cats=modal&&['column','beam'].includes(kind)?[[kind,PIECES[kind].en,PIECES[kind].es]]:modal?groups.filter(([k])=>kind==='furn'?['furniture','bath'].includes(k):k===kind):groups;
   select.replaceChildren(...cats.map(([k,en,es])=>new Option(t(en,es),k)));
   if(kind==='furn')select.prepend(new Option(t('Furniture and fixtures','Muebles y artefactos'),'furn'));
   select.value=cat;options();
  }
  function draw(){
   const q=norm(query.value).trim().split(/\s+/);
   const fits=(n,v)=>!n.value||Math.abs(+n.value-v)<.005;
   const show=rows.filter(v=>(!op.value||v.operation===op.value)&&(!finish.value||v.finish===finish.value)&&fits(width,v.p?.w)&&fits(height,v.p?.h)&&(!cat||cat==='families'&&(['door','window'].includes(v.o)||v.g==='stairs')||v.o===cat||cat==='handrails'&&(v.o.startsWith('rail-')||v.o==='railing')||cat===v.g||cat==='furn'&&['bath','furniture'].includes(v.g))&&q.every(a=>norm(v.en+' '+v.es+' '+v.o+' '+(v.tags||'')).includes(a)));
   page=Math.max(0,Math.min(page,Math.ceil(show.length/per)-1));
   if((!cat||cat==='families')&&!query.value.trim()){
    const picks=['wall','window','door','stair-u','rail-wood','gable','column','beam','cocinaL','sofaIzq','vanitoryDoble','parrilla'];
    const top=picks.map(k=>show.find(v=>v.o===k)).filter(Boolean);
    show.splice(0,show.length,...top,...show.filter(r=>!top.includes(r)));
   }
   const start=page*per;
   grid.replaceChildren(...show.slice(start,start+per).map(v=>{
    const name=t(v.en,v.es),b=button('',()=>{
     if(choose){close();choose(v);return}
     ed.arm(v.o,v.p,v.mt);
     for(const a of grid.children)a.setAttribute('aria-pressed',String(a===b));
     if(innerWidth<720&&!box.classList.contains('compact'))hide.click();
    });
    b.title=name;b.setAttribute('aria-label',name);
    if(['door','window'].includes(v.o)){b.dataset.modelId=v.id;b.append(elevation({...v.p,door:v.o==='door'},v.p.st,A.spec.ink));}
    else{
     const im=el('img',{alt:'',loading:'lazy'});b.append(im);
     ed.pic(v.o,v.p,v.mt).then(src=>{if(b.isConnected)im.src=src}).catch(()=>im.remove());
     if(v.mt)b.style.borderBottom='5px solid '+MATS[v.mt][3];
    }
    b.append(el('span',{textContent:name}));if(['door','window'].includes(v.o))b.append(el('small',{textContent:v.p.w.toFixed(2)+' × '+v.p.h.toFixed(2)+' m'}));return b;
   }));
   if(!show.length)grid.append(t('No matches','Sin resultados'));
   grid.scrollTop=0;prev.disabled=!page;next.disabled=start+per>=show.length;
   count.textContent=show.length?[(start+1)+'–'+Math.min(start+per,show.length),show.length].join(' / '):'0';
  }
  const reset=()=>{page=0;draw()};
  op.onchange=finish.onchange=query.oninput=width.oninput=height.oninput=reset;
  select.onchange=()=>{cat=select.value;query.value=op.value=finish.value=width.value=height.value='';options();reset()};
  const shortcuts=el('div',{className:'bim-shortcuts'},...['wall','door','window'].map(o=>button(t(PIECES[o].en,PIECES[o].es),()=>{select.value=o;select.onchange()})));
  box.append(head,query,...modal?[]:[shortcuts],category,grid,nav);
  if(!modal)box.append(el('div',{className:'bim-links'},button('Blocks 3D',blocks),button(t('Detailed','Detallados'),detail)));
  document.body.append(box);kinds();draw();
  for(const k of ['keydown','keyup','pointerdown','wheel'])box.addEventListener(k,e=>{e.stopPropagation();if(k==='keydown'&&e.key==='Escape'&&!modal){ed.arm(null);box.hidden=true}});
  if(modal){box.oncancel=e=>{e.preventDefault();close()};box.showModal();query.focus();return}
  let drag=null;
  function clamp(){
   if(box.hidden)return;
   const r=box.getBoundingClientRect();
   box.style.left=Math.min(innerWidth-r.width-4,Math.max(4,r.left))+'px';
   box.style.top=Math.min(innerHeight-r.height-4,Math.max(4,r.top))+'px';
  }
  const save=()=>{clamp();if(box.hidden||box.classList.contains('compact'))return;
   try{const {x,y,width,height}=box.getBoundingClientRect();localStorage.setItem(key,JSON.stringify({left:x,top:y,width,height}))}catch{}
  };
  try{const data=JSON.parse(localStorage.getItem(key));for(const k of ['left','top','width','height'])if(Number.isFinite(data?.[k]))box.style[k]=data[k]+'px'}catch{}
  head.onpointerdown=e=>{if(e.button||e.target.closest('button'))return;drag=[e.clientX-box.offsetLeft,e.clientY-box.offsetTop];head.setPointerCapture(e.pointerId)};
  head.onpointermove=e=>{if(!drag)return;box.style.left=e.clientX-drag[0]+'px';box.style.top=e.clientY-drag[1]+'px';clamp()};
  head.onlostpointercapture=()=>{drag=null;save()};
  new ResizeObserver(save).observe(box);addEventListener('resize',clamp);
  return {open(o){box.hidden=false;box.classList.remove('compact');hide.textContent='−';cat=o.kind||'';query.value=op.value=finish.value='';kinds();reset();clamp()},words(){head.firstChild.textContent=t('BIM · Styles','BIM · Estilos');query.placeholder=t('Search models…','Buscar modelos…');query.setAttribute('aria-label',query.placeholder);[...shortcuts.children].forEach((b,i)=>{const p=PIECES[['wall','door','window'][i]];b.textContent=t(p.en,p.es)});box.lastChild.lastChild.textContent=t('Detailed','Detallados');kinds();draw()}};
 }
 const open=(o={})=>{if(o.choose)return panel(o);if(floating)floating.open(o);else floating=panel(o)};
 open.words=()=>floating?.words();return open;
}
