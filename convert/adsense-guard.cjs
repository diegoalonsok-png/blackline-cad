/* AdSense release guard. Deliberately fails closed until account approval,
 * manual unit IDs, consent and a separately reviewed scoped CSP are ready. */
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
assert.ok(!marker.test(headers)&&!/googlesyndication\.com|doubleclick\.net/i.test(headers),'Ad endpoints must not be enabled in global headers');
assert.deepEqual(issues,[],'Unexpected advertising marker in runtime files; do not publish');
console.log('PASS AdSense disabled: '+scanned+' tracked runtime files checked; Convert verification only; global CSP retained.');
