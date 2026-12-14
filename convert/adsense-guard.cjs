/* Manual display slots only. Reject any runtime marker outside the designated
 * loaders, except for the Convert publisher verification meta tag. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const publisher='pub-3749469018894262';
const runtime=/\.(?:html?|xhtml|js|mjs|cjs|jsx|ts|tsx|vue|svelte|php|astro|css|svg)$/i;
const marker=/(?:adsbygoogle|pagead2\.googlesyndication\.com|googleads\.g\.doubleclick\.net|googleadservices\.com|fundingchoicesmessages\.google\.com|data-ad-(?:client|slot|format)|google-adsense-account|ca-pub-\d+)/i;
const verification=/<meta\s+name=["']google-adsense-account["']\s+content=["']ca-pub-3749469018894262["']\s*\/?>/gi;
function violations(name,source){
  if(name==='convert/index.html')source=source.replace(verification,'');
  if(name==='convert/ads.js'||name==='assets/gallery-publisher.js')return [];
  return marker.test(source)?[name]:[];
}
assert.deepEqual(violations('index.html','<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>'),['index.html']);
assert.deepEqual(violations('portal/index.html','<ins data-ad-slot="123"></ins>'),['portal/index.html']);
assert.deepEqual(violations('convert/index.html','<meta name="google-adsense-account" content="ca-pub-3749469018894262">'),[]);
assert.deepEqual(violations('convert/index.html','<ins class="adsbygoogle"></ins>'),['convert/index.html']);
for(const page of ['blocks/index.html','plans/index.html','search/index.html','plans/item.html']){
  assert.deepEqual(violations(page,'<ins class="adsbygoogle"></ins>'),[page]);
}
const files=execFileSync('git',['ls-files','-z'],{cwd:root,maxBuffer:32*1024*1024}).toString().split('\0').filter(Boolean);
let scanned=0,issues=[];
for(const name of files){
  if(!runtime.test(name)||name==='convert/adsense-guard.cjs')continue;
  const p=path.join(root,name);
  if(!fs.statSync(p).isFile())continue;
  scanned++;
  issues.push(...violations(name,fs.readFileSync(p,'utf8')));
}
const convert=fs.readFileSync(path.join(root,'convert/index.html'),'utf8');
assert.equal((convert.match(verification)||[]).length,1,'Expected exactly one Convert verification meta tag');
const ads=fs.readFileSync(path.join(root,'ads.txt'),'utf8');
assert.ok(ads.split(/\r?\n/).some(x=>x.trim()==='google.com, '+publisher+', DIRECT, f08c47fec0942fa0'),'ads.txt publisher missing');
const headers=fs.readFileSync(path.join(root,'_headers'),'utf8');
assert.ok(/\/\*\s*\n\s*Content-Security-Policy:/i.test(headers),'Global CSP missing');
const scoped=headers.split(/^(?=\/)/m);
const adsHost=/googlesyndication|doubleclick|googleadservices|adtrafficquality/i;
const allowedHeaders=['/convert/','/blocks/','/blocks/index.html','/plans/','/plans/index.html'];
const advertisingHeaders=scoped.filter(x=>adsHost.test(x));
assert.deepEqual(advertisingHeaders.map(x=>x.split('\n')[0].trim()).sort(),allowedHeaders.sort(),'Unexpected or missing advertising CSP');
for(const block of advertisingHeaders){
  assert.ok(block.includes('! Content-Security-Policy'));
  assert.ok(block.includes('https://*.googlesyndication.com'));
  assert.ok(block.includes("object-src 'none'"));
}
const loader=fs.readFileSync(path.join(root,'convert/ads.js'),'utf8');
assert.ok(loader.includes("/^\\/convert\\/(?:index\\.html)?$/.test(location.pathname)"),'Path gate missing in convert/ads.js');
for(const name of files)if(/\.html?$/i.test(name)&&name!=='convert/index.html')assert.ok(!/convert\/ads\.js/.test(fs.readFileSync(path.join(root,name),'utf8')),name+' must not load ads');
const galleryPath='assets/gallery-publisher.js';
const gallery=fs.readFileSync(path.join(root,galleryPath),'utf8');
const pages=['blocks/index.html','plans/index.html'];
const tag=/<script\b[^>]*\bsrc=["'][^"']*gallery-publisher\.js(?:\?[^"']*)?["']/ig;
for(const name of files){
  if(!/\.html?$/i.test(name))continue;
  const source=fs.readFileSync(path.join(root,name),'utf8');
  const allowed=pages.includes(name);
  assert.equal((source.match(tag)||[]).length,Number(allowed),name+' gallery loader count');
  assert.equal((source.match(/id="publisher-band"/g)||[]).length,Number(allowed),name+' slot count');
  if(allowed){
    const pos=source.indexOf('id="publisher-band"');
    assert.ok(source.indexOf('</main>')<pos && pos<source.indexOf('<footer>'),name+' needs an in-flow footer placement');
    assert.ok(source.includes('/legal#publicidad'));
  }
}
// Exercise the host, route and slot gates without fetching a real advertisement.
const vm=require('node:vm');
function simulatedSlot(href){
  let script,slot,calls=0;
  const band={dataset:{},isConnected:true,querySelector(){return {}},append(x){slot=x.dataset.adSlot}};
  const document={documentElement:{lang:'es'},getElementById:id=>id==='publisher-band'?band:null,
    createElement:()=>({dataset:{}}),head:{append:node=>{script=node}}};
  const window={adsbygoogle:{push(){calls++}}};
  window.top=window.self=window;
  const ctx={window,document,URL,location:{href},matchMedia:()=>({matches:false}),
    MutationObserver:class {observe(){} disconnect(){}},
    Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:'America/Argentina/Buenos_Aires'})})}};
  vm.runInNewContext(gallery,ctx,{timeout:1000});
  if(!script)return null;
  assert.equal(script.src,'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-'+publisher);
  script.onload();
  vm.runInNewContext(gallery,ctx,{timeout:1000});
  assert.equal(calls,1);
  return slot;
}
for(const [page,id] of [['blocks','3318951298'],['plans','4943024156']]){
  for(const suffix of ['','?lang=en','index.html'])assert.equal(simulatedSlot('https://blackline-cad.org/'+page+'/'+suffix),id);
}
for(const p of ['','index.html','portal/','search/','convert/','blocks/other','plans/works','blocks/foo/index.html','plans-x/']){
  assert.equal(simulatedSlot('https://blackline-cad.org/'+p),null,p);
}
assert.equal(simulatedSlot('https://preview.example/blocks/'),null);
assert.deepEqual(issues,[],'Unexpected advertising marker in runtime files; do not publish');
console.log('PASS AdSense limited to Convert, Blocks and Plans home pages: '+scanned+' tracked runtime files checked; global CSP retained.');
