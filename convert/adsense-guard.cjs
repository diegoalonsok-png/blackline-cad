/* AdSense isolation guard. Ads were activated by the site owner (2026-12-09) for
 * /convert/ only. Any marker elsewhere (CAD2D3D, Portal, global headers) fails. */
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
  if(name==='convert/ads.js')return [];
  return marker.test(source)?[name]:[];
}
assert.deepEqual(violations('index.html','<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>'),['index.html']);
assert.deepEqual(violations('portal/index.html','<ins data-ad-slot="123"></ins>'),['portal/index.html']);
assert.deepEqual(violations('convert/index.html','<meta name="google-adsense-account" content="ca-pub-3749469018894262">'),[]);
assert.deepEqual(violations('convert/index.html','<ins class="adsbygoogle"></ins>'),['convert/index.html']);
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
for(const block of scoped)if(adsHost.test(block))assert.equal(block.split('\n')[0].trim(),'/convert/','Ad endpoints are only allowed in the /convert/ header block');
const loader=fs.readFileSync(path.join(root,'convert/ads.js'),'utf8');
assert.ok(loader.includes("/^\\/convert\\/(?:index\\.html)?$/.test(location.pathname)"),'Path gate missing in convert/ads.js');
for(const name of files)if(/\.html?$/i.test(name)&&name!=='convert/index.html')assert.ok(!/convert\/ads\.js/.test(fs.readFileSync(path.join(root,name),'utf8')),name+' must not load ads');
assert.deepEqual(issues,[],'Unexpected advertising marker in runtime files; do not publish');
console.log('PASS AdSense limited to /convert/: '+scanned+' tracked runtime files checked; global CSP retained.');
