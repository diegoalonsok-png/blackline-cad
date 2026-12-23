/* Blackline Axo · del pedido escrito o dictado al modelo, en castellano o inglés. Todo local: la IA sólo entra si esto no alcanza. */
import {TYPES,clean} from './model.mjs';
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[“”"«»]/g,' ').replace(/(\d),(\d)/g,'$1.$2').replace(/²/g,'2').replace(/\s+/g,' ').trim();
const WORDS={un:1,una:1,uno:1,one:1,a:1,dos:2,two:2,tres:3,three:3,cuatro:4,four:4,cinco:5,five:5,seis:6,six:6,siete:7,seven:7,ocho:8,eight:8,nueve:9,nine:9,diez:10,ten:10,once:11,eleven:11,doce:12,twelve:12,quince:15,fifteen:15,veinte:20,twenty:20,treinta:30,thirty:30};
const KINDS=[
 ['plugin',/plug[- ]?in|enchufable|megaestructura|megastructure|archigram|capsul|capsule|ciudad vertical/],
 ['stair',/caracol|spiral|helicoidal|helical/],['factory',/fabrica|factory|nave industrial|galpon|warehouse|sawtooth|dientes de sierra|taller industrial|industrial hall/],
 ['pavilion',/pabellon|pavilion|boveda|vault/],['terraces',/escalonad|aterrazad|stepped|terraced|ziggurat|zigurat/],['block',/manzana|courtyard|bloque con patio|edificio con patio|perimeter block|city block/],
 ['tower',/\btorre|\btower|rascacielos|skyscraper|high[- ]?rise|edificio|building|apartments?\b|departamentos/],['house',/\bcasa|\bhouse|vivienda|\bvilla\b|chalet|cabana|cabin|\bhome\b|bungalow/],
 ['shelf',/biblioteca|estanteria|estante|bookcase|bookshel|shelving|\bshelf|\bshelves/],['sofa',/\bsofa|\bcouch|sillon de/],['chair',/\bsillas?\b|\bchairs?\b|banqueta|\bstool/],['table',/\bmesa|\btable/],
 ['kitchen',/cocina|kitchen/],['bath',/\bbano|bathroom|toilette/],['bedroom',/dormitorio|bedroom|habitacion/],['office',/oficina|estudio|\boffice|\bstudio\b|coworking/],['living',/\bestar\b|living|\bsala\b|salon|lounge/]];
export function kindOf(text){const t=norm(text);
 // «casa con 3 dormitorios» es una casa; «una mesa para 6 con sillas» es una mesa.
 if(/\b(?:casa|house|vivienda|villa|home|cabin|cabana)\b/.test(t)&&!/plug[- ]?in/.test(t))return 'house';
 let best=null,at=1e9;for(const [k,re] of KINDS){const m=re.exec(t);if(!m)continue;if(['plugin','stair','factory','pavilion','terraces','block'].includes(k))return k;if(m.index<at){at=m.index;best=k}}return best}
const N='(\\d+(?:\\.\\d+)?|'+Object.keys(WORDS).join('|')+')';
const val=s=>WORDS[s]??Number(s);
const FIELDS={floors:/pisos?|plantas?|niveles|nivel|floors?|stor(?:ey|ie|y)s?|levels?/,beds:/dormitorios?|habitaciones|habitacion|cuartos?|bed(?:room)?s?/,cranes:/gruas?|cranes?/,cols:/mastiles?|masts?|columnas de (?:libros|estantes)|columns?/,rows:/estantes|shelves/,bays:/bovedas?|vaults?|modulos?|bays?|naves?/,seats:/lugares|personas|people|persons?|seats?|sillas|chairs|comensales|cuerpos|asientos/};
const DIMS=[['w',/(?:de )?(?:ancho|frente|largo)|wide|width|long|length/],['d',/(?:de )?(?:fondo|profundidad|profundo)|deep|depth/],['h',/(?:de )?(?:alto|altura)|tall|high|height/]];
const COLORS=[['cobalt',/\bazul|\bblue|cobalto|cobalt/],['signal',/\broj[oa]|\bred\b/],['leaf',/\bverde|\bgreen/],['ink',/blanco y negro|\bgris|\bgr[ae]y|monocrom|black and white/],['plugin',/colores|colou?rs|multicolor|amarill|yellow/]];
const YES={balcony:/balcon/,pilotis:/pilotis|sobre columnas|elevad[ao]|on (?:columns|stilts)|raised|planta baja libre|open ground/,gable:/dos aguas|a dos aguas|inclinad|pitched|gable/,roof:/\btecho|\bcubierta|\broof/,pool:/pileta|piscina|\bpool/};
/** Aplica un pedido sobre el modelo actual. Devuelve {spec, changes[], fresh, understood}. */
export function apply(text,current){
 const t=norm(text);if(!t)return {spec:current,changes:[],understood:false};
 const kind=kindOf(t),relative=/\b(?:mas|menos|more|less|fewer|another|otr[oa]s?|agreg\w*|suma\w*|add|quita\w*|saca\w*|sacale|quitale|remove|drop|baja\w*|subi\w*|make it|hacel[oa]|hazl[oa]|taller|wider|deeper|shorter|narrower|ponele|ponle|sin|without|no|con|with|cambia\w*|change|gira\w*|twist|ahora|now)\b/.test(t);
 const newType=kind&&(!current||kind!==current.type&&!(relative&&/^(?:sin|without|no|con|with|agreg|add|quita|saca|remove|ponele)/.test(t)&&!/\b(?:quiero|dibuja|haceme|draw|build|make a|una?)\b/.test(t))||kind===current.type&&!relative&&/\b(?:una?|a|an|nuev[ao]|new|otr[ao]|another)\b/.test(t));
 let spec=newType||!current?clean({type:kind||'house',ink:current?.ink,ground:current&&TYPES[current.type].group!=='interior'&&TYPES[kind||'house'].group!=='interior'?current.ground:undefined}):clean(current);const before=JSON.stringify(spec),T=()=>TYPES[spec.type],has=k=>T().params.some(q=>q.key===k),par=k=>T().params.find(q=>q.key===k),hit=new Set();
 const set=(k,v)=>{if(!has(k)||!(typeof v==='boolean'||Number.isFinite(v)))return;hit.add(k);spec.p[k]=v};
 const minus=/\b(?:menos|less|fewer|quita\w*|saca\w*|sacale|quitale|remove|drop|baja\w*|take off|take away)\b/.test(t),plus=/\b(?:mas|more|agreg\w*|suma\w*|add|another|otr[oa]s?|subi\w*|extra|ponele)\b/.test(t);
 for(const [k,re] of Object.entries(FIELDS)){if(!has(k))continue;const m=new RegExp('\\b'+N+'(?: (?:mas|more|extra|menos|less|fewer))? (?:de )?(?:'+re.source+')\\b').exec(t);
  if(m){const v=val(m[1]),d=par(k).unit==='cm'?1:1;if(!newType&&current&&(plus||minus))set(k,spec.p[k]+(minus?-v:v)*d);else set(k,v);continue}
  if(!newType&&current&&(plus||minus)&&new RegExp('\\b(?:'+re.source+')\\b').test(t)&&!(k==='floors'&&/altura/.test(t)))set(k,spec.p[k]+(minus?-1:1)*par(k).step)}
 const cm=k=>par(k)?.unit==='cm';const metres=(v,u,k)=>{const m=/^cm|centim/.test(u||'')?v/100:/^mm/.test(u||'')?v/1000:!u&&cm(k)&&v>10?v/100:v;return cm(k)?m*100:m};
 const by=/(\d+(?:\.\d+)?) ?(cm|mm|m|metros|meters|metres)? ?(?:x|por|by|×) ?(\d+(?:\.\d+)?) ?(cm|mm|m|metros|meters|metres)?(?: ?(?:x|por|by|×) ?(\d+(?:\.\d+)?) ?(cm|mm|m)?)?/.exec(t);
 if(by){const wk=has('w')?'w':'span',u=by[2]||by[4];set(wk,metres(+by[1],u,wk));set('d',metres(+by[3],by[4]||u,'d'));if(by[5])set('h',metres(+by[5],by[6]||u,'h'))}
 for(const [k,re] of DIMS){const m=new RegExp('(\\d+(?:\\.\\d+)?) ?(cm|mm|m|metros|meters|metres|centimetros)? (?:'+re.source+')\\b').exec(t)||new RegExp('\\b(?:'+re.source+') (?:de |of |a |to |: ?)?(\\d+(?:\\.\\d+)?) ?(cm|mm|m|metros|meters|metres|centimetros)?').exec(t);if(!m)continue;
  let key=k;if(k==='h'){if(/piso|floor height|por planta/.test(t)&&has('fh'))key='fh';else if(!has('h')&&has('floors')&&has('fh')){set('floors',Math.max(1,Math.round(+m[1]/spec.p.fh)));continue}else if(!has('h')&&has('back'))key='back'}else if(k==='w'&&!has('w')&&has('span'))key='span';set(key,metres(+m[1],m[2],key))}
 const area=/(\d+(?:\.\d+)?) ?(?:m2|metros cuadrados|square met\w+|sqm|sq m)\b/.exec(t);
 if(area&&has('w')&&has('d')&&!by){const v=+area[1],f=T().group==='house'?spec.p.floors||1:1,r=par('w').def/par('d').def,d=Math.sqrt(v/f/r);set('d',Math.round(d*2)/2);set('w',v/f/clean(spec).p.d)}
 if(area&&!has('w')&&has('span')&&has('d')){const n=spec.p.bays||1;set('d',Math.sqrt(+area[1]/1.5));set('span',+area[1]/clean(spec).p.d/n)}
 const twist=/(\d+(?:\.\d+)?) ?(?:grados|degrees|deg|°)/.exec(t);if(has('twist')&&/gir|twist|torsi|rotat/.test(t))set('twist',twist?+twist[1]:/sin|no |without/.test(t)?0:45);if(twist&&has('turn'))set('turn',+twist[1]);
 const pct=/(\d+) ?(?:%|por ciento|percent)/.exec(t);if(pct)set('fill',+pct[1]);
 if(current&&!newType){const mul=/doble|double|twice/.test(t)?2:/mitad|half/.test(t)?.5:0,step=/mucho|much|bastante/.test(t)?1.5:1.2;
  const go=(k,up)=>{const key=has(k)?k:k==='w'?'span':null;if(key&&!hit.has(key)){const q=par(key),v=spec.p[key]*(up?step:1/step);set(key,up?Math.max(v,spec.p[key]+q.step):Math.min(v,spec.p[key]-q.step))}};
  if(/mas anch|wider|mas larg|longer/.test(t))go('w',true);if(/mas angost|narrower|mas cort|menos anch/.test(t))go('w',false);if(/mas profund|deeper|mas fondo/.test(t))go('d',true);if(/shallower|menos profund|menos fondo/.test(t))go('d',false);
  if(/mas alt[ao]|taller|higher/.test(t))go(has('floors')?'floors':'h',true);if(/mas baj[ao]|shorter|lower|menos alt/.test(t))go(has('floors')?'floors':'h',false);
  if(/mas grande|bigger|larger/.test(t)){go('w',true);go('d',true)}if(/mas chic|mas pequen|smaller/.test(t)){go('w',false);go('d',false)}
  if(mul){const k=/anch|wid/.test(t)?(has('w')?'w':'span'):/fondo|dep/.test(t)?'d':/dormitor|bedroom/.test(t)?'beds':has('floors')?'floors':'w';if(!hit.has(k)||k==='floors')set(k,Number(current.p[k])*mul)}}
 for(const [k,re] of Object.entries(YES)){if(!has(k))continue;const m=re.exec(t);if(!m)continue;const lead=t.slice(Math.max(0,m.index-26),m.index);set(k,!/\b(?:sin|no|without|remove|saca\w*|sacale|quita\w*|quitale|hide|ocult\w*|open|abri\w*|take off)\b(?: \w+){0,2} ?$/.test(lead));if(k==='gable'&&spec.p.gable&&has('roof'))set('roof',true)}
 for(const [ink,re] of COLORS)if(re.test(t)){spec.ink=ink;hit.add('ink');break}
 if(/terreno|cerros|montana|ladera|hills?\b|terrain|slope/.test(t)&&T().group!=='interior'&&T().group!=='object'){spec.ground=/\b(?:sin|without|no)\b/.test(t)?'plate':'hills';hit.add('ground')}
 if(current&&/otra (?:version|variante|opcion)|another (?:version|option)|variation|variante|distint[ao]|shuffle|mezcla/.test(t)){spec.seed=(current.seed*31+17)%99991;hit.add('seed')}
 spec=clean(spec);const changes=[];if(newType||!current)changes.push('type');for(const k of hit)if(k==='ink'||k==='ground'||k==='seed'||spec.p[k]!==undefined)changes.push(k);
 return {spec,changes,fresh:!!(newType||!current),understood:!!(kind&&(newType||!current))||hit.size>0,same:before===JSON.stringify(spec)&&!newType};
}
