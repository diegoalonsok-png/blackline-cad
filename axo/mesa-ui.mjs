import {pieceOrder} from './pedido-pieza.mjs';
import {PIECES,fresh} from './pieces.mjs';
const linear=o=>o==='wall'||o==='beam'||o==='railing'||o?.startsWith('rail-'),furn=o=>['bath','furniture'].includes(PIECES[o]?.g);
const group=o=>o==='railing'||o.startsWith('rail-')?'handrails':furn(o)?'furn':PIECES[o]?.g==='stairs'?'stairs':o;
export function controls({desk,plan,at,commit,t,btn,el}){
 let active=desk.initial,first=null,index=-1,bar;
 const info=el('p',{role:'status'}),command=el('input',{type:'search',placeholder:t('Add a window 1.5 × 1.2','Agregá una ventana de 1,50 × 1,20')});
 command.setAttribute('aria-label',t('Foreman command','Pedido al Capataz'));
 const form=el('form',{},command,btn(t('Go','Usar'),run));
 function run(){
  const v=pieceOrder(command.value,true);
  if(v)set(v);else info.textContent=t('Name an object, e.g. a sliding door.','Escribí un objeto, por ejemplo puerta corrediza.');
 }
 form.onsubmit=e=>{e.preventDefault();run()};
 const row=el('div',{className:'tools'}),options=el('div',{className:'options'});
 bar=el('div',{className:'desk-tools'},el('h3',{textContent:t('Place on plan','Colocar en la planta')}),form,row,options,info);
 const name=o=>t(PIECES[o].en,PIECES[o].es);
 function set(v){
  plan.querySelector('[data-start]')?.remove();active=v;first=null;draw();
 }
 function choose(v){desk.styles({kind:group(v.o),choose:q=>set({...q,swap:v.swap,r:v.r})})}
 function draw(){
  const v=active;
  row.replaceChildren(...['window','door','wall','sofa','column','beam','ustair','railing'].map(o=>{
   const on=v&&group(o)===group(v.o),b=btn(o==='sofa'?t('Furniture','Mueble'):o==='ustair'?t('Stair','Escalera'):name(o),()=>set(on?null:fresh(o)));
   b.setAttribute('aria-pressed',String(!!on));return b;
  }));
  const svg=plan.querySelector('svg');if(svg)svg.style.cursor=v?'crosshair':'pointer';
  options.replaceChildren();
  info.textContent=t('Click a window to swap it or a door to change its swing.','Tocá una ventana para cambiarla o una puerta para girarla.');
  const foot=plan.querySelector('p');
  if(!v){if(foot)foot.textContent=info.textContent;return}
  const {o,p}=v,host=o==='door'||o==='window',stair=PIECES[o].g==='stairs';
  if(host||['wall','column','beam'].includes(o)||furn(o)||stair)options.append(btn(t('Models…','Modelos…'),()=>choose(v)));
  if(furn(o)||host){
   const change=btn(t('Replace','Reemplazar'),()=>{v.swap=!v.swap;draw()});
   change.setAttribute('aria-pressed',String(!!v.swap));options.append(change);
  }
  if(!linear(o)&&!host&&!v.swap)options.append(btn('↻ '+(v.r||0)+'°',()=>{v.r=((v.r||0)+90)%360;draw()}));
  options.append(btn(t('Finish','Terminar'),()=>set(null)));
  if(!v.swap)for(const key of host?(o==='window'?['w','h','sill']:['w','h']):o==='wall'?['t']:stair?['h']:o==='column'?['w']:o==='beam'?['d','h']:[]){
   const param=PIECES[o].params.find(q=>q.key===key);if(!param)continue;
   const input=el('input',{type:'text',inputMode:'decimal',value:String(p[key]??param.def)});
   input.onchange=()=>{const n=Number(input.value.replace(',','.'));if(Number.isFinite(n)&&n>=param.min&&n<=param.max)p[key]=n;input.value=p[key]??param.def};
   options.append(el('label',{},t(param.en,param.es)+' (m)',input));
  }
  const hint=v.swap?t('Click the existing object.','Tocá el elemento a reemplazar.'):linear(o)?first?t('Click the endpoint.','Marcá el vértice final.'):t('Click the start and end vertices.','Marcá el vértice inicial y el final.'):host?t('Click on a clear wall segment.','Tocá un tramo libre de muro.'):t('Click the insertion point.','Tocá el punto de inserción.');
  info.textContent=(v.en?t(v.en,v.es):name(o))+' · '+hint;if(foot)foot.textContent=hint;
 }
 function locate(e){
  const g=plan.querySelector('svg>g'),m=g?.getScreenCTM();if(!m)return;
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()),raw=[pt.x,pt.y];
  if(!linear(active?.o)&&active?.o!=='column')return raw;
  return desk.snap(at(),raw,(x,y)=>{const q=new DOMPoint(x,y).matrixTransform(m);return [q.x,q.y]},e.clientX,e.clientY);
 }
 function place(v,q,end){
  if(commit(v,q,end)){set(null);return}
  info.textContent=t('No change. Check the space, layer lock and floor.','Sin cambios. Revisá el espacio libre, la capa y el piso.');
 }
 function click(e){
  if(!e.target.closest?.('svg'))return false;
  const q=locate(e);if(!q)return false;
  if(!active){
   const hit=desk.hit(at(),q);if(!hit||hit.o.door)return false;
   desk.styles({kind:'window',choose:v=>place({...v,swap:true},q)});return true;
  }
  if(linear(active.o)&&!first){first=q;draw();const g=plan.querySelector('svg>g'),m=document.createElementNS('http://www.w3.org/2000/svg','circle');for(const [k,x] of Object.entries({cx:q[0],cy:q[1],r:.12,fill:'#168050','data-start':'1'}))m.setAttribute(k,x);g.append(m);return true}
  place(active,first||q,first?q:null);return true;
 }
 function action(e,act){
  const o=e.missingRoom!==undefined?'door':e.tool;
  if(!o)return false;
  const offer=desk.suggest(at(),e);
  if(offer)act.append(btn(t('Try here','Probar acá'),()=>place(offer.v,offer.q)));
  act.append(btn(t('Place by hand','Ubicar a mano'),()=>{set(e.check?.part||fresh(o,{p:e.missingWindow?{w:e.missingWindow.w}:{}}));bar.scrollIntoView({block:'nearest'})}));
  return true;
 }
 return {mount(side){if(index!==at()){index=at();first=null}side.append(bar);draw()},click,action,
  cancel(){if(!active)return false;set(null);return true}};
}
