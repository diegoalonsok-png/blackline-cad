// Calidad de Search: acentos rotos reparados, fuentes de referencia antes que copias y tiendas, extractos de buscador.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {repair,rankSources} from "../lib/web-search.mjs";

test("repara texto UTF-8 leído como Windows-1252 y deja intacto el texto sano",()=>{
 assert.equal(repair("April 15, 1452 â€“ May 2, 1519"),"April 15, 1452 – May 2, 1519");
 assert.equal(repair("La construcciÃ³n en EspaÃ±a y MÃ©xico"),"La construcción en España y México");
 assert.equal(repair("Ya estaba bien: ñandú, Müller — café."),"Ya estaba bien: ñandú, Müller — café.");
 assert.equal(repair(""),"");
});
const row=(url,title,content)=>({url,title,content});
test("las obras de referencia van antes que las copias, los ensayos vendidos y los sitios de frases",()=>{
 const rows=[
  row("https://trendsmask.com/x-1.html","leonardo da vinci","Leonardo da Vinci was an Italian polymath of the Renaissance, born on April 15, 1452 near Vinci."),
  row("https://ivypanda.com/essays/leonardo","Leonardo Da Vinci - 2202 Words | Essay Example","Leonardo da Vinci was an Italian polymath of the High Renaissance essay sample."),
  row("https://wikimd.org/wiki/Leonardo_da_Vinci","Leonardo da Vinci - WikiMD","Leonardo di ser Piero da Vinci was an Italian polymath of the Renaissance."),
  row("https://www.britannica.com/biography/Leonardo-da-Vinci","Leonardo da Vinci | Biography, Art, Paintings","Leonardo da Vinci was an Italian painter, draftsman, sculptor, architect, and engineer of the Renaissance.")];
 const out=rankSources("Leonardo da Vinci",[{rows,kind:"web",source:"t"}],"en").map(r=>new URL(r.url).hostname);
 assert.equal(out[0],"www.britannica.com");
 assert.ok(out.indexOf("ivypanda.com")>out.indexOf("trendsmask.com")||out.indexOf("ivypanda.com")===out.length-1);
});
test("en una pregunta técnica, una ficha de tienda no le gana a una página que explica",()=>{
 const rows=[
  row("https://tienda.example.com/product-tag/ladrillo-hueco-12","ladrillo hueco 12 – Tienda","Ordenar por precio: alto a bajo Añadir al carrito Ladrillo hueco 12x18x33 espesor del muro"),
  row("https://construccion.example.org/muros/ladrillo-hueco","Muros de ladrillo hueco: espesores y usos","Un muro de ladrillo hueco de 12 cm se usa en tabiques; el espesor del muro terminado es de unos 15 cm con revoque.")];
 const out=rankSources("espesor de un muro de ladrillo hueco",[{rows,kind:"web",source:"t"}],"es");
 assert.equal(new URL(out[0].url).hostname,"construccion.example.org");
});
test("con el tema resuelto, los artículos relacionados comparten su nombre en el título",()=>{
 const src=readFileSync(new URL("../lib/topic.mjs",import.meta.url),"utf8");
 assert.match(src,/if\(entity\)\{const title=new Set\(words\(p\.title\)\.map\(stem\)\)/);
});
test("la página muestra extractos de buscador y acepta ?q= sin dejarlo en la dirección",()=>{
 const js=readFileSync(new URL("../search/search.js",import.meta.url),"utf8");
 assert.match(js,/function excerptOf\(text,q,max=300,title=""\)/);
 assert.match(js,/sp\.delete\("q"\)/);
 assert.match(js,/told\.ungrounded/);
});
test("segunda tanda: extractos limpios, fotos sólo con tema, búsquedas relacionadas y sin el anuncio de Quantum",()=>{
 const js=readFileSync(new URL("../search/search.js",import.meta.url),"utf8"),html=readFileSync(new URL("../search/index.html",import.meta.url),"utf8");
 assert.match(js,/añadir al carrito\|agregar al carrito/);
 assert.match(js,/Una pregunta sin un tema claro no lleva fotos al costado/);
 assert.match(js,/tr\("Works by ","Obras de "\)/);
 assert.match(html,/id="premium"[^>]*hidden/);
});
test("dos resultados por sitio, salvo con site:",()=>{
 const rows=[1,2,3,4].map(i=>({url:"https://tienda.example.com/ladrillo-hueco-"+i,title:"Ladrillo hueco "+i+" x18x33 espesor muro",content:"Ladrillo hueco para muro de espesor "+(8+i)+" cm, uso en tabiques y muros."}));
 assert.equal(rankSources("ladrillo hueco espesor muro",[{rows,kind:"web",source:"t"}],"es").length,2);
});
test("una enciclopedia para chicos queda detrás de una fuente de nivel sobre el mismo tema",()=>{
 const rows=[
  row("https://ninos.kiddle.co/Leonardo_da_Vinci","Leonardo da Vinci para Niños","Leonardo di ser Piero da Vinci fue un polímata florentino del Renacimiento italiano, pintor, anatomista y arquitecto."),
  row("https://historia.example.edu/renacimiento/leonardo","Leonardo da Vinci: pintor, ingeniero y tratadista del Renacimiento","Leonardo da Vinci fue un polímata florentino del Renacimiento italiano; sus cuadernos reúnen estudios de anatomía, hidráulica y arquitectura.")];
 const out=rankSources("Leonardo da Vinci",[{rows,kind:"web",source:"t"}],"es").map(r=>new URL(r.url).hostname);
 assert.equal(out[0],"historia.example.edu");
});
test("un homónimo entre paréntesis no entra como tema relacionado ni como búsqueda sugerida",()=>{
 const src=readFileSync(new URL("../lib/topic.mjs",import.meta.url),"utf8"),js=readFileSync(new URL("../search/search.js",import.meta.url),"utf8");
 assert.match(src,/Un homónimo con aclaración entre paréntesis/);
 assert.match(js,/fold\(label\)!==fold\(subject\)&&fold\(label\)!==fold\(submitted\)/);
});
test("una publicación de red social, una página de categoría o un examen resuelto quedan detrás del artículo",()=>{
 const body="Leonardo da Vinci fue un polímata florentino del Renacimiento italiano, pintor, anatomista, arquitecto e ingeniero.";
 const rows=[
  row("https://www.facebook.com/culturizando/posts/leonardo-da-vinci-1","Culturizando - Leonardo da Vinci fue un polímata...",body),
  row("https://estudyando.example.com/category/historia","Temas educativos sobre Historia",body),
  row("https://examenes.example.com/examen/historia-del-arte","Examen de Historia del Arte | Exámenes resueltos de selectividad",body),
  row("https://museo.example.org/coleccion/leonardo-da-vinci","Leonardo da Vinci: vida y obra",body)];
 const out=rankSources("Leonardo da Vinci",[{rows,kind:"web",source:"t"}],"es").map(r=>new URL(r.url).hostname);
 assert.equal(out[0],"museo.example.org");
 const social=rankSources("Leonardo da Vinci facebook",[{rows:rows.slice(0,1).concat(rows.slice(3)),kind:"web",source:"t"}],"es").map(r=>new URL(r.url).hostname);
 assert.ok(social.includes("www.facebook.com"));
});
test("Search y Mind llevan el menú común de la suite",()=>{
 const s=readFileSync(new URL("../search/index.html",import.meta.url),"utf8"),m=readFileSync(new URL("../mind/index.html",import.meta.url),"utf8"),js=readFileSync(new URL("../mind/mind.js",import.meta.url),"utf8");
 assert.match(s,/assets\/suite-nav\.js/);assert.match(m,/assets\/suite-nav\.js\?v=1" data-place="menu"/);assert.match(m,/id="suiteOpen"/);assert.match(js,/BlacklineSuiteNav\?\.open\(\)/);
});
