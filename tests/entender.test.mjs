/* El intérprete de pedidos: frases que NO están en el entrenamiento, muchas escritas por usuarios con errores de tipeo. */
import test from 'node:test';import assert from 'node:assert/strict';import {guess,understand} from '../axo/entender.mjs';
const T={corte:['Realizar un corte','hacele un corte a la casa por el medio','quiero ver como es adentro cortada','section through the stairs'],
lamina:['armar una lamina','de esta casa realizar una lamina tecnica con rotulo plantas cortes y vistas de la casa y planillas de locales carpinterias mts 2 etc.','Armado de laminas y cortes de forma autonoma','generame el plano completo con caratula','necesito la documentacion completa del proyecto en hoja grande'],
subir3d:['levantar en 3d','pasame esto a tres dimensiones','convertila en 3d'],
cotas:['cambiar o colocar cotas','ponele las medidas a los muros','acotame la planta entera','faltan cotas'],
unidades:['cambiar las cotas de pulgadas a mts o vs','quiero las medidas en pies','pasar de metros a pulgadas las cotas'],
formato:['cambiar el formato de una lamina de A3 a A2','hacela en A1','la hoja que sea A0'],
sombras:['colocar sombras','ponele sombra a las fachadas','sacale las sombras'],
vistas:['colocar todas las vistas de la casa','mostrame las fachadas','quiero ver los cuatro lados de la casa'],
alturas:['colocar cotas d ealtura','cotas de altura','poneme los niveles en el corte','indicar altura de antepechos'],
estilo:['cambiar el estilo de un plano','dibujalo a lapiz','ponelo en negativo'],
bloques:['cambiar bloques de autocad','cambiame las sillas por otras','poné una mesa en el comedor'],
planillas:['armar planillas de carpeinterias y de locales','planilla de puertas','listado de ambientes con m2'],
hatch:['cambiar un hatch por otro','poné ladrillo en los muros','quiero otro sombreado en la cocina'],
corregir:['corregir la planta con capataz','fijate si hay errores en el plano','los muros quedaron sin unir'],
capas:['colocar layer en una planta','ordename los layers','cada elemento en su capa'],
bano:['colocar un baño mas','agregar un baño en suite','quiero un segundo baño'],
ampliar:['Agrandar una habitacion','hacé más grande el dormitorio','la cocina me quedó chica, ampliala'],
detalle:['un detalle de la planta en 1:50 en otro vieport','haceme un detalle del baño a 1:20'],
copiar:['copiar un vieport','duplicame ese viewport'],
borde:['apagar el borde del vieport','que la lamina salga sin borde de viewport','no quiero que se vea el recuadro del viewport'],
escala:['cambia la escala a 1:75','lo quiero en escala 1:50'],
traducir:['cambiar todos los textos de ingles a castellano','pasá los nombres al francés'],
imprimir:['imprimilo en a3','sacame un pdf'],
otra:['¿Quién diseñó la Villa Savoye?','cuanto cuesta un ladrillo','hola que tal','escribime una memoria descriptiva de la casa','que es un hatch','what is the best beam for 5 m','casa de 75 m2 con dos dormitorios','me contás un chiste','explicame la teoria de Vitruvio','qué opinás de esta distribución','muchas gracias','calculame los materiales de esta planta','hazme una planilla de gastos en excel']};
test('new sentences are understood without any outside service',async()=>{let ok=0,n=0;const bad=[];for(const k in T)for(const q of T[k]){n++;const [g]=await guess(q);if(g.k===k)ok++;else bad.push(q+' → '+g.k)}assert.ok(ok/n>=.96,ok+'/'+n+' '+bad.join(' | '))});
const D=async q=>(await understand(q)).map(({do:d,name,scale,unit,on,only,set})=>[d,...[name,scale,unit,on,only?.join('+'),set].filter(v=>v!==undefined&&v!==null)].join(' '));
test('the data of each order',async()=>{
 assert.deepEqual(await D('cambiar las cotas de pulgadas a mts'),['unidades m']);assert.deepEqual(await D('cotas en pies y pulgadas'),['unidades ftin']);
 assert.deepEqual(await D('cambiar el formato de una lamina de A3 a A2'),['formato A2']);assert.deepEqual(await D('sacale el borde a los viewports'),['borde false']);
 assert.deepEqual(await D('corregí la planta, poné cada cosa en su capa y armá una lámina A1 apaisada a 1:75'),['corregir','capas','lamina A1 75']);
 assert.deepEqual(await D('agrandar la cocina y agregar un baño en suite'),['ampliar','bano']);assert.deepEqual(await D('corte transversal por la cocina'),['corte cross']);
 assert.deepEqual(await D('en vez de una lamina grande varias chicas por ejemplo A3'),['lamina A3 true']);
 for(const q of ['¿Quién diseñó la Villa Savoye?','casa de 90 m² con 3 dormitorios','hola','muchas gracias'])assert.deepEqual(await D(q),[],q)});
