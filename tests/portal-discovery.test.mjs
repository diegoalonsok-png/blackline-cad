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
  assert.ok(depth.get(site+'convert/plan-vectorize')===1);
});
