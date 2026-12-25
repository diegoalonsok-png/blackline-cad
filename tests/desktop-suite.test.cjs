/* Aplicación de escritorio: toda la suite, cada programa con su página, su ícono y su acceso directo.
 * Run: node --test tests/desktop-suite.test.cjs */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(R,p),'utf8'),S=require('../desktop/suite.cjs');
test('every program has a page, icons and a Start menu shortcut',()=>{const nsh=read('desktop/build/installer.nsh');for(const id of ['cad','axo','mind','styles','plans','blocks','convert','search'])assert.ok(S.some(a=>a.id===id),id);
 for(const a of S){assert.ok(fs.existsSync(path.join(R,a.path,'index.html')),a.path);for(const e of ['png','ico'])assert.ok(fs.statSync(path.join(R,'desktop/icons',a.id+'.'+e)).size>500,a.id+e);assert.ok(nsh.includes('" "'+a.id+'"'),a.id)}});
test('the package carries every file the program needs',()=>{const b=JSON.parse(read('desktop/package.json')).build;for(const f of ['main.cjs','suite.cjs','launcher.html','launcher.js','launcher-preload.cjs','preload.cjs','icons/*.png'])assert.ok(b.files.includes(f),f);assert.equal(b.appId,'org.blackline.cad')});
test('only the site itself gets the microphone, and nothing gets the camera',()=>{const m=read('desktop/main.cjs');assert.match(m,/details\.mediaTypes\.every\(t => t === 'audio'\)/);assert.match(m,/trusted\(details\?\.requestingUrl/);assert.match(m,/sandbox: true/)});
test('Axo, Styles and Search can also be installed from the browser',()=>{for(const d of ['axo','styles','search','mind']){const m=JSON.parse(read(d+'/manifest.webmanifest'));assert.equal(m.scope,'/'+d+'/');assert.equal(m.display,'standalone');for(const i of m.icons)assert.ok(fs.existsSync(path.join(R,i.src)),i.src);assert.ok(read(d+'/index.html').includes('/'+d+'/manifest.webmanifest'))}});
