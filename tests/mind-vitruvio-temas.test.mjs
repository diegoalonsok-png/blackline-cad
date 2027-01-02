// Mind cita a Vitruvio en el pasaje que trata el tema, aunque la pregunta no use las palabras del texto.
import test from "node:test";
import assert from "node:assert/strict";
import {inVitruvius,themesOf,placeOf} from "../lib/classics.mjs";
const P=[
 {locus:"3.1.3",translation:"Del mismo modo, los miembros de los templos deben tener una correspondencia de conmensuración. El centro del cuerpo es el ombligo.",latin:"Item corporis centrum medium naturaliter est umbilicus."},
 {locus:"7.praef.17",translation:"Más tarde, cuando Demetrio de Falero gobernaba en Atenas, Filón colocó columnas delante del templo; la relación con Leonardo no aparece.",latin:"Philo"},
 {locus:"4.1.9",translation:"Se recuerda que la primera invención de su capitel se hizo así. Una doncella de Corinto.",latin:"Callimachus"},
 {locus:"4.1.1",translation:"Las columnas corintias tienen las relaciones de las jónicas.",latin:"Corinthiae columnae"},
 {locus:"1.1.1",translation:"La ciencia del arquitecto está adornada de muchas disciplinas.",latin:"Architecti est scientia"},
 {locus:"1.10.2",translation:"Otro pasaje.",latin:"x"}];
test("el Hombre de Vitruvio lleva a III.1 y no a un pasaje que sólo comparte palabras",()=>{
 assert.deepEqual(themesOf("¿Qué relación tuvo Leonardo da Vinci con Vitruvio?"),["3.1."]);
 assert.equal(inVitruvius(P,"¿Qué relación tuvo Leonardo da Vinci con Vitruvio?")[0].p.locus,"3.1.3");
 assert.equal(inVitruvius(P,"What does Vitruvius say about the Vitruvian Man?")[0].p.locus,"3.1.3");
});
test("el origen del capitel corintio va antes que el resto del orden",()=>{
 assert.equal(inVitruvius(P,"¿Qué dice Vitruvio sobre el capitel corintio?")[0].p.locus,"4.1.9");
});
test("libro, capítulo y sección en palabras, en números o romanos",()=>{
 assert.equal(placeOf("¿Qué dice Vitruvio en el libro 5, capítulo 3?"),"5.3");
 assert.equal(placeOf("Vitruvius book III chapter 1"),"3.1");
 assert.equal(placeOf("Vitruvio III, 1"),"3.1");
 assert.equal(placeOf("el prefacio del libro 9"),"9.praef");
 assert.equal(placeOf("Vitruvio 5.3.6"),"5.3.6");
 // «1.1» no alcanza a «1.10.2».
 assert.deepEqual(inVitruvius(P,"Vitruvio 1.1").map(x=>x.p.locus),["1.1.1"]);
});
test("el pasaje del tema llega marcado para que el orden final de Mind lo respete",()=>{
 const [first]=inVitruvius(P,"¿Qué relación tuvo Leonardo da Vinci con Vitruvio?");
 assert.equal(first.theme,true);
 assert.equal(inVitruvius(P,"Vitruvio 1.1")[0].theme,true);
});
import {readFileSync} from "node:fs";
test("si la respuesta sobre Vitruvio no queda citada, Mind muestra los pasajes leídos en vez de decir que no los encontró",()=>{
 const src=readFileSync(new URL("../functions/mind/think.js",import.meta.url),"utf8");
 assert.match(src,/const E=await seek\(\);read=E;/);
 assert.match(src,/te dejo el texto de Vitruvio que trata el tema/);
});
test("en un pedido largo de fotos, el tema es el nombre propio y los mapas de ubicación quedan afuera",async()=>{
 const F=await import("../mind/fotos.mjs");
 assert.equal(F.nameOf("la catedral de Notre Dame de París y de su arquitectura gótica"),"catedral de Notre Dame de París");
 assert.equal(F.nameOf("catedral de Notre Dame"),"");
 assert.equal(F.nameOf("puentes colgantes"),"");
 const src=readFileSync(new URL("../mind/fotos.mjs",import.meta.url),"utf8");
 assert.match(src,/!MAP\.test\(p\.title\|\|''\)/);
});
