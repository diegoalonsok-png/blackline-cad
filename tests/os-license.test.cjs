'use strict';
/* Licencia de Blackline OS: el Worker firma y el sistema (Rust) verifica el mismo formato.
 * El comprobante de ejemplo de os/blos/src/license.rs sale de esta misma función. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const src=fs.readFileSync('billing/worker.js','utf8');
const fn=src.slice(src.indexOf('async function osLicense'),src.indexOf('async function planFor'));
const osLicense=new Function('enc',fn+';return osLicense')(new TextEncoder());
const pkcs8=Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),Buffer.alloc(32,7)]).toString('base64'); // clave de prueba, pública a propósito
const priv=crypto.createPrivateKey({key:Buffer.from(pkcs8,'base64'),format:'der',type:'pkcs8'}),pub=crypto.createPublicKey(priv);
test('firma válida, vencimiento a 35 días y fin de prueba respetado',async()=>{
 const t=await osLicense(pkcs8,{plan:'pro',email:'a@b.c'},1000),[v,b,s]=t.split('.');assert.equal(v,'BLOS1');
 assert.ok(crypto.verify(null,Buffer.from(v+'.'+b),pub,Buffer.from(s,'base64url')));assert.deepEqual(JSON.parse(Buffer.from(b,'base64url')),{plan:'pro',email:'a@b.c',exp:1000+35*86400});
 const q=await osLicense(pkcs8,{plan:'trial',email:'x',trialEndsAt:new Date(5e6).toISOString()},1000);assert.equal(JSON.parse(Buffer.from(q.split('.')[1],'base64url')).exp,5000);
 assert.ok(fs.readFileSync('os/blos/src/license.rs','utf8').includes(t),'el ejemplo de Rust es el que firma el Worker: '+t);
});
test('la ruta pide sesión y plan, y no hay claves privadas en el repositorio',()=>{
 assert.ok(src.indexOf("path==='/api/os-license'")>src.indexOf("if(!userId)return cors(env,req,json({error:'iniciá sesión'},401));"));assert.match(src,/'pro','studio','trial'\]\.includes\(st\.plan\)/);
 assert.doesNotMatch(src,/MC4CAQAwBQYDK2Vw/);
});
