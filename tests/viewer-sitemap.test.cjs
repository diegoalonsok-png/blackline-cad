'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const origin='https://blackline-cad.org',viewer=origin+'/viewer/';
const locs=xml=>[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
test('public Viewer exists exactly once in XML sitemap and has a crawlable self-canonical portal link',()=>{
 const sitemap=read('sitemap.xml'),urls=locs(sitemap);
 assert.equal(urls.filter(u=>u===viewer).length,1);
 assert.equal(urls.length,new Set(urls).size,'no duplicate sitemap URLs');
 assert.ok(urls.every(u=>new URL(u).origin===origin),'only official origin');
 assert.ok(!urls.some(u=>/\/viewer-(?:legacy|next)(?:\/|$)/.test(u)),'private/legacy Viewer variants remain out of sitemap');
 assert.match(read('robots.txt'),/^Sitemap:\s*https:\/\/blackline-cad\.org\/sitemap\.xml\s*$/m);
 const v=read('viewer/index.html');
 assert.match(v,/<link\s+rel="canonical"\s+href="https:\/\/blackline-cad\.org\/viewer\/"\s*\/?\s*>/i);
 assert.match(v,/<meta\s+name="robots"\s+content="index,follow"\s*\/?\s*>/i);
 assert.match(v,/<title>[^<]+<\/title>/i);
 assert.match(v,/<meta\s+name="description"\s+content="[^"]+"\s*\/?\s*>/i);
 assert.match(read('portal/index.html'),/<a\b[^>]*\bhref="\/viewer\/"[^>]*>/i);
 for(const p of ['viewer-next/index.html','viewer-legacy/index.html'])assert.match(read(p),/<meta\s+name="robots"\s+content="noindex,/i,p);
});
test('sitemap parses as real XML and each public URL has one loc',t=>{
 const result=spawnSync('python3',['-c',`import sys,xml.etree.ElementTree as E
r=E.parse(sys.argv[1]).getroot()
n='{http://www.sitemaps.org/schemas/sitemap/0.9}'
assert r.tag==n+'urlset'
u=list(r)
assert all(x.tag==n+'url' and len(x.findall(n+'loc'))==1 for x in u)
assert sum(x.find(n+'loc').text=='https://blackline-cad.org/viewer/' for x in u)==1
`,path.join(root,'sitemap.xml')],{encoding:'utf8'});
 if(result.error?.code==='ENOENT'){t.skip('python3 standard-library XML parser not installed');return}
 assert.equal(result.status,0,result.stderr||String(result.error||''));
});
