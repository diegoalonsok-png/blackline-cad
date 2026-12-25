'use strict';
// Página de Blackline OS: un archivo por idioma, generados juntos, con sumas reales y las mismas secciones.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const es=read('os/es/index.html'),en=read('os/index.html'),d=JSON.parse(read('os/descargas.json'));
test('las dos páginas tienen las mismas secciones y se enlazan',()=>{const ids=h=>[...h.matchAll(/<section id="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(ids(es),ids(en));assert.match(es,/<html lang="es">/);assert.match(en,/<html lang="en">/);for(const h of [es,en])for(const l of ['hreflang="es" href="https://blackline-cad.org/os/es/"','hreflang="en" href="https://blackline-cad.org/os/"'])assert.ok(h.includes(l))});
test('cada descarga lleva su suma SHA-256 y es de la versión declarada',()=>{for(const [f,x] of Object.entries(d.files)){assert.match(x.sha256,/^[0-9a-f]{64}$/);for(const h of [es,en]){assert.ok(h.includes(`os-v${d.version}/${f}"`),f);assert.ok(h.includes(x.sha256),f)}}});
test('la página en inglés no conserva texto en español',()=>{const t=en.replace(/<(script|style)[\s\S]*?<\/\1>/g,'').replace(/<[^>]+>/g,' ');assert.doesNotMatch(t,/[¿¡ñ]|\b(Descargar|Sistema|disco|equipo|pendrive|licencia)\b/i)});
test('las imágenes de la página existen',()=>{for(const h of [es,en])for(const m of h.matchAll(/src="(\/os\/media\/[^"]+)"/g))assert.ok(fs.existsSync(path.join(root,m[1])),m[1])});
test('sin JavaScript el correo se lee y no se anuncia una falla de cobro',()=>{for(const h of [es,en]){assert.match(h,/<body><!--email_off-->/);assert.match(h,/id="soon" hidden><\/p>/)}});
test('la versión en línea pide sus archivos con la misma versión',()=>{const v=read('os/app/index.html').match(/app\.js\?v=([0-9a-f]{12})"/)[1];assert.ok(read('os/app/app.js').includes(`blos.wasm?v=${v}'`));const w=read('os/app/sw.js');for(const f of ['app.js','blos.wasm'])assert.ok(w.includes(`'${f}?v=${v}'`));assert.ok(w.includes(`'blackline-os-${v}'`))});

test('el editor de video publicado es el de os/web y lleva versión en cada programa', () => {
  const fs = require('node:fs'), path = require('node:path'), at = (...p) => fs.readFileSync(path.join(__dirname, '..', 'os', ...p), 'utf8');
  const page = at('app', 'video', 'index.html'), v = /video\.js\?v=([0-9a-f]{12})"/.exec(page)?.[1]; assert.ok(v);
  for (const f of ['video.css', 'mediabunny.min.mjs']) assert.ok(page.includes(`${f}?v=${v}"`), f);
  const js = at('app', 'video', 'video.js'); for (const f of ['convertir.js', 'aac.min.mjs', 'ver.js']) assert.ok(js.includes(`${f}?v=${v}'`), f);
  assert.equal(js.replaceAll(`?v=${v}`, ''), at('web', 'video', 'video.js')); assert.equal(at('app', 'video', 'convertir.js'), at('web', 'video', 'convertir.js'));
});

test('Blackline 8: los archivos para máquinas de 8 bits tienen la forma que cada una espera', () => {
  const fs = require('node:fs'), path = require('node:path'), at = f => fs.readFileSync(path.join(__dirname, '..', 'os', 'retro', 'bin', 'blackline-8-' + f));
  const prg = at('c64.prg'), rom = at('msx.rom'), tap = at('spectrum.tap'); assert.equal(prg.readUInt16LE(0), 0x0801); assert.ok(prg.length < 0x8c00 - 0x0801); assert.equal(at('c64.d64').length, 174848);
  assert.equal(rom.length, 32768); assert.equal(rom.toString('latin1', 0, 2), 'AB'); let n = 0;
  for (let i = 0; i < tap.length; n++) { const l = tap.readUInt16LE(i), b = tap.subarray(i + 2, i + 2 + l); assert.equal(b.length, l); assert.equal(b.reduce((a, c) => a ^ c, 0), 0); i += 2 + l; } assert.equal(n, 6);
});

test('cada guía existe en los dos idiomas, se enlaza desde la página y está en el mapa del sitio', () => {
  const map = read('sitemap.xml'); let n = 0;
  for (const [home, lang] of [[en, 'en'], [es, 'es']]) for (const [, u] of home.match(/<ul class="guides">[\s\S]*?<\/ul>/)[0].matchAll(/href="([^"]+)"/g)) {
    const h = read(u.slice(1) + 'index.html'), title = h.match(/<title>([^<]+)/)[1], desc = h.match(/name="description" content="([^"]+)"/)[1]; n++;
    assert.ok(map.includes(`<loc>https://blackline-cad.org${u}</loc>`), u); assert.match(h, new RegExp(`<html lang="${lang}">`)); assert.ok(h.includes(`rel="canonical" href="https://blackline-cad.org${u}"`), u);
    assert.ok(title.length <= 75, title); assert.ok(desc.length <= 165, desc); for (const m of h.matchAll(/hreflang="(?:es|en)" href="https:\/\/blackline-cad\.org([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, m[1], 'index.html')), m[1]);
    for (const m of h.matchAll(/releases\/download\/os-v[\d.]+\/([^"]+)"/g)) assert.ok(d.files[m[1]], m[1]);
    if (lang === 'en') assert.doesNotMatch(h.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' '), /[¿¡ñ]|\b(Descargar|Sistema|equipo|pendrive)\b/i);
  }
  assert.equal(n, 10);
});
test('la descarga principal es la que tiene Wi-Fi y Bluetooth', () => { for (const h of [es, en]) { assert.match(h, /id="bajar" href="[^"]+blackline-os-conectada-x86_64\.iso"/); assert.match(h, /id="wifi"/); } });
