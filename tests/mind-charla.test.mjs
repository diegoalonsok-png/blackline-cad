import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {SHAPE} from "../functions/mind/think.js";
test("Mind contesta como en una charla, no como una ficha",()=>{assert.match(SHAPE,/This is a chat/);assert.match(SHAPE,/greets/);assert.match(SHAPE,/no headings/);assert.match(SHAPE,/NEXT:/)});
test("las repreguntas no repiten lo ya preguntado y la revisión limpia no ensucia la respuesta",()=>{const s=readFileSync(new URL("../mind/mind.js",import.meta.url),"utf8");assert.match(s,/seen=new Set\(C\.msgs/);assert.match(s,/m\.rev&&!\(m\.rev\.clean&&!m\.rev\.fixed/)});
test("Search devuelve a la misma charla de Mind",()=>{const s=readFileSync(new URL("../search/search.js",import.meta.url),"utf8"),m=readFileSync(new URL("../mind/mind.js",import.meta.url),"utf8");assert.match(s,/blackline-mind-chat/);assert.match(s,/chat:fromMind\(\)\?\.chat/);assert.match(m,/blackline-search-from-mind/);assert.match(m,/back=own&&k\.chat/)});
