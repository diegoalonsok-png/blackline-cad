/* Abreviaturas de dos letras habituales en los programas BIM, llevadas a las órdenes de Axo.
   Las que no están acá es porque Axo todavía no tiene esa función: no se responde con otra parecida. */
export const SHORT={wa:'wall',dr:'door',wn:'window',cl:'column',bm:'beam',sb:'slab',li:'line',dl:'line',tx:'text',di:'distance',ll:'level',
 mv:'move',co:'copy',cc:'copy',ar:'array',sc:'scale',mm:'mirror',dm:'mirror',re:'scale',of:'offset',al:'align',sl:'break',de:'erase',ma:'match',cs:'similar',sa:'allsame',
 pn:'pin',up:'unpin',hh:'hideone',eh:'hideone',hi:'isolateone',hc:'hide',vh:'hide',ic:'isolate',hr:'show',vv:'layer',vg:'layer',wf:'lines',hl:'white',sd:'model',pt:'material',pp:'properties',vp:'properties',
 ze:'fit',zf:'fit',zx:'fit',za:'fit',rr:'render',ks:'shortcuts',rc:'repeat'};
/** La orden de Axo para una abreviatura, o nada. */
export const short=w=>Object.hasOwn(SHORT,String(w).toLowerCase())?SHORT[String(w).toLowerCase()]:null;
/** ¿El texto entero es una abreviatura, sola o con medidas? «de» seguido de palabras es una frase. */
export const isShort=q=>{const m=/^([a-z]{2})((?:\s+-?\d*[.,]?\d+)*)(?:\s+([a-záéíóúñ]+))?$/i.exec(String(q).trim());return !!m&&!!short(m[1])&&(!m[3]||/^(?:pt|al|tx)$/i.test(m[1]))};
/* Sobre el dibujo, T F L R B K P Z O son vistas, H esconde los paneles y los números son vistas: esas letras no empiezan una orden. */
const TAKEN=new Set('tflrbkpzoh');
export const starts=l=>!TAKEN.has(l)&&Object.keys(SHORT).some(k=>k[0]===l);
/** Para la ayuda. */
export const CARD='WA DR WN CL SB · MV CC RO MM OF AL AR RE SL DE · MA CS SA PN UP · HH HI HC IC HR VV · DI TX LL · ZE KS RC.';
