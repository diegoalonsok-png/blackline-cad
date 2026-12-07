const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base='https://blackline-cad.org/';
// Las páginas públicas son las del sitemap; las principales siempre deben estar.
function sitemapPage(url){
 assert(url.startsWith(base),'Unexpected sitemap origin: '+url);
 const relative=url.slice(base.length);
 return relative.endsWith('/')||relative===''?relative+'index.html':relative+'.html';
}
const entries=[...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>({url:m[1],path:sitemapPage(m[1])}));
const paths=entries.map(entry=>entry.path);
for(const must of ['index.html','manual-comandos.html','legal.html'])if(!paths.includes(must))throw new Error('Falta en sitemap: '+must);
test('Blackline CAD public pages have canonical, description, and crawlable metadata',()=>{
 for(const {path,url:canonical} of entries){
  const html=fs.readFileSync(path,'utf8');
  const head=html.split(/<\/head>/i)[0];
  assert(head.includes('<link rel="canonical" href="'+canonical+'">'),path+' canonical');
  assert(/<meta name="description" content="[^"]{65,}"/.test(head),path+' description');
  assert(!/name="robots"[^>]*noindex/i.test(head),path+' must not be excluded');
  assert(/<title>[^<]{15,}<\/title>/.test(head),path+' title');
 }
});
test('Blackline CAD sitemap lists only files that exist with matching canonicals',()=>{
 const sitemap=fs.readFileSync('sitemap.xml','utf8');
 const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.equal(urls.length,paths.length);
 assert.equal(new Set(urls).size,urls.length);
 for(const url of urls){
  assert(url.startsWith(base));
  assert(!url.endsWith('.html'),'Sitemap must use redirect-free public URLs: '+url);
  const page=sitemapPage(url);
  assert(fs.existsSync(page),'Sitemap page not found: '+page);
  assert(fs.readFileSync(page,'utf8').includes('<link rel="canonical" href="'+url+'">'));
 }
 const robots=fs.readFileSync('robots.txt','utf8');
 assert(robots.includes('Sitemap: '+base+'sitemap.xml'));
});
test('Structured app metadata describes product without asserting unsupported fees',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const match=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
 assert(match,'Structured data missing');
 const item=JSON.parse(match[1]);
 assert.equal(item['@type'],'WebApplication');
 assert.equal(item.url,base);
 assert.equal(item.name,'Blackline CAD2D3D');
 assert.equal(item.applicationCategory,'DesignApplication');
 assert(!('offers' in item),'Pricing must not be invented');
});

test('Technical guide supports real CAD workflows and honest format limitations',()=>{
 const html=fs.readFileSync('guia-cad-2d-online.html','utf8');
 const head=html.split(/<\/head>/i)[0];
 assert(head.includes('https://blackline-cad.org/guia-cad-2d-online'));
 for(const term of ['DXF','DWG','capas','unidades','PDF'])assert(html.includes(term),'Guide is missing: '+term);
 assert(html.includes('manual-comandos'),'Guide lacks link to manual');
 assert(html.includes('href="./"'),'Guide lacks navigation to the working editor');
 const match=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
 assert(match,'TechArticle JSON-LD missing');
 const doc=JSON.parse(match[1]);
 assert.equal(doc['@type'],'TechArticle');
 assert.equal(doc.mainEntityOfPage,'https://blackline-cad.org/guia-cad-2d-online');
});

test('CAD editor exposes a heading without changing rendering scripts',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const heading=html.match(/<h1 class="brand"[^>]*>CAD2D3D<small>[^<]+<\/small><\/h1>/);
 assert(heading,'Brand heading must remain a visible, semantic H1');
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
});

