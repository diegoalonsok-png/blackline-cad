import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';import {COVERS,image} from '../mind/covers.mjs';import {taken,guess,runs} from '../mind/studio.mjs';
const at=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),lum=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]},con=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
test('covers: every one is readable and its pictures exist',()=>{assert.ok(COVERS.length>=20);for(const c of COVERS){for(const b of [c[4],c[5],c[6]])for(const f of [c[8],c[9]])assert.ok(con(b,f)>=4.5,c[0]+' '+b+' '+f);for(const s of [0,1])if(image(c[0],s))assert.ok(existsSync(new URL('..'+image(c[0],s).split('?')[0],import.meta.url)),c[0])}});
test('code workspace: takes the longest block, guesses the language, and only runs what can run',()=>{const r=taken('Hi\n```python\nprint(1)\n```\n```\nx\n```\nDone.');assert.equal(r.code,'print(1)\n');assert.equal(taken('no'),null);assert.equal(guess('x.rust'),'rs');assert.equal(guess('',"#include <vector>"),'cpp');assert.equal(guess('','(defun c:x ()'),'lsp');assert.ok(runs('py')&&!runs('cpp'))});
test('Mind is one step away from every site of the suite, and never inside an embedded page',()=>{for(const f of ['plans','blocks','convert','os','styles'])assert.match(at(f+'/index.html'),/assets\/mind-link\.js/,f);assert.match(at('assets/mind-link.js'),/window!==window\.top/)});
test('front: every control the script uses is on the page',()=>{const h=at('mind/index.html'),s=at('mind/mind.js')+at('mind/studio.mjs');for(const m of new Set([...s.matchAll(/\$\('([\w-]+)'\)/g)].map(m=>m[1])))assert.ok(h.includes(`id="${m}"`)||/^(title)$/.test(m),m)});

test('cada carátula arma la palabra Mind a su manera y la central la deja escrita tal cual',async()=>{
 const {LETTERS,draw}=await import('../mind/letters.mjs'),{COVERS}=await import('../mind/covers.mjs');
 for(const [k] of COVERS)assert.equal(!!LETTERS[k],!['search','light'].includes(k),k);
 assert.equal(new Set(Object.values(LETTERS).map(l=>l[4])).size,Object.keys(LETTERS).length,'no hay dos iguales');
 assert.equal(draw('search'),'');const a=draw('pride'),b=draw('pride');assert.notEqual(a.match(/ id="(\w+)"/)[1],b.match(/ id="(\w+)"/)[1]);
 for(const s of [a,draw('section'),draw('axonometric')])for(const [,r] of s.matchAll(/(?:url\(#|href="#)(\w+)/g))assert.ok(s.includes(` id="${r}"`),r);
 const h=at('mind/index.html');assert.match(h,/<h1>Blackline <span id="word" role="img" aria-label="Mind">Mind<\/span><\/h1>/);assert.match(h,/id="brush"/);assert.match(h,/id="paintWord"/)});
