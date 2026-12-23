'use strict';
// Portadas del ecosistema Blackline: metadatos completos, datos estructurados válidos y enlaces cruzados.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const hubs={'index.html':'https://blackline-cad.org/','plans/index.html':'https://blackline-cad.org/plans/','blocks/index.html':'https://blackline-cad.org/blocks/','search/index.html':'https://blackline-cad.org/search/','convert/index.html':'https://blackline-cad.org/convert/','os/index.html':'https://blackline-cad.org/os/','os/en/index.html':'https://blackline-cad.org/os/en/'};
const sitemaps=['sitemap.xml','sitemap-plans.xml','sitemap-plans-pages.xml','sitemap-blocks-pages.xml'].map(read).join('\n');
for(const [file,url] of Object.entries(hubs)){
  test(`${file}: metadatos para buscadores y redes`,()=>{
    const html=read(file);const head=html.slice(0,html.indexOf('</head>'));
    const title=(head.match(/<title>([^<]+)<\/title>/)||[])[1]||'';
    assert.ok(title.length>=20&&title.length<=95,`título: ${title}`);
    const desc=(head.match(/<meta name="description" content="([^"]+)"/)||[])[1]||'';
    assert.ok(desc.length>=70&&desc.length<=200,`descripción: ${desc.length}`);
    assert.match(head,new RegExp(`<link rel="canonical" href="${url.replace(/[.?]/g,'\\$&')}">`));
    assert.doesNotMatch(head,/<meta name="robots" content="[^"]*noindex/);
    for(const p of ['og:title','og:description','og:url','og:image'])assert.match(head,new RegExp(`property="${p}" content="https://|property="${p}" content="[^"]+"`),p);
    assert.match(head,new RegExp(`property="og:url" content="${url.replace(/[.?]/g,'\\$&')}"`));
    assert.match(head,/name="twitter:card" content="summary_large_image"/);
    const blocks=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
    assert.ok(blocks.length>=1,'datos estructurados');
    assert.ok(sitemaps.includes(`<loc>${url}</loc>`),'en el sitemap');
  });
}
test('las portadas se enlazan entre sí',()=>{
  const targets=['/plans/','/blocks/','/search/','/convert/'];
  for(const file of Object.keys(hubs)){
    const html=read(file);
    for(const t of targets){if(hubs[file].endsWith(t))continue;
      assert.ok(html.includes(`href="${t}"`)||html.includes(`href="https://blackline-cad.org${t}"`),`${file} → ${t}`);}
    if(file!=='index.html')assert.ok(/href="(\/|https:\/\/blackline-cad\.org\/)"/.test(html),`${file} → CAD2D3D`);
  }
});
test('robots.txt declara los cuatro sitemaps',()=>{
  const r=read('robots.txt');assert.doesNotMatch(r,/Disallow:\s*\/\s*$/m);
  for(const s of ['sitemap.xml','sitemap-plans.xml','sitemap-plans-pages.xml','sitemap-blocks-pages.xml'])assert.ok(r.includes(`Sitemap: https://blackline-cad.org/${s}`),s);
});
