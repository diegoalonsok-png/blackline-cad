import {nominal,variant,isFin,isRoof as baseRoof,parts,cutList,designUrl} from './pavilion.mjs?v=2';
import {pines} from './pines.mjs?v=1';

const isRoof = r => baseRoof(r) || /^(Cubierta |Pérgola |Dintel de galería)/.test(r.name);
const hasPool = records => records.some(r=>r.name==='Espejo de agua');

const es = () => document.documentElement.lang === 'es';
const text = (en,local) => es() ? local : en;
const fmt = (n, digits=0) => n.toLocaleString(es()?'es-AR':'en-US',{
  minimumFractionDigits:digits, maximumFractionDigits:digits
});
const color = (r,kind) => {
  if (isFin(r)) return 0xe3a866;
  if (kind === 'window') return 0x608fa6;
  if (kind === 'door') return 0x996e45;
  return ({'wood-walnut':0x946446,deck:0xb18252,'wood-oak':0xd8af7c,plaster:0xf2f0ea,
    stone:0x93816d,slate:0x524d48,travertine:0xcebaa2,
    'color-black':0x302c2b,'color-blue':0x267782,'color-ivory':0xeee6d4,concrete:0xc6c6c3,'concrete-form':0xd0cdc6})[r.ifcMaterial] || 0xbec3c8;
};

function drawPlan(view,records) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox',hasPool(records)?'-6.35 -4 15.65 12.8':'-6.65 -3.85 13.3 8.75');
  const extended=hasPool(records);
  for (const r of records.filter(r => !isRoof(r))) {
    for (const p of parts(r)) {
      if (r.type === 'wall' && (p.z-p.h/2 > 1.4 || p.z+p.h/2 < 1.4)) continue;
      const rect = document.createElementNS(svg.namespaceURI,'rect');
      const finish = r.type==='slab' && !extended ? '#30353b' : '#' + color(r,p.kind).toString(16).padStart(6,'0');
      for (const [k,v] of Object.entries({x:p.x-p.w/2,y:-p.d/2,width:p.w,height:p.d,
        fill:finish,stroke:'#11151b','stroke-width':.012,
        transform:'translate('+r.x+' '+(-r.y)+') rotate('+(-r.rot)+')'})) rect.setAttribute(k,v);
      svg.append(rect);
    }
  }
  view.replaceChildren(svg);
}

async function scene(view,orbit,update) {
  const T = await import('/assets/three-cad3d-r160.module.js');
  const canvas = document.createElement('canvas');
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const world = new T.Scene(), group = new T.Group();
  const camera = new T.OrthographicCamera(-8,8,6,-6,.1,100);
  camera.up.set(0,0,1);
  const sun = new T.DirectionalLight(0xfff3da,2.25);
  sun.position.set(6,-6,12);
  world.add(group,sun,new T.AmbientLight(0xeaf1ff,1.4));
  const cube = new T.BoxGeometry(1,1,1);
  const edges = new T.EdgesGeometry(cube);
  const ink = new T.LineBasicMaterial({color:0x282b2f,transparent:true,opacity:.4});
  const finishes = new Map();
  let previous;
  function draw(records,lift) {
    if (!canvas.isConnected) view.replaceChildren(canvas);
    if (!view.clientWidth || !view.clientHeight) return;
    const ratio = view.clientWidth / view.clientHeight;
    const extended = hasPool(records);
    const width = extended ? Math.max(19.5,(lift?15:13.2)*ratio) : Math.max(15.4,(lift?13.1:10.65)*ratio);
    const a = Number(orbit.value)*Math.PI/180, z=lift?3.05:1.65;
    Object.assign(camera,{left:-width/2,right:width/2,top:width/ratio/2,bottom:-width/ratio/2});
    const cx=extended?1.45:0, cy=extended?-2.35:0, target=extended?z+.32:z;
    camera.position.set(cx+19*Math.cos(a),cy+19*Math.sin(a),target+(extended?7.5:10));
    camera.lookAt(cx,cy,target);
    camera.updateProjectionMatrix();
    renderer.setSize(view.clientWidth,view.clientHeight,false);
    if(previous?.records!==records || previous?.lift!==lift) {
      previous={records,lift};
      group.clear();
      for (const r of records) {
        const g=new T.Group();
        g.position.set(r.x,r.y,r.z+(lift && isRoof(r)?2.8:0));
        g.rotation.z=r.rot*Math.PI/180;
        for(const p of parts(r)){
          const tone=color(r,p.kind);
          if(!finishes.has(tone)) finishes.set(tone,new T.MeshStandardMaterial({
            color:tone,roughness:.78,transparent:p.kind==='window',opacity:p.kind==='window'?.62:1
          }));
          const mesh=new T.Mesh(cube,finishes.get(tone));
          mesh.scale.set(p.w,p.d,p.h);
          mesh.position.set(p.x,0,p.z);
          mesh.add(new T.LineSegments(edges,ink));
          g.add(mesh);
        }
        group.add(g);
      }
    }
    renderer.render(world,camera);
  }
  let drag;
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    drag = {x:e.clientX,angle:+orbit.value};
  };
  canvas.onlostpointercapture = () => { drag=null; };
  canvas.onpointermove = e => {
    if(!drag)return;
    orbit.value=String(Math.round(drag.angle-(e.clientX-drag.x)*.55));
    update();
  };
  return draw;
}

