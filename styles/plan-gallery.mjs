import {ordered,pageSize} from './plan-catalogue.mjs?v=1';

/** One page of previews at a time, rendered with the same drawing and scale as the main view. */
export function gallery({p,t,es,el,btn,preview,apply,attach,keep,standalone=false}){
  let looks=[],page=0,generation=0,chosen=p.look||'',signature='';
  const box=el('details',{className:'looks',open:!!p.aesthetic}),summary=el('summary',{textContent:t('Aesthetic styles','Estilos Aesthetic')});
  const cards=el('div',{className:'looks-grid',role:'group',ariaLabel:t('Choose a style','Elegí un estilo')});
  const status=el('span',{role:'status'}),prev=btn('‹',()=>move(-1)),next=btn('›',()=>move(1));
  prev.setAttribute('aria-label',t('Previous styles','Estilos anteriores'));
  next.setAttribute('aria-label',t('More styles','Más estilos'));
  const reset=btn(t('Original','Original'),()=>select(''));
  const pager=el('div',{className:'looks-pager'},status,prev,next);
  const bar=el('div',{className:'looks-bar'},reset,pager);
  const tip=el('div',{className:'looks-note',textContent:t('SVG, PNG, JPG and PDF keep the drawing effects. DWG and DXF use CAD colours and layers.','SVG, PNG, JPG y PDF conservan los trazos. DWG y DXF usan colores y capas CAD.')});
  if(standalone){summary.hidden=true;reset.remove()}
  box.append(summary,cards,bar,tip);
  if(attach&&p.example)bar.insertBefore(btn(t('Use my DWG or DXF','Usar mi DWG o DXF'),()=>attach(chosen)),pager);
  function mark(){
    reset.setAttribute('aria-pressed',String(!chosen));
    for(const b of cards.children)b.setAttribute('aria-pressed',String(b.dataset.look===chosen));
  }
  function select(id){
    chosen=id;mark();apply(id);
  }
  function move(delta){
    page+=delta;render();
  }
  async function render(){
    const n=++generation;
    if(!looks.length||!signature||!box.open)return;
    const first=page*pageSize, slice=looks.slice(first,first+pageSize);
    prev.disabled=!page;next.disabled=first+pageSize>=looks.length;
    status.textContent=(first+1)+'–'+(first+slice.length)+' / '+looks.length;
    const items=slice.map((st,i)=>{
      const label=es()?st.es:st.en;
      const b=btn('',()=>select(st.id),'look-tile'),img=el('img',{alt:'',decoding:'async'});
      b.dataset.look=st.id;
      b.title=label;
      b.append(img,el('span',{},el('small',{textContent:String(first+i+1).padStart(2,'0')}),label));
      b.style.setProperty('--paper',st.paper);
      b.setAttribute('aria-busy','true');
      return {st,b,img};
    });
    cards.replaceChildren(...items.map(x=>x.b));mark();
    for(const {st,b,img} of items){
      // Give clicks, scrolling and a newly selected plan priority over the contact sheet.
      await new Promise(ok=>requestAnimationFrame(ok));
      if(n!==generation||!box.open||!box.isConnected)return;
      try{
        const f=await preview(st.id);
        if(n!==generation||!box.open||!box.isConnected)return;
        const url=URL.createObjectURL(new Blob([f.svg],{type:'image/svg+xml'}));
        img.onload=()=>{URL.revokeObjectURL(url);b.removeAttribute('aria-busy')};
        img.onerror=()=>{img.onload();b.disabled=true;img.alt=t('No preview','Sin vista previa')};
        img.src=url;
      }catch{
        b.disabled=true;b.removeAttribute('aria-busy');img.alt=t('No preview','Sin vista previa');
      }
    }
  }
  box.ontoggle=()=>{
    if(!!p.aesthetic===box.open)return;
    p.aesthetic=box.open;keep();render();
  };
  return {box,init(styles){
    looks=ordered(styles);page=Math.max(0,Math.floor(looks.findIndex(s=>s.id===chosen)/pageSize));
  },sync(value,scale){
    chosen=value;
    const key=[p.code,scale,!!p.dims,!!p.blocks].join('|');
    const idx=looks.findIndex(s=>s.id===value);
    const target=idx>=0?Math.floor(idx/pageSize):page;
    if(key!==signature||page!==target){signature=key;page=target;render()}
    mark();
  }};
}
