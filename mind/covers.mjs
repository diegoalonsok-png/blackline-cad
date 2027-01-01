/* Blackline Mind · carátulas: fondo, colores y tipografía. Los fondos y las paletas de las doce primeras son los de Blackline OS. */
const MONO='ui-monospace,"Roboto Mono",Consolas,monospace',SERIF='Georgia,"Times New Roman",serif';
/** [clave, inglés, español, oscura, fondo, panel, tarjeta, línea, texto, texto suave, acento, tipografía, velo] */
export const COVERS=[
['search','Search, dark','Search oscuro',1,'#101010','#151515','#1b1b1b','#353535','#d7d7d7','#a6a6a6','#d7d7d7','',0],
['light','Search, light','Search claro',0,'#ffffff','#f5f5f5','#f5f5f5','#dddddd','#242424','#666666','#242424','',0],
['blackline','Blackline','Blackline',1,'#0d0f12','#111216','#1d2026','#353a43','#f0f2f5','#a6aeb9','#8dcce0','',.3],
['pro','Pro dark','Pro oscuro',1,'#1e2226','#25292e','#2f353c','#4b535c','#eef1f4','#abb3bc','#4fcfe4','',.3],
['minimal','Minimal','Minimal',1,'#15171a','#1b1d21','#25282d','#3b3f46','#f1efea','#9da3ab','#e3a43a','',.05],
['neon','Neon','Neón',1,'#0d0b16','#15121f','#1f1b2e','#40365e','#f4f1ff','#aaa1ca','#33e0ff','',.25],
['pop','Pop','Pop',0,'#fffdf2','#fffffe','#ffffff','#111112','#111112','#4a4a4a','#c4005f','',.62],
['blueprint','Blueprint','Cianotipia',1,'#0b3160','#0f3b70','#184a84','#5f8fc4','#fffffe','#bdd3ec','#a9dcff',MONO,.35],
['board','Drafting table','Tablero',0,'#f4eee0','#fbf7ec','#fffdf6','#c4b594','#2a2722','#655d4e','#b0302a',SERIF,.35],
['concrete','Concrete','Hormigón',1,'#2a2b2d','#353639','#454649','#5d5e62','#ece9e3','#c4c1bb','#ff9446','',.2],
['bauhaus','Bauhaus','Bauhaus',0,'#f4efe0','#fffbf0','#fffbf0','#1a1a1b','#161617','#504b42','#c8201f','',.55],
['terminal','Terminal','Terminal',1,'#060a06','#0a120a','#112212','#23542a','#b8ffc4','#67c27b','#4dff6a',MONO,.1],
['axonometric','Axonometric','Axonométrico',0,'#ebe9e6','#f7f5f3','#ffffff','#d9a39d','#111112','#5f5855','#c8372d','',.45],
['capsules','Capsules','Cápsulas',0,'#e8dfdb','#fffffe','#ffffff','#1a1a1c','#1a1a1b','#57504d','#cf0a28','',.55],
['section','Building section','Corte de edificio',1,'#1b2430','#202b39','#2a3747','#4a5a6e','#eef2f7','#b4c0cd','#ffb454','',.4],
['city','City fabric','Traza urbana',0,'#f1eee7','#f8f6f1','#ffffff','#cfc8b8','#23262a','#575b60','#4f7034','',.66],
['aurora','Aurora','Aurora',1,'#12162a','#171c33','#222843','#434b70','#f2f3fa','#c0c5dc','#8fe3c0','',.4],
['planes','Planes','Planos',1,'#0f161c','#141d25','#1e2a34','#3a4a57','#edf2f5','#adbac4','#e08a62','',.35],
['arches','Arches','Arcos',0,'#f7efe6','#fbf6f0','#ffffff','#d8c7bb','#2b2622','#5f554e','#a8483f','',.6],
['pride','Pride: rainbow arches','Orgullo: arcos arcoíris',1,'#14121a','#1b1824','#262232','#4a4360','#f6f3fa','#c3bcd2','#ffcf33','',.42],
['pride-city','Pride: city','Orgullo: ciudad',0,'#fbf7f0','#fffdf8','#ffffff','#d5cdbf','#1c1a20','#57515c','#750787','',.42],
['pride-brush','Pride: brush strokes','Orgullo: pinceladas',0,'#fffdf8','#ffffff','#ffffff','#d8d2c4','#1c1a20','#57515c','#c4005f','',.5],
['pride-trans','Pride: trans','Orgullo: trans',0,'#f3fafd','#fbfdfe','#ffffff','#bcdbe6','#1b2a33','#4b5c66','#b0305a','',.48],
['pride-bi','Pride: bisexual','Orgullo: bisexual',1,'#170f2a','#1e1535','#2a1e47','#55427f','#f6f1ff','#c6b9e2','#ff7ac0','',.4],
['pride-lesbian','Pride: lesbian','Orgullo: lésbico',0,'#fff6f0','#fffaf7','#ffffff','#e6c9ba','#2a1712','#664a40','#a30262','',.48],
['pride-nonbinary','Pride: non-binary','Orgullo: no binario',0,'#fbf9ee','#fffef7','#ffffff','#d6d0b4','#201d24','#5a5560','#7a35b0','',.4],
['pride-pan','Pride: pansexual','Orgullo: pansexual',0,'#fffdf8','#ffffff','#ffffff','#d8d2c4','#1c1a20','#57515c','#c2005e','',.5],
['contrast','High contrast','Alto contraste',1,'#000000','#000000','#000000','#ffffff','#ffffff','#ffffff','#ffff00','',0]];
/* Las que hace Mind a pedido: se guarda la receta en este navegador y el fondo se dibuja de nuevo. */
import {row,url} from './caratula.mjs?v=1';
const OWN='blackline-mind-covers',made=new Map();export const mine=()=>{try{const L=JSON.parse(localStorage.getItem(OWN)||'[]');return Array.isArray(L)?L.slice(0,24):[]}catch{return []}};
const join=r=>{const c=row(r);if(!made.has(c[0])){COVERS.push(c);made.set(c[0],r)}return c[0]};for(const r of mine())try{join(r)}catch(e){console.warn('CARATULA',e)}
export function addCover(r){const k=join(r);try{localStorage.setItem(OWN,JSON.stringify([...mine().filter(q=>q.seed!==r.seed),r].slice(-24)))}catch(e){console.warn('CARATULA',e)}return k}
export function dropCover(k){const i=COVERS.findIndex(c=>c[0]===k);if(i<0||!made.has(k))return;COVERS.splice(i,1);const r=made.get(k);made.delete(k);try{localStorage.setItem(OWN,JSON.stringify(mine().filter(q=>q.seed!==r.seed)))}catch(e){console.warn('CARATULA',e)}}
const pics=new Map();export const image=(k,small)=>{if(made.has(k)){if(!pics.has(k))pics.set(k,url(made.get(k)));return pics.get(k)}return ['search','light','contrast'].includes(k)?'':`/mind/covers/${k}${small?'-s':''}.webp?v=1`};
