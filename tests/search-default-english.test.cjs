const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const js = fs.readFileSync('search/search.js', 'utf8'), page = fs.readFileSync('search/index.html', 'utf8');
const inicio = js.match(/setLanguage\((\(\(\)=>\{const q=new URLSearchParams[\s\S]*?\}\)\(\))\);/)[1];
const abre = (search, guardado) => new Function('location', 'localStorage', 'return ' + inicio)({ search }, { getItem: k => k === 'blackline-search-language' ? guardado : 'es' });
test('Search abre en inglés salvo que la persona elija español', () => { assert.equal(abre('', null), 'en'); assert.equal(abre('?q=jesus', null), 'en'); assert.equal(abre('', 'es'), 'es'); assert.equal(abre('?lang=es', null), 'es'); assert.match(page, /<html lang="en"/); });
test('la elección se guarda sólo con el botón de idioma', () => { assert.equal(js.split('setItem("blackline-search-language"').length, 2); assert.match(js, /\$\("lang"\)\.onclick=.*setItem\("blackline-search-language"/); });
