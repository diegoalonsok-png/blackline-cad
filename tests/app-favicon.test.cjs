'use strict';
// El editor declara su ícono: sin <link rel="icon"> el navegador pide /favicon.ico (inexistente) y deja un 404 en la consola.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('index.html declara un favicon que existe en el repositorio',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const m=html.match(/<link rel="icon"[^>]*href="([^"]+)"/);
 assert.ok(m,'falta <link rel="icon">');
 assert.ok(fs.existsSync(path.join(__dirname,'..',m[1].replace(/^\//,''))),m[1]);
});
