const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const page = fs.readFileSync('convert/index.html', 'utf8'), portal = fs.readFileSync('portal/index.html', 'utf8'), map = fs.readFileSync('sitemap.xml', 'utf8');
test('el envío al CAD es un renglón con su propio botón en los dos idiomas', () => {
  const s = page.match(/<section class="cad-direct"[\s\S]*?<\/section>/)[0];
  assert.match(s, /<label class="cad-pick"><input id="cadDirectFile"/); assert.match(s, /data-en="Choose DWG, DXF or JSON"/); assert.match(s, /id="cadDirectResult"/);
  assert.doesNotMatch(page, /\.cad-direct\{[^}]*border-radius/);
});
test('el video de conversión existe en los dos idiomas y está declarado para buscadores', () => {
  const ld = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m => JSON.parse(m[1])).filter(x => x['@type'] === 'VideoObject');
  assert.equal(ld.length, 2);
  for (const v of ld) for (const u of [v.contentUrl, v.thumbnailUrl[0]]) { assert.ok(fs.existsSync(u.replace('https://blackline-cad.org/', '')), u); assert.ok(map.includes(u), u); }
  assert.match(portal, /id="convert"/); assert.match(portal, /data-film="convert"/); assert.match(page, /id="howFilm"/);
  for (const [, u] of portal.matchAll(/href="\/convert\/([a-z-]+)" onclick/g)) assert.ok(fs.existsSync(`convert/${u}.html`), u);
});
