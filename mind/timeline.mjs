/* Blackline Mind · línea de tiempo: cada actividad aparece cuando empieza, cuenta sus segundos y queda marcada cuando termina. Sólo muestra lo que de verdad ocurrió. */
const el=(n,o={},...k)=>{const e=Object.assign(document.createElement(n),o);e.append(...k);return e};
/** Segundos como se leen: 0,4 s · 12 s · 1 min 5 s. */
export const span=(ms,es)=>{const s=Math.max(0,ms)/1000;return s<9.95?s.toFixed(1).replace('.',es?',':'.')+' s':s<59.5?Math.round(s)+' s':`${Math.floor(Math.round(s)/60)} min ${Math.round(s)%60} s`};
/** Lista ya terminada, para un chat que se vuelve a abrir: [[texto, ms|null, ok]]. */
export function past(L,{t,es}){const d=el('details',{className:'line'});d.append(el('summary',{textContent:head(L.length,L.reduce((a,x)=>Math.max(a,x[3]||0),0),t,es)}),el('ol',{},...L.map(([x,ms,ok])=>row(x,ms,ok===0?'bad':'done',es))));return d}
const head=(n,ms,t,es)=>t(`Activity: ${n} step${n===1?'':'s'}`,`Actividad: ${n} paso${n===1?'':'s'}`)+(ms?' · '+span(ms,es):'');
const row=(x,ms,state,es)=>el('li',{className:state},el('span',{textContent:x}),el('time',{textContent:ms==null?'':span(ms,es)}));
export function timeline({t,es,clock=()=>performance.now()}){const t0=clock(),title=el('summary'),ol=el('ol'),node=el('details',{className:'line on',open:true},title,ol),live=new Map(),log=[];let over=false;
 const tick=()=>{title.textContent=t('Working','Trabajando')+' · '+span(clock()-t0,es);for(const a of live.values())a.li.lastChild.textContent=span(clock()-a.at,es)};
 const add=(x,ms,state)=>{const li=row(x,ms,state,es);ol.append(li);return li};
 const close=(k,x,ok,ms)=>{const a=live.get(k);if(!a)return false;live.delete(k);const d=ms??clock()-a.at;if(x)a.li.firstChild.textContent=x;a.li.className=ok===false?'bad':'done';a.li.lastChild.textContent=span(d,es);a.rec[0]=x||a.rec[0];a.rec[1]=Math.round(d);a.rec[2]=ok===false?0:1;return true};
 const api={node,
  /** Empieza una actividad. La misma clave con otro texto cierra la anterior. */
  start(k,x){if(over||!x||live.get(k)?.rec[0]===x)return;close(k);if(k!=='main')close('main');const li=add(x,0,'now'),rec=[x,null,1];log.push(rec);live.set(k,{li,at:clock(),rec});tick()},
  /** Termina una actividad; si nunca se anunció, la anota ya terminada. */
  stop(k,x,ok,ms){if(over||close(k,x,ok,ms)||!x)return;log.push([x,ms??null,ok===false?0:1]);add(x,ms,ok===false?'bad':'done')},
  /** Un dato que se conoce en el momento: sin duración. */
  note(x){if(over||!x)return;log.push([x,null,1]);add(x,null,'done')},
  /** Cierra todo y la pliega. stopped: la persona la detuvo o falló. */
  end(stopped){if(over)return log;clearInterval(timer);for(const k of [...live.keys()])close(k,'',!stopped);over=true;const ms=clock()-t0;if(log.length)log.at(-1)[3]=Math.round(ms);node.classList.remove('on');node.open=false;title.textContent=head(log.length,ms,t,es);return log},
  get log(){return log}};
 const timer=setInterval(tick,200);tick();return api}
