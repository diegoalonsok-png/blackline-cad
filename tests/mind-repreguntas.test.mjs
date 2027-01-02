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
