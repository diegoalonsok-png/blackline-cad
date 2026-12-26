const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const js = fs.readFileSync('search/search.js', 'utf8'), page = fs.readFileSync('search/index.html', 'utf8');
const boot = js.match(/^setLanguage\(.+\);$/m)[0];
function openLanguage(search) {
  let language;
  vm.runInNewContext(boot, {
    location: {search}, URLSearchParams, setLanguage(value) { language = value },
    navigator: {language: 'es-AR'}, localStorage: {getItem: () => 'es'}
  });
  return language;
}
test('Search opens in English even with a previous Spanish preference, unless the link requests Spanish', () => {
  for (const query of ['', '?lang=en', '?lang=it', '?lang=', '?view=plans']) assert.equal(openLanguage(query), 'en');
  assert.equal(openLanguage('?lang=es'), 'es');
  assert.match(page, /<html lang="en"/);
  assert.doesNotMatch(js, /setItem\(["']blackline-search-language["']/);
});
test('the language button is outside the scrolling navigation and names its target', () => {
  const header = page.match(/<header>[\s\S]*?<\/header>/)[0];
  assert.match(header.split('<nav>')[0], /<button id="lang"[^>]*type="button"[^>]*>[\s\S]*Español/);
  assert.equal((header.match(/id="lang"/g) || []).length, 1);
});