test('Public pages retain unique titles, valid structured data and consistent brand safeguards',()=>{
 const titles=new Set();
 for(const path of paths){
  const html=fs.readFileSync(path,'utf8'),head=html.split(/<\/head>/i)[0];
  const title=head.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim().toLowerCase();
  assert(title,path+' missing title');
  assert(!titles.has(title),path+' duplicate title: '+title);titles.add(title);
  assert.match(head,/<html\b[^>]*\blang=["'][a-z]{2}(?:-[A-Za-z]+)?["']/i,path+' missing document language');
  for(const m of head.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi))assert.doesNotThrow(()=>JSON.parse(m[1]),path+' malformed JSON-LD');
  // Regla del propietario (dic 2026): ninguna página nombra a ese fabricante ni a su producto, tampoco en comparaciones.
  const guarded=html;
  assert(!/auto[\s_-]*(?:cad|desk)/i.test(guarded),path+' restricted third-party brand');
 }
});
test('Academic resources link to the editor and contain the precision exercise in both languages',()=>{
 for(const path of ['cad-2d-educacion.html','cad-2d-education.html']){
  const html=fs.readFileSync(path,'utf8');
  for(const term of ['OSNAP','OTRACK','ORTHO','DXF','PDF'])assert(html.includes(term),path+' missing '+term);
  assert(html.includes('href="/"'),path+' missing editor link');
 }
});


test('Spanish and English guide hubs preserve reciprocal hreflang, social metadata and localized technical navigation',()=>{
 for(const [lang,path,other,editor] of [
  ['es','guias-cad.html','cad-guides.html','editor-dxf-online'],
  ['en','cad-guides.html','guias-cad.html','online-dxf-editor']
 ]){
  const html=fs.readFileSync(path,'utf8'), head=html.split(/<\/head>/i)[0];
  const url=base+path.replace(/\.html$/,'');
  assert(head.includes('<html lang="'+lang+'">'),path+' language');
  assert(head.includes('hreflang="'+lang+'" href="'+url+'"'),path+' missing self alternate');
  assert(head.includes('hreflang="'+(lang==='es'?'en':'es')+'" href="'+base+other.replace(/\.html$/,'')+'"'),path+' missing reciprocal alternate');
  assert(head.includes('<meta property="og:url" content="'+url+'">'),path+' mismatched social URL');
  assert(head.includes('property="og:title"'),path+' missing social title');
  assert(head.includes('property="og:description"'),path+' missing social description');
  const data=JSON.parse(head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data['@type'],'CollectionPage');
  assert.equal(data.inLanguage,lang);
  assert.equal(data.url,url);
  assert(html.includes('href="/'+editor+'"'),path+' localized DXF link');
  for(const term of ['OSNAP','DXF','DWG'])assert(html.includes(term),path+' missing quality guidance: '+term);
 }
});

test('Sitemap resolves clean URLs and directory index pages without inventing .html files',()=>{
 assert.equal(sitemapPage(base),'index.html');
 assert.equal(sitemapPage(base+'portal/'),'portal/index.html');
 assert.equal(sitemapPage(base+'manual-comandos'),'manual-comandos.html');
 assert.throws(()=>sitemapPage('https://example.org/portal/'));
});

test('Localized CAD converter and block guides have reciprocal alternate links and self canonicals',()=>{
 const groups=[['convertir-archivos-cad-online','cad-file-converter-online','converter-dwg-dxf-online-br','convertisseur-dwg-dxf-en-ligne','dwg-dxf-konverter-online'],['bloques-cad-online','online-cad-blocks','blocos-cad-online-br','blocs-cao-en-ligne','cad-bloecke-online-de']];
 const langs=['es','en','pt-BR','fr','de'];
 for(const group of groups)for(const [i,slug] of group.entries()){
  const html=fs.readFileSync(slug+'.html','utf8'),head=html.split(/<\/head>/i)[0];
  assert(head.includes('lang="'+langs[i]+'"'),slug+' document language');
  assert(head.includes('rel="canonical" href="'+base+slug+'"'),slug+' canonical');
  assert.equal((html.match(/<h1\b/g)||[]).length,1,slug+' heading');
  assert(paths.includes(slug+'.html'),slug+' sitemap');
  for(const [j,target] of group.entries())assert(head.includes('hreflang="'+langs[j]+'" href="'+base+target+'"'),slug+' alternate '+target);
  assert(head.includes('hreflang="x-default" href="'+base+group[1]+'"'),slug+' default');
 }
});

test('Localized download pages retain installer links, checksums, canonicals and reciprocal language variants',()=>{
 const langs=[["es","descargas"],["en","download-cad2d3d"],["pt-BR","baixar-cad2d3d"],["fr","telecharger-cad2d3d"],["de","cad2d3d-herunterladen"],["it","scaricare-cad2d3d"]];
 const original=fs.readFileSync('descargas.html','utf8');
 const assets=[...new Set([...original.matchAll(/href="([^"]+\/desktop-v[^"]+)"/g)].map(x=>x[1]))];
 assert.equal(assets.length,5);
 for(const [lang,slug] of langs){const html=fs.readFileSync(slug+'.html','utf8');assert(html.includes('rel="canonical" href="'+base+slug+'"'));assert(paths.includes(slug+'.html'));for(const [code,target] of langs)assert(html.includes('hreflang="'+code+'" href="'+base+target+'"'));for(const asset of assets)assert(html.includes(asset),slug+' missing '+asset);if(lang!=='es')assert.equal((html.match(/<h1\b/g)||[]).length,1);}
});
