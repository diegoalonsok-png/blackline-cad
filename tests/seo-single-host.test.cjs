const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const skip=new Set(['.git','node_modules','tests','research','backend','billing','dwg-converter','.github']);
function pages(dir='.'){let out=[];for(const e of fs.readdirSync(dir,{withFileTypes:true})){if(skip.has(e.name))continue;const p=path.join(dir,e.name);if(e.isDirectory())out=out.concat(pages(p));else if(e.name.endsWith('.html'))out.push(p)}return out}
const indexable=pages().map(p=>[p,fs.readFileSync(p,'utf8')]).filter(([,s])=>!/name="robots" content="[^"]*noindex/i.test(s));
test('indexable pages use the apex host in canonical and language links',()=>{for(const [p,s] of indexable){const head=s.split(/<\/head>/i)[0];assert(!/https?:\/\/www\.blackline-cad\.org/.test(head),p);const c=head.match(/rel="canonical" href="([^"]+)"/);if(c)assert(c[1].startsWith('https://blackline-cad.org/'),p)}});
test('language alternates never point to query variants that canonicalize elsewhere',()=>{for(const [p,s] of indexable)assert(!/hreflang="[^"]+" href="[^"]*\?lang=/.test(s),p)});
test('internal links point to clean addresses, not .html files',()=>{for(const [p,s] of indexable)assert(!/href="(?:\.?\/)?[\w\-\/]+\.html(?:[?#][^"]*)?"/.test(s),p)});
test('visitors on www are sent to the single public address',()=>{const js=fs.readFileSync('assets/cad-analytics.js','utf8');assert(/host==='www\.'\+DOMINIO/.test(js));assert(/location\.replace\('https:\/\/'\+DOMINIO\+location\.pathname/.test(js))});
