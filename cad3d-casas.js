/* CAD2D3D · Casas de ejemplo en CAD3D BIM (23 dic 2026): modelos completos y editables; Casa Pilar es paramétrica. */
(function(global){
'use strict';
const EN=()=>{try{return global.BlacklineUILanguage?.getLanguage?.()!=='es'}catch(e){return true}},L=(es,en)=>EN()?en:es,VER='?v=1';
const LIST=[
 {k:'patio',file:'patio.mjs',es:'Casa del patio',en:'Courtyard house',des:'Dos plantas, caja en voladizo, terraza y pileta',den:'Two storeys, cantilevered volume, terrace and pool',view:[-2.05,.24,33,0,-2,2.6],sun:[205,36]},
 {k:'pilar',file:'pilar.mjs',es:'Casa Pilar',en:'Pilar house',des:'Pabellón de una planta, paramétrico, levantado de su plano DWG',den:'Single-storey pavilion, parametric, raised from its DWG plan',view:[1.05,.28,46,17,2,1],sun:[150,36]},
 {k:'pabellon',json:'/assets/pabellon.3djson?v=20261217',es:'Pabellón',en:'Pavilion',des:'Una sala, parasoles y espejo de agua, para empezar de a poco',den:'One room, fins and a water mirror, to start small',view:[-1.15,.2,19,0,-.5,1.6]}];
let C=null,box=null,cur=null,mod=null,params={},ids=[],timer=0,ask=null,busy=false;
const css=`#cad3dLab .v3dHomes{position:absolute;right:12px;top:76px;z-index:7;width:300px;max-width:calc(100% - 24px);max-height:calc(100% - 90px);overflow:auto;box-sizing:border-box;padding:14px;border-radius:14px;background:#0f161cf5;border:1px solid #45596880;box-shadow:0 12px 40px #0007;color:#dde6eb;font:400 12px/1.45 Inter,Arial,sans-serif;scrollbar-width:thin}
#cad3dLab .v3dHomes[hidden]{display:none}#cad3dLab .v3dHomes h3{margin:0;font:600 14px/1.3 Inter,Arial,sans-serif;color:#fff;letter-spacing:0;text-transform:none}#cad3dLab .v3dHomes header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
#cad3dLab .v3dHomes button{all:unset;box-sizing:border-box;cursor:pointer;padding:8px 11px;border-radius:9px;background:#22303a;color:#eef4f7;font-size:12px;text-align:center}#cad3dLab .v3dHomes button:hover{background:#30434f}
#cad3dLab .v3dHomes .card{display:block;width:100%;padding:0;overflow:hidden;text-align:left;margin-bottom:10px}#cad3dLab .v3dHomes .card img{display:block;width:100%;aspect-ratio:16/8;object-fit:cover}#cad3dLab .v3dHomes .card span{display:block;padding:9px 11px 11px;color:#b4c1c9}#cad3dLab .v3dHomes .card b{display:block;color:#fff;font-weight:600;font-size:13px}#cad3dLab .v3dHomes .card[aria-pressed=true]{outline:2px solid #8fd3ea}
#cad3dLab .v3dHomes :is(button,input,select):focus-visible{outline:2px solid #8fd3ea;outline-offset:1px}
#cad3dLab .v3dHomes label.r{display:grid;grid-template-columns:104px 1fr 50px;align-items:center;gap:8px;margin:9px 0;color:#dde6eb;font-size:12px}#cad3dLab .v3dHomes label.r input{width:100%;margin:0;accent-color:#8fd3ea}#cad3dLab .v3dHomes label.r select{all:unset;box-sizing:border-box;grid-column:2/-1;padding:7px 9px;border-radius:8px;background:#22303a;color:#fff;cursor:pointer}#cad3dLab .v3dHomes option{color:#111;background:#fff}#cad3dLab .v3dHomes output{text-align:right;font-variant-numeric:tabular-nums}
#cad3dLab .v3dHomes label.c{display:flex;gap:8px;align-items:center;margin:10px 0;color:#dde6eb;font-size:12px}#cad3dLab .v3dHomes label.c input{margin:0;accent-color:#8fd3ea}#cad3dLab .v3dHomes p{margin:0 0 10px;color:#b4c1c9}#cad3dLab .v3dHomes .two{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}#cad3dLab .v3dHomes .main{background:#dbe9f0;color:#0d1a22;font-weight:600}
@media(max-width:760px){#cad3dLab .v3dHomes{left:8px;right:8px;width:auto;max-width:none;top:auto;bottom:8px;max-height:62%}}`;
const val=(v,q)=>v.toFixed(2).replace('.',EN()?'.':',')+' '+q.u;
const mine=()=>ids.length&&ids.some(i=>C.records.some(r=>r.id===i));
async function open(k,sure){
 const h=LIST.find(x=>x.k===k);if(!h||busy)return false;
 if(C.records.length&&!mine()&&!sure){ask=k;draw();return false}
 busy=true;ask=null;draw();
 try{if(h.json){const r=await fetch(h.json);if(!r.ok)throw Error(r.status);const doc=await r.json();mod={[k]:()=>doc}}else mod=await import('/casas/'+h.file+VER);const fresh=cur!==k||!mine();cur=k;if(fresh)params=mod.clean?mod.clean({}):{};
  global.BlacklineCAD3DViews?.set?.('model',true);ids=C.example(mod[k](params));C.setMode('perspective','perspective');const v=h.view;C.orbit.az=v[0];C.orbit.el=v[1];C.orbit.dist=v[2];C.target.set(v[3],v[4],v[5]);if(h.sun)C.setSun?.(...h.sun);C.apply();
  C.text(L(h.es+' · cada muro, abertura y mueble se puede editar · Deshacer vuelve al modelo anterior',h.en+' · every wall, opening and piece of furniture can be edited · Undo returns to the previous model'))}
 catch(e){console.warn('CASAS',e);C.text(L('No se pudo abrir la casa. Probá de nuevo.','The house could not be opened. Try again.'))}
 busy=false;draw();return true;
}
function rebuild(){clearTimeout(timer);timer=setTimeout(()=>{if(mod&&mine()){ids=C.example(mod[cur](params),ids);C.shadows()}},60)}
function draw(){
 if(!box)return;let h=`<header><h3>${L('Modelos para probar','Models to try')}</h3><button type="button" data-x aria-label="${L('Cerrar','Close')}">✕</button></header>`;
 if(ask)h+=`<p role="alert">${L('Ya tenés un modelo abierto. La casa lo reemplaza; con Deshacer volvés al tuyo.','You already have a model open. The house replaces it; Undo brings yours back.')}</p><div class="two" style="margin-bottom:12px"><button type="button" class="main" data-sure>${L('Reemplazar','Replace')}</button><button type="button" data-no>${L('Cancelar','Cancel')}</button></div>`;
 const on=mod&&cur&&mine();
 if(on&&mod.PARAMS){h+=`<p>${L('Cambiá una medida y la casa se vuelve a armar.','Change a dimension and the house rebuilds itself.')}</p>`+mod.PARAMS.map(q=>q.toggle?`<label class="c"><input type="checkbox" data-p="${q.k}"${params[q.k]?' checked':''}>${L(q.es,q.en)}</label>`:q.options?`<label class="r">${L(q.es,q.en)}<select data-p="${q.k}">${q.options.map(o=>`<option value="${o[0]}"${o[0]===params[q.k]?' selected':''}>${L(o[1],o[2])}</option>`).join('')}</select></label>`:`<label class="r">${L(q.es,q.en)}<input type="range" data-p="${q.k}" min="${q.min}" max="${q.max}" step="${q.step}" value="${params[q.k]}"><output>${val(params[q.k],q)}</output></label>`).join('')+`<div class="two" style="margin-bottom:14px"><button type="button" data-reset>${L('Medidas del plano','Plan dimensions')}</button><button type="button" data-place>${L('Llevar a su terreno','Place on its site')}</button></div>`}
 h+=LIST.map(x=>`<button type="button" class="card" data-k="${x.k}" aria-pressed="${!!on&&cur===x.k}"${busy?' disabled':''}><img loading="lazy" src="/assets/casas/lista-${x.k}.webp" alt="" width="640" height="320"><span><b>${L(x.es,x.en)}</b>${L(x.des,x.den)}</span></button>`).join('');
 box.innerHTML=h;
}
function mount(){
 C=global.BlacklineCAD3DCore;const view=C?.root?.querySelector('.view');if(!view||!C.renderer)return false;if(box)return true;
 const st=document.createElement('style');st.textContent=css;document.head.append(st);box=document.createElement('section');box.className='v3dHomes';box.hidden=true;box.setAttribute('data-no-cad-translate','');box.setAttribute('aria-label',L('Casas de ejemplo','Example houses'));view.append(box);
 for(const t of ['pointerdown','pointerup','click','dblclick','wheel','contextmenu','keydown'])box.addEventListener(t,e=>e.stopPropagation());
 box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if('x' in d)toggle(false);else if('sure' in d)open(ask,true);else if('no' in d){ask=null;draw()}else if('reset' in d){params=mod.clean({});draw();rebuild()}else if('place' in d){toggle(false);global.BlacklineTerrain?.toggle(true)}else if(d.k)open(d.k)});
 box.addEventListener('input',e=>{const k=e.target.dataset.p;if(!k||!mod?.PARAMS)return;const q=mod.PARAMS.find(x=>x.k===k);params[k]=q.toggle?e.target.checked:q.options?e.target.value:+e.target.value;if(q.u)e.target.nextElementSibling.textContent=val(params[k],q);rebuild()});
 return true;
}
function toggle(show){if(!mount())return;box.hidden=show===undefined?!box.hidden:!show;if(!box.hidden){global.BlacklineTerrain?.toggle(false);draw()}}
global.BlacklineHouses={toggle,open:async k=>{for(let i=0;i<80&&!mount();i++)await new Promise(r=>setTimeout(r,150));if(!mount())return false;return open(k)},get open3d(){return !!box&&!box.hidden}};
let tries=0;(function hook(){const c=global.BlacklineCAD3DCore,v=global.BlacklineCAD3DViews;if(!c||!v){if(tries++<600)setTimeout(hook,100);return}const cmd=c.hooks.command;c.hooks.command=raw=>{if(/^(?:HOUSES|CASAS|EXAMPLES|EJEMPLOS)$/i.test(String(raw).trim())){toggle(true);return true}return cmd?.(raw)};v.refresh?.()})();
})(window);
