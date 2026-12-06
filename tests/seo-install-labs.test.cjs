const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('legacy installation alias is permanent; guide is preserved',()=>{const rules=fs.readFileSync('_redirects','utf8').split(/\r?\n/);for(const p of ['/instalar','/instalar.html'])assert(rules.includes(p+' /descargas 301'));assert(!/http-equiv="refresh"/i.test(fs.readFileSync('instalar.html','utf8')));assert(!rules.some(r=>/^\/instalar-cad(?:\.html)?\s/.test(r)));});
test('experimental pages are explicitly noindex',()=>{for(const p of ["structural/index.html","structural/concrete.html","research/calco-python-20261125/semantic-lab.html"]){assert(/name="robots" content="noindex,follow"/i.test(fs.readFileSync(p,'utf8')),p);assert(!fs.readFileSync('sitemap.xml','utf8').includes(p));}});
test('all sitemap entries have dates and unique canonical URLs',()=>{const xml=fs.readFileSync('sitemap.xml','utf8');const entries=[...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m=>m[1]);const urls=entries.map(e=>e.match(/<loc>([^<]+)<\/loc>/)[1]);assert.equal(urls.length,new Set(urls).size);for(const e of entries)assert.match(e,/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);});
