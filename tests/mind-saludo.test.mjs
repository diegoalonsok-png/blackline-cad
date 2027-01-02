import test from "node:test";import assert from "node:assert/strict";import {helloOf,greets} from "../mind/saludo.mjs";
test("Mind devuelve el saludo en el idioma del mensaje",()=>{
 assert.equal(helloOf("Hola, ¿qué es el brutalismo?"),"¡Hola!");assert.equal(helloOf("buenos días, quién fue Testa"),"¡Buenos días!");assert.equal(helloOf("Buenas tardes ¿cuánto mide?"),"¡Buenas tardes!");
 assert.equal(helloOf("Hi, who designed the Villa Savoye?"),"Hi!");assert.equal(helloOf("Good morning! what is brutalism"),"Good morning!");
 assert.equal(helloOf("Bonjour, qui a conçu la Villa Savoye ?"),"Bonjour !");assert.equal(helloOf("Ciao, chi era Palladio?"),"Ciao!");
 assert.equal(helloOf("Hallo, wer war Mies?"),"Hallo!");assert.equal(helloOf("Olá, quem foi Niemeyer?"),"Olá!");assert.equal(helloOf("Oi, tudo bem?"),"Oi!");
 assert.equal(helloOf("¿Qué es el brutalismo?"),null);assert.equal(helloOf("Historia del hormigón"),null);assert.equal(helloOf("Hilo de la charla"),null);assert.equal(helloOf("Holanda tiene..."),null);
 assert.ok(greets("¡Hola! El brutalismo es…"));assert.ok(!greets("El brutalismo es…"));});
import {readFileSync} from "node:fs";
test("Mind contesta en el idioma del mensaje, no en el de la página",()=>{const s=readFileSync(new URL("../functions/mind/think.js",import.meta.url),"utf8");assert.match(s,/Answer in the language of the user's latest message/)});
