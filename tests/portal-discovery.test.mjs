import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root = new URL('../',import.meta.url);
const site = 'https://blackline-cad.org/';
const read = name => readFileSync(new URL(name,root),'utf8');

test('Published sitemap pages are accessible through HTML links from the portal',()=>{
  const pages = new Set();
  for(const [,map] of read('robots.txt').matchAll(/^Sitemap:\s+(\S+)/gm)){
    assert.ok(map.startsWith(site));
    for(const [,url] of read(map.slice(site.length)).matchAll(/<loc>([^<]+)<\/loc>/g)) {
      assert.ok(url.startsWith(site),url);
      pages.add(url);
    }
  }
  assert.ok(pages.has(site+'portal/') && pages.has(site+'convert/plan-vectorize'));
  const depth=new Map([[site+'portal/',0]]);
  for(const [url,level] of depth){
    const route=url.slice(site.length);
    const file=route+(url.endsWith('/')?'index.html':'.html');
    const markup=read(file).replace(/<!--[\s\S]*?-->|<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
    for(const [tag,,link] of markup.matchAll(/<a\s[^>]*?\bhref\s*=\s*(["'])(.*?)\1[^>]*>/gi)){
      if(/\bnofollow\b/i.test(tag))continue;
      const dest=new URL(link,url);
      dest.hash='';
      if(pages.has(dest.href) && !depth.has(dest.href))depth.set(dest.href,level+1);
    }
  }
  assert.deepEqual([...pages].filter(u=>!depth.has(u)),[]);
  for(const path of ['convert/plan-vectorize','image-to-cad/','jpg-a-dwg/']) {
    assert.equal(depth.get(site+path),1,path+' must be directly linked from the portal');
  }
  assert.ok(!pages.has(site+'viewer-legacy/'));
  console.log(pages.size,'unique pages, maximum clicks from portal:',Math.max(...depth.values()));
});

test('The converter uses distinct, reciprocal language URLs and keeps the archived route available',()=>{
  const portal=read('portal/index.html'), convert=read('convert/index.html');
  assert.match(portal, /id="imageCadLink" href="\/image-to-cad\/"/);
  assert.match(portal, /getElementById\('imageCadLink'\)\.href=v==='es'\?'\/jpg-a-dwg\/':'\/image-to-cad\/'/);
  assert.ok(convert.includes('href="/jpg-a-dwg/"'));
  assert.ok(read('convert/app.js').includes('"/jpg-a-dwg/": "/image-to-cad/"'));
  assert.ok(read('viewer-legacy/index.html').includes('noindex,follow'));
  const paths={es:'jpg-a-dwg/',en:'image-to-cad/'};
  for (const [lang,path] of Object.entries(paths)){
    const html=read(path+'index.html');
    assert.ok(read(lang==='es'?'guias-cad.html':'cad-guides.html').includes('href="/'+path+'"'));
    assert.ok(html.includes('<html lang="'+lang+'"'));
    assert.ok(html.includes('rel="canonical" href="'+site+path+'"'));
    assert.ok(html.includes('name="robots" content="index,follow"'));
    for (const [locale,target] of Object.entries({...paths,'x-default':paths.en})) {
      assert.ok(html.includes('hreflang="'+locale+'" href="'+site+target+'"'));
    }
  }
});
