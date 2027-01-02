// Mind aprende de su uso con cuentas anónimas sobre fuentes públicas.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {keysOf,vote,bonus,learned} from "../lib/mind-learn.mjs";
test("sólo guarda el sitio y la página pública, sin consulta ni datos de sesión",()=>{
 assert.deepEqual(keysOf("https://www.britannica.com/biography/Le-Corbusier?utm=x#top"),["host:britannica.com","url:britannica.com/biography/Le-Corbusier"]);
 assert.deepEqual(keysOf("https://vitruvius-digital-library.org/lectio.html#3.1.2"),["host:vitruvius-digital-library.org","url:vitruvius-digital-library.org/lectio.html#3.1.2"]);
 assert.deepEqual(keysOf("http://ejemplo.com/x"),[]);
 assert.deepEqual(keysOf("https://usuario:clave@ejemplo.com/x"),[]);
});
test("un voto tiene signo, hasta ocho fuentes y nada más",()=>{
 const v=vote({vote:1,sources:["https://a.org/1","https://b.org/2"],q:"mi pregunta privada"});
 assert.equal(v.v,1);assert.ok(v.keys.every(k=>/^(host|url):/.test(k)));assert.ok(!JSON.stringify(v).includes("privada"));
 assert.equal(vote({vote:5,sources:["https://a.org"]}),null);
 assert.equal(vote({vote:1,sources:Array.from({length:20},(_,i)=>"https://s"+i+".org/p")}).keys.length,16);
});
test("lo aprendido mueve poco y con votos suficientes",()=>{
 assert.equal(bonus(null),0);
 assert.ok(bonus({up:1,down:0,cited:0})<bonus({up:20,down:0,cited:0}));
 assert.ok(bonus({up:0,down:30,cited:0})>=-.08);assert.ok(bonus({up:500,down:0,cited:500})<=.1);
 const rows=new Map([["url:a.org/buena",{up:12,down:0,cited:20}],["host:b.org",{up:0,down:12,cited:0}]]);
 assert.ok(learned("https://a.org/buena",rows)>0);assert.ok(learned("https://b.org/mala",rows)<0);
});
test("el servidor usa lo aprendido al ordenar y la página ofrece votar sin mandar la pregunta",()=>{
 const think=readFileSync(new URL("../functions/mind/think.js",import.meta.url),"utf8"),js=readFileSync(new URL("../mind/mind.js",import.meta.url),"utf8");
 assert.match(think,/fromUse\(x\.url,L\)/);
 assert.match(js,/\/mind\/aprender/);assert.match(js,/body:JSON\.stringify\(\{vote:v,sources:m\.sources\.map\(x=>x\.url\)\.slice\(0,8\)\}\)/);
});