function download(blob,name) {
  const a=document.createElement('a');
  a.download=name;
  a.href=URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),30000);
}
const modelBlob = study => new Blob([JSON.stringify(study.model)],{type:'application/json'});

// Use the editor's existing single-file transfer and isolated sample backup.
// Only a random, one-use key crosses the URL. The model stays in this browser.
function transfer(study,link,status,name) {
  const id=crypto.randomUUID();
  const channel=new BroadcastChannel('blackline-convert-file-v1');
  const blob=modelBlob(study);
  link.href='/?example=pabellon&convertFile='+id;
  status.textContent=text('Keep this tab open while the editor loads.','Dejá esta pestaña abierta mientras carga el editor.');
  const expire=setTimeout(() => {
    channel.close();
    status.textContent=text('For manual import, download the 3DJSON file.','Para importar manualmente, descargá el archivo 3DJSON.');
  },30000);
  channel.onmessage=({data:m}) => {
    if(m?.type!=='request' || m.id!==id || typeof m.request!=='string')return;
    channel.postMessage({type:'file',id,request:m.request,dim:'3d',name,blob});
    clearTimeout(expire);
    channel.close();
    status.textContent=text('Model sent to the editor.','Modelo enviado al editor.');
  };
}

export async function start(dialog) {
  const response=await fetch('/assets/pabellon.3djson?v=20261217');
  if(!response.ok)throw new Error('Pavilion missing');
  const base=await response.json(), house=pines(base);
  let source=house;
  const el=id=>dialog.querySelector('#'+id);
  const view=el('modelView'), status=el('transfer');
  const linkField=el('designUrl'), feedback=el('copyResult');
  const canTransfer=typeof BroadcastChannel==='function' && !!globalThis.crypto?.randomUUID;
  const manualImport=()=>text('Download 3DJSON and open it in the 3D editor.','Descargá el 3DJSON y abrilo en el editor 3D.');
  const fields=['count','depth','angle'].map(el);
  let original=variant(source,nominal);
  let current=original,compare=false,plan=true,raised=false,render;
  const selected=()=>compare?original:current;
  const fileName=()=>source===house?'Blackline-Casa-Pinos.3djson':'Blackline-Pavilion.3djson';
  dialog.querySelector('.bench').hidden=false;
  const press=(id,v)=>el(id).setAttribute('aria-pressed',String(v));
  function redraw() {
    if(!dialog.open)return;
    const {model}=selected();
    const flat=plan || !render;
    press('topView',flat);
    press('iso',!flat);
    press('lift',raised && !flat);
    el('lift').hidden=flat;
    dialog.querySelector('.orbit').hidden=flat;
    view.setAttribute('aria-label',(source===house?text('Casa Pinos with ','Casa Pinos con '):text('Pavilion with ','Pabellón con '))+selected().fins.length+text(' fins',' parasoles'));
    if(flat)drawPlan(view,model.records);
    else render(model.records,raised);
  }
  function update() {
    const study=selected(), f=study.fins[0];
    press('original',compare);
    press('design',!compare);
    dialog.querySelector('fieldset').disabled=compare;
    const values=[study.fins.length,Math.round(f.w*1000),f.rot];
    fields.forEach((input,i)=>{
      input.value=values[i];
      dialog.querySelector('output[for="'+input.id+'"]').value=values[i]+['',' mm','°'][i];
    });
    el('spacing').textContent=fmt(study.step*1000,1)+' mm';
    el('volume').textContent=fmt(study.volume,4)+' m³';
    el('delta').textContent=(study.delta>0?'+':'')+fmt(study.delta,1)+' %';
    status.textContent=canTransfer?'':manualImport();
    feedback.textContent='';
    linkField.hidden=true;
    linkField.value='';
    redraw();
  }
  fields.forEach(input=>input.oninput=()=>{
    current=variant(source,Object.fromEntries(fields.map(f=>[f.id,Number(f.value)])));
    update();
  });
  el('reset').onclick=()=>{
    current=original; compare=false; raised=false; plan=!render; el('orbit').value=-59; update();
  };
  el('original').onclick=()=>{compare=true;update();};
  el('design').onclick=()=>{compare=false;update();};
  el('topView').onclick=()=>{plan=true;redraw();};
  el('iso').onclick=()=>{plan=false;redraw();};
  el('lift').onclick=()=>{raised=!raised;redraw();};
  el('orbit').oninput=redraw;
  el('saveModel').onclick=()=>download(modelBlob(selected()),fileName());
  el('saveCsv').onclick=()=>download(new Blob([cutList(selected())],{type:'text/csv;charset=utf-8'}),'Blackline-Parasoles.csv');
  el('copyDesign').onclick=async()=>{
    const study=selected();
    const href=designUrl(window.location.href,document.documentElement.lang,study)
      .replace('#pabellon=',source===house?'#pinos=':'#pabellon=');
    try {
      await navigator.clipboard.writeText(href);
      if(study===selected()) feedback.textContent=text('Link copied.','Enlace copiado.');
    } catch {
      if(study!==selected())return;
      linkField.value=href;
      linkField.hidden=false;
      linkField.focus();
      linkField.select();
      feedback.textContent=text('Copy this link to share the model.','Copiá este enlace para compartir el modelo.');
    }
  };
  const send=el('sendModel');
  if(canTransfer){
    send.onclick=event=>{
      try {transfer(selected(),send,status,fileName());}
      catch {event.preventDefault();status.textContent=manualImport();}
    };
  } else {
    send.hidden=true;
  }
  el('iso').disabled=true;
  let chosePlan=false;
  el('topView').addEventListener('click',()=>{chosePlan=true;});
  scene(view,el('orbit'),redraw).then(draw=>{
    render=draw;
    plan=chosePlan;
    el('iso').disabled=false;
    redraw();
  }).catch(()=>{
    el('iso').hidden=true;
    el('planNote').hidden=false;
    plan=true;
    redraw();
  });
  if('ResizeObserver' in window)new ResizeObserver(redraw).observe(view);
  return design=>{
    const next=design && location.hash.startsWith('#pabellon=') ? base : house;
    el('studioTitle').textContent=next===house?text('Casa Pinos · Sunshades','Casa Pinos · Parasoles'):text('Pavilion · Sunshades','Pabellón · Parasoles');
    if(source!==next) {
      source=next;
      current=original=variant(source,nominal);
      raised=compare=false;
    }
    if(design){
      current=variant(source,design);
      compare=false;
    }
    update();
  };
}
