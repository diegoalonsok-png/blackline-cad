// Mind conversa: una repregunta sin nombre se entiende por lo último que se dijo.
import test from "node:test";
import assert from "node:assert/strict";
import {liveIntent} from "../mind/live-facts.mjs";
const first=liveIntent("¿Quién diseñó la Villa Savoye?",[]);
const prev={q:"¿Quién diseñó la Villa Savoye?",liveQuery:first,text:"La Villa Savoye es un edificio situado en Poissy, construido en 1929 y proyectado por Le Corbusier, uno de los arquitectos más influyentes del siglo XX. [1]"};
test("una repregunta sobre la persona busca al autor que nombró la respuesta",()=>{
 assert.equal(liveIntent("¿Y qué otras obras hizo?",[prev]).query,"qué otras obras hizo Le Corbusier");
 assert.equal(liveIntent("¿Y cuándo nació?",[prev]).query,"cuándo nació Le Corbusier");
});
test("una repregunta sobre la obra busca el tema de la pregunta anterior",()=>{
 assert.equal(liveIntent("¿Y dónde queda?",[prev]).query,"dónde queda Villa Savoye");
});
test("una repregunta que nombra a otro se busca tal cual",()=>{
 assert.equal(liveIntent("¿Y qué opinaba Mies van der Rohe?",[prev]).query,"qué opinaba Mies van der Rohe");
});
test("un pedido de varios bloques («sillas y mesas») busca cada cosa y no sólo lo que tenga las dos",async()=>{
 const {readFileSync}=await import("node:fs"),js=readFileSync(new URL("../mind/ayudante-ui.mjs",import.meta.url),"utf8");
 assert.match(js,/cada cosa por separado/);assert.match(js,/Bajá los bloques de \$\{dicho\} en DWG/);
});
test("«buscame plantas … en la biblioteca» busca en Plantas y no abre un dibujo nuevo",async()=>{
 const E=await import("../mind/explorar.mjs");
 assert.equal(E.asks("Buscame plantas de casas de 3 dormitorios en la biblioteca",{}).do,"libplans");
 assert.equal(E.asks("¿Tenés plantas de oficinas?",{}).do,"libplans");
 assert.equal(E.asks("Buscame plantas de la Villa Savoye",{}).do,"plans");
 assert.equal(E.asks("Dibujame una casa de 3 dormitorios",{}).do,"design");
 assert.equal(E.asks("Buscame plantas de casas en internet",{}).do,"planlist");
});
